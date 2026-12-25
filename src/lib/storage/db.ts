import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { mergeTrip, type Photo, type Trip } from '../domain/album';

interface Schema extends DBSchema {
  trips: { key: string; value: Trip };
  photos: { key: string; value: Photo; indexes: { tripId: string } };
}

let connection: Promise<IDBPDatabase<Schema>> | undefined;

function db() {
  // Nome antigo do app, mantido de propósito: trocar esconderia os álbuns já salvos.
  connection ??= openDB<Schema>('photo-earth', 1, {
    // Para mudar o esquema: aumentar a versão e acrescentar um passo, sem editar os anteriores.
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore('trips', { keyPath: 'id' });
        database.createObjectStore('photos', { keyPath: 'id' }).createIndex('tripId', 'tripId');
      }
    },
    terminated() {
      connection = undefined;
    },
  }).catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export const listTrips = async () => (await db()).getAll('trips');
export const getPhoto = async (id: string) => (await db()).get('photos', id);
export const putTrip = async (trip: Trip) => void (await (await db()).put('trips', trip));

/** Grava a foto e a viagem juntas: nunca sobra uma sem a outra. */
export async function putPhoto(photo: Photo, trip: Trip) {
  const tx = (await db()).transaction(['trips', 'photos'], 'readwrite');
  await Promise.all([tx.objectStore('photos').put(photo), tx.objectStore('trips').put(trip), tx.done]);
}

export async function deletePhoto(id: string, trip: Trip) {
  const tx = (await db()).transaction(['trips', 'photos'], 'readwrite');
  await Promise.all([tx.objectStore('photos').delete(id), tx.objectStore('trips').put(trip), tx.done]);
}

export async function deleteTrip(id: string) {
  const tx = (await db()).transaction(['trips', 'photos'], 'readwrite');
  const photos = tx.objectStore('photos');
  const keys = await photos.index('tripId').getAllKeys(id);
  await Promise.all([...keys.map((key) => photos.delete(key)), tx.objectStore('trips').delete(id), tx.done]);
}

/** Importa tudo em uma única transação: ou entra o backup inteiro, ou nada muda. */
export async function mergeAlbum(trips: Trip[], photos: Photo[]) {
  const tx = (await db()).transaction(['trips', 'photos'], 'readwrite');
  const tripStore = tx.objectStore('trips');
  const photoStore = tx.objectStore('photos');
  const work = async () => {
    for (const trip of trips) await tripStore.put(mergeTrip(await tripStore.get(trip.id), trip));
    for (const photo of photos) await photoStore.put(photo);
  };
  await Promise.all([work(), tx.done]);
}
