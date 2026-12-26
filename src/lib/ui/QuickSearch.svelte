<script lang="ts">
  import { Cloud, MapPin, Plus, Search, X } from '@lucide/svelte';
  import type { Trip } from '../domain/album';
  import { searchPlaces } from '../geo';
  import {
    mergePlaceSuggestions,
    normalizeSearch,
    popularSuggestions,
    searchOfflinePlaces,
    type PlaceSuggestion,
  } from '../geo/cities';
  import { findCountryAt } from '../geo/countries';
  import { formatMonth, i18n, t } from '../i18n/index.svelte';

  interface Props {
    trips: Trip[];
    onclose: () => void;
    onSelectTrip: (tripId: string) => void;
    onFlyTo: (place: PlaceSuggestion) => void;
    onCreateAt: (place: PlaceSuggestion) => void;
    onStartPlacing: () => void;
    onOpenImport: () => void;
  }
  let { trips, onclose, onSelectTrip, onFlyTo, onCreateAt, onStartPlacing, onOpenImport }: Props = $props();

  let query = $state('');
  let onlineResults = $state.raw<PlaceSuggestion[]>([]);
  let searching = $state(false);
  let activeIndex = $state(0);
  let inputEl: HTMLInputElement | undefined = $state();
  let abortController: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const matchedTrips = $derived.by(() => {
    const norm = normalizeSearch(query);
    const list = !norm
      ? trips.slice(0, 3)
      : trips.filter((trip) => normalizeSearch(trip.name).includes(norm)).slice(0, 4);
    return list.map((trip) => ({ trip, flag: findCountryAt(trip.lat, trip.lon)?.flag ?? '' }));
  });

  const placeSuggestions = $derived.by(() => {
    const trimmed = query.trim();
    if (!trimmed) return popularSuggestions(i18n.lang);
    const offline = searchOfflinePlaces(trimmed, i18n.lang, 6);
    return mergePlaceSuggestions(offline, onlineResults, 7);
  });

  $effect(() => {
    inputEl?.focus();
    return () => {
      clearTimeout(timer);
      abortController?.abort();
    };
  });

  $effect(() => {
    const trimmed = query.trim();
    activeIndex = 0;
    clearTimeout(timer);
    abortController?.abort();
    if (trimmed.length < 3) {
      onlineResults = [];
      searching = false;
      return;
    }
    searching = true;
    const ctrl = new AbortController();
    abortController = ctrl;
    timer = setTimeout(async () => {
      try {
        const res = await searchPlaces(trimmed, i18n.lang, ctrl.signal);
        if (ctrl.signal.aborted) return;
        onlineResults = res.map((p) => ({
          name: p.name,
          lat: p.lat,
          lon: p.lon,
          iso2: p.iso2,
          flag: p.flag,
          kind: 'online' as const,
        }));
      } catch {
        if (!ctrl.signal.aborted) onlineResults = [];
      } finally {
        if (!ctrl.signal.aborted) searching = false;
      }
    }, 320);
  });

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onclose();
      return;
    }
    const total = placeSuggestions.length;
    if (event.key === 'ArrowDown' && total > 0) {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % total;
    } else if (event.key === 'ArrowUp' && total > 0) {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + total) % total;
    } else if (event.key === 'Enter' && total > 0) {
      event.preventDefault();
      const chosen = placeSuggestions[activeIndex];
      if (chosen) onFlyTo(chosen);
    }
  }
</script>

<div class="fixed inset-0 z-30 bg-black/25" aria-hidden="true" onclick={onclose}></div>

<div
  class="quick-search surface-card fixed z-40 flex flex-col overflow-hidden"
  role="dialog"
  aria-modal="true"
  tabindex="-1"
  data-testid="quick-search"
  aria-label={t('search.title')}
  {onkeydown}
>
  <div class="flex items-center gap-2 border-b border-line px-3 py-2">
    <Search size={18} strokeWidth={1.75} class="shrink-0 text-muted" />
    <input
      bind:this={inputEl}
      bind:value={query}
      type="text"
      inputmode="search"
      enterkeyhint="search"
      class="min-h-10 min-w-0 flex-1 bg-transparent text-base text-print placeholder:text-muted focus:outline-none"
      placeholder={t('search.placeholder')}
      aria-label={t('search.placeholder')}
      data-testid="quick-search-input"
    />
    {#if query}
      <button type="button" class="icon-btn size-9" aria-label={t('search.clear')} onclick={() => (query = '')}>
        <X size={16} strokeWidth={1.75} />
      </button>
    {/if}
    <button type="button" class="icon-btn size-9" aria-label={t('common.close')} onclick={onclose}>
      <X size={18} strokeWidth={1.75} />
    </button>
  </div>

  <div class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3">
    {#if matchedTrips.length}
      <div>
        <p class="field-label px-2">{t('search.trips')}</p>
        <ul class="space-y-0.5">
          {#each matchedTrips as { trip, flag } (trip.id)}
            <li>
              <button
                type="button"
                class="flex min-h-11 w-full items-center gap-2.5 rounded-control px-2.5 text-left text-sm transition-colors hover:bg-raised"
                onclick={() => onSelectTrip(trip.id)}
              >
                {#if flag}
                  <span class="shrink-0 text-sm" aria-hidden="true">{flag}</span>
                {:else}
                  <MapPin size={15} strokeWidth={1.75} class="shrink-0 text-film" />
                {/if}
                <span class="min-w-0 flex-1 truncate font-medium text-print">{trip.name || t('trip.untitled')}</span>
                <span class="shrink-0 text-xs text-muted">{formatMonth(trip.date) || t('trip.count', { n: trip.photoIds.length })}</span>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    <div>
      <p class="field-label flex items-center justify-between px-2">
        <span>{query.trim() ? t('search.places') : t('search.popular')}</span>
        {#if searching}<span class="text-[0.6875rem] font-normal normal-case">{t('search.searching')}</span>{/if}
      </p>
      {#if placeSuggestions.length}
        <ul class="space-y-0.5">
          {#each placeSuggestions as place, idx (`${place.name}-${place.lat.toFixed(2)}-${place.lon.toFixed(2)}`)}
            <li class={['flex items-center gap-1 rounded-control pr-1 transition-colors', idx === activeIndex ? 'bg-raised' : 'hover:bg-raised']}>
              <button
                type="button"
                class="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 px-2.5 text-left text-sm"
                data-testid="quick-search-fly-{idx}"
                onclick={() => onFlyTo(place)}
              >
                {#if place.flag}
                  <span class="shrink-0 text-sm" aria-hidden="true">{place.flag}</span>
                {:else}
                  <MapPin size={15} strokeWidth={1.75} class="shrink-0 text-muted" />
                {/if}
                <span class="truncate text-print">{place.name}</span>
              </button>
              <button
                type="button"
                class="icon-btn size-9 shrink-0 border border-line bg-space text-film hover:bg-film hover:text-film-ink"
                data-testid="quick-search-create-{idx}"
                aria-label={t('search.createAt', { name: place.name })}
                title={t('search.createAt', { name: place.name })}
                onclick={() => onCreateAt(place)}
              >
                <Plus size={16} strokeWidth={2} />
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="px-2.5 py-2 text-sm text-muted">{t('place.none')}</p>
      {/if}
    </div>

    {#if !query.trim()}
      <div class="grid grid-cols-2 gap-2 border-t border-line pt-3">
        <button type="button" class="btn px-3 text-sm" onclick={onStartPlacing}>
          <MapPin size={16} strokeWidth={1.75} />{t('nav.addShort')}
        </button>
        <button type="button" class="btn px-3 text-sm" onclick={onOpenImport}>
          <Cloud size={16} strokeWidth={1.75} />{t('nav.import')}
        </button>
      </div>
    {/if}
  </div>
</div>

<style>
  .quick-search {
    inset: max(0.75rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right)) auto max(0.75rem, env(safe-area-inset-left));
    max-height: calc(100dvh - 2rem - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  }
  @media (min-width: 768px) {
    .quick-search {
      inset: 4.5rem auto auto 50%;
      width: min(32rem, calc(100vw - 3rem));
      max-height: min(32rem, calc(100dvh - 6rem));
      translate: -50% 0;
    }
  }
</style>
