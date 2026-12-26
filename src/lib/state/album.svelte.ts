import { monthOf, newTrip, sortTrips, type Photo, type Trip } from '../domain/album';
import { reverseGeocode } from '../geo';
import { findCountryAt, getCountryName } from '../geo/countries';
import { i18n, t } from '../i18n/index.svelte';
import { clusterLocatedItems, haversineKm } from '../photos/cluster';
import { processPhoto, readMeta } from '../photos/process';
import type { LocatedPhotoFile } from '../photos/takeout';
import * as db from '../storage/db';
import { toasts } from './toasts.svelte';

const BACKUP_KEY = 'photo-earth:last-backup';
const CHANGE_KEY = 'photo-earth:last-change';
const SAMPLES = [
  { file: 'paris.jpg', lat: 48.8566, lon: 2.3522, date: '2024-06' },
  { file: 'newyork.jpg', lat: 40.7128, lon: -74.006, date: '2024-09' },
  { file: 'greatwallofchina.jpg', lat: 40.4319, lon: 116.5704, date: '2023-10' },
  { file: 'newzealand.jpg', lat: -39.2817, lon: 175.5685, date: '2023-02' },
  { file: 'bahamas.jpg', lat: 25.0343, lon: -77.3963, date: '2022-12' },
];
const SAMPLE_NAMES = {
  'pt-BR': ['Paris, França', 'Nova York, Estados Unidos', 'Muralha da China', 'Taranaki, Nova Zelândia', 'Nassau, Bahamas'],
  'en-US': ['Paris, France', 'New York, United States', 'Great Wall of China', 'Taranaki, New Zealand', 'Nassau, Bahamas'],
  'es-ES': ['París, Francia', 'Nueva York, Estados Unidos', 'Muralla China', 'Taranaki, Nueva Zelanda', 'Nassau, Bahamas'],
};

const readTime = (key: string) => Number(localStorage.getItem(key)) || 0;

/** Estado do álbum. Toda mudança vai para o IndexedDB na hora; não existe botão salvar. */
class Album {
  trips = $state.raw<Trip[]>([]);
  status = $state<'loading' | 'ready' | 'failed'>('loading');
  processing = $state<{ tripId: string; done: number; total: number } | null>(null);
  lastBackup = $state(readTime(BACKUP_KEY));
  lastChange = $state(readTime(CHANGE_KEY));
  #pending = $state(0);
  #queue: Promise<unknown> = Promise.resolve();
  // Outra aba aberta com o mesmo álbum recarrega quando algo muda aqui.
  #channel = new BroadcastChannel('photo-earth');

  sorted = $derived(sortTrips(this.trips));
  saving = $derived(this.#pending > 0);

  constructor() {
    this.#channel.onmessage = () => void this.load();
  }

  async load() {
    try {
      this.trips = await db.listTrips();
      this.status = 'ready';
    } catch (error) {
      console.error(error);
      this.status = 'failed';
    }
  }

  find = (id: string | null) => this.trips.find((trip) => trip.id === id);
  getPhoto = (id: string): Promise<Photo | undefined> => db.getPhoto(id);

  /** Escritas em fila: a ordem no disco é a mesma da tela. */
  #write(work: () => Promise<unknown>): Promise<boolean> {
    this.#pending++;
    const run = this.#queue.then(work).then(
      () => {
        this.lastChange = Date.now();
        localStorage.setItem(CHANGE_KEY, String(this.lastChange));
        this.#channel.postMessage('changed');
        return true;
      },
      (error) => {
        console.error(error);
        toasts.show(t('save.failed'), { tone: 'error' });
        return false;
      },
    );
    this.#queue = run.finally(() => this.#pending--);
    return run;
  }

  #patch(id: string, change: (trip: Trip) => Partial<Trip>) {
    this.trips = this.trips.map((trip) => (trip.id === id ? { ...trip, ...change(trip), updatedAt: Date.now() } : trip));
  }

  /** Lê o estado na hora de gravar: edições feitas enquanto a fila andava não se perdem. */
  #persist(id: string) {
    return this.#write(async () => {
      const trip = this.find(id);
      if (trip) await db.putTrip(trip);
    });
  }

  create(lat: number, lon: number, name = ''): Trip {
    const trip = { ...newTrip(lat, lon), name };
    this.trips = [...this.trips, trip];
    void this.#persist(trip.id);
    // Pede ao navegador para não apagar o álbum quando faltar espaço.
    void navigator.storage?.persist?.();
    if (!name) void this.#fillName(trip);
    return trip;
  }

  async #fillName({ id, lat, lon }: Trip) {
    const name = await reverseGeocode(lat, lon, i18n.lang);
    if (name && this.find(id)?.name === '') this.update(id, { name });
  }

  update(id: string, patch: Partial<Pick<Trip, 'name' | 'date' | 'notes'>>) {
    this.#patch(id, () => patch);
    void this.#persist(id);
  }

  remove(id: string) {
    this.trips = this.trips.filter((trip) => trip.id !== id);
    void this.#write(() => db.deleteTrip(id));
  }

  removePhoto(tripId: string, photoId: string) {
    this.#patch(tripId, (trip) => ({ photoIds: trip.photoIds.filter((id) => id !== photoId) }));
    void this.#write(async () => {
      const trip = this.find(tripId);
      if (trip) await db.deletePhoto(photoId, trip);
    });
  }

  /** Uma foto por vez: pouca memória no celular, e o que já entrou fica salvo se o app fechar. */
  async addPhotos(tripId: string, files: File[], overrides?: (number | null)[]) {
    if (this.processing || !files.length) return;
    const failed: string[] = [];
    this.processing = { tripId, done: 0, total: files.length };
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]!;
        const fallbackTakenAt = overrides?.[i] ?? null;
        try {
          const meta = await readMeta(file);
          const photo = await processPhoto(file, tripId, {
            takenAt: meta.takenAt ?? fallbackTakenAt,
            gps: meta.gps,
          });
          const include = (trip: Trip) => ({
            photoIds: [...trip.photoIds, photo.id],
            date: trip.date || (photo.takenAt ? monthOf(photo.takenAt) : ''),
          });
          const saved = await this.#write(async () => {
            const trip = this.find(tripId);
            if (!trip) return;
            await db.putPhoto(photo, { ...trip, ...include(trip), updatedAt: Date.now() });
            // Só aparece depois de gravada.
            this.#patch(tripId, include);
          });
          if (!saved || !this.find(tripId)) return;
        } catch (error) {
          console.error(file.name, error);
          failed.push(file.name);
        }
        this.processing = { ...this.processing, done: this.processing.done + 1 };
      }
    } finally {
      this.processing = null;
      if (failed.length) toasts.show(t('trip.photosFailed', { n: failed.length, names: failed.slice(0, 3).join(', ') }), { tone: 'error' });
    }
  }

  /** Primeira localização encontrada nas fotos. */
  async locate(files: File[]) {
    for (const file of files) {
      const { gps } = await readMeta(file);
      if (gps) return gps;
    }
    return null;
  }

  /** Lê GPS e data de todas as fotos do lote (para agrupamento automático por localização). */
  async locateAll(files: File[]): Promise<{ located: LocatedPhotoFile[]; unlocated: File[] }> {
    const located: LocatedPhotoFile[] = [];
    const unlocated: File[] = [];
    for (const file of files) {
      const meta = await readMeta(file);
      if (meta.gps) located.push({ file, lat: meta.gps.lat, lon: meta.gps.lon, takenAt: meta.takenAt });
      else unlocated.push(file);
    }
    return { located, unlocated };
  }

  /** Agrupa fotos com coordenadas em viagens próximas no globo, reaproveitando viagens existentes. */
  async importLocated(
    items: readonly LocatedPhotoFile[],
    onProgress?: (info: { done: number; total: number }) => void,
  ): Promise<{ tripsCreated: number; photosAdded: number; countries: number; firstTripId?: string }> {
    if (!items.length) return { tripsCreated: 0, photosAdded: 0, countries: 0 };
    const clusters = clusterLocatedItems(items, 45);
    let tripsCreated = 0;
    let photosAdded = 0;
    let done = 0;
    let firstTripId: string | undefined;
    const countrySet = new Set<string>();

    for (const cluster of clusters) {
      const clusterMonth = cluster.earliestTakenAt ? monthOf(cluster.earliestTakenAt) : '';
      const existing = this.trips.find(
        (trip) =>
          haversineKm(trip.lat, trip.lon, cluster.lat, cluster.lon) <= 20 &&
          (!clusterMonth || !trip.date || trip.date === clusterMonth),
      );
      const country = findCountryAt(cluster.lat, cluster.lon);
      if (country?.iso2) countrySet.add(country.iso2);

      let target = existing;
      if (!target) {
        const offlineName = country ? getCountryName(country.iso2, country.fallbackName, i18n.lang) : '';
        target = this.create(cluster.lat, cluster.lon, '');
        if (offlineName) this.update(target.id, { name: offlineName });
        if (clusterMonth) this.update(target.id, { date: clusterMonth });
        tripsCreated++;
      }
      firstTripId ??= target.id;

      await this.addPhotos(
        target.id,
        cluster.items.map((item) => item.file),
        cluster.items.map((item) => item.takenAt),
      );
      photosAdded += cluster.items.length;
      done += cluster.items.length;
      onProgress?.({ done, total: items.length });
    }

    return { tripsCreated, photosAdded, countries: countrySet.size, firstTripId };
  }

  async addSamples() {
    const names = SAMPLE_NAMES[i18n.lang];
    for (const [index, sample] of SAMPLES.entries()) {
      const response = await fetch(`./samples/${sample.file}`);
      if (!response.ok) throw new Error(`sample ${response.status}`);
      const file = new File([await response.blob()], sample.file, { type: 'image/jpeg' });
      const trip = this.create(sample.lat, sample.lon, names[index]);
      this.update(trip.id, { date: sample.date });
      await this.addPhotos(trip.id, [file]);
    }
  }

  async merge(trips: Trip[], photos: Photo[]) {
    const ok = await this.#write(() => db.mergeAlbum(trips, photos));
    if (ok) await this.load();
    return ok;
  }

  markBackup() {
    this.lastBackup = Date.now();
    localStorage.setItem(BACKUP_KEY, String(this.lastBackup));
  }
}

export const album = new Album();
