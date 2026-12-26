<script lang="ts">
  import { untrack } from 'svelte';
  import type { Globe } from '../globe/globe';
  import { i18n, t } from '../i18n/index.svelte';
  import { album } from '../state/album.svelte';
  import { style } from '../state/style.svelte';

  interface Props {
    selected: string | null;
    inset: { right: number; bottom: number };
    globe: Globe | null;
    ontrip: (id: string) => void;
    onground: (point: { lat: number; lon: number }) => void;
    onadd: (lat: number, lon: number) => void;
  }
  let { selected, inset, globe = $bindable(), ontrip, onground, onadd }: Props = $props();
  let status = $state<'loading' | 'ready' | 'failed'>('loading');
  let attempt = $state(0);

  function mountGlobe(container: HTMLElement) {
    const current = attempt;
    let disposed = false;
    let instance: Globe | undefined;
    status = 'loading';
    void (async () => {
      try {
        const { Globe } = await import('../globe/globe');
        instance = await Globe.create(container, {
          // ?renderer=webgl força o WebGL 2, para diagnóstico.
          forceWebGL: new URLSearchParams(location.search).get('renderer') === 'webgl' || current > 1,
          worldStyle: untrack(() => style.world),
          showCountries: untrack(() => style.showCountries),
          countryColors: untrack(() => style.countryColors),
          lang: untrack(() => i18n.lang),
          loadThumb: async (id) => (await album.getPhoto(id))?.thumb,
          onTap(target) {
            if (!target) return;
            if ('tripId' in target) ontrip(target.tripId);
            else onground(target);
          },
          onAdd: onadd,
          // O sistema pode tomar a GPU (app em segundo plano, driver reiniciado): recria a cena.
          onLost: () => (attempt < 3 ? attempt++ : (status = 'failed')),
        });
        if (disposed) return instance.dispose();
        globe = instance;
        status = 'ready';
      } catch (error) {
        console.error(error);
        if (!disposed) status = 'failed';
      }
    })();
    return () => {
      disposed = true;
      globe = null;
      instance?.dispose();
    };
  }

  $effect(() => {
    globe?.setTrips(album.trips.map(({ id, lat, lon, photoIds }) => ({ id, lat, lon, photoIds: photoIds.slice(0, 3) })));
  });
  $effect(() => globe?.setInset(inset.right, inset.bottom));
  $effect(() => globe?.setWorldStyle(style.world));
  $effect(() => globe?.setCountriesOptions({ showCountries: style.showCountries, countryColors: style.countryColors, lang: i18n.lang }));
  $effect(() => {
    globe?.select(selected);
    const trip = untrack(() => album.find(selected));
    if (trip) globe?.flyTo(trip.lat, trip.lon);
  });
</script>

{#key attempt}
  <div class="fixed inset-0 touch-none" data-status={status} data-backend={globe?.backend} data-testid="globe" {@attach (node) => untrack(() => mountGlobe(node))}>
    {#if globe}
      {#each album.trips as trip (trip.id)}
        <button class={['label', trip.id === selected && 'selected']} {@attach (node) => globe?.registerLabel(trip.id, node)} onclick={() => ontrip(trip.id)}>{trip.name || t('trip.untitled')}</button>
      {/each}
    {/if}
  </div>
{/key}
{#if status !== 'ready'}
  <p class="pointer-events-none fixed inset-x-6 top-1/2 text-center text-muted" role="status">{t(status === 'failed' ? 'globe.failed' : 'globe.loading')}</p>
{/if}

<style>
  .label {
    position: absolute;
    top: 0;
    left: 0;
    max-width: 14rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0.25rem 0.625rem;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--color-print);
    background: var(--color-panel);
    border: var(--border-width) solid var(--color-line);
    border-radius: var(--radius-control);
    box-shadow: var(--shadow-control);
    transition:
      opacity 160ms,
      background-color 150ms,
      color 150ms,
      border-color 150ms;
    will-change: transform;
  }
  .label:not([data-visible='true']) {
    opacity: 0;
    visibility: hidden;
  }
  .label:hover,
  .selected {
    color: var(--color-film-ink);
    background: var(--color-film);
    border-color: var(--color-film);
  }
</style>
