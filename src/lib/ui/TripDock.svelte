<script lang="ts">
  import {
    Calendar,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ImagePlus,
    Images,
    MapPin,
    Maximize2,
    Pencil,
  } from '@lucide/svelte';
  import type { Trip } from '../domain/album';
  import { findCountryAt } from '../geo/countries';
  import { formatMonth, t } from '../i18n/index.svelte';
  import PhotoImage from './PhotoImage.svelte';

  interface Props {
    trips: Trip[];
    focusedId: string | null;
    shortLandscape: boolean;
    onfocus: (id: string) => void;
    onopenLightbox: (trip: Trip, photoIndex: number) => void;
    onedit: (id: string) => void;
    onaddPhotos: (tripId: string, files: File[]) => void;
  }
  let { trips, focusedId, shortLandscape, onfocus, onopenLightbox, onedit, onaddPhotos }: Props = $props();

  let collapsed = $state(false);
  let photoIndex = $state(0);
  let swipeStartX = $state<number | null>(null);

  const tripIdx = $derived.by(() => {
    const idx = trips.findIndex((item) => item.id === focusedId);
    return idx >= 0 ? idx : 0;
  });
  const trip = $derived(trips[tripIdx]!);
  const country = $derived(findCountryAt(trip.lat, trip.lon));
  const photoCount = $derived(trip.photoIds.length);
  const currentPhotoId = $derived(trip.photoIds[Math.min(photoIndex, Math.max(0, photoCount - 1))]);

  // Reinicia o índice de foto ao trocar de viagem ou quando fotos são removidas.
  $effect(() => {
    void trip.id;
    photoIndex = 0;
  });
  $effect(() => {
    if (photoCount > 0 && photoIndex >= photoCount) photoIndex = photoCount - 1;
  });

  function stepPhoto(delta: number) {
    if (photoCount <= 1) return;
    photoIndex = (photoIndex + delta + photoCount) % photoCount;
  }
  function stepTrip(delta: number) {
    if (trips.length <= 1) return;
    const next = trips[(tripIdx + delta + trips.length) % trips.length]!;
    onfocus(next.id);
  }
  function onPointerDown(event: PointerEvent) {
    if (event.isPrimary) swipeStartX = event.clientX;
  }
  function onPointerUp(event: PointerEvent) {
    if (swipeStartX === null) return;
    const dx = event.clientX - swipeStartX;
    swipeStartX = null;
    if (Math.abs(dx) >= 36 && photoCount > 1) {
      stepPhoto(dx < 0 ? 1 : -1);
    }
  }
  function pickFiles(event: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(event.currentTarget.files ?? [])];
    event.currentTarget.value = '';
    if (files.length) onaddPhotos(trip.id, files);
  }
</script>

{#if collapsed}
  <button
    type="button"
    class={[
      'dock-pill surface-card fixed z-10 inline-flex min-h-11 items-center gap-2 px-3.5 text-sm font-medium text-print transition-colors hover:bg-raised',
      shortLandscape
        ? 'bottom-3 left-[max(0.75rem,env(safe-area-inset-left))]'
        : 'bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-3 md:bottom-6 md:left-6',
    ]}
    data-testid="trip-dock-expand"
    onclick={() => (collapsed = false)}
  >
    <Images size={17} strokeWidth={1.75} class="text-film" />
    <span>{t('dock.explore', { n: trips.length })}</span>
  </button>
{:else}
  <section
    class={[
      'trip-dock surface-card fixed z-10 flex flex-col overflow-hidden',
      shortLandscape
        ? 'bottom-3 left-[max(0.75rem,env(safe-area-inset-left))] w-[min(22.5rem,calc(100vw-5.75rem))]'
        : 'inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:right-auto md:bottom-6 md:left-6 md:w-[21.5rem]',
    ]}
    data-testid="trip-dock"
    aria-label={t('dock.label')}
  >
    <div class={['flex', shortLandscape ? 'flex-row' : 'flex-col']}>
      <!-- Visualizador inline de fotos (clique abre Lightbox, setas ou swipe folheiam) -->
      <div
        role="group"
        aria-label={t('dock.label')}
        class={['photo-stage relative bg-space select-none', shortLandscape ? 'w-28 shrink-0' : 'aspect-[16/9] w-full max-h-36 md:max-h-48']}
        onpointerdown={onPointerDown}
        onpointerup={onPointerUp}
        onpointercancel={() => (swipeStartX = null)}
      >
        {#if currentPhotoId}
          <button
            type="button"
            class="block h-full w-full cursor-pointer"
            data-testid="dock-open-lightbox"
            aria-label={t('photo.open', { n: photoIndex + 1 })}
            onclick={() => onopenLightbox(trip, photoIndex)}
          >
            <PhotoImage id={currentPhotoId} alt="{trip.name} {photoIndex + 1}" class="h-full w-full object-cover" />
          </button>

          {#if photoCount > 1}
            <button
              type="button"
              class="stage-nav left-1.5"
              data-testid="dock-prev-photo"
              aria-label={t('photo.prev')}
              onclick={() => stepPhoto(-1)}
            >
              <ChevronLeft size={16} strokeWidth={2} />
            </button>
            <button
              type="button"
              class="stage-nav right-1.5"
              data-testid="dock-next-photo"
              aria-label={t('photo.next')}
              onclick={() => stepPhoto(1)}
            >
              <ChevronRight size={16} strokeWidth={2} />
            </button>
          {/if}

          <span class="stage-counter" aria-live="polite">{photoIndex + 1} / {photoCount}</span>

          <button
            type="button"
            class="stage-expand"
            aria-label={t('dock.fullscreen')}
            onclick={() => onopenLightbox(trip, photoIndex)}
          >
            <Maximize2 size={14} strokeWidth={1.75} />
          </button>

          {#if photoCount > 1 && !shortLandscape}
            <div class="stage-dots" aria-hidden="true">
              {#each trip.photoIds.slice(0, 7) as id, idx (id)}
                <span class={['dot', idx === photoIndex && 'active']}></span>
              {/each}
            </div>
          {/if}
        {:else}
          <label class="flex h-full min-h-24 w-full cursor-pointer flex-col items-center justify-center gap-1.5 px-3 text-center text-xs text-muted transition-colors hover:bg-raised hover:text-print">
            <ImagePlus size={20} strokeWidth={1.75} />
            <span>{t('trip.addPhotos')}</span>
            <input class="sr-only" type="file" accept="image/*,.heic,.heif" multiple onchange={pickFiles} />
          </label>
        {/if}
      </div>

      <!-- Meta da viagem + ações 1-clique + troca de viagem -->
      <div class="flex min-w-0 flex-1 flex-col justify-between gap-2 p-2.5 md:p-3">
        <div class="flex items-start gap-1.5">
          <div class="min-w-0 flex-1">
            <p class="flex items-center gap-1.5 truncate text-sm font-semibold text-print">
              {#if country?.flag}<span class="shrink-0 text-xs" aria-hidden="true">{country.flag}</span>{/if}
              <span class="truncate">{trip.name || t('trip.untitled')}</span>
            </p>
            <p class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
              {#if trip.date}
                <span class="inline-flex items-center gap-1"><Calendar size={12} strokeWidth={1.75} />{formatMonth(trip.date)}</span>
              {:else}
                <span class="inline-flex items-center gap-1"><MapPin size={12} strokeWidth={1.75} />{t('trip.noMonth')}</span>
              {/if}
              {#if !shortLandscape}
                <span class="inline-flex items-center gap-1"><Images size={12} strokeWidth={1.75} />{t('trip.count', { n: photoCount })}</span>
              {/if}
            </p>
          </div>
          <button
            type="button"
            class="icon-btn -mt-1 -mr-1 size-9"
            aria-label={t('dock.collapse')}
            onclick={() => (collapsed = true)}
          >
            <ChevronDown size={17} strokeWidth={1.75} />
          </button>
        </div>

        <div class="flex items-center justify-between gap-1 border-t border-line pt-2">
          <div class="flex items-center gap-0.5">
            {#if trips.length > 1}
              <button
                type="button"
                class={['icon-btn border border-line bg-space', shortLandscape ? 'size-8' : 'size-9']}
                data-testid="dock-prev-trip"
                aria-label={t('dock.prevTrip')}
                onclick={() => stepTrip(-1)}
              >
                <ChevronLeft size={16} strokeWidth={1.75} />
              </button>
              <span class="min-w-8 text-center text-xs font-medium text-muted tabular-nums">{tripIdx + 1}/{trips.length}</span>
              <button
                type="button"
                class={['icon-btn border border-line bg-space', shortLandscape ? 'size-8' : 'size-9']}
                data-testid="dock-next-trip"
                aria-label={t('dock.nextTrip')}
                onclick={() => stepTrip(1)}
              >
                <ChevronRight size={16} strokeWidth={1.75} />
              </button>
            {/if}
          </div>

          <div class="flex shrink-0 items-center gap-1">
            <label
              class={['icon-btn cursor-pointer border border-line bg-space has-focus-visible:outline-2 has-focus-visible:outline-film', shortLandscape ? 'size-8' : 'size-9']}
              aria-label={t('trip.addPhotos')}
              title={t('trip.addPhotos')}
            >
              <ImagePlus size={16} strokeWidth={1.75} />
              <input class="sr-only" type="file" accept="image/*,.heic,.heif" multiple onchange={pickFiles} />
            </label>
            <button
              type="button"
              class={['icon-btn border border-line bg-space', shortLandscape ? 'size-8' : 'size-9']}
              data-testid="dock-edit"
              aria-label={t('dock.edit')}
              title={t('dock.edit')}
              onclick={() => onedit(trip.id)}
            >
              <Pencil size={15} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
{/if}

<style>
  .trip-dock {
    max-width: 100%;
  }
  .stage-nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 9999px;
    background: oklch(0.1 0.01 250 / 0.62);
    color: oklch(0.97 0.005 90);
    transition: background-color 150ms;
  }
  .stage-nav:hover {
    background: oklch(0.1 0.01 250 / 0.85);
  }
  .stage-counter {
    position: absolute;
    bottom: 0.4rem;
    left: 0.45rem;
    padding: 0.1rem 0.42rem;
    border-radius: 0.25rem;
    font-size: 0.6875rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    background: oklch(0.1 0.01 250 / 0.68);
    color: oklch(0.97 0.005 90);
    pointer-events: none;
  }
  .stage-expand {
    position: absolute;
    top: 0.4rem;
    right: 0.4rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.85rem;
    height: 1.85rem;
    border-radius: 0.35rem;
    background: oklch(0.1 0.01 250 / 0.62);
    color: oklch(0.97 0.005 90);
    transition: background-color 150ms;
  }
  .stage-expand:hover {
    background: oklch(0.1 0.01 250 / 0.85);
  }
  .stage-dots {
    position: absolute;
    right: 0.5rem;
    bottom: 0.55rem;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    pointer-events: none;
  }
  .dot {
    width: 0.32rem;
    height: 0.32rem;
    border-radius: 9999px;
    background: oklch(1 0 0 / 0.45);
  }
  .dot.active {
    width: 0.7rem;
    background: oklch(1 0 0 / 0.95);
  }
</style>
