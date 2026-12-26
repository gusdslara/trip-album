<script lang="ts">
  import { Globe, MapPin, Plus, Search } from '@lucide/svelte';
  import { normalizeSearch } from '../geo/cities';
  import { findCountryAt, type CountryRecord } from '../geo/countries';
  import { formatMonth, t } from '../i18n/index.svelte';
  import { album } from '../state/album.svelte';
  import Panel from './Panel.svelte';
  import PhotoImage from './PhotoImage.svelte';

  interface Props {
    onclose: () => void;
    onopen: (id: string) => void;
    onadd: () => void;
  }
  let { onclose, onopen, onadd }: Props = $props();
  let filter = $state('');

  const filtered = $derived.by(() => {
    const norm = normalizeSearch(filter);
    if (!norm) return album.sorted;
    return album.sorted.filter((trip) => normalizeSearch(trip.name).includes(norm));
  });

  const visited = $derived.by(() => {
    const map = new Map<string, CountryRecord>();
    for (const trip of album.sorted) {
      const country = findCountryAt(trip.lat, trip.lon);
      if (country?.iso2 && !map.has(country.iso2)) map.set(country.iso2, country);
    }
    return [...map.values()];
  });
</script>

<Panel title={t('nav.trips')} {onclose}>
  {#if album.sorted.length}
    {#if visited.length}
      <div class="mb-4 flex min-w-0 flex-wrap items-center gap-1.5 border-b border-line pb-3.5 text-xs text-muted">
        <span class="mr-1 inline-flex min-w-0 items-center gap-1.5 font-medium text-print">
          <Globe size={13} strokeWidth={1.75} class="shrink-0 text-film" />
          {t('countries.summary', { countries: visited.length, trips: album.sorted.length })}
        </span>
        {#each visited.slice(0, 10) as country (country.iso2)}
          <span class="inline-flex max-w-full shrink-0 items-center gap-1 rounded-control border border-line bg-space px-1.5 py-0.5 text-[0.6875rem] font-semibold text-print" title={country.fallbackName}>
            {#if country.flag}<span>{country.flag}</span>{/if}
            <span>{country.iso2}</span>
          </span>
        {/each}
      </div>
    {/if}
    {#if album.sorted.length >= 4}
      <div class="relative mb-3">
        <Search size={16} strokeWidth={1.75} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
        <input
          class="field pl-9 text-sm"
          type="search"
          bind:value={filter}
          placeholder={t('list.filter')}
          aria-label={t('list.filter')}
        />
      </div>
    {/if}
    <ul class="-mx-2 space-y-1.5">
      {#each filtered as trip (trip.id)}
        <li class="min-w-0">
          <button class="flex w-full min-w-0 items-center gap-3.5 overflow-hidden rounded-control p-2 text-left transition-colors hover:bg-raised" onclick={() => onopen(trip.id)}>
            {#if trip.photoIds[0]}
              <span class="photo-frame shrink-0 p-0.5">
                <PhotoImage id={trip.photoIds[0]} alt="" class="size-14 object-cover" />
              </span>
            {:else}
              <span class="flex size-15 shrink-0 items-center justify-center rounded-control border border-line bg-space text-muted"><MapPin size={18} /></span>
            {/if}
            <span class="min-w-0 flex-1">
              <span class="block truncate font-semibold text-print">{trip.name || t('trip.untitled')}</span>
              <span class="mt-0.5 block truncate text-sm text-muted">{[formatMonth(trip.date), t('trip.count', { n: trip.photoIds.length })].filter(Boolean).join(' · ')}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="text-lg font-semibold">{t('empty.title')}</p>
    <p class="mt-1 text-sm leading-relaxed text-muted">{t('empty.body')}</p>
    <button class="btn btn-film mt-5" onclick={onadd}><Plus size={18} />{t('nav.add')}</button>
  {/if}
</Panel>
