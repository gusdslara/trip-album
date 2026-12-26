import type { WorldStyle } from '../state/style.svelte';

export interface WorldStyleConfig {
  markerBaseRadius: number;
  markerCardRadius: number;
  markerDotColor: string;
  showAtmosphere: boolean;
  showStars: boolean;
}

export const WORLD_STYLE_CONFIG: Record<WorldStyle, WorldStyleConfig> = {
  realistic: {
    markerBaseRadius: 1.003,
    markerCardRadius: 1.045,
    markerDotColor: '#ffd23f',
    showAtmosphere: true,
    showStars: true,
  },
  lowpoly: {
    markerBaseRadius: 1.044,
    markerCardRadius: 1.086,
    markerDotColor: '#d94f32',
    showAtmosphere: false,
    showStars: false,
  },
  cartoon: {
    markerBaseRadius: 1.012,
    markerCardRadius: 1.054,
    markerDotColor: '#ff5a36',
    showAtmosphere: false,
    showStars: false,
  },
  atlas: {
    markerBaseRadius: 1.008,
    markerCardRadius: 1.05,
    markerDotColor: '#a84a2a',
    showAtmosphere: false,
    showStars: false,
  },
};

export type LowPolyBiome =
  | 'deep-ocean'
  | 'mid-ocean'
  | 'coastal-water'
  | 'polar-snow'
  | 'forest'
  | 'grassland'
  | 'savanna'
  | 'desert'
  | 'terracotta'
  | 'mountain';

export interface BiomeSample {
  isLand: boolean;
  elevation: number;
  /** Cor sRGB normalizada (0..1). */
  r: number;
  g: number;
  b: number;
  /** Latitude absoluta normalizada (0 no Equador, 1 nos polos). */
  absLat: number;
  nearLand?: boolean;
}

export const LOWPOLY_PALETTE: Record<LowPolyBiome, string> = {
  'deep-ocean': '#296596',
  'mid-ocean': '#3b82b5',
  'coastal-water': '#58b7c4',
  'polar-snow': '#edf1f4',
  forest: '#4b8f5a',
  grassland: '#78b062',
  savanna: '#c4b366',
  desert: '#e0c78b',
  terracotta: '#c47550',
  mountain: '#8b8780',
};

/** Limiar do canal G de surface-4k.webp: oceano ≈ 0.42, terra ≈ 0.92. */
export const LAND_THRESHOLD = 0.68;

/**
 * Converte latitude/longitude (graus) para UV equiretangular compatível com
 * SphereGeometry do Three.js e toVector(lat, lon):
 * lon = 0 -> u = 0.5, lon = +90 (leste) -> u = 0.75, lat = +90 -> v = 0 (topo).
 */
export function latLonToUv(lat: number, lon: number): { u: number; v: number } {
  const wrappedLon = (((lon + 180) % 360) + 360) % 360;
  const u = wrappedLon / 360;
  const v = Math.min(1, Math.max(0, (90 - lat) / 180));
  return { u, v };
}

/**
 * Converte latitude/longitude (graus) para coordenadas de pixel em um canvas 2D
 * onde (0, 0) é o topo-esquerdo (Polo Norte, lon = -180°).
 */
export function latLonToPixel(
  lat: number,
  lon: number,
  width: number,
  height: number,
): { px: number; py: number } {
  const { u, v } = latLonToUv(lat, lon);
  const px = Math.min(width - 1, Math.max(0, Math.round(u * (width - 1))));
  const py = Math.min(height - 1, Math.max(0, Math.round(v * (height - 1))));
  return { px, py };
}

/** Raio radial do globo low-poly para manter continentes elevados sem cortar marcadores. */
export function lowPolyRadius(isLand: boolean, elevation: number): number {
  if (!isLand) return 1.0;
  const clamped = Math.min(1, Math.max(0, elevation));
  return 1.012 + clamped * 0.028;
}

/** Classifica um triângulo/amostra em uma paleta sólida curada de biomas low-poly. */
export function classifyLowPolyBiome(sample: BiomeSample): { name: LowPolyBiome; hex: string } {
  const { isLand, elevation, r, g, b, absLat, nearLand } = sample;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  if (!isLand) {
    if (nearLand) return { name: 'coastal-water', hex: LOWPOLY_PALETTE['coastal-water'] };
    if (absLat > 0.86 && lum > 0.58) return { name: 'polar-snow', hex: LOWPOLY_PALETTE['polar-snow'] };
    const name: LowPolyBiome = lum < 0.22 ? 'deep-ocean' : 'mid-ocean';
    return { name, hex: LOWPOLY_PALETTE[name] };
  }

  // Gelo/neve polar e picos nevados.
  if (absLat > 0.78 || (absLat > 0.65 && lum > 0.66) || (elevation > 0.76 && lum > 0.55)) {
    return { name: 'polar-snow', hex: LOWPOLY_PALETTE['polar-snow'] };
  }

  // Montanhas e rocha alta.
  if (elevation > 0.56) {
    return { name: 'mountain', hex: LOWPOLY_PALETTE.mountain };
  }

  const warmth = r - b;
  const arid = r - g;

  // Deserto / duna.
  if (warmth > 0.24 && lum > 0.44 && r > 0.48) {
    if (elevation > 0.34 || arid > 0.14) {
      return { name: 'terracotta', hex: LOWPOLY_PALETTE.terracotta };
    }
    return { name: 'desert', hex: LOWPOLY_PALETTE.desert };
  }

  // Planalto terracota / solo quente.
  if (arid > 0.1 && r > 0.36 && elevation > 0.24) {
    return { name: 'terracotta', hex: LOWPOLY_PALETTE.terracotta };
  }

  // Floresta densa (mais escura e esverdeada).
  if (g >= r * 0.92 && lum < 0.36) {
    return { name: 'forest', hex: LOWPOLY_PALETTE.forest };
  }

  // Savana seca / estepe.
  if (r > g && warmth > 0.12) {
    return { name: 'savanna', hex: LOWPOLY_PALETTE.savanna };
  }

  // Campo / pradaria temperada.
  if (g > b && lum < 0.54) {
    return { name: 'grassland', hex: LOWPOLY_PALETTE.grassland };
  }

  return { name: 'savanna', hex: LOWPOLY_PALETTE.savanna };
}

/**
 * Micro-variação determinística (±2%) de brilho por faceta para realçar o
 * efeito low-poly entre triângulos vizinhos do mesmo bioma.
 */
export function shadeVariantHex(hex: string, seed: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  // Hash determinístico leve em [-1, 1].
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const frac = s - Math.floor(s);
  const factor = 1 + (frac * 2 - 1) * 0.022;

  const clampByte = (v: number) => Math.min(255, Math.max(0, Math.round(v * factor)));
  const toHex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${toHex(clampByte(r))}${toHex(clampByte(g))}${toHex(clampByte(b))}`;
}
