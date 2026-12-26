/** Funções puras para clusterização por GPS e leitura de metadados do Google Takeout. */

const EARTH_RADIUS_KM = 6371;
const RAD = Math.PI / 180;

export interface LocatedItem {
  lat: number;
  lon: number;
  takenAt: number | null;
}

export interface LocationCluster<T extends LocatedItem> {
  lat: number;
  lon: number;
  earliestTakenAt: number | null;
  items: T[];
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * RAD;
  const dLon = (lon2 - lon1) * RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Agrupa fotos próximas (por padrão, até 45 km) em clusters com centroide médio. */
export function clusterLocatedItems<T extends LocatedItem>(
  items: readonly T[],
  maxDistanceKm = 45,
): LocationCluster<T>[] {
  const clusters: LocationCluster<T>[] = [];
  for (const item of items) {
    let best: LocationCluster<T> | undefined;
    let bestDist = Infinity;
    for (const cluster of clusters) {
      const dist = haversineKm(item.lat, item.lon, cluster.lat, cluster.lon);
      if (dist <= maxDistanceKm && dist < bestDist) {
        best = cluster;
        bestDist = dist;
      }
    }
    if (!best) {
      clusters.push({
        lat: item.lat,
        lon: item.lon,
        earliestTakenAt: item.takenAt,
        items: [item],
      });
    } else {
      const count = best.items.length;
      best.lat = (best.lat * count + item.lat) / (count + 1);
      best.lon = (best.lon * count + item.lon) / (count + 1);
      best.items.push(item);
      if (item.takenAt !== null && (best.earliestTakenAt === null || item.takenAt < best.earliestTakenAt)) {
        best.earliestTakenAt = item.takenAt;
      }
    }
  }
  return clusters;
}

interface RawGeo {
  latitude?: number;
  longitude?: number;
}

function validGeo(geo: RawGeo | undefined): { lat: number; lon: number } | null {
  if (!geo) return null;
  const { latitude: lat, longitude: lon } = geo;
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat === 0 && lon === 0) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

/** Lê latitude/longitude (geoDataExif com fallback para geoData) e timestamp de um sidecar JSON do Google Takeout. */
export function parseTakeoutJson(raw: string): { gps: { lat: number; lon: number } | null; takenAt: number | null } {
  try {
    const data = JSON.parse(raw) as {
      geoDataExif?: RawGeo;
      geoData?: RawGeo;
      photoTakenTime?: { timestamp?: string | number };
      creationTime?: { timestamp?: string | number };
    };
    const gps = validGeo(data.geoDataExif) ?? validGeo(data.geoData);
    const tsRaw = data.photoTakenTime?.timestamp ?? data.creationTime?.timestamp;
    const tsSec = tsRaw !== undefined ? Number(tsRaw) : NaN;
    const takenAt = Number.isFinite(tsSec) && tsSec > 0 ? tsSec * 1000 : null;
    return { gps, takenAt };
  } catch {
    return { gps: null, takenAt: null };
  }
}

/** Encontra o JSON correspondente a uma imagem dentro do ZIP do Google Takeout. */
export function findTakeoutJsonKey(imagePath: string, jsonKeys: ReadonlySet<string>): string | undefined {
  const slash = imagePath.lastIndexOf('/');
  const dir = slash >= 0 ? imagePath.slice(0, slash + 1) : '';
  const name = slash >= 0 ? imagePath.slice(slash + 1) : imagePath;

  const candidates: string[] = [
    `${imagePath}.json`,
    `${imagePath}.supplemental-metadata.json`,
  ];

  // Google Takeout trunca o nome base para ~46 caracteres.
  const truncated = name.slice(0, 46);
  if (truncated !== name) {
    candidates.push(`${dir}${truncated}.json`, `${dir}${truncated}.supplemental-metadata.json`);
  }

  // Sem extensão (ex.: foto.jpg -> foto.json).
  const dot = name.lastIndexOf('.');
  if (dot > 0) {
    const stem = name.slice(0, dot);
    const ext = name.slice(dot);
    candidates.push(`${dir}${stem}.json`, `${dir}${stem}.supplemental-metadata.json`);

    // Sufixo numerado: IMG_001(1).jpg -> IMG_001.jpg(1).json / IMG_001.jpg.supplemental-metadata(1).json
    const dupMatch = /^(.*)(\(\d+\))$/.exec(stem);
    if (dupMatch) {
      const [, base, num] = dupMatch;
      candidates.push(
        `${dir}${base}${ext}${num}.json`,
        `${dir}${base}${ext}.supplemental-metadata${num}.json`,
        `${dir}${base}${ext}.supplemental-metadat${num}.json`,
      );
    }
  }

  for (const candidate of candidates) {
    if (jsonKeys.has(candidate)) return candidate;
  }

  // Busca por prefixo do nome truncado com ".supplemental-metadat" (Takeout 2024/2025).
  const lowerTarget = `${dir}${name}`.toLowerCase();
  const shortTarget = `${dir}${name.slice(0, 40)}`.toLowerCase();
  for (const key of jsonKeys) {
    const lk = key.toLowerCase();
    if (lk.startsWith(lowerTarget) && lk.includes('.supplemental-')) return key;
    if (lk.startsWith(shortTarget) && lk.endsWith('.json') && lk.slice(dir.length).length <= 52) {
      if (lk.startsWith(lowerTarget.slice(0, dir.length + 30))) return key;
    }
  }
  return undefined;
}
