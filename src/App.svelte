<script lang="ts">
  import { Check, CloudUpload, Images, LoaderCircle, Plus, SwatchBook, X } from '@lucide/svelte';
  import { registerSW } from 'virtual:pwa-register';
  import type { Globe } from './lib/globe/globe';
  import { i18n, t } from './lib/i18n/index.svelte';
  import { album } from './lib/state/album.svelte';
  import { backup } from './lib/state/backup.svelte';
  import { THEME_META, style } from './lib/state/style.svelte';
  import { toasts } from './lib/state/toasts.svelte';
  import BackupPanel from './lib/ui/BackupPanel.svelte';
  import GlobeView from './lib/ui/GlobeView.svelte';
  import Lightbox from './lib/ui/Lightbox.svelte';
  import PlaceBar from './lib/ui/PlaceBar.svelte';
  import StylePicker from './lib/ui/StylePicker.svelte';
  import TripList from './lib/ui/TripList.svelte';
  import TripPanel from './lib/ui/TripPanel.svelte';

  type View = { name: 'globe' | 'list' | 'backup' | 'placing' } | { name: 'trip'; id: string };
  let view = $state.raw<View>({ name: 'globe' });
  let photo = $state<number | null>(null);
  let pickerOpen = $state(false);
  let pending = $state.raw<File[]>([]);
  let globe = $state.raw<Globe | null>(null);
  let width = $state(innerWidth);
  let height = $state(innerHeight);
  let seeding = $state(false);

  const trip = $derived(view.name === 'trip' ? album.find(view.id) : undefined);
  const wide = $derived(width >= 768);
  const panelOpen = $derived(view.name === 'list' || view.name === 'backup' || trip !== undefined);
  const inset = $derived({ right: panelOpen && wide ? 400 : 0, bottom: panelOpen && !wide ? height * 0.62 - 56 : 0 });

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
    view = { name: 'globe' };
  };
  const openView = (next: View) => {
    pickerOpen = false;
    view = next;
  };
  const openTrip = (id: string) => openView({ name: 'trip', id });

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
    const gps = await album.locate(files);
    pending = files;
    if (gps) return createAt(gps.lat, gps.lon);
    startPlacing(files);
    toasts.show(t('place.noGps'));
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
    if (zip) void backup.fromFile(zip);
    else if (images.length && trip) void album.addPhotos(trip.id, images);
    else if (images.length) void placePhotos(images);
  }
  function onkeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    if (pickerOpen) {
      pickerOpen = false;
      return;
    }
    if (photo === null) close();
  }
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} {onkeydown} ondragover={(event) => event.preventDefault()} ondrop={drop} />

<main>
  <GlobeView
    bind:globe
    {inset}
    selected={trip?.id ?? null}
    ontrip={openTrip}
    onground={({ lat, lon }) => view.name === 'placing' && createAt(lat, lon)}
    onadd={(lat, lon) => createAt(lat, lon)}
  />

  <header class="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-4 p-4 pt-[max(1rem,env(safe-area-inset-top))] md:p-6">
    <div class="min-w-0">
      <h1 class="app-title text-2xl leading-none md:text-[1.75rem]">{t('app.title')}</h1>
      {#if album.trips.length}
        <p class="save-pill mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-print" role="status">
          {#if album.saving}<LoaderCircle size={13} class="animate-spin" />{t('save.saving')}{:else}<Check size={13} />{t('save.saved')}{/if}
        </p>
      {/if}
    </div>

    {#if !panelOpen}
      <div class="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          class={['btn px-3', pickerOpen && 'btn-film']}
          data-testid="style-picker-trigger"
          aria-expanded={pickerOpen}
          aria-label={t('style.button')}
          onclick={() => (pickerOpen = !pickerOpen)}
        >
          <SwatchBook size={18} />
          <span class="hidden lg:inline">{t('style.button')}</span>
        </button>

        <nav class="hidden items-center gap-2 md:flex">
          <button class="btn" onclick={() => openView({ name: 'list' })}><Images size={18} />{t('nav.trips')}</button>
          <button class="btn" onclick={() => openView({ name: 'backup' })}><CloudUpload size={18} />{t('backup.drive')}</button>
          <button class="btn btn-film" onclick={() => startPlacing()}><Plus size={18} />{t('nav.add')}</button>
        </nav>
      </div>
    {/if}
  </header>

  {#if pickerOpen && !panelOpen}
    <StylePicker onclose={() => (pickerOpen = false)} />
  {/if}

  {#if album.status === 'failed'}
    <p class="surface-card fixed inset-x-4 bottom-28 z-10 mx-auto max-w-md border-danger p-4 text-sm" role="alert">{t('load.failed')}</p>
  {:else if album.status === 'ready' && view.name === 'globe' && (!album.trips.length || seeding)}
    <section class="surface-card fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 p-5 md:right-auto md:bottom-6 md:left-6 md:max-w-sm">
      <h2 class="text-xl leading-tight md:text-2xl">{t('empty.title')}</h2>
      <p class="mt-1.5 text-sm leading-relaxed text-muted">{t('empty.body')}</p>
      <button class="btn mt-4" onclick={samples} disabled={seeding}>{#if seeding}<LoaderCircle size={18} class="animate-spin" />{/if}{t('empty.samples')}</button>
    </section>
  {/if}

  {#if view.name === 'globe'}
    <nav class="mobile-nav fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 bg-panel pb-[env(safe-area-inset-bottom)] md:hidden">
      <button class="tab" onclick={() => openView({ name: 'list' })}><Images size={20} />{t('nav.trips')}</button>
      <button class="tab text-film" onclick={() => startPlacing()}><Plus size={20} />{t('nav.addShort')}</button>
      <button class="tab" onclick={() => openView({ name: 'backup' })}><CloudUpload size={20} />{t('nav.backup')}</button>
    </nav>
  {:else if view.name === 'list'}
    <TripList onclose={close} onopen={openTrip} onadd={() => startPlacing()} />
  {:else if view.name === 'backup'}
    <BackupPanel onclose={close} backend={globe?.backend ?? ''} />
  {:else if view.name === 'placing'}
    <PlaceBar pending={pending.length} onplace={({ lat, lon, name }) => createAt(lat, lon, name)} onphotos={placePhotos} oncancel={() => ((pending = []), close())} />
  {:else if trip}
    {#key trip.id}
      <TripPanel {trip} onclose={close} onback={() => openView({ name: 'list' })} onphoto={(index) => (photo = index)} />
    {/key}
  {/if}

  {#if trip && photo !== null}
    <Lightbox {trip} start={photo} onclose={() => (photo = null)} />
  {/if}

  <div class="pointer-events-none fixed inset-x-4 top-20 z-30 flex flex-col items-center gap-2" aria-live="polite">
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
