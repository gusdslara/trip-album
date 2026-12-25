<script lang="ts">
  import { X } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { t } from '../i18n/index.svelte';

  interface Props {
    title: string;
    onclose: () => void;
    lead?: Snippet;
    children: Snippet;
  }
  let { title, onclose, lead, children }: Props = $props();
</script>

<aside class="panel" aria-label={title}>
  <header class="flex items-center gap-1 border-b border-line py-2 pr-2 pl-3">
    {@render lead?.()}
    <h2 class="min-w-0 flex-1 truncate px-2 pt-1 text-2xl">{title}</h2>
    <button class="icon-btn" onclick={onclose} aria-label={t('common.close')}><X size={20} /></button>
  </header>
  <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{@render children()}</div>
</aside>

<style>
  .panel {
    position: fixed;
    z-index: 20;
    display: flex;
    flex-direction: column;
    background: var(--color-panel);
    inset: auto 0 0 0;
    height: 62dvh;
    border-top: 1px solid var(--color-line);
    border-radius: 1rem 1rem 0 0;
    padding-bottom: env(safe-area-inset-bottom);
    transition: transform 320ms var(--ease-out-soft);
    @starting-style {
      transform: translateY(100%);
    }
  }
  @media (min-width: 768px) {
    .panel {
      inset: 0 0 0 auto;
      width: 400px;
      height: auto;
      border-top: 0;
      border-left: 1px solid var(--color-line);
      border-radius: 0;
      @starting-style {
        transform: translateX(100%);
      }
    }
  }
</style>
