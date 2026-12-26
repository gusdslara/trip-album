export type WorldStyle = 'realistic' | 'lowpoly' | 'cartoon' | 'atlas';
export type UiTheme = 'editorial-dark' | 'swiss-stone' | 'ink-zine' | 'parchment-atlas';

export interface StylePreset {
  id: WorldStyle;
  world: WorldStyle;
  ui: UiTheme;
}

export const WORLD_STYLES: readonly WorldStyle[] = ['realistic', 'lowpoly', 'cartoon', 'atlas'];
export const UI_THEMES: readonly UiTheme[] = ['editorial-dark', 'swiss-stone', 'ink-zine', 'parchment-atlas'];

export const STYLE_PRESETS: readonly StylePreset[] = [
  { id: 'realistic', world: 'realistic', ui: 'editorial-dark' },
  { id: 'lowpoly', world: 'lowpoly', ui: 'swiss-stone' },
  { id: 'cartoon', world: 'cartoon', ui: 'ink-zine' },
  { id: 'atlas', world: 'atlas', ui: 'parchment-atlas' },
];

export const THEME_META: Record<UiTheme, { colorScheme: 'dark' | 'light'; themeColor: string }> = {
  'editorial-dark': { colorScheme: 'dark', themeColor: '#070b11' },
  'swiss-stone': { colorScheme: 'light', themeColor: '#eaedf0' },
  'ink-zine': { colorScheme: 'light', themeColor: '#dcecfb' },
  'parchment-atlas': { colorScheme: 'light', themeColor: '#f1eadc' },
};

const WORLD_KEY = 'trip-album:world';
const UI_KEY = 'trip-album:ui';
const COUNTRIES_KEY = 'trip-album:countries';
const COUNTRY_COLORS_KEY = 'trip-album:country-colors';

function readStorage(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Sem acesso ao storage (ex.: navegação privada restrita).
  }
}

function readBool(key: string, fallback: boolean): boolean {
  const raw = readStorage(key);
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return fallback;
}

function isWorldStyle(value: string | null): value is WorldStyle {
  return value !== null && (WORLD_STYLES as readonly string[]).includes(value);
}

function isUiTheme(value: string | null): value is UiTheme {
  return value !== null && (UI_THEMES as readonly string[]).includes(value);
}

export class StyleState {
  #world = $state<WorldStyle>(StyleState.initialWorld());
  #ui = $state<UiTheme>(StyleState.initialUi());
  #showCountries = $state<boolean>(readBool(COUNTRIES_KEY, true));
  #countryColors = $state<boolean>(readBool(COUNTRY_COLORS_KEY, false));

  static initialWorld(): WorldStyle {
    const saved = readStorage(WORLD_KEY);
    return isWorldStyle(saved) ? saved : 'realistic';
  }

  static initialUi(): UiTheme {
    const saved = readStorage(UI_KEY);
    return isUiTheme(saved) ? saved : 'editorial-dark';
  }

  get world(): WorldStyle {
    return this.#world;
  }
  set world(value: WorldStyle) {
    if (!isWorldStyle(value)) return;
    this.#world = value;
    writeStorage(WORLD_KEY, value);
  }

  get ui(): UiTheme {
    return this.#ui;
  }
  set ui(value: UiTheme) {
    if (!isUiTheme(value)) return;
    this.#ui = value;
    writeStorage(UI_KEY, value);
  }

  get showCountries(): boolean {
    return this.#showCountries;
  }
  set showCountries(value: boolean) {
    this.#showCountries = value;
    writeStorage(COUNTRIES_KEY, String(value));
  }

  get countryColors(): boolean {
    return this.#countryColors;
  }
  set countryColors(value: boolean) {
    this.#countryColors = value;
    writeStorage(COUNTRY_COLORS_KEY, String(value));
  }

  pairedPreset = $derived.by<WorldStyle | null>(() => {
    const match = STYLE_PRESETS.find((preset) => preset.world === this.#world && preset.ui === this.#ui);
    return match ? match.id : null;
  });

  applyPreset(id: WorldStyle) {
    const preset = STYLE_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    this.world = preset.world;
    this.ui = preset.ui;
  }

  /** Recarrega valores do localStorage (útil em testes). */
  reload() {
    this.#world = StyleState.initialWorld();
    this.#ui = StyleState.initialUi();
    this.#showCountries = readBool(COUNTRIES_KEY, true);
    this.#countryColors = readBool(COUNTRY_COLORS_KEY, false);
  }
}

export const style = new StyleState();
