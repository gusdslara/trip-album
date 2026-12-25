import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { newTrip, type Photo } from '../../src/lib/domain/album';
import * as db from '../../src/lib/storage/db';

const photo = (id: string, tripId: string): Photo => ({ id, tripId, name: id, width: 1, height: 1, takenAt: null, image: new Blob(['x']), thumb: new Blob(['x']) });

it('importar junta, repetir não duplica e excluir leva as fotos', async () => {
  const trip = { ...newTrip(1, 1), id: 't', photoIds: ['a'] };
  await db.putPhoto(photo('a', 't'), trip);
  const incoming = { ...trip, name: 'importada', photoIds: ['b'], updatedAt: trip.updatedAt + 1 };
  await db.mergeAlbum([incoming], [photo('b', 't')]);
  await db.mergeAlbum([incoming], [photo('b', 't')]);
  expect(await db.listTrips()).toMatchObject([{ name: 'importada', photoIds: ['b', 'a'] }]);
  await db.deleteTrip('t');
  expect(await db.listTrips()).toEqual([]);
  expect(await db.getPhoto('a')).toBeUndefined();
});
