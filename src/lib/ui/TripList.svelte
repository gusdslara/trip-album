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
    <ul class="-mx-2 space-y-1">
      {#each album.sorted as trip (trip.id)}
        <li>
          <button class="flex w-full items-center gap-4 rounded-control p-2 text-left transition-colors hover:bg-raised" onclick={() => onopen(trip.id)}>
            {#if trip.photoIds[0]}
              <PhotoImage id={trip.photoIds[0]} alt="" class="size-16 shrink-0 border-3 border-print object-cover" />
            {:else}
              <span class="flex size-16 shrink-0 items-center justify-center border border-line text-muted"><MapPin size={20} /></span>
            {/if}
            <span class="min-w-0">
              <span class="block truncate font-semibold">{trip.name || t('trip.untitled')}</span>
              <span class="block truncate text-sm text-muted">{[formatMonth(trip.date), t('trip.count', { n: trip.photoIds.length })].filter(Boolean).join(', ')}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="text-lg font-semibold">{t('empty.title')}</p>
    <p class="mt-1 text-muted">{t('empty.body')}</p>
    <button class="btn btn-film mt-5" onclick={onadd}><Plus size={20} />{t('nav.add')}</button>
  {/if}
</Panel>
