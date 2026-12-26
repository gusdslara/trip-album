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
  <header class="panel-header flex items-center gap-1 py-2.5 pr-2.5 pl-4">
    {@render lead?.()}
    <h2 class="min-w-0 flex-1 truncate px-1 text-xl leading-tight">{title}</h2>
    <button class="icon-btn" onclick={onclose} aria-label={t('common.close')}><X size={20} /></button>
  </header>
  <div class="panel-body min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{@render children()}</div>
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
    border-top: var(--border-width) solid var(--color-line);
    border-radius: var(--radius-panel) var(--radius-panel) 0 0;
    box-shadow: var(--shadow-panel);
    padding-bottom: env(safe-area-inset-bottom);
    transition: transform 300ms var(--ease-out-soft);
    @starting-style {
      transform: translateY(100%);
    }
  }
  .panel-header {
    border-bottom: var(--border-width) solid var(--color-line);
  }
  @media (min-width: 768px), (orientation: landscape) and (max-height: 540px) {
    .panel {
      inset: 0 0 0 auto;
      width: min(380px, 52vw);
      height: 100dvh;
      border-top: 0;
      border-left: var(--border-width) solid var(--color-line);
      border-radius: 0;
      padding-right: env(safe-area-inset-right);
      @starting-style {
        transform: translateX(100%);
      }
    }
  }
  @media (orientation: landscape) and (max-height: 540px) {
    .panel-header {
      padding-block: 0.375rem;
      padding-left: 0.75rem;
    }
    .panel-body {
      padding: 1rem;
    }
  }
  @media (min-width: 768px) and (min-height: 541px) {
    .panel {
      width: 400px;
    }
  }
</style>
