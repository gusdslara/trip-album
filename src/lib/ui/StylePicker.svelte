<script lang="ts">
  import { Check, Globe, Layers, Palette, SlidersHorizontal, X } from '@lucide/svelte';
  import { t } from '../i18n/index.svelte';
  import type { MessageKey } from '../i18n/messages';
  import {
    STYLE_PRESETS,
    UI_THEMES,
    WORLD_STYLES,
    style,
    type UiTheme,
    type WorldStyle,
  } from '../state/style.svelte';

  interface Props {
    onclose: () => void;
  }
  let { onclose }: Props = $props();

  const presetLabel: Record<WorldStyle, MessageKey> = {
    realistic: 'style.preset.realistic',
    lowpoly: 'style.preset.lowpoly',
    cartoon: 'style.preset.cartoon',
    atlas: 'style.preset.atlas',
  };
  const presetDesc: Record<WorldStyle, MessageKey> = {
    realistic: 'style.preset.realistic.desc',
    lowpoly: 'style.preset.lowpoly.desc',
    cartoon: 'style.preset.cartoon.desc',
    atlas: 'style.preset.atlas.desc',
  };
  const worldLabel: Record<WorldStyle, MessageKey> = {
    realistic: 'style.world.realistic',
    lowpoly: 'style.world.lowpoly',
    cartoon: 'style.world.cartoon',
    atlas: 'style.world.atlas',
  };
  const uiLabel: Record<UiTheme, MessageKey> = {
    'editorial-dark': 'style.ui.editorial-dark',
    'swiss-stone': 'style.ui.swiss-stone',
    'ink-zine': 'style.ui.ink-zine',
    'parchment-atlas': 'style.ui.parchment-atlas',
  };
</script>

<div class="fixed inset-0 z-25" aria-hidden="true" onclick={onclose}></div>

<section
  class="picker surface-card fixed z-30 flex flex-col overflow-hidden"
  data-testid="style-picker"
  aria-label={t('style.title')}
>
  <header class="flex items-center justify-between gap-2 border-b border-line py-2 pr-2 pl-4">
    <h2 class="inline-flex items-center gap-2 text-lg leading-tight"><Palette size={17} strokeWidth={1.75} class="text-film" />{t('style.title')}</h2>
    <button type="button" class="icon-btn" onclick={onclose} aria-label={t('common.close')}>
      <X size={18} strokeWidth={1.75} />
    </button>
  </header>

  <div class="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4">
    <div>
      <p class="field-label">{t('style.presets')}</p>
      <div class="grid grid-cols-2 gap-2.5">
        {#each STYLE_PRESETS as preset (preset.id)}
          <button
            type="button"
            class={['preset-card', style.pairedPreset === preset.id && 'active']}
            data-preset={preset.id}
            aria-pressed={style.pairedPreset === preset.id}
            onclick={() => style.applyPreset(preset.id)}
          >
            <span class="swatch swatch-{preset.id}" aria-hidden="true">
              <span class="swatch-globe"></span>
              <span class="swatch-bar">
                <span class="swatch-accent"></span>
              </span>
            </span>
            <span class="mt-2 flex items-center justify-between gap-1 text-left">
              <span class="truncate text-sm font-semibold">{t(presetLabel[preset.id])}</span>
              {#if style.pairedPreset === preset.id}
                <span class="active-badge" aria-hidden="true"><Check size={12} strokeWidth={2.5} /></span>
              {/if}
            </span>
            <span class="mt-0.5 line-clamp-2 text-left text-xs leading-snug text-muted">
              {t(presetDesc[preset.id])}
            </span>
          </button>
        {/each}
      </div>
    </div>

    <div class="space-y-3.5 border-t border-line pt-4">
      <p class="field-label mb-0 flex items-center gap-1.5"><SlidersHorizontal size={13} strokeWidth={1.75} />{t('style.custom')}</p>

      <div>
        <p class="mb-1.5 text-xs font-medium text-muted">{t('style.world')}</p>
        <div class="grid grid-cols-2 gap-1.5">
          {#each WORLD_STYLES as w (w)}
            <button
              type="button"
              class={['option-pill', style.world === w && 'active']}
              data-world-option={w}
              aria-pressed={style.world === w}
              onclick={() => (style.world = w)}
            >
              <span class="dot dot-world-{w}" aria-hidden="true"></span>
              <span class="truncate">{t(worldLabel[w])}</span>
            </button>
          {/each}
        </div>
      </div>

      <div>
        <p class="mb-1.5 text-xs font-medium text-muted">{t('style.ui')}</p>
        <div class="grid grid-cols-2 gap-1.5">
          {#each UI_THEMES as u (u)}
            <button
              type="button"
              class={['option-pill', style.ui === u && 'active']}
              data-ui-option={u}
              aria-pressed={style.ui === u}
              onclick={() => (style.ui = u)}
            >
              <span class="chip chip-ui-{u}" aria-hidden="true"></span>
              <span class="truncate">{t(uiLabel[u])}</span>
            </button>
          {/each}
        </div>
      </div>
    </div>

    <div class="space-y-2 border-t border-line pt-4">
      <p class="field-label mb-0 flex items-center gap-1.5"><Globe size={13} strokeWidth={1.75} />{t('countries.section')}</p>
      <button
        type="button"
        role="switch"
        aria-checked={style.showCountries}
        data-testid="toggle-countries"
        class="switch-row"
        onclick={() => (style.showCountries = !style.showCountries)}
      >
        <span class="inline-flex items-center gap-2 text-sm font-medium"><Globe size={15} strokeWidth={1.75} class="text-muted" />{t('countries.show')}</span>
        <span class={['switch-track', style.showCountries && 'on']} aria-hidden="true">
          <span class="switch-thumb"></span>
        </span>
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={style.countryColors}
        data-testid="toggle-country-colors"
        class="switch-row"
        onclick={() => (style.countryColors = !style.countryColors)}
      >
        <span class="inline-flex items-center gap-2 text-sm font-medium"><Layers size={15} strokeWidth={1.75} class="text-muted" />{t('countries.colors')}</span>
        <span class={['switch-track', style.countryColors && 'on']} aria-hidden="true">
          <span class="switch-thumb"></span>
        </span>
      </button>
    </div>
  </div>
</section>

<style>
  .picker {
    inset: max(4.25rem, calc(env(safe-area-inset-top) + 3.5rem)) max(0.75rem, env(safe-area-inset-right)) auto max(0.75rem, env(safe-area-inset-left));
    max-height: calc(100dvh - 5.5rem);
    transition:
      opacity 180ms var(--ease-out-soft),
      transform 200ms var(--ease-out-soft);
    @starting-style {
      opacity: 0;
      transform: translateY(-6px);
    }
  }
  @media (min-width: 768px) {
    .picker {
      inset: 4.5rem 1.5rem auto auto;
      width: 22rem;
      max-height: calc(100dvh - 5.5rem);
    }
  }
  @media (orientation: landscape) and (max-height: 540px) {
    .picker {
      inset: 3.75rem max(0.75rem, env(safe-area-inset-right)) 0.75rem auto;
      left: auto;
      width: min(24rem, calc(100vw - 1.5rem));
      max-height: none;
    }
  }

  .preset-card {
    display: flex;
    flex-direction: column;
    min-height: 2.75rem;
    padding: 0.5rem;
    border: var(--border-width) solid var(--color-line);
    border-radius: var(--radius-control);
    background: var(--color-space);
    color: var(--color-print);
    transition:
      border-color 150ms,
      background-color 150ms,
      transform 150ms;
  }
  .preset-card:hover {
    background: var(--color-raised);
  }
  .preset-card.active {
    border-color: var(--color-film);
    background: var(--color-raised);
    box-shadow: 0 0 0 1px var(--color-film);
  }

  .active-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.125rem;
    height: 1.125rem;
    border-radius: 9999px;
    background: var(--color-film);
    color: var(--color-film-ink);
    flex-shrink: 0;
  }

  .swatch {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 3.25rem;
    width: 100%;
    overflow: hidden;
    border-radius: calc(var(--radius-control) * 0.65);
    border: 1px solid oklch(0.5 0 0 / 0.22);
  }
  .swatch-globe {
    width: 1.85rem;
    height: 1.85rem;
    border-radius: 9999px;
    transform: translateY(-0.2rem);
  }
  .swatch-bar {
    position: absolute;
    right: 0.35rem;
    bottom: 0.3rem;
    left: 0.35rem;
    height: 0.45rem;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 0 0.15rem;
    border-radius: 2px;
  }
  .swatch-accent {
    width: 0.75rem;
    height: 0.22rem;
    border-radius: 9999px;
  }

  /* Preview: realistic + editorial-dark */
  .swatch-realistic {
    background: #0a1019;
  }
  .swatch-realistic .swatch-globe {
    background: radial-gradient(circle at 35% 35%, #4d88c4 0%, #1d4e78 55%, #0c2238 100%);
    box-shadow: inset -4px -3px 6px rgba(0, 0, 0, 0.55);
  }
  .swatch-realistic .swatch-bar {
    background: #1d222a;
    border: 1px solid #353c48;
  }
  .swatch-realistic .swatch-accent {
    background: #dfba53;
  }

  /* Preview: lowpoly + swiss-stone */
  .swatch-lowpoly {
    background: #e9ecf0;
  }
  .swatch-lowpoly .swatch-globe {
    background: conic-gradient(from 30deg, #5ea47e 0 110deg, #3c7ea8 110deg 230deg, #8bbf7c 230deg 310deg, #2f6c96 310deg 360deg);
    clip-path: polygon(50% 2%, 88% 18%, 98% 55%, 80% 90%, 42% 98%, 10% 78%, 4% 38%, 24% 10%);
  }
  .swatch-lowpoly .swatch-bar {
    background: #fafbfc;
    border: 1px solid #c5cbd2;
    border-radius: 1px;
  }
  .swatch-lowpoly .swatch-accent {
    background: #d33f28;
    border-radius: 0;
  }

  /* Preview: cartoon + ink-zine */
  .swatch-cartoon {
    background: #d9ecfa;
  }
  .swatch-cartoon .swatch-globe {
    background: linear-gradient(135deg, #62c470 0 44%, #3c92df 44% 100%);
    border: 2px solid #1d2638;
  }
  .swatch-cartoon .swatch-bar {
    background: #fdfaf2;
    border: 1.5px solid #1d2638;
  }
  .swatch-cartoon .swatch-accent {
    background: #2758c9;
  }

  /* Preview: atlas + parchment-atlas */
  .swatch-atlas {
    background: #efe7d8;
  }
  .swatch-atlas .swatch-globe {
    background: radial-gradient(circle at 40% 38%, #d9cba8 0 42%, #b9c5c0 43% 100%);
    border: 1px solid #7a6650;
  }
  .swatch-atlas .swatch-bar {
    background: #f7f2e8;
    border: 1px solid #c9bba4;
  }
  .swatch-atlas .swatch-accent {
    background: #8d4b2d;
  }

  .option-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: var(--border-width) solid var(--color-line);
    border-radius: var(--radius-control);
    background: var(--color-space);
    color: var(--color-print);
    font-size: 0.8125rem;
    font-weight: 500;
    transition:
      border-color 150ms,
      background-color 150ms,
      color 150ms;
  }
  .option-pill:hover {
    background: var(--color-raised);
  }
  .option-pill.active {
    border-color: var(--color-film);
    background: var(--color-film);
    color: var(--color-film-ink);
    font-weight: 600;
  }

  .dot {
    width: 0.625rem;
    height: 0.625rem;
    border-radius: 9999px;
    flex-shrink: 0;
    border: 1px solid oklch(0.5 0 0 / 0.35);
  }
  .dot-world-realistic {
    background: #286496;
  }
  .dot-world-lowpoly {
    background: #5ca27c;
  }
  .dot-world-cartoon {
    background: #48a7e6;
  }
  .dot-world-atlas {
    background: #c7b189;
  }

  .chip {
    width: 0.875rem;
    height: 0.625rem;
    border-radius: 2px;
    flex-shrink: 0;
    border: 1px solid oklch(0.5 0 0 / 0.35);
  }
  .chip-ui-editorial-dark {
    background: linear-gradient(90deg, #1b2028 60%, #dfba53 60%);
  }
  .chip-ui-swiss-stone {
    background: linear-gradient(90deg, #f7f8fa 60%, #d33f28 60%);
  }
  .chip-ui-ink-zine {
    background: linear-gradient(90deg, #fdfaf2 60%, #2758c9 60%);
  }
  .chip-ui-parchment-atlas {
    background: linear-gradient(90deg, #f5efe3 60%, #8d4b2d 60%);
  }

  .switch-row {
    display: flex;
    width: 100%;
    min-height: 2.75rem;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0 0.75rem;
    border: var(--border-width) solid var(--color-line);
    border-radius: var(--radius-control);
    background: var(--color-space);
    color: var(--color-print);
    transition: background-color 150ms;
  }
  .switch-row:hover {
    background: var(--color-raised);
  }
  .switch-track {
    position: relative;
    width: 2.35rem;
    height: 1.35rem;
    border-radius: 9999px;
    border: 1px solid var(--color-control);
    background: var(--color-raised);
    flex-shrink: 0;
    transition:
      background-color 150ms,
      border-color 150ms;
  }
  .switch-track.on {
    border-color: var(--color-film);
    background: var(--color-film);
  }
  .switch-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 0.95rem;
    height: 0.95rem;
    border-radius: 9999px;
    background: var(--color-print);
    transition: transform 150ms var(--ease-out-soft);
  }
  .switch-track.on .switch-thumb {
    background: var(--color-film-ink);
    transform: translateX(1rem);
  }
</style>
