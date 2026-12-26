import { describe, expect, it } from 'vitest';
import {
  clusterLocatedItems,
  findTakeoutJsonKey,
  haversineKm,
  parseTakeoutJson,
} from '../../src/lib/photos/cluster';

describe('cluster e Takeout helpers', () => {
  it('calcula distância haversine aproximada', () => {
    // Rio de Janeiro -> São Paulo ≈ 360 km
    const spRio = haversineKm(-22.9068, -43.1729, -23.5505, -46.6333);
    expect(spRio).toBeGreaterThan(340);
    expect(spRio).toBeLessThan(380);
    expect(haversineKm(0, 0, 0, 0)).toBe(0);
  });

  it('agrupa fotos próximas e separa cidades distantes', () => {
    const clusters = clusterLocatedItems(
      [
        { lat: 48.8566, lon: 2.3522, takenAt: 2000, name: 'paris-1' },
        { lat: 48.8606, lon: 2.3376, takenAt: 1000, name: 'paris-2' },
        { lat: 35.6762, lon: 139.6503, takenAt: 3000, name: 'tokyo-1' },
      ],
      45,
    );
    expect(clusters).toHaveLength(2);
    expect(clusters[0]!.items).toHaveLength(2);
    expect(clusters[0]!.earliestTakenAt).toBe(1000);
    expect(clusters[1]!.items).toHaveLength(1);
  });

  it('lê geoDataExif, fallback geoData, ignora 0,0 e converte timestamp', () => {
    const exif = parseTakeoutJson(
      JSON.stringify({
        geoData: { latitude: 0, longitude: 0 },
        geoDataExif: { latitude: 48.8566, longitude: 2.3522 },
        photoTakenTime: { timestamp: '1718452800' },
      }),
    );
    expect(exif.gps).toEqual({ lat: 48.8566, lon: 2.3522 });
    expect(exif.takenAt).toBe(1718452800 * 1000);

    const fallback = parseTakeoutJson(
      JSON.stringify({
        geoData: { latitude: 35.68, longitude: 139.69 },
        geoDataExif: { latitude: 0, longitude: 0 },
      }),
    );
    expect(fallback.gps).toEqual({ lat: 35.68, lon: 139.69 });

    const zero = parseTakeoutJson(JSON.stringify({ geoData: { latitude: 0, longitude: 0 } }));
    expect(zero.gps).toBeNull();
  });

  it('encontra sidecars JSON do Google Takeout (padrão, supplemental, truncado e duplicado)', () => {
    const keys = new Set([
      'Takeout/Google Photos/paris.jpg.json',
      'Takeout/Google Photos/tokyo.jpg.supplemental-metadata.json',
      'Takeout/Google Photos/IMG_001.jpg(1).json',
      'Takeout/Google Photos/um_nome_de_arquivo_muito_longo_que_o_takeout_c.json',
    ]);

    expect(findTakeoutJsonKey('Takeout/Google Photos/paris.jpg', keys)).toBe('Takeout/Google Photos/paris.jpg.json');
    expect(findTakeoutJsonKey('Takeout/Google Photos/tokyo.jpg', keys)).toBe(
      'Takeout/Google Photos/tokyo.jpg.supplemental-metadata.json',
    );
    expect(findTakeoutJsonKey('Takeout/Google Photos/IMG_001(1).jpg', keys)).toBe(
      'Takeout/Google Photos/IMG_001.jpg(1).json',
    );
    expect(
      findTakeoutJsonKey(
        'Takeout/Google Photos/um_nome_de_arquivo_muito_longo_que_o_takeout_corta_com_certeza.jpg',
        keys,
      ),
    ).toBe('Takeout/Google Photos/um_nome_de_arquivo_muito_longo_que_o_takeout_c.json');
  });
});
