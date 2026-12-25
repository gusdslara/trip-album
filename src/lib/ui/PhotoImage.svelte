<script lang="ts">
  import { album } from '../state/album.svelte';

  interface Props {
    id: string;
    alt: string;
    full?: boolean;
    class?: string;
  }
  let { id, alt, full = false, class: className = '' }: Props = $props();
  let url = $state('');

  $effect(() => {
    let current = '';
    let cancelled = false;
    void album.getPhoto(id).then((photo) => {
      if (!photo || cancelled) return;
      current = URL.createObjectURL(full ? photo.image : photo.thumb);
      url = current;
    });
    return () => {
      cancelled = true;
      url = '';
      if (current) URL.revokeObjectURL(current);
    };
  });
</script>

{#if url}
  <img src={url} {alt} class={className} draggable="false" />
{:else}
  <span class="{className} block bg-raised" role="img" aria-label={alt}></span>
{/if}
