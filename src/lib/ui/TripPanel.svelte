<script lang="ts">
  import { Calendar, ChevronLeft, ChevronRight, FileText, ImagePlus, MapPin, Maximize2, Trash2 } from '@lucide/svelte';
  import type { Trip } from '../domain/album';
  import { monthNames, t } from '../i18n/index.svelte';
  import { album } from '../state/album.svelte';
  import Panel from './Panel.svelte';
  import PhotoImage from './PhotoImage.svelte';
  import Select from './Select.svelte';

  interface Props {
    trip: Trip;
    onclose: () => void;
    onback: () => void;
    onphoto: (index: number) => void;
  }
  let { trip, onclose, onback, onphoto }: Props = $props();

  // Mês e ano separados: input type="month" não existe no Firefox nem no Safari de desktop.
  const initial = () => trip.date.split('-');
  let month = $state(initial()[1] ?? '');
  let year = $state(initial()[0] || String(new Date().getFullYear()));
  let heroIndex = $state(0);
  let swipeStartX = $state<number | null>(null);
  // A data pode vir depois, do EXIF da primeira foto.
  $effect(() => {
    if (!trip.date) return;
    [year, month] = trip.date.split('-') as [string, string];
  });
  $effect(() => {
    if (trip.photoIds.length > 0 && heroIndex >= trip.photoIds.length) {
      heroIndex = trip.photoIds.length - 1;
    }
  });
  const working = $derived(album.processing?.tripId === trip.id ? album.processing : null);
  const heroPhotoId = $derived(trip.photoIds[Math.min(heroIndex, Math.max(0, trip.photoIds.length - 1))]);
  const monthOptions = $derived([
    { value: '', label: t('trip.noMonth') },
    ...monthNames().map((name, index) => ({
      value: String(index + 1).padStart(2, '0'),
      label: name,
    })),
  ]);

  function stepHero(delta: number) {
    const count = trip.photoIds.length;
    if (count <= 1) return;
    heroIndex = (heroIndex + delta + count) % count;
  }
  function onHeroPointerDown(event: PointerEvent) {
    if (event.isPrimary) swipeStartX = event.clientX;
  }
  function onHeroPointerUp(event: PointerEvent) {
    if (swipeStartX === null) return;
    const dx = event.clientX - swipeStartX;
    swipeStartX = null;
    if (Math.abs(dx) >= 36 && trip.photoIds.length > 1) {
      stepHero(dx < 0 ? 1 : -1);
    }
  }
  function saveDate() {
    if (!month) album.update(trip.id, { date: '' });
    else if (/^\d{4}$/.test(year)) album.update(trip.id, { date: `${year}-${month}` });
  }
  function pick(event: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(event.currentTarget.files ?? [])];
    event.currentTarget.value = '';
    void album.addPhotos(trip.id, files);
  }
  function remove() {
    if (!confirm(t('trip.deleteConfirm', { n: trip.photoIds.length }))) return;
    album.remove(trip.id);
    onback();
  }
</script>

<Panel title={trip.name || t('trip.untitled')} {onclose}>
  {#snippet lead()}
    <button class="icon-btn" onclick={onback} aria-label={t('common.back')}><ChevronLeft size={22} strokeWidth={1.75} /></button>
  {/snippet}

  {#if trip.photoIds.length && heroPhotoId}
    <!-- Visualizador principal com setas/swipe inline -->
    <div
      role="group"
      aria-label={trip.name || t('trip.untitled')}
      class="relative overflow-hidden rounded-control border border-line bg-space select-none"
      onpointerdown={onHeroPointerDown}
      onpointerup={onHeroPointerUp}
      onpointercancel={() => (swipeStartX = null)}
    >
      <button
        type="button"
        class="block aspect-[16/10] w-full cursor-pointer"
        aria-label={t('dock.fullscreen')}
        onclick={() => onphoto(heroIndex)}
      >
        <PhotoImage id={heroPhotoId} alt="{trip.name} {heroIndex + 1}" class="h-full w-full object-cover" />
      </button>

      {#if trip.photoIds.length > 1}
        <button
          type="button"
          class="absolute top-1/2 left-2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
          data-testid="trip-hero-prev"
          aria-label={t('photo.prev')}
          onclick={() => stepHero(-1)}
        >
          <ChevronLeft size={18} strokeWidth={2} />
        </button>
        <button
          type="button"
          class="absolute top-1/2 right-2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
          data-testid="trip-hero-next"
          aria-label={t('photo.next')}
          onclick={() => stepHero(1)}
        >
          <ChevronRight size={18} strokeWidth={2} />
        </button>
      {/if}

      <span class="pointer-events-none absolute bottom-2 left-2 rounded bg-black/65 px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
        {heroIndex + 1} / {trip.photoIds.length}
      </span>
      <button
        type="button"
        class="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded bg-black/60 text-white transition-colors hover:bg-black/80"
        aria-label={t('dock.fullscreen')}
        onclick={() => onphoto(heroIndex)}
      >
        <Maximize2 size={15} strokeWidth={1.75} />
      </button>
    </div>

    <ul class="mt-2.5 grid grid-cols-3 gap-2">
      {#each trip.photoIds as id, index (id)}
        <li>
          <button
            class={[
              'photo-frame block w-full p-0.5 transition-transform duration-200 hover:-translate-y-0.5',
              index === heroIndex && 'ring-2 ring-film',
            ]}
            onclick={() => {
              heroIndex = index;
              onphoto(index);
            }}
            aria-label={t('photo.open', { n: index + 1 })}
          >
            <PhotoImage {id} alt="" class="aspect-square w-full object-cover" />
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  <label class={['btn mt-4 w-full has-focus-visible:outline-2 has-focus-visible:outline-film', !trip.photoIds.length && 'btn-film']} aria-disabled={!!album.processing}>
    <ImagePlus size={18} strokeWidth={1.75} />
    <span aria-live="polite">{working ? t('trip.processing', { done: Math.min(working.done + 1, working.total), total: working.total }) : t('trip.addPhotos')}</span>
    <input class="sr-only" type="file" accept="image/*,.heic,.heif" multiple disabled={!!album.processing} onchange={pick} />
  </label>
  <p class="mt-2 text-xs leading-relaxed text-muted">{t('trip.photosNote')}</p>

  <div class="mt-6 space-y-4">
    <label class="block">
      <span class="field-label flex items-center gap-1.5"><MapPin size={13} strokeWidth={1.75} />{t('trip.name')}</span>
      <input class="field" value={trip.name} placeholder={t('trip.namePlaceholder')} maxlength="120" oninput={(event) => album.update(trip.id, { name: event.currentTarget.value })} />
    </label>
    <div class="grid grid-cols-[1fr_7rem] gap-3">
      <Select label={t('trip.month')} bind:value={month} options={monthOptions} onchange={saveDate} testid="select-month" />
      <label class="block">
        <span class="field-label flex items-center gap-1.5"><Calendar size={13} strokeWidth={1.75} />{t('trip.year')}</span>
        <input class="field" inputmode="numeric" maxlength="4" bind:value={year} oninput={saveDate} disabled={!month} />
      </label>
    </div>
    <label class="block">
      <span class="field-label flex items-center gap-1.5"><FileText size={13} strokeWidth={1.75} />{t('trip.notes')}</span>
      <textarea class="field min-h-28 py-2.5" value={trip.notes} oninput={(event) => album.update(trip.id, { notes: event.currentTarget.value })}></textarea>
    </label>
  </div>

  <button class="btn btn-danger mt-6 -ml-4" onclick={remove}><Trash2 size={18} strokeWidth={1.75} />{t('trip.delete')}</button>
</Panel>
