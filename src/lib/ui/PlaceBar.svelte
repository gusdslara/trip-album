<script lang="ts">
  import { Cloud, Images, Search, X } from '@lucide/svelte';
  import { searchPlaces, type Place } from '../geo';
  import { i18n, t } from '../i18n/index.svelte';

  interface Props {
    pending: number;
    onplace: (place: Place) => void;
    onphotos: (files: File[]) => void;
    onimport: () => void;
    oncancel: () => void;
  }
  let { pending, onplace, onphotos, onimport, oncancel }: Props = $props();
  let text = $state('');
  let places = $state.raw<Place[] | null>(null);
  let message = $state('');
  let searching = $state(false);

  async function search(event: SubmitEvent) {
    event.preventDefault();
    if (!text.trim() || searching) return;
    searching = true;
    message = '';
    places = null;
    try {
      places = await searchPlaces(text.trim(), i18n.lang);
      if (!places.length) message = t('place.none');
    } catch {
      message = t('place.offline');
    } finally {
      searching = false;
    }
  }
</script>

<section class="place surface-card fixed z-20 p-4" aria-label={t('nav.add')}>
  <div class="-mt-1 flex items-center gap-2">
    <p class="min-w-0 flex-1 text-[0.9375rem] font-semibold">{pending ? t('place.pending', { n: pending }) : t('place.hint')}</p>
    <button class="icon-btn -mr-2" onclick={oncancel} aria-label={t('common.cancel')}><X size={20} /></button>
  </div>
  <form class="mt-2 flex gap-2" onsubmit={search} role="search">
    <input class="field min-w-0 flex-1" type="search" bind:value={text} placeholder={t('place.search')} aria-label={t('place.search')} enterkeyhint="search" />
    <button class="btn shrink-0 px-3" aria-label={t('place.go')} disabled={searching}><Search size={20} /></button>
  </form>
  <div aria-live="polite">
    {#if message}<p class="mt-2 text-sm text-muted">{message}</p>{/if}
    {#if places?.length}
      <ul class="mt-2 max-h-48 overflow-y-auto">
        {#each places as place (`${place.lat},${place.lon}`)}
          <li><button class="min-h-11 w-full rounded-control px-3 text-left text-sm transition-colors hover:bg-raised" onclick={() => onplace(place)}>{place.name}</button></li>
        {/each}
      </ul>
      <p class="mt-1 px-3 text-xs text-muted">© OpenStreetMap contributors</p>
    {/if}
  </div>
  {#if !pending}
    <div class="mt-2.5 grid gap-2">
      <label class="btn w-full has-focus-visible:outline-2 has-focus-visible:outline-film">
        <Images size={18} />{t('place.photos')}
        <input
          class="sr-only"
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          onchange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = '';
            if (files.length) onphotos(files);
          }}
        />
      </label>
      <button type="button" class="btn w-full text-sm" onclick={onimport}>
        <Cloud size={17} />{t('nav.import')}
      </button>
    </div>
  {/if}
</section>

<style>
  .place {
    inset: auto max(0.75rem, env(safe-area-inset-right)) calc(0.75rem + env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left));
    max-height: calc(100dvh - 5rem);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  @media (min-width: 768px) {
    .place {
      inset: auto auto 1.5rem 50%;
      width: 26rem;
      translate: -50% 0;
    }
  }
  @media (orientation: landscape) and (max-height: 540px) {
    .place {
      max-height: calc(100dvh - 4.75rem);
      padding: 0.875rem;
    }
  }
</style>
