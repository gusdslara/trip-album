<script lang="ts">
  import { MapPin, Plus } from '@lucide/svelte';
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
</script>

<Panel title={t('nav.trips')} {onclose}>
  {#if album.sorted.length}
    <ul class="-mx-2 space-y-1.5">
      {#each album.sorted as trip (trip.id)}
        <li>
          <button class="flex w-full items-center gap-3.5 rounded-control p-2 text-left transition-colors hover:bg-raised" onclick={() => onopen(trip.id)}>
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
