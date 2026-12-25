import { BlobReader, BlobWriter, TextReader, TextWriter, ZipReader, ZipWriter } from '@zip.js/zip.js';
import { describe, expect, it } from 'vitest';
import { createArchive, readArchive } from '../../src/lib/backup/archive';
import { newTrip, type Photo, type Trip } from '../../src/lib/domain/album';

const photo = (id: string, tripId: string): Photo => ({
  id, tripId, name: `${id}.jpg`, width: 10, height: 20, takenAt: 1700000000000,
  image: new Blob([`imagem ${id}`], { type: 'image/jpeg' }),
  thumb: new Blob([`mini ${id}`], { type: 'image/jpeg' }),
});
function sample() {
  const trip: Trip = { ...newTrip(-23.5, -46.6), name: 'São Paulo / <b>Centro</b>', date: '2024-05', notes: 'linha 1\nlinha 2', photoIds: ['p1', 'p2'] };
  const photos = new Map(trip.photoIds.map((id) => [id, photo(id, trip.id)]));
  return { trip, photos, archive: () => createArchive([trip], async (id) => photos.get(id)) };
}
async function withManifest(change: (manifest: any) => unknown) {
  const reader = new ZipReader(new BlobReader(await sample().archive()));
  const writer = new ZipWriter(new BlobWriter());
  for (const entry of await reader.getEntries()) {
    if (entry.directory) continue;
    if (entry.filename === 'album.json') {
      const manifest = JSON.parse(await entry.getData(new TextWriter()));
      await writer.add(entry.filename, new TextReader(JSON.stringify(change(manifest) ?? manifest)));
    } else await writer.add(entry.filename, new BlobReader(await entry.getData(new BlobWriter())));
  }
  return writer.close();
}

describe('arquivo de backup', () => {
  it('ida e volta preserva viagem e bytes das fotos', async () => {
    const { trip, archive } = sample();
    const restored = await readArchive(await archive());
    expect(restored.trips).toEqual([trip]);
    expect(restored.photos.map((item) => item.id)).toEqual(['p1', 'p2']);
    expect(await restored.photos[0]!.image.text()).toBe('imagem p1');
    expect(await restored.photos[1]!.thumb.text()).toBe('mini p2');
    expect(restored.photos[0]!.image.type).toBe('image/jpeg');
  });

  it('é um ZIP legível sem o app, com HTML escapado', async () => {
    const entries = await new ZipReader(new BlobReader(await sample().archive())).getEntries();
    expect(entries.map((entry) => entry.filename)).toContain('fotos/001 Sao Paulo  bCentrob/0001.jpg');
    const index = entries.find((entry) => entry.filename === 'index.html');
    const html = index && !index.directory ? await index.getData(new TextWriter()) : '';
    expect(html).toContain('São Paulo');
    expect(html).not.toContain('<b>');
  });

  it('recusa o que não é backup', async () => {
    await expect(readArchive(new Blob(['oi']))).rejects.toMatchObject({ code: 'not-archive' });
    await expect(readArchive(await withManifest((manifest) => { manifest.format = 'outro'; }))).rejects.toMatchObject({ code: 'not-archive' });
  });
  it('avisa quando veio de uma versão mais nova', async () => {
    await expect(readArchive(await withManifest((manifest) => { manifest.version = 99; }))).rejects.toMatchObject({ code: 'newer-version' });
  });
  it.each<[string, (manifest: any) => void]>([
    ['foto ausente', (manifest) => { manifest.trips[0].photos[0].image = 'fotos/sumiu.jpg'; }],
    ['tipo proibido', (manifest) => { manifest.trips[0].photos[0].image = 'index.html'; }],
    ['latitude inválida', (manifest) => { manifest.trips[0].lat = 900; }],
    ['data inválida', (manifest) => { manifest.trips[0].date = 'ontem'; }],
    ['viagens fora do formato', (manifest) => { manifest.trips = {}; }],
  ])('recusa backup danificado: %s', async (_, change) => {
    await expect(readArchive(await withManifest(change))).rejects.toMatchObject({ code: 'corrupt' });
  });
});
