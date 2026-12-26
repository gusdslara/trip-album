<script lang="ts">
  import { ChevronLeft, ImagePlus, Trash2 } from '@lucide/svelte';
  import type { Trip } from '../domain/album';
  import { monthNames, t } from '../i18n/index.svelte';
  import { album } from '../state/album.svelte';
  import Panel from './Panel.svelte';
  import PhotoImage from './PhotoImage.svelte';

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
  // A data pode vir depois, do EXIF da primeira foto.
  $effect(() => {
    if (!trip.date) return;
    [year, month] = trip.date.split('-') as [string, string];
  });
  const working = $derived(album.processing?.tripId === trip.id ? album.processing : null);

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
    <button class="icon-btn" onclick={onback} aria-label={t('common.back')}><ChevronLeft size={22} /></button>
  {/snippet}

  {#if trip.photoIds.length}
    <ul class="grid grid-cols-3 gap-2.5">
      {#each trip.photoIds as id, index (id)}
        <li>
          <button
            class="photo-frame block w-full p-1 transition-transform duration-200 hover:-translate-y-0.5"
            onclick={() => onphoto(index)}
            aria-label={t('photo.open', { n: index + 1 })}
          >
            <PhotoImage {id} alt="" class="aspect-square w-full object-cover" />
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  <label class={['btn mt-4 w-full has-focus-visible:outline-2 has-focus-visible:outline-film', !trip.photoIds.length && 'btn-film']} aria-disabled={!!album.processing}>
    <ImagePlus size={18} />
    <span aria-live="polite">{working ? t('trip.processing', { done: Math.min(working.done + 1, working.total), total: working.total }) : t('trip.addPhotos')}</span>
    <input class="sr-only" type="file" accept="image/*,.heic,.heif" multiple disabled={!!album.processing} onchange={pick} />
  </label>
  <p class="mt-2 text-xs leading-relaxed text-muted">{t('trip.photosNote')}</p>

  <div class="mt-6 space-y-4">
    <label class="block">
      <span class="field-label">{t('trip.name')}</span>
      <input class="field" value={trip.name} placeholder={t('trip.namePlaceholder')} maxlength="120" oninput={(event) => album.update(trip.id, { name: event.currentTarget.value })} />
    </label>
    <div class="grid grid-cols-[1fr_7rem] gap-3">
      <label class="block">
        <span class="field-label">{t('trip.month')}</span>
        <select class="field" bind:value={month} onchange={saveDate}>
          <option value="">{t('trip.noMonth')}</option>
          {#each monthNames() as name, index (index)}
            <option value={String(index + 1).padStart(2, '0')}>{name}</option>
          {/each}
        </select>
      </label>
      <label class="block">
        <span class="field-label">{t('trip.year')}</span>
        <input class="field" inputmode="numeric" maxlength="4" bind:value={year} oninput={saveDate} disabled={!month} />
      </label>
    </div>
    <label class="block">
      <span class="field-label">{t('trip.notes')}</span>
      <textarea class="field min-h-28 py-2.5" value={trip.notes} oninput={(event) => album.update(trip.id, { notes: event.currentTarget.value })}></textarea>
    </label>
  </div>

  <button class="btn btn-danger mt-6 -ml-4" onclick={remove}><Trash2 size={18} />{t('trip.delete')}</button>
</Panel>
