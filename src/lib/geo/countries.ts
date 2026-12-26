import { feature, mesh, neighbors } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import type { WorldStyle } from '../state/style.svelte';

export type LonLat = [number, number];
export type Ring = LonLat[];
export type Polygon = Ring[];

export interface BBox {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

export interface CountryRecord {
  id: string;
  iso2: string;
  flag: string;
  fallbackName: string;
  polygons: Polygon[];
  bbox: BBox;
  centroid: { lat: number; lon: number };
  areaWeight: number;
  colorIndex: number;
}

/** Mapeamento ISO 3166-1 numérico -> ISO 3166-1 alfa-2 para todos os 177 territórios do countries-110m. */
const NUMERIC_TO_ISO2: Record<string, string> = {
  '004': 'AF', '008': 'AL', '010': 'AQ', '012': 'DZ', '024': 'AO', '031': 'AZ',
  '032': 'AR', '036': 'AU', '040': 'AT', '044': 'BS', '050': 'BD', '051': 'AM',
  '056': 'BE', '064': 'BT', '068': 'BO', '070': 'BA', '072': 'BW', '076': 'BR',
  '084': 'BZ', '090': 'SB', '096': 'BN', '100': 'BG', '104': 'MM', '108': 'BI',
  '112': 'BY', '116': 'KH', '120': 'CM', '124': 'CA', '140': 'CF', '144': 'LK',
  '148': 'TD', '152': 'CL', '156': 'CN', '158': 'TW', '170': 'CO', '178': 'CG',
  '180': 'CD', '188': 'CR', '191': 'HR', '192': 'CU', '196': 'CY', '203': 'CZ',
  '204': 'BJ', '208': 'DK', '214': 'DO', '218': 'EC', '222': 'SV', '226': 'GQ',
  '231': 'ET', '232': 'ER', '233': 'EE', '238': 'FK', '242': 'FJ', '246': 'FI',
  '250': 'FR', '260': 'TF', '262': 'DJ', '266': 'GA', '268': 'GE', '270': 'GM',
  '275': 'PS', '276': 'DE', '288': 'GH', '300': 'GR', '304': 'GL', '320': 'GT',
  '324': 'GN', '328': 'GY', '332': 'HT', '340': 'HN', '348': 'HU', '352': 'IS',
  '356': 'IN', '360': 'ID', '364': 'IR', '368': 'IQ', '372': 'IE', '376': 'IL',
  '380': 'IT', '384': 'CI', '388': 'JM', '392': 'JP', '398': 'KZ', '400': 'JO',
  '404': 'KE', '408': 'KP', '410': 'KR', '414': 'KW', '417': 'KG', '418': 'LA',
  '422': 'LB', '426': 'LS', '428': 'LV', '430': 'LR', '434': 'LY', '440': 'LT',
  '442': 'LU', '450': 'MG', '454': 'MW', '458': 'MY', '466': 'ML', '478': 'MR',
  '484': 'MX', '496': 'MN', '498': 'MD', '499': 'ME', '504': 'MA', '508': 'MZ',
  '512': 'OM', '516': 'NA', '524': 'NP', '528': 'NL', '540': 'NC', '548': 'VU',
  '554': 'NZ', '558': 'NI', '562': 'NE', '566': 'NG', '578': 'NO', '586': 'PK',
  '591': 'PA', '598': 'PG', '600': 'PY', '604': 'PE', '608': 'PH', '616': 'PL',
  '620': 'PT', '624': 'GW', '626': 'TL', '630': 'PR', '634': 'QA', '642': 'RO',
  '643': 'RU', '646': 'RW', '682': 'SA', '686': 'SN', '688': 'RS', '694': 'SL',
  '703': 'SK', '704': 'VN', '705': 'SI', '706': 'SO', '710': 'ZA', '716': 'ZW',
  '724': 'ES', '728': 'SS', '729': 'SD', '732': 'EH', '740': 'SR', '748': 'SZ',
  '752': 'SE', '756': 'CH', '760': 'SY', '762': 'TJ', '764': 'TH', '768': 'TG',
  '780': 'TT', '784': 'AE', '788': 'TN', '792': 'TR', '795': 'TM', '800': 'UG',
  '804': 'UA', '807': 'MK', '818': 'EG', '826': 'GB', '834': 'TZ', '840': 'US',
  '854': 'BF', '858': 'UY', '860': 'UZ', '862': 'VE', '887': 'YE', '894': 'ZM',
};

const NAME_TO_ISO2: Record<string, string> = {
  Kosovo: 'XK',
  'N. Cyprus': 'CY',
  Somaliland: 'SO',
};

/** Paletas harmoniosas de 8 cores sólidas por estilo (vizinhos nunca compartilham cor). */
export const COUNTRY_PALETTES: Record<WorldStyle, readonly string[]> = {
  realistic: ['#c98a63', '#6e9c7a', '#d1b06e', '#a97e9a', '#5d8f96', '#b87662', '#8ca46a', '#c99b72'],
  lowpoly: ['#d96b4d', '#589e74', '#e0a94f', '#5d84b0', '#b87354', '#7ea85b', '#c76b7c', '#69a2a8'],
  cartoon: ['#f27f55', '#58c076', '#f4c84b', '#6d9ef0', '#c98cf2', '#52b8b2', '#e86f8c', '#98cb56'],
  atlas: ['#b6c4a0', '#e3c9a4', '#d4a68e', '#adc2bf', '#d9c68a', '#cfaeb0', '#b5bfa8', '#dbb594'],
};

/** Cor de destaque para países já visitados pelo usuário. */
export const VISITED_COUNTRY_COLOR: Record<WorldStyle, string> = {
  realistic: '#e5b94c',
  lowpoly: '#d33f28',
  cartoon: '#ff5a36',
  atlas: '#b55635',
};

export const BORDER_LINE_STYLE: Record<WorldStyle, { color: string; opacity: number }> = {
  realistic: { color: '#f3ede0', opacity: 0.42 },
  lowpoly: { color: '#1e242c', opacity: 0.34 },
  cartoon: { color: '#182130', opacity: 0.72 },
  atlas: { color: '#4c3e2e', opacity: 0.56 },
};

const topology = worldAtlas as unknown as Topology<{
  countries: GeometryCollection<{ name?: string }>;
}>;

export function iso2ToFlagEmoji(iso2: string): string {
  const code = iso2.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '';
  return String.fromCodePoint(0x1f1e6 + code.charCodeAt(0) - 65, 0x1f1e6 + code.charCodeAt(1) - 65);
}

const displayNamesCache = new Map<string, Intl.DisplayNames | null>();

export function getCountryName(iso2: string, fallbackName: string, lang: string): string {
  if (!iso2 || iso2.length !== 2) return fallbackName;
  if (iso2 === 'XK') return 'Kosovo';
  let formatter = displayNamesCache.get(lang);
  if (formatter === undefined) {
    try {
      formatter = new Intl.DisplayNames([lang], { type: 'region' });
    } catch {
      formatter = null;
    }
    displayNamesCache.set(lang, formatter);
  }
  try {
    const resolved = formatter?.of(iso2.toUpperCase());
    return resolved && resolved !== iso2.toUpperCase() ? resolved : fallbackName;
  } catch {
    return fallbackName;
  }
}

function ringSignedArea(ring: Ring): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i]!;
    const [x2, y2] = ring[i + 1]!;
    area += x1 * y2 - x2 * y1;
  }
  return area * 0.5;
}

function ringCentroid(ring: Ring): { lon: number; lat: number } {
  let cx = 0;
  let cy = 0;
  let signed = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i]!;
    const [x2, y2] = ring[i + 1]!;
    const cross = x1 * y2 - x2 * y1;
    signed += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  if (Math.abs(signed) < 1e-6) {
    let sx = 0;
    let sy = 0;
    for (const [lon, lat] of ring) {
      sx += lon;
      sy += lat;
    }
    return { lon: sx / (ring.length || 1), lat: sy / (ring.length || 1) };
  }
  const factor = 1 / (3 * signed);
  return { lon: cx * factor, lat: cy * factor };
}

function computeBBox(polygons: Polygon[]): BBox {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const poly of polygons) {
    for (const ring of poly) {
      for (const [lon, lat] of ring) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }
  return { minLon, maxLon, minLat, maxLat };
}

function unwrapRing(ring: Ring): Ring {
  if (ring.length < 2) return ring;
  const out: Ring = [ring[0]!];
  let offset = 0;
  for (let i = 1; i < ring.length; i++) {
    const [lon, lat] = ring[i]!;
    const [prevLon] = ring[i - 1]!;
    const delta = lon - prevLon;
    if (delta > 180) offset -= 360;
    else if (delta < -180) offset += 360;
    out.push([lon + offset, lat]);
  }
  return out;
}

function normalizeLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function mainRingStats(polygons: Polygon[]): { centroid: { lat: number; lon: number }; areaWeight: number } {
  let bestArea = -1;
  let bestRing: Ring = [[0, 0]];
  let totalArea = 0;

  for (const poly of polygons) {
    const rawOuter = poly[0];
    if (!rawOuter || rawOuter.length < 3) continue;
    const outer = unwrapRing(rawOuter);
    const area = Math.abs(ringSignedArea(outer));
    // Ajusta pela distorção de cosseno da latitude para não superestimar regiões polares.
    const rough = ringCentroid(outer);
    const weighted = area * Math.max(0.2, Math.cos((rough.lat * Math.PI) / 180));
    totalArea += weighted;
    if (weighted > bestArea) {
      bestArea = weighted;
      bestRing = outer;
    }
  }

  const c = ringCentroid(bestRing);
  return {
    centroid: { lat: Math.max(-78, Math.min(82, c.lat)), lon: normalizeLon(c.lon) },
    areaWeight: Math.max(0, totalArea),
  };
}

function assignGraphColors(adj: number[][], paletteSize = 8): number[] {
  const colors = new Array<number>(adj.length).fill(-1);
  // Ordena por grau decrescente (Welsh-Powell) para evitar colisões com folga em 8 cores.
  const order = adj.map((list, idx) => ({ idx, deg: list.length })).sort((a, b) => b.deg - a.deg);

  for (const { idx } of order) {
    const used = new Set<number>();
    for (const nb of adj[idx]!) {
      if (nb === idx) continue;
      const c = colors[nb];
      if (c !== undefined && c >= 0) used.add(c);
    }
    let chosen = -1;
    // Desloca o início pelo índice para distribuir as cores com mais variedade visual.
    const start = (idx * 3) % paletteSize;
    for (let step = 0; step < paletteSize; step++) {
      const candidate = (start + step) % paletteSize;
      if (!used.has(candidate)) {
        chosen = candidate;
        break;
      }
    }
    colors[idx] = chosen >= 0 ? chosen : idx % paletteSize;
  }
  return colors;
}

let cachedCountries: CountryRecord[] | undefined;
let cachedBorderArcs: LonLat[][] | undefined;
let cachedInternalBorderArcs: LonLat[][] | undefined;

export function getCountries(): CountryRecord[] {
  if (cachedCountries) return cachedCountries;

  const collection = feature(topology, topology.objects.countries);
  const adj = neighbors(topology.objects.countries.geometries);
  const colorIndices = assignGraphColors(adj, 8);

  const records: CountryRecord[] = [];
  for (let i = 0; i < collection.features.length; i++) {
    const feat = collection.features[i]!;
    const fallbackName = feat.properties?.name ?? 'Unknown';
    const rawId = feat.id !== undefined ? String(feat.id).padStart(3, '0') : '';
    const iso2 = (rawId && NUMERIC_TO_ISO2[rawId]) || NAME_TO_ISO2[fallbackName] || '';
    const geometry = feat.geometry;
    const polygons: Polygon[] =
      geometry.type === 'Polygon'
        ? [geometry.coordinates as Polygon]
        : geometry.type === 'MultiPolygon'
          ? (geometry.coordinates as Polygon[])
          : [];

    if (!polygons.length) continue;

    const { centroid, areaWeight } = mainRingStats(polygons);
    records.push({
      id: rawId || fallbackName,
      iso2,
      flag: iso2ToFlagEmoji(iso2),
      fallbackName,
      polygons,
      bbox: computeBBox(polygons),
      centroid,
      areaWeight,
      colorIndex: colorIndices[i] ?? 0,
    });
  }

  cachedCountries = records;
  return records;
}

export function getBorderArcs(): LonLat[][] {
  if (cachedBorderArcs) return cachedBorderArcs;
  const line = mesh(topology, topology.objects.countries);
  cachedBorderArcs = (line.coordinates as LonLat[][]) ?? [];
  return cachedBorderArcs;
}

/** Apenas fronteiras terrestres entre países distintos (exclui costas). */
export function getInternalBorderArcs(): LonLat[][] {
  if (cachedInternalBorderArcs) return cachedInternalBorderArcs;
  const line = mesh(topology, topology.objects.countries, (a, b) => a !== b);
  cachedInternalBorderArcs = (line.coordinates as LonLat[][]) ?? [];
  return cachedInternalBorderArcs;
}

function pointInRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    // Evita artefatos no antimeridiano.
    if (Math.abs(xi - xj) > 180) continue;
    const intersects = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointInPolygon(lon: number, lat: number, polygon: Polygon): boolean {
  if (!polygon.length || !pointInRing(lon, lat, polygon[0]!)) return false;
  for (let h = 1; h < polygon.length; h++) {
    if (pointInRing(lon, lat, polygon[h]!)) return false;
  }
  return true;
}

/** Identifica em qual país uma coordenada (lat, lon) está, 100% offline. */
export function findCountryAt(lat: number, lon: number): CountryRecord | null {
  const normLon = ((((lon + 180) % 360) + 360) % 360) - 180;
  const countries = getCountries();
  for (const country of countries) {
    const { minLon, maxLon, minLat, maxLat } = country.bbox;
    if (lat < minLat || lat > maxLat) continue;
    if (normLon < minLon || normLon > maxLon) continue;
    for (const poly of country.polygons) {
      if (pointInPolygon(normLon, lat, poly)) return country;
    }
  }
  return null;
}

export function getVisitedCountryIso2(trips: readonly { lat: number; lon: number }[]): Set<string> {
  const set = new Set<string>();
  for (const trip of trips) {
    const country = findCountryAt(trip.lat, trip.lon);
    if (country?.iso2) set.add(country.iso2);
  }
  return set;
}
