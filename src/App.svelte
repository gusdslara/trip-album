<script lang="ts">
  import { Check, CloudUpload, Images, LoaderCircle, Plus, X } from '@lucide/svelte';
  import { registerSW } from 'virtual:pwa-register';
  import type { Globe } from './lib/globe/globe';
  import { i18n, t } from './lib/i18n/index.svelte';
  import { album } from './lib/state/album.svelte';
  import { backup } from './lib/state/backup.svelte';
  import { toasts } from './lib/state/toasts.svelte';
  import BackupPanel from './lib/ui/BackupPanel.svelte';
  import GlobeView from './lib/ui/GlobeView.svelte';
  import Lightbox from './lib/ui/Lightbox.svelte';
  import PlaceBar from './lib/ui/PlaceBar.svelte';
  import TripList from './lib/ui/TripList.svelte';
  import TripPanel from './lib/ui/TripPanel.svelte';

  type View = { name: 'globe' | 'list' | 'backup' | 'placing' } | { name: 'trip'; id: string };
  let view = $state.raw<View>({ name: 'globe' });
  let photo = $state<number | null>(null);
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

  const close = () => (view = { name: 'globe' });
  const openTrip = (id: string) => (view = { name: 'trip', id });

  function startPlacing(files: File[] = []) {
    pending = files;
    view = { name: 'placing' };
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
    if (event.key === 'Escape' && photo === null) close();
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

  <header class="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-4 bg-linear-to-b from-space/90 to-transparent p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10 md:p-6 md:pb-12">
    <div>
      <h1 class="text-3xl leading-none md:text-4xl">{t('app.title')}</h1>
      {#if album.trips.length}
        <p class="mt-1.5 flex items-center gap-1.5 text-sm text-print" role="status">
          {#if album.saving}<LoaderCircle size={14} class="animate-spin" />{t('save.saving')}{:else}<Check size={14} />{t('save.saved')}{/if}
        </p>
      {/if}
    </div>
    <nav class={['pointer-events-auto hidden gap-2', !panelOpen && 'md:flex']}>
      <button class="btn" onclick={() => (view = { name: 'list' })}><Images size={20} />{t('nav.trips')}</button>
      <button class="btn" onclick={() => (view = { name: 'backup' })}><CloudUpload size={20} />{t('backup.drive')}</button>
      <button class="btn btn-film" onclick={() => startPlacing()}><Plus size={20} />{t('nav.add')}</button>
    </nav>
  </header>

  {#if album.status === 'failed'}
    <p class="fixed inset-x-4 bottom-28 z-10 mx-auto max-w-md rounded-control border border-danger bg-panel p-4" role="alert">{t('load.failed')}</p>
  {:else if album.status === 'ready' && view.name === 'globe' && (!album.trips.length || seeding)}
    <section class="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 rounded-xl border border-line bg-panel p-5 md:right-auto md:bottom-6 md:left-6 md:max-w-sm">
      <h2 class="text-3xl md:text-4xl">{t('empty.title')}</h2>
      <p class="mt-1 text-print">{t('empty.body')}</p>
      <button class="btn mt-4" onclick={samples} disabled={seeding}>{#if seeding}<LoaderCircle size={18} class="animate-spin" />{/if}{t('empty.samples')}</button>
    </section>
  {/if}

  {#if view.name === 'globe'}
    <nav class="fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden">
      <button class="tab" onclick={() => (view = { name: 'list' })}><Images size={22} />{t('nav.trips')}</button>
      <button class="tab text-film" onclick={() => startPlacing()}><Plus size={22} />{t('nav.addShort')}</button>
      <button class="tab" onclick={() => (view = { name: 'backup' })}><CloudUpload size={22} />{t('nav.backup')}</button>
    </nav>
  {:else if view.name === 'list'}
    <TripList onclose={close} onopen={openTrip} onadd={() => startPlacing()} />
  {:else if view.name === 'backup'}
    <BackupPanel onclose={close} backend={globe?.backend ?? ''} />
  {:else if view.name === 'placing'}
    <PlaceBar pending={pending.length} onplace={({ lat, lon, name }) => createAt(lat, lon, name)} onphotos={placePhotos} oncancel={() => ((pending = []), close())} />
  {:else if trip}
    {#key trip.id}
      <TripPanel {trip} onclose={close} onback={() => (view = { name: 'list' })} onphoto={(index) => (photo = index)} />
    {/key}
  {/if}

  {#if trip && photo !== null}
    <Lightbox {trip} start={photo} onclose={() => (photo = null)} />
  {/if}

  <div class="pointer-events-none fixed inset-x-4 top-20 z-30 flex flex-col items-center gap-2" aria-live="polite">
    {#each toasts.items as toast (toast.id)}
      <div class="pointer-events-auto flex max-w-md items-center gap-2 rounded-control border bg-raised py-1 pr-1 pl-4 shadow-lg {toast.tone === 'error' ? 'border-danger' : 'border-line'}" role={toast.tone === 'error' ? 'alert' : 'status'}>
        <p class="py-2">{toast.text}</p>
        {#if toast.action}<button class="btn btn-film shrink-0" onclick={toast.action.run}>{toast.action.label}</button>{/if}
        <button class="icon-btn" onclick={() => toasts.dismiss(toast.id)} aria-label={t('common.close')}><X size={18} /></button>
      </div>
    {/each}
  </div>
</main>

<style>
  .tab {
    display: flex;
    min-height: 3.75rem;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    font-size: 0.8125rem;
    font-weight: 600;
  }
</style>
