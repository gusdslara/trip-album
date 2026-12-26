<script lang="ts">
  import { Compass, Hand, Keyboard, Minus, Mouse, Plus, X } from '@lucide/svelte';
  import { t } from '../i18n/index.svelte';
  import { input } from '../state/input.svelte';

  interface Props {
    shortLandscape: boolean;
    hasDock: boolean;
    helpOpen: boolean;
    onToggleHelp: () => void;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onReset: () => void;
  }
  let { shortLandscape, hasDock, helpOpen, onToggleHelp, onZoomIn, onZoomOut, onReset }: Props = $props();
</script>

<div
  class={[
    'controls-stack fixed z-10 flex flex-col gap-1.5',
    shortLandscape
      ? 'right-[max(0.75rem,env(safe-area-inset-right))] bottom-3'
      : hasDock
        ? 'top-[max(4.75rem,calc(env(safe-area-inset-top)+4rem))] right-3 md:top-auto md:right-6 md:bottom-6'
        : 'right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:right-6 md:bottom-6',
  ]}
  aria-label={t('controls.label')}
>
  <div class="surface-card flex flex-col overflow-hidden">
    <button
      type="button"
      class="ctrl-btn"
      data-testid="globe-zoom-in"
      aria-label={t('controls.zoomIn')}
      title={t('controls.zoomIn')}
      onclick={onZoomIn}
    >
      <Plus size={18} strokeWidth={1.75} />
    </button>
    <button
      type="button"
      class="ctrl-btn border-t border-line"
      data-testid="globe-zoom-out"
      aria-label={t('controls.zoomOut')}
      title={t('controls.zoomOut')}
      onclick={onZoomOut}
    >
      <Minus size={18} strokeWidth={1.75} />
    </button>
    <button
      type="button"
      class="ctrl-btn border-t border-line"
      data-testid="globe-reset"
      aria-label={t('controls.reset')}
      title={t('controls.reset')}
      onclick={onReset}
    >
      <Compass size={17} strokeWidth={1.75} />
    </button>
    <button
      type="button"
      class={['ctrl-btn border-t border-line', helpOpen && 'bg-film text-film-ink']}
      data-testid="controls-help-trigger"
      aria-expanded={helpOpen}
      aria-label={t('controls.help')}
      title={t('controls.help')}
      onclick={onToggleHelp}
    >
      {#if input.isTouch}
        <Hand size={17} strokeWidth={1.75} />
      {:else}
        <Keyboard size={17} strokeWidth={1.75} />
      {/if}
    </button>
  </div>
</div>

{#if helpOpen}
  <div class="fixed inset-0 z-25" aria-hidden="true" onclick={onToggleHelp}></div>
  <section
    class={[
      'help-card surface-card fixed z-30 p-4',
      shortLandscape
        ? 'right-[max(4rem,calc(env(safe-area-inset-right)+3.75rem))] bottom-3 max-h-[calc(100dvh-4.5rem)] w-[min(22rem,calc(100vw-5rem))] overflow-y-auto'
        : hasDock
          ? 'top-[max(4.75rem,calc(env(safe-area-inset-top)+4rem))] right-16 w-[min(19rem,calc(100vw-5rem))] md:top-auto md:right-20 md:bottom-6'
          : 'right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] w-[min(20rem,calc(100vw-1.5rem))] md:right-20 md:bottom-6',
    ]}
    data-testid="controls-help"
    aria-label={t('controls.help')}
  >
    <header class="flex items-center justify-between gap-2 pb-2.5 border-b border-line">
      <p class="inline-flex items-center gap-2 text-sm font-semibold">
        {#if input.isTouch}
          <Hand size={16} strokeWidth={1.75} class="text-film" />
          <span>{t('controls.touchTitle')}</span>
        {:else}
          <Mouse size={16} strokeWidth={1.75} class="text-film" />
          <span>{t('controls.desktopTitle')}</span>
        {/if}
      </p>
      <button type="button" class="icon-btn -mr-2 size-9" aria-label={t('common.close')} onclick={onToggleHelp}>
        <X size={16} strokeWidth={1.75} />
      </button>
    </header>

    {#if input.isTouch}
      <ul class="mt-2.5 space-y-1.5 text-xs leading-relaxed text-muted">
        <li>{t('controls.touch.drag')}</li>
        <li>{t('controls.touch.pinch')}</li>
        <li>{t('controls.touch.swipe')}</li>
        <li>{t('controls.touch.tap')}</li>
      </ul>
    {:else}
      <p class="mt-2.5 text-xs leading-relaxed text-muted">{t('controls.mouseHint')}</p>
      <dl class="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-xs">
        <dt><kbd class="kbd">/</kbd></dt><dd class="text-muted">{t('controls.key.search')}</dd>
        <dt><kbd class="kbd">N</kbd></dt><dd class="text-muted">{t('controls.key.new')}</dd>
        <dt><kbd class="kbd">←</kbd> <kbd class="kbd">→</kbd></dt><dd class="text-muted">{t('controls.key.trips')}</dd>
        <dt><kbd class="kbd">+</kbd> <kbd class="kbd">−</kbd></dt><dd class="text-muted">{t('controls.key.zoom')}</dd>
        <dt><kbd class="kbd">Space</kbd></dt><dd class="text-muted">{t('controls.key.photo')}</dd>
        <dt><kbd class="kbd">0</kbd></dt><dd class="text-muted">{t('controls.key.reset')}</dd>
        <dt><kbd class="kbd">S</kbd></dt><dd class="text-muted">{t('controls.key.style')}</dd>
        <dt><kbd class="kbd">Esc</kbd></dt><dd class="text-muted">{t('controls.key.close')}</dd>
      </dl>
    {/if}
  </section>
{/if}

<style>
  .ctrl-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    transition:
      background-color 150ms,
      color 150ms;
  }
  .ctrl-btn:hover {
    background: var(--color-raised);
  }
  .kbd {
    display: inline-flex;
    min-width: 1.5rem;
    justify-content: center;
    padding: 0.08rem 0.35rem;
    font-family: inherit;
    font-size: 0.6875rem;
    font-weight: 600;
    color: var(--color-print);
    background: var(--color-space);
    border: 1px solid var(--color-line);
    border-radius: 0.25rem;
  }
</style>
