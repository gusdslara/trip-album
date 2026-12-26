<script lang="ts">
  import { Cloud, Crosshair, Images, MapPin, Search, X } from '@lucide/svelte';
  import { searchPlaces, type Place } from '../geo';
  import { searchOfflinePlaces, type PlaceSuggestion } from '../geo/cities';
  import { i18n, t } from '../i18n/index.svelte';

  interface Props {
    pending: number;
    onplace: (place: Place) => void;
    onphotos: (files: File[]) => void;
    onimport: () => void;
    oncancel: () => void;
  }
  let { pending, onplace, onphotos, onimport, oncancel }: Props = $props();
  let text = $state('');
  let onlinePlaces = $state.raw<Place[] | null>(null);
  let message = $state('');
  let searching = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abortController: AbortController | null = null;

  const suggestions = $derived.by<PlaceSuggestion[]>(() => {
    const trimmed = text.trim();
    if (!trimmed || searching) return [];
    if (onlinePlaces && onlinePlaces.length > 0) {
      return onlinePlaces.map((p) => ({
        name: p.name,
        lat: p.lat,
        lon: p.lon,
        iso2: p.iso2,
        flag: p.flag,
        kind: 'online',
      }));
    }
    return searchOfflinePlaces(trimmed, i18n.lang, 5);
  });

  $effect(() => {
    const trimmed = text.trim();
    clearTimeout(timer);
    abortController?.abort();
    message = '';
    if (trimmed.length < 3) {
      onlinePlaces = null;
      searching = false;
      return;
    }
    const ctrl = new AbortController();
    abortController = ctrl;
    timer = setTimeout(async () => {
      try {
        const res = await searchPlaces(trimmed, i18n.lang, ctrl.signal);
        if (!ctrl.signal.aborted) onlinePlaces = res;
      } catch {
        // Mantém resultados offline caso esteja sem internet durante digitação.
      }
    }, 320);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  });

  async function search(event: SubmitEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    clearTimeout(timer);
    abortController?.abort();
    const ctrl = new AbortController();
    abortController = ctrl;
    searching = true;
    onlinePlaces = null;
    message = '';
    try {
      const res = await searchPlaces(trimmed, i18n.lang, ctrl.signal);
      if (ctrl.signal.aborted) return;
      onlinePlaces = res;
      if (!res.length && !searchOfflinePlaces(trimmed, i18n.lang, 1).length) {
        message = t('place.none');
      }
    } catch {
      if (!ctrl.signal.aborted && !searchOfflinePlaces(trimmed, i18n.lang, 1).length) {
        message = t('place.offline');
      }
    } finally {
      if (!ctrl.signal.aborted) searching = false;
    }
  }
</script>

<section class="place surface-card fixed z-20 p-4" aria-label={t('nav.add')}>
  <div class="-mt-1 flex items-center gap-2">
    <Crosshair size={17} strokeWidth={1.75} class="shrink-0 text-film" />
    <p class="min-w-0 flex-1 text-[0.9375rem] font-semibold">{pending ? t('place.pending', { n: pending }) : t('place.hint')}</p>
    <button class="icon-btn -mr-2" onclick={oncancel} aria-label={t('common.cancel')}><X size={20} strokeWidth={1.75} /></button>
  </div>
  <form class="mt-2 flex gap-2" onsubmit={search} role="search">
    <input class="field min-w-0 flex-1" type="search" bind:value={text} placeholder={t('place.search')} aria-label={t('place.search')} enterkeyhint="search" />
    <button class="btn shrink-0 px-3" aria-label={t('place.go')} disabled={searching}><Search size={19} strokeWidth={1.75} /></button>
  </form>
  <div aria-live="polite">
    {#if message}<p class="mt-2 text-sm text-muted">{message}</p>{/if}
    {#if suggestions.length}
      <ul class="mt-2 max-h-48 overflow-y-auto">
        {#each suggestions as place (`${place.name},${place.lat.toFixed(2)},${place.lon.toFixed(2)}`)}
          <li>
            <button
              class="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-sm transition-colors hover:bg-raised"
              onclick={() => onplace({ name: place.name, lat: place.lat, lon: place.lon, iso2: place.iso2, flag: place.flag })}
            >
              {#if place.flag}
                <span class="shrink-0 text-sm" aria-hidden="true">{place.flag}</span>
              {:else}
                <MapPin size={15} strokeWidth={1.75} class="shrink-0 text-muted" />
              {/if}
              <span class="truncate">{place.name}</span>
            </button>
          </li>
        {/each}
      </ul>
      {#if onlinePlaces?.length}<p class="mt-1 px-3 text-xs text-muted">© OpenStreetMap contributors</p>{/if}
    {/if}
  </div>
  {#if !pending}
    <div class="mt-2.5 grid gap-2">
      <label class="btn w-full has-focus-visible:outline-2 has-focus-visible:outline-film">
        <Images size={18} strokeWidth={1.75} />{t('place.photos')}
        <input
          class="sr-only"
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          onchange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = '';
            if (files.length) onphotos(files);
          }}
        />
      </label>
      <button type="button" class="btn w-full text-sm" onclick={onimport}>
        <Cloud size={17} strokeWidth={1.75} />{t('nav.import')}
      </button>
    </div>
  {/if}
</section>

<style>
  .place {
    inset: auto max(0.75rem, env(safe-area-inset-right)) calc(0.75rem + env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left));
    max-height: calc(100dvh - 5rem);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  @media (min-width: 768px) {
    .place {
      inset: auto auto 1.5rem 50%;
      width: 26rem;
      translate: -50% 0;
    }
  }
  @media (orientation: landscape) and (max-height: 540px) {
    .place {
      max-height: calc(100dvh - 4.75rem);
      padding: 0.875rem;
    }
  }
</style>
