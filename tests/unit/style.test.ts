import { beforeEach, describe, expect, it } from 'vitest';
import { STYLE_PRESETS, StyleState, UI_THEMES, WORLD_STYLES } from '../../src/lib/state/style.svelte';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  };
}

describe('StyleState', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', { value: createMemoryStorage(), configurable: true });
  });

  it('usa realistic + editorial-dark por padrão', () => {
    const state = new StyleState();
    expect(state.world).toBe('realistic');
    expect(state.ui).toBe('editorial-dark');
    expect(state.pairedPreset).toBe('realistic');
  });

  it('aplica presets curados e persiste no localStorage', () => {
    const state = new StyleState();
    for (const preset of STYLE_PRESETS) {
      state.applyPreset(preset.id);
      expect(state.world).toBe(preset.world);
      expect(state.ui).toBe(preset.ui);
      expect(state.pairedPreset).toBe(preset.id);

      const reloaded = new StyleState();
      expect(reloaded.world).toBe(preset.world);
      expect(reloaded.ui).toBe(preset.ui);
    }
  });

  it('permite combinar mundo e interface de forma independente', () => {
    const state = new StyleState();
    state.world = 'atlas';
    state.ui = 'ink-zine';
    expect(state.world).toBe('atlas');
    expect(state.ui).toBe('ink-zine');
    expect(state.pairedPreset).toBeNull();
  });

  it('ignora valores inválidos e faz fallback seguro ao carregar', () => {
    localStorage.setItem('trip-album:world', 'holograma');
    localStorage.setItem('trip-album:ui', 'neon-roxo');
    const state = new StyleState();
    expect(state.world).toBe('realistic');
    expect(state.ui).toBe('editorial-dark');

    // @ts-expect-error teste de valor inválido em runtime
    state.world = 'desconhecido';
    // @ts-expect-error teste de valor inválido em runtime
    state.ui = 'invalido';
    expect(state.world).toBe('realistic');
    expect(state.ui).toBe('editorial-dark');
  });

  it('mantém listas consistentes com os presets', () => {
    expect(WORLD_STYLES).toEqual(['realistic', 'lowpoly', 'cartoon', 'atlas']);
    expect(UI_THEMES).toEqual(['editorial-dark', 'swiss-stone', 'ink-zine', 'parchment-atlas']);
    expect(STYLE_PRESETS).toHaveLength(4);
  });

  it('persiste opções de países no globo (showCountries e countryColors)', () => {
    const state = new StyleState();
    expect(state.showCountries).toBe(true);
    expect(state.countryColors).toBe(false);

    state.showCountries = false;
    state.countryColors = true;

    const reloaded = new StyleState();
    expect(reloaded.showCountries).toBe(false);
    expect(reloaded.countryColors).toBe(true);
  });
});
