import { getCountries, getCountryName, iso2ToFlagEmoji } from './countries';

export interface PlaceSuggestion {
  name: string;
  lat: number;
  lon: number;
  iso2?: string;
  flag?: string;
  kind: 'city' | 'country' | 'online';
}

interface OfflineCity {
  pt: string;
  en: string;
  es: string;
  lat: number;
  lon: number;
  iso2: string;
}

const CITIES: readonly OfflineCity[] = [
  { pt: 'São Paulo', en: 'São Paulo', es: 'São Paulo', lat: -23.5505, lon: -46.6333, iso2: 'BR' },
  { pt: 'Rio de Janeiro', en: 'Rio de Janeiro', es: 'Río de Janeiro', lat: -22.9068, lon: -43.1729, iso2: 'BR' },
  { pt: 'Brasília', en: 'Brasília', es: 'Brasilia', lat: -15.7975, lon: -47.8919, iso2: 'BR' },
  { pt: 'Salvador', en: 'Salvador', es: 'Salvador', lat: -12.9777, lon: -38.5016, iso2: 'BR' },
  { pt: 'Belo Horizonte', en: 'Belo Horizonte', es: 'Belo Horizonte', lat: -19.9167, lon: -43.9345, iso2: 'BR' },
  { pt: 'Curitiba', en: 'Curitiba', es: 'Curitiba', lat: -25.4284, lon: -49.2733, iso2: 'BR' },
  { pt: 'Florianópolis', en: 'Florianópolis', es: 'Florianópolis', lat: -27.5954, lon: -48.548, iso2: 'BR' },
  { pt: 'Porto Alegre', en: 'Porto Alegre', es: 'Porto Alegre', lat: -30.0346, lon: -51.2177, iso2: 'BR' },
  { pt: 'Recife', en: 'Recife', es: 'Recife', lat: -8.0476, lon: -34.877, iso2: 'BR' },
  { pt: 'Fortaleza', en: 'Fortaleza', es: 'Fortaleza', lat: -3.7319, lon: -38.5267, iso2: 'BR' },
  { pt: 'Manaus', en: 'Manaus', es: 'Manaos', lat: -3.119, lon: -60.0217, iso2: 'BR' },
  { pt: 'Foz do Iguaçu', en: 'Foz do Iguaçu', es: 'Foz de Iguazú', lat: -25.5163, lon: -54.5854, iso2: 'BR' },
  { pt: 'Gramado', en: 'Gramado', es: 'Gramado', lat: -29.3746, lon: -50.8764, iso2: 'BR' },
  { pt: 'Buenos Aires', en: 'Buenos Aires', es: 'Buenos Aires', lat: -34.6037, lon: -58.3816, iso2: 'AR' },
  { pt: 'Bariloche', en: 'Bariloche', es: 'Bariloche', lat: -41.1335, lon: -71.3103, iso2: 'AR' },
  { pt: 'Mendoza', en: 'Mendoza', es: 'Mendoza', lat: -32.8895, lon: -68.8458, iso2: 'AR' },
  { pt: 'Santiago', en: 'Santiago', es: 'Santiago', lat: -33.4489, lon: -70.6693, iso2: 'CL' },
  { pt: 'Montevidéu', en: 'Montevideo', es: 'Montevideo', lat: -34.9011, lon: -56.1645, iso2: 'UY' },
  { pt: 'Lima', en: 'Lima', es: 'Lima', lat: -12.0464, lon: -77.0428, iso2: 'PE' },
  { pt: 'Cusco', en: 'Cusco', es: 'Cusco', lat: -13.5319, lon: -71.9675, iso2: 'PE' },
  { pt: 'Bogotá', en: 'Bogotá', es: 'Bogotá', lat: 4.711, lon: -74.0721, iso2: 'CO' },
  { pt: 'Cartagena', en: 'Cartagena', es: 'Cartagena', lat: 10.391, lon: -75.4794, iso2: 'CO' },
  { pt: 'Cidade do México', en: 'Mexico City', es: 'Ciudad de México', lat: 19.4326, lon: -99.1332, iso2: 'MX' },
  { pt: 'Cancún', en: 'Cancún', es: 'Cancún', lat: 21.1619, lon: -86.8515, iso2: 'MX' },
  { pt: 'Nova York', en: 'New York', es: 'Nueva York', lat: 40.7128, lon: -74.006, iso2: 'US' },
  { pt: 'Miami', en: 'Miami', es: 'Miami', lat: 25.7617, lon: -80.1918, iso2: 'US' },
  { pt: 'Orlando', en: 'Orlando', es: 'Orlando', lat: 28.5383, lon: -81.3792, iso2: 'US' },
  { pt: 'Los Angeles', en: 'Los Angeles', es: 'Los Ángeles', lat: 34.0522, lon: -118.2437, iso2: 'US' },
  { pt: 'São Francisco', en: 'San Francisco', es: 'San Francisco', lat: 37.7749, lon: -122.4194, iso2: 'US' },
  { pt: 'Las Vegas', en: 'Las Vegas', es: 'Las Vegas', lat: 36.1699, lon: -115.1398, iso2: 'US' },
  { pt: 'Chicago', en: 'Chicago', es: 'Chicago', lat: 41.8781, lon: -87.6298, iso2: 'US' },
  { pt: 'Toronto', en: 'Toronto', es: 'Toronto', lat: 43.6532, lon: -79.3832, iso2: 'CA' },
  { pt: 'Vancouver', en: 'Vancouver', es: 'Vancouver', lat: 49.2827, lon: -123.1207, iso2: 'CA' },
  { pt: 'Lisboa', en: 'Lisbon', es: 'Lisboa', lat: 38.7223, lon: -9.1393, iso2: 'PT' },
  { pt: 'Porto', en: 'Porto', es: 'Oporto', lat: 41.1579, lon: -8.6291, iso2: 'PT' },
  { pt: 'Madri', en: 'Madrid', es: 'Madrid', lat: 40.4168, lon: -3.7038, iso2: 'ES' },
  { pt: 'Barcelona', en: 'Barcelona', es: 'Barcelona', lat: 41.3874, lon: 2.1686, iso2: 'ES' },
  { pt: 'Paris', en: 'Paris', es: 'París', lat: 48.8566, lon: 2.3522, iso2: 'FR' },
  { pt: 'Londres', en: 'London', es: 'Londres', lat: 51.5072, lon: -0.1276, iso2: 'GB' },
  { pt: 'Dublin', en: 'Dublin', es: 'Dublín', lat: 53.3498, lon: -6.2603, iso2: 'IE' },
  { pt: 'Amsterdã', en: 'Amsterdam', es: 'Ámsterdam', lat: 52.3676, lon: 4.9041, iso2: 'NL' },
  { pt: 'Bruxelas', en: 'Brussels', es: 'Bruselas', lat: 50.8503, lon: 4.3517, iso2: 'BE' },
  { pt: 'Berlim', en: 'Berlin', es: 'Berlín', lat: 52.52, lon: 13.405, iso2: 'DE' },
  { pt: 'Munique', en: 'Munich', es: 'Múnich', lat: 48.1351, lon: 11.582, iso2: 'DE' },
  { pt: 'Zurique', en: 'Zurich', es: 'Zúrich', lat: 47.3769, lon: 8.5417, iso2: 'CH' },
  { pt: 'Roma', en: 'Rome', es: 'Roma', lat: 41.9028, lon: 12.4964, iso2: 'IT' },
  { pt: 'Veneza', en: 'Venice', es: 'Venecia', lat: 45.4408, lon: 12.3155, iso2: 'IT' },
  { pt: 'Milão', en: 'Milan', es: 'Milán', lat: 45.4642, lon: 9.19, iso2: 'IT' },
  { pt: 'Florença', en: 'Florence', es: 'Florencia', lat: 43.7696, lon: 11.2558, iso2: 'IT' },
  { pt: 'Atenas', en: 'Athens', es: 'Atenas', lat: 37.9838, lon: 23.7275, iso2: 'GR' },
  { pt: 'Santorini', en: 'Santorini', es: 'Santorini', lat: 36.3932, lon: 25.4615, iso2: 'GR' },
  { pt: 'Viena', en: 'Vienna', es: 'Viena', lat: 48.2082, lon: 16.3738, iso2: 'AT' },
  { pt: 'Praga', en: 'Prague', es: 'Praga', lat: 50.0755, lon: 14.4378, iso2: 'CZ' },
  { pt: 'Budapeste', en: 'Budapest', es: 'Budapest', lat: 47.4979, lon: 19.0402, iso2: 'HU' },
  { pt: 'Estocolmo', en: 'Stockholm', es: 'Estocolmo', lat: 59.3293, lon: 18.0686, iso2: 'SE' },
  { pt: 'Reykjavík', en: 'Reykjavik', es: 'Reikiavik', lat: 64.1466, lon: -21.9426, iso2: 'IS' },
  { pt: 'Istambul', en: 'Istanbul', es: 'Estambul', lat: 41.0082, lon: 28.9784, iso2: 'TR' },
  { pt: 'Cairo', en: 'Cairo', es: 'El Cairo', lat: 30.0444, lon: 31.2357, iso2: 'EG' },
  { pt: 'Marrakech', en: 'Marrakech', es: 'Marrakech', lat: 31.6295, lon: -7.9811, iso2: 'MA' },
  { pt: 'Cidade do Cabo', en: 'Cape Town', es: 'Ciudad del Cabo', lat: -33.9249, lon: 18.4241, iso2: 'ZA' },
  { pt: 'Dubai', en: 'Dubai', es: 'Dubái', lat: 25.2048, lon: 55.2708, iso2: 'AE' },
  { pt: 'Tóquio', en: 'Tokyo', es: 'Tokio', lat: 35.6762, lon: 139.6503, iso2: 'JP' },
  { pt: 'Quioto', en: 'Kyoto', es: 'Kioto', lat: 35.0116, lon: 135.7681, iso2: 'JP' },
  { pt: 'Seul', en: 'Seoul', es: 'Seúl', lat: 37.5665, lon: 126.978, iso2: 'KR' },
  { pt: 'Pequim', en: 'Beijing', es: 'Pekín', lat: 39.9042, lon: 116.4074, iso2: 'CN' },
  { pt: 'Xangai', en: 'Shanghai', es: 'Shanghái', lat: 31.2304, lon: 121.4737, iso2: 'CN' },
  { pt: 'Bangkok', en: 'Bangkok', es: 'Bangkok', lat: 13.7563, lon: 100.5018, iso2: 'TH' },
  { pt: 'Singapura', en: 'Singapore', es: 'Singapur', lat: 1.3521, lon: 103.8198, iso2: 'SG' },
  { pt: 'Bali', en: 'Bali', es: 'Bali', lat: -8.3405, lon: 115.092, iso2: 'ID' },
  { pt: 'Sydney', en: 'Sydney', es: 'Sídney', lat: -33.8688, lon: 151.2093, iso2: 'AU' },
  { pt: 'Auckland', en: 'Auckland', es: 'Auckland', lat: -36.8485, lon: 174.7633, iso2: 'NZ' },
];

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function localizedCity(city: OfflineCity, lang: string): string {
  if (lang.startsWith('pt')) return city.pt;
  if (lang.startsWith('es')) return city.es;
  return city.en;
}

/** Busca instantânea 100% offline em cidades conhecidas e todos os países do globo. */
export function searchOfflinePlaces(query: string, lang: string, limit = 6): PlaceSuggestion[] {
  const norm = normalizeSearch(query);
  if (!norm) return [];

  const scored: { score: number; suggestion: PlaceSuggestion }[] = [];

  for (const city of CITIES) {
    const label = localizedCity(city, lang);
    const aliases = [label, city.pt, city.en, city.es].map(normalizeSearch);
    const bestPrefix = aliases.some((a) => a.startsWith(norm));
    const bestContains = !bestPrefix && aliases.some((a) => a.includes(norm));
    if (!bestPrefix && !bestContains) continue;

    const countryName = getCountryName(city.iso2, city.iso2, lang);
    scored.push({
      score: bestPrefix ? 0 : 1,
      suggestion: {
        name: `${label}, ${countryName}`,
        lat: city.lat,
        lon: city.lon,
        iso2: city.iso2,
        flag: iso2ToFlagEmoji(city.iso2),
        kind: 'city',
      },
    });
  }

  for (const country of getCountries()) {
    const label = getCountryName(country.iso2, country.fallbackName, lang);
    const normLabel = normalizeSearch(label);
    const normFallback = normalizeSearch(country.fallbackName);
    const prefix = normLabel.startsWith(norm) || normFallback.startsWith(norm);
    const contains = !prefix && (normLabel.includes(norm) || normFallback.includes(norm));
    if (!prefix && !contains) continue;

    scored.push({
      score: prefix ? 2 : 3,
      suggestion: {
        name: label,
        lat: country.centroid.lat,
        lon: country.centroid.lon,
        iso2: country.iso2,
        flag: country.flag,
        kind: 'country',
      },
    });
  }

  scored.sort((a, b) => a.score - b.score || a.suggestion.name.localeCompare(b.suggestion.name, lang));
  return scored.slice(0, limit).map((item) => item.suggestion);
}

/** Mescla resultados (ex.: offline + online), removendo duplicatas próximas. */
export function mergePlaceSuggestions(
  primary: readonly PlaceSuggestion[],
  secondary: readonly PlaceSuggestion[],
  limit = 6,
): PlaceSuggestion[] {
  const result: PlaceSuggestion[] = [];
  for (const item of [...primary, ...secondary]) {
    const itemNorm = normalizeSearch(item.name);
    const dup = result.some((existing) => {
      const samePoint = Math.abs(existing.lat - item.lat) < 0.35 && Math.abs(existing.lon - item.lon) < 0.35;
      const similarName = normalizeSearch(existing.name) === itemNorm;
      return similarName || samePoint;
    });
    if (!dup) result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

/** Destinos rápidos para exibir quando o campo de busca está vazio. */
export function popularSuggestions(lang: string): PlaceSuggestion[] {
  const keys = ['Rio de Janeiro', 'Paris', 'Tóquio', 'Nova York'];
  return keys
    .map((pt) => CITIES.find((c) => c.pt === pt))
    .filter((c): c is OfflineCity => Boolean(c))
    .map((city) => ({
      name: `${localizedCity(city, lang)}, ${getCountryName(city.iso2, city.iso2, lang)}`,
      lat: city.lat,
      lon: city.lon,
      iso2: city.iso2,
      flag: iso2ToFlagEmoji(city.iso2),
      kind: 'city' as const,
    }));
}
