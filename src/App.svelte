<script lang="ts">
  import { Check, Cloud, CloudUpload, Images, LoaderCircle, Plus, Search, SwatchBook, X } from '@lucide/svelte';
  import { registerSW } from 'virtual:pwa-register';
  import type { PlaceSuggestion } from './lib/geo/cities';
  import type { Globe } from './lib/globe/globe';
  import { i18n, t } from './lib/i18n/index.svelte';
  import { clusterLocatedItems } from './lib/photos/cluster';
  import { isTripAlbumArchive, readTakeoutZip } from './lib/photos/takeout';
  import { album } from './lib/state/album.svelte';
  import { backup } from './lib/state/backup.svelte';
  import { isTypingTarget } from './lib/state/input.svelte';
  import { THEME_META, style } from './lib/state/style.svelte';
  import { toasts } from './lib/state/toasts.svelte';
  import BackupPanel from './lib/ui/BackupPanel.svelte';
  import GlobeControls from './lib/ui/GlobeControls.svelte';
  import GlobeView from './lib/ui/GlobeView.svelte';
  import Lightbox from './lib/ui/Lightbox.svelte';
  import PhotosImportPanel from './lib/ui/PhotosImportPanel.svelte';
  import PlaceBar from './lib/ui/PlaceBar.svelte';
  import QuickSearch from './lib/ui/QuickSearch.svelte';
  import StylePicker from './lib/ui/StylePicker.svelte';
  import TripDock from './lib/ui/TripDock.svelte';
  import TripList from './lib/ui/TripList.svelte';
  import TripPanel from './lib/ui/TripPanel.svelte';

  type View = { name: 'globe' | 'list' | 'backup' | 'placing' | 'import' } | { name: 'trip'; id: string };
  let view = $state.raw<View>({ name: 'globe' });
  let photo = $state<number | null>(null);
  let focusedTripId = $state<string | null>(null);
  let pickerOpen = $state(false);
  let searchOpen = $state(false);
  let helpOpen = $state(false);
  let pending = $state.raw<File[]>([]);
  let globe = $state.raw<Globe | null>(null);
  let width = $state(innerWidth);
  let height = $state(innerHeight);
  let seeding = $state(false);

  const trip = $derived(view.name === 'trip' ? album.find(view.id) : undefined);
  const focusedTrip = $derived((focusedTripId ? album.find(focusedTripId) : undefined) ?? album.sorted[0]);
  const lightboxTrip = $derived(trip ?? focusedTrip);
  const shortLandscape = $derived(width > height && height <= 540);
  const sideLayout = $derived(width >= 768 || shortLandscape);
  const panelWidth = $derived(shortLandscape ? Math.min(380, Math.round(width * 0.52)) : 400);
  const panelOpen = $derived(view.name === 'list' || view.name === 'backup' || view.name === 'import' || trip !== undefined);
  const dockVisible = $derived(view.name === 'globe' && album.sorted.length > 0);
  const inset = $derived({ right: panelOpen && sideLayout ? panelWidth : 0, bottom: panelOpen && !sideLayout ? height * 0.62 - 56 : 0 });

  void album.load();
  const updateSW = registerSW({
    onNeedRefresh: () => toasts.show(t('update.ready'), { action: { label: t('update.action'), run: () => void updateSW(true) } }),
  });
  $effect(() => {
    document.documentElement.lang = i18n.lang;
  });
  $effect(() => {
    document.documentElement.dataset.theme = style.ui;
    document.documentElement.style.colorScheme = THEME_META[style.ui].colorScheme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_META[style.ui].themeColor);
  });

  const close = () => {
    pickerOpen = false;
    searchOpen = false;
    helpOpen = false;
    view = { name: 'globe' };
  };
  const openView = (next: View) => {
    pickerOpen = false;
    searchOpen = false;
    helpOpen = false;
    view = next;
  };
  const openTrip = (id: string) => {
    focusedTripId = id;
    openView({ name: 'trip', id });
  };
  function focusTrip(id: string) {
    focusedTripId = id;
    const target = album.find(id);
    if (target) globe?.flyTo(target.lat, target.lon);
  }
  function handleGlobeTripTap(id: string) {
    const clicked = album.find(id);
    if (!clicked) return;
    if (view.name === 'globe' && focusedTrip?.id === id && clicked.photoIds.length > 0) {
      photo = 0;
      return;
    }
    if (view.name === 'globe') {
      focusTrip(id);
      return;
    }
    openTrip(id);
  }
  function stepFocusedTrip(delta: number) {
    const list = album.sorted;
    if (list.length <= 1) return;
    const idx = list.findIndex((item) => item.id === focusedTrip?.id);
    const next = list[((idx >= 0 ? idx : 0) + delta + list.length) % list.length]!;
    focusTrip(next.id);
  }
  function flyToSuggestion(place: PlaceSuggestion) {
    searchOpen = false;
    pickerOpen = false;
    helpOpen = false;
    if (view.name !== 'globe') view = { name: 'globe' };
    globe?.flyTo(place.lat, place.lon);
  }

  function startPlacing(files: File[] = []) {
    pending = files;
    openView({ name: 'placing' });
  }
  function createAt(lat: number, lon: number, name = '') {
    if (album.status !== 'ready') return;
    const created = album.create(lat, lon, name);
    const files = pending;
    pending = [];
    openTrip(created.id);
    void album.addPhotos(created.id, files);
  }
  async function placePhotos(files: File[]) {
    const { located, unlocated } = await album.locateAll(files);
    if (!located.length) {
      pending = files;
      startPlacing(files);
      toasts.show(t('place.noGps'));
      return;
    }
    const clusters = clusterLocatedItems(located, 45);
    if (clusters.length === 1) {
      // Um único destino: mantém o fluxo original e inclui todas as fotos do lote (mesmo sem GPS).
      pending = files;
      return createAt(clusters[0]!.lat, clusters[0]!.lon);
    }
    const summary = await album.importLocated(located);
    toasts.show(t('import.done', { trips: summary.tripsCreated || 1, photos: summary.photosAdded, countries: summary.countries }));
    if (unlocated.length) {
      startPlacing(unlocated);
      toasts.show(t('place.noGps'));
    } else if (summary.firstTripId) {
      openTrip(summary.firstTripId);
    }
  }
  async function handleDroppedZip(zip: File) {
    if (await isTripAlbumArchive(zip)) {
      await backup.fromFile(zip);
      return;
    }
    try {
      const result = await readTakeoutZip(zip);
      if (!result.located.length && !result.unlocated.length) {
        toasts.show(t('takeout.empty'));
        return;
      }
      if (result.located.length) {
        const summary = await album.importLocated(result.located);
        toasts.show(t('import.done', { trips: summary.tripsCreated || 1, photos: summary.photosAdded, countries: summary.countries }));
        if (result.unlocated.length) startPlacing(result.unlocated);
        else if (summary.firstTripId) openTrip(summary.firstTripId);
      } else {
        startPlacing(result.unlocated);
        toasts.show(t('place.noGps'));
      }
    } catch (error) {
      console.error(error);
      toasts.show(t('error.corrupt'), { tone: 'error' });
    }
  }
  async function samples() {
    seeding = true;
    try {
      await album.addSamples();
    } catch (error) {
      console.error(error);
      toasts.show(t('error.failed'), { tone: 'error' });
    } finally {
      seeding = false;
    }
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    const files = [...(event.dataTransfer?.files ?? [])];
    const zip = files.find((file) => file.name.toLowerCase().endsWith('.zip'));
    const images = files.filter((file) => file.type.startsWith('image/') || /\.hei[cf]$/i.test(file.name));
    if (zip) void handleDroppedZip(zip);
    else if (images.length && trip) void album.addPhotos(trip.id, images);
    else if (images.length) void placePhotos(images);
  }
  function onkeydown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      pickerOpen = false;
      helpOpen = false;
      searchOpen = !searchOpen;
      return;
    }
    if (event.key === 'Escape') {
      if (searchOpen) {
        searchOpen = false;
        return;
      }
      if (pickerOpen) {
        pickerOpen = false;
        return;
      }
      if (helpOpen) {
        helpOpen = false;
        return;
      }
      if (photo === null) close();
      return;
    }
    if (photo !== null || isTypingTarget(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;

    const k = event.key.toLowerCase();
    if (event.key === '/') {
      event.preventDefault();
      pickerOpen = false;
      helpOpen = false;
      searchOpen = true;
    } else if (event.key === '?') {
      event.preventDefault();
      pickerOpen = false;
      searchOpen = false;
      helpOpen = !helpOpen;
    } else if (k === 's' && !panelOpen) {
      searchOpen = false;
      helpOpen = false;
      pickerOpen = !pickerOpen;
    } else if (k === 'n') {
      startPlacing();
    } else if (k === 'g') {
      openView({ name: 'list' });
    } else if (k === 'i') {
      openView({ name: 'import' });
    } else if (event.key === '+' || event.key === '=') {
      globe?.zoomBy(0.78);
    } else if (event.key === '-') {
      globe?.zoomBy(1.28);
    } else if (event.key === '0') {
      globe?.resetView();
    } else if (view.name === 'globe' && !searchOpen && !pickerOpen && !helpOpen) {
      if (event.key === 'ArrowLeft') stepFocusedTrip(-1);
      else if (event.key === 'ArrowRight') stepFocusedTrip(1);
      else if ((event.key === ' ' || event.key === 'Enter') && event.target === document.body && focusedTrip?.photoIds.length) {
        event.preventDefault();
        photo = 0;
      }
    }
  }
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} {onkeydown} ondragover={(event) => event.preventDefault()} ondrop={drop} />

<main>
  <GlobeView
    bind:globe
    {inset}
    selected={trip?.id ?? null}
    ontrip={handleGlobeTripTap}
    onground={({ lat, lon }) => view.name === 'placing' && createAt(lat, lon)}
    onadd={(lat, lon) => createAt(lat, lon)}
  />

  <header
    class={[
      'app-header pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-2',
      shortLandscape
        ? 'px-[max(0.75rem,env(safe-area-inset-left))] pt-[max(0.625rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))]'
        : 'p-4 pt-[max(1rem,env(safe-area-inset-top))] md:gap-4 md:p-6',
    ]}
  >
    <div class="min-w-0">
      <h1 class={['app-title truncate leading-none', shortLandscape ? 'text-xl' : 'text-2xl md:text-[1.75rem]']}>{t('app.title')}</h1>
      {#if album.trips.length}
        <p class="save-pill mt-1.5 inline-flex max-w-full items-center gap-1.5 truncate px-2.5 py-1 text-xs font-medium text-print md:mt-2" role="status">
          {#if album.saving}<LoaderCircle size={13} class="shrink-0 animate-spin" />{t('save.saving')}{:else}<Check size={13} class="shrink-0" />{t('save.saved')}{/if}
        </p>
      {/if}
    </div>

    {#if !panelOpen}
      <div class="pointer-events-auto flex shrink-0 items-center gap-1.5 md:gap-2">
        <button
          type="button"
          class={['btn shrink-0 whitespace-nowrap px-3', searchOpen && 'btn-film']}
          data-testid="quick-search-trigger"
          aria-expanded={searchOpen}
          aria-label={t('search.button')}
          title="{t('search.button')} (/)"
          onclick={() => {
            pickerOpen = false;
            helpOpen = false;
            searchOpen = !searchOpen;
          }}
        >
          <Search size={18} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          class={['btn shrink-0 whitespace-nowrap px-3 xl:px-4', pickerOpen && 'btn-film']}
          data-testid="style-picker-trigger"
          aria-expanded={pickerOpen}
          aria-label={t('style.button')}
          onclick={() => {
            searchOpen = false;
            helpOpen = false;
            pickerOpen = !pickerOpen;
          }}
        >
          <SwatchBook size={18} strokeWidth={1.75} />
          <span class="hidden xl:inline">{t('style.button')}</span>
        </button>

        <nav class={[shortLandscape ? 'flex' : 'hidden md:flex', 'items-center gap-1.5 md:gap-2']} aria-label={t('nav.trips')}>
          <button
            type="button"
            class="btn shrink-0 whitespace-nowrap px-3 xl:px-4"
            aria-label={t('nav.trips')}
            onclick={() => openView({ name: 'list' })}
          >
            <Images size={18} />
            <span class={shortLandscape ? 'hidden' : 'hidden lg:inline'}>{t('nav.trips')}</span>
          </button>
          <button
            type="button"
            class="btn shrink-0 whitespace-nowrap px-3 xl:px-4"
            data-testid="import-photos-trigger"
            aria-label={t('nav.import')}
            onclick={() => openView({ name: 'import' })}
          >
            <Cloud size={18} />
            <span class={shortLandscape ? 'hidden' : 'hidden xl:inline'}>{t('nav.import')}</span>
          </button>
          <button
            type="button"
            class="btn shrink-0 whitespace-nowrap px-3 xl:px-4"
            aria-label={t('backup.drive')}
            onclick={() => openView({ name: 'backup' })}
          >
            <CloudUpload size={18} />
            <span class={shortLandscape ? 'hidden' : 'hidden xl:inline'}>{t('backup.drive')}</span>
          </button>
          <button
            type="button"
            class="btn btn-film shrink-0 whitespace-nowrap px-3 xl:px-4"
            aria-label={t('nav.add')}
            onclick={() => startPlacing()}
          >
            <Plus size={18} />
            <span class={shortLandscape ? 'hidden' : 'hidden md:inline'}>{t('nav.add')}</span>
          </button>
        </nav>
      </div>
    {/if}
  </header>

  {#if searchOpen && !panelOpen}
    <QuickSearch
      trips={album.sorted}
      onclose={() => (searchOpen = false)}
      onSelectTrip={(id) => {
        searchOpen = false;
        focusTrip(id);
      }}
      onFlyTo={flyToSuggestion}
      onCreateAt={(place) => {
        searchOpen = false;
        createAt(place.lat, place.lon, place.name);
      }}
      onStartPlacing={() => startPlacing()}
      onOpenImport={() => openView({ name: 'import' })}
    />
  {/if}

  {#if pickerOpen && !panelOpen}
    <StylePicker onclose={() => (pickerOpen = false)} />
  {/if}

  {#if !panelOpen && view.name === 'globe'}
    <GlobeControls
      {shortLandscape}
      hasDock={dockVisible}
      {helpOpen}
      onToggleHelp={() => {
        pickerOpen = false;
        searchOpen = false;
        helpOpen = !helpOpen;
      }}
      onZoomIn={() => globe?.zoomBy(0.78)}
      onZoomOut={() => globe?.zoomBy(1.28)}
      onReset={() => globe?.resetView()}
    />
  {/if}

  {#if album.status === 'failed'}
    <p class="surface-card fixed inset-x-4 bottom-28 z-10 mx-auto max-w-md border-danger p-4 text-sm" role="alert">{t('load.failed')}</p>
  {:else if album.status === 'ready' && view.name === 'globe' && (!album.trips.length || seeding)}
    <section
      class={[
        'surface-card fixed z-10',
        shortLandscape
          ? 'right-auto bottom-3 left-[max(0.75rem,env(safe-area-inset-left))] max-w-xs p-3.5'
          : 'inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] p-5 md:right-auto md:bottom-6 md:left-6 md:max-w-sm',
      ]}
    >
      <h2 class={[shortLandscape ? 'text-lg leading-tight' : 'text-xl leading-tight md:text-2xl']}>{t('empty.title')}</h2>
      <p class={[shortLandscape ? 'mt-1 text-xs leading-snug text-muted' : 'mt-1.5 text-sm leading-relaxed text-muted']}>{t('empty.body')}</p>
      <div class={[shortLandscape ? 'mt-2.5 flex flex-wrap gap-1.5' : 'mt-4 flex flex-wrap gap-2']}>
        <button class={['btn', shortLandscape && 'px-3 text-xs']} onclick={samples} disabled={seeding}>{#if seeding}<LoaderCircle size={16} class="animate-spin" />{/if}{t('empty.samples')}</button>
        <button class={['btn', shortLandscape && 'px-3 text-xs']} onclick={() => openView({ name: 'import' })}><Cloud size={16} strokeWidth={1.75} />{t('nav.import')}</button>
      </div>
    </section>
  {:else if album.status === 'ready' && dockVisible}
    <TripDock
      trips={album.sorted}
      focusedId={focusedTrip?.id ?? null}
      {shortLandscape}
      onfocus={focusTrip}
      onopenLightbox={(target, idx) => {
        focusedTripId = target.id;
        photo = idx;
      }}
      onedit={openTrip}
      onaddPhotos={(tripId, files) => void album.addPhotos(tripId, files)}
    />
  {/if}

  {#if view.name === 'globe'}
    {#if !shortLandscape}
      <nav class="mobile-nav fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 bg-panel pb-[env(safe-area-inset-bottom)] md:hidden">
        <button class="tab" onclick={() => openView({ name: 'list' })}><Images size={20} strokeWidth={1.75} />{t('nav.trips')}</button>
        <button class="tab text-film" onclick={() => startPlacing()}><Plus size={20} strokeWidth={1.75} />{t('nav.addShort')}</button>
        <button class="tab" onclick={() => openView({ name: 'backup' })}><CloudUpload size={20} strokeWidth={1.75} />{t('nav.backup')}</button>
      </nav>
    {/if}
  {:else if view.name === 'list'}
    <TripList onclose={close} onopen={openTrip} onadd={() => startPlacing()} />
  {:else if view.name === 'backup'}
    <BackupPanel onclose={close} onimport={() => openView({ name: 'import' })} backend={globe?.backend ?? ''} />
  {:else if view.name === 'import'}
    <PhotosImportPanel onclose={close} onopen={openTrip} onplace={(files) => startPlacing(files)} />
  {:else if view.name === 'placing'}
    <PlaceBar pending={pending.length} onplace={({ lat, lon, name }) => createAt(lat, lon, name)} onphotos={placePhotos} onimport={() => openView({ name: 'import' })} oncancel={() => ((pending = []), close())} />
  {:else if trip}
    {#key trip.id}
      <TripPanel {trip} onclose={close} onback={() => openView({ name: 'list' })} onphoto={(index) => (photo = index)} />
    {/key}
  {/if}

  {#if lightboxTrip && photo !== null}
    <Lightbox trip={lightboxTrip} start={photo} onclose={() => (photo = null)} />
  {/if}

  <div class={['pointer-events-none fixed inset-x-4 z-30 flex flex-col items-center gap-2', shortLandscape ? 'top-14' : 'top-20']} aria-live="polite">
    {#each toasts.items as toast (toast.id)}
      <div class="toast pointer-events-auto flex max-w-md items-center gap-2 bg-raised py-1 pr-1 pl-4 {toast.tone === 'error' ? 'toast-error' : ''}" role={toast.tone === 'error' ? 'alert' : 'status'}>
        <p class="py-2 text-sm">{toast.text}</p>
        {#if toast.action}<button class="btn btn-film shrink-0" onclick={toast.action.run}>{toast.action.label}</button>{/if}
        <button class="icon-btn" onclick={() => toasts.dismiss(toast.id)} aria-label={t('common.close')}><X size={18} /></button>
      </div>
    {/each}
  </div>
</main>

<style>
  .app-title {
    text-shadow: var(--title-halo);
  }
  .save-pill {
    background: var(--color-backdrop);
    border: var(--border-width) solid var(--color-line);
    border-radius: var(--radius-control);
  }
  .mobile-nav {
    border-top: var(--border-width) solid var(--color-line);
  }
  .tab {
    display: flex;
    min-height: 3.75rem;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    font-size: 0.75rem;
    font-weight: 600;
  }
  .toast {
    border: var(--border-width) solid var(--color-line);
    border-radius: var(--radius-control);
    box-shadow: var(--shadow-panel);
  }
  .toast-error {
    border-color: var(--color-danger);
  }
</style>
