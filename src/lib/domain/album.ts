/** Regras do álbum, sem dependência de navegador ou framework. */

export interface Trip {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** "AAAA-MM" ou vazio. */
  date: string;
  notes: string;
  photoIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Photo {
  id: string;
  tripId: string;
  name: string;
  width: number;
  height: number;
  takenAt: number | null;
  image: Blob;
  thumb: Blob;
}

export const isValidDate = (value: string) => value === '' || /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

export function newTrip(lat: number, lon: number, now = Date.now()): Trip {
  return { id: crypto.randomUUID(), name: '', lat, lon, date: '', notes: '', photoIds: [], createdAt: now, updatedAt: now };
}

/**
 * Junta uma viagem importada com a local: vale o texto mais recente e nenhuma foto se perde.
 */
export function mergeTrip(local: Trip | undefined, incoming: Trip): Trip {
  if (!local) return incoming;
  const [newer, older] = incoming.updatedAt > local.updatedAt ? [incoming, local] : [local, incoming];
  return { ...newer, photoIds: [...new Set([...newer.photoIds, ...older.photoIds])] };
}

/** Mais recentes primeiro; sem data no fim. */
export function sortTrips(trips: readonly Trip[]): Trip[] {
  return [...trips].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function monthOf(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
