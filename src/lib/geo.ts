import { findCountryAt } from './geo/countries';

const SERVICE = 'https://nominatim.openstreetmap.org';

export interface Place {
  name: string;
  lat: number;
  lon: number;
  iso2?: string;
  flag?: string;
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

function combinedSignal(external?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(8000);
  if (!external) return timeout;
  if (typeof AbortSignal.any === 'function') return AbortSignal.any([external, timeout]);
  return external;
}

async function query<T>(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${SERVICE}/${path}?${new URLSearchParams({ format: 'jsonv2', addressdetails: '1', ...params })}`, {
    signal: combinedSignal(signal),
  });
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

export async function searchPlaces(text: string, lang: string, signal?: AbortSignal): Promise<Place[]> {
  const results = await query<NominatimResult[]>('search', { q: text, limit: '5', 'accept-language': lang }, signal);
  return results.map((result) => {
    const lat = Number(result.lat);
    const lon = Number(result.lon);
    const country = findCountryAt(lat, lon);
    return {
      name: placeName(result),
      lat,
      lon,
      iso2: country?.iso2 || undefined,
      flag: country?.flag || undefined,
    };
  });
}
