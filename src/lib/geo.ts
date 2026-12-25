const SERVICE = 'https://nominatim.openstreetmap.org';

export interface Place {
  name: string;
  lat: number;
  lon: number;
}
interface NominatimResult {
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  address?: Record<string, string>;
}

function placeName({ address = {}, name, display_name }: NominatimResult) {
  const local = address.city ?? address.town ?? address.village ?? address.municipality ?? address.county ?? address.state ?? name;
  return [...new Set([local, address.country].filter(Boolean))].join(', ') || display_name;
}

async function query<T>(path: string, params: Record<string, string>): Promise<T> {
  const response = await fetch(`${SERVICE}/${path}?${new URLSearchParams({ format: 'jsonv2', addressdetails: '1', ...params })}`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`nominatim ${response.status}`);
  return response.json() as Promise<T>;
}

/** Nome do lugar, ou vazio no mar e sem internet. */
export async function reverseGeocode(lat: number, lon: number, lang: string): Promise<string> {
  try {
    const result = await query<NominatimResult & { error?: string }>('reverse', { lat: lat.toFixed(4), lon: lon.toFixed(4), zoom: '10', 'accept-language': lang });
    return result.error ? '' : placeName(result);
  } catch {
    return '';
  }
}

export async function searchPlaces(text: string, lang: string): Promise<Place[]> {
  const results = await query<NominatimResult[]>('search', { q: text, limit: '5', 'accept-language': lang });
  return results.map((result) => ({ name: placeName(result), lat: Number(result.lat), lon: Number(result.lon) }));
}
