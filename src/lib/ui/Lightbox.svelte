<script lang="ts">
  import { ChevronLeft, ChevronRight, Trash2, X } from '@lucide/svelte';
  import type { Trip } from '../domain/album';
  import { formatMonth, t } from '../i18n/index.svelte';
  import { album } from '../state/album.svelte';
  import PhotoImage from './PhotoImage.svelte';

  interface Props {
    trip: Trip;
    start: number;
    onclose: () => void;
  }
  let { trip, start, onclose }: Props = $props();
  // svelte-ignore state_referenced_locally
  let index = $state(start);
  let track: HTMLElement;

  function open(dialog: HTMLDialogElement) {
    dialog.showModal();
    track.scrollLeft = start * track.clientWidth;
  }
  function goTo(target: number) {
    const clamped = Math.max(0, Math.min(trip.photoIds.length - 1, target));
    track.scrollTo({
      left: clamped * track.clientWidth,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  function go(step: number) {
    goTo(index + step);
  }
  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') go(-1);
    else if (event.key === 'ArrowRight') go(1);
    else return;
    event.preventDefault();
  }
  function remove() {
    const id = trip.photoIds[index];
    if (!id || !confirm(t('photo.deleteConfirm'))) return;
    const last = trip.photoIds.length === 1;
    album.removePhoto(trip.id, id);
    if (last) onclose();
    else index = Math.min(index, trip.photoIds.length - 1);
  }
</script>

<dialog {@attach open} {onclose} {onkeydown} aria-label={trip.name || t('trip.untitled')} class="lightbox m-0 h-dvh max-h-none w-screen max-w-none">
  <!-- Rolagem com encaixe: deslizar com o dedo é nativo do navegador. -->
  <div
    bind:this={track}
    class="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
    onscroll={() => (index = Math.max(0, Math.min(trip.photoIds.length - 1, Math.round(track.scrollLeft / track.clientWidth))))}
  >
    {#each trip.photoIds as id, position (id)}
      <div class="lightbox-slide flex h-full w-full shrink-0 snap-center items-center justify-center px-2 pt-16 pb-20 md:px-20">
        {#if Math.abs(position - index) <= 1}
          <PhotoImage {id} full alt="{trip.name} {position + 1}" class="max-h-full max-w-full object-contain" />
        {/if}
      </div>
    {/each}
  </div>
  <div class="absolute inset-x-0 top-0 flex items-center gap-1 p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
    <div class="min-w-0 flex-1 px-3">
      <p class="truncate text-sm font-semibold">{trip.name || t('trip.untitled')}</p>
      <p class="text-xs opacity-75 tabular-nums" aria-live="polite">
        {index + 1} / {trip.photoIds.length}{#if trip.date} · {formatMonth(trip.date)}{/if}
      </p>
    </div>
    <button class="lightbox-btn" onclick={remove} aria-label={t('photo.delete')}><Trash2 size={20} strokeWidth={1.75} /></button>
    <button class="lightbox-btn" onclick={onclose} aria-label={t('common.close')}><X size={22} strokeWidth={1.75} /></button>
  </div>
  {#if trip.photoIds.length > 1}
    <button class="lightbox-btn lightbox-arrow absolute top-1/2 left-2 -translate-y-1/2 md:left-3" onclick={() => go(-1)} disabled={index === 0} aria-label={t('photo.prev')}><ChevronLeft size={26} strokeWidth={1.75} /></button>
    <button class="lightbox-btn lightbox-arrow absolute top-1/2 right-2 -translate-y-1/2 md:right-3" onclick={() => go(1)} disabled={index >= trip.photoIds.length - 1} aria-label={t('photo.next')}><ChevronRight size={26} strokeWidth={1.75} /></button>

    <div class="lightbox-strip absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex justify-center px-3">
      <div class="flex max-w-full gap-1.5 overflow-x-auto rounded-lg bg-black/55 p-1.5 [scrollbar-width:none]">
        {#each trip.photoIds as id, position (id)}
          <button
            type="button"
            class={['size-11 shrink-0 overflow-hidden rounded border-2 transition-opacity', position === index ? 'border-white opacity-100' : 'border-transparent opacity-55 hover:opacity-85']}
            aria-label={t('photo.open', { n: position + 1 })}
            onclick={() => goTo(position)}
          >
            <PhotoImage {id} alt="" class="h-full w-full object-cover" />
          </button>
        {/each}
      </div>
    </div>
  {/if}
</dialog>

<style>
  /* Galeria neutra escura: preserva a fidelidade cromática das fotografias em todos os 4 temas. */
  .lightbox {
    background: oklch(0.11 0.005 250);
    color: oklch(0.96 0.005 90);
  }
  .lightbox-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    flex-shrink: 0;
    border-radius: var(--radius-control);
    color: oklch(0.96 0.005 90);
    transition: background-color 150ms;
  }
  .lightbox-arrow {
    background: oklch(0 0 0 / 0.35);
  }
  .lightbox-btn:hover:not(:disabled) {
    background: oklch(1 0 0 / 0.14);
  }
  .lightbox-btn:active:not(:disabled) {
    background: oklch(1 0 0 / 0.22);
  }
  .lightbox-btn:disabled {
    opacity: 0.25;
  }
  @media (orientation: landscape) and (max-height: 540px) {
    .lightbox-slide {
      padding-top: 3rem;
      padding-bottom: 4.5rem;
    }
  }
</style>
