import { describe, expect, it } from 'vitest';
import { isValidDate, mergeTrip, newTrip, sortTrips } from '../../src/lib/domain/album';
import { toLatLon, toVector } from '../../src/lib/globe/globe';

describe('álbum', () => {
  it('ao juntar, vale o texto mais novo e nenhuma foto se perde', () => {
    const local = { ...newTrip(1, 2, 100), id: 'a', name: 'novo', photoIds: ['1', '2'], updatedAt: 200 };
    const old = { ...local, name: 'antigo', photoIds: ['2', '3'], updatedAt: 100 };
    expect(mergeTrip(local, old)).toMatchObject({ name: 'novo', photoIds: ['1', '2', '3'] });
    expect(mergeTrip(old, local)).toMatchObject({ name: 'novo', photoIds: ['1', '2', '3'] });
    expect(mergeTrip(undefined, old)).toBe(old);
  });

  it('ordena da mais recente para a mais antiga, sem data no fim', () => {
    const trips = ['2023-01', '', '2024-06'].map((date) => ({ ...newTrip(0, 0, 1), date }));
    expect(sortTrips(trips).map((trip) => trip.date)).toEqual(['2024-06', '2023-01', '']);
  });

  it('valida datas', () => {
    expect(['', '2024-12'].every(isValidDate)).toBe(true);
    expect(['2024-13', '2024', 'x'].some(isValidDate)).toBe(false);
  });
});

describe('coordenadas', () => {
  it.each([[-23.55, -46.63], [35.67, 139.65], [-33.86, 151.2], [0, 180], [64.1, -21.9]])('ida e volta %f, %f', (lat, lon) => {
    const point = toLatLon(toVector(lat, lon));
    expect(point.lat).toBeCloseTo(lat, 5);
    expect(Math.abs(point.lon)).toBeCloseTo(Math.abs(lon), 5);
  });
  it('leste de Greenwich fica em -Z, como na textura', () => {
    expect(toVector(0, 90).z).toBeCloseTo(-1);
  });
});
