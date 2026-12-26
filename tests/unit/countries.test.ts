import { neighbors } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { describe, expect, it } from 'vitest';
import worldAtlas from 'world-atlas/countries-110m.json';
import {
  COUNTRY_PALETTES,
  findCountryAt,
  getBorderArcs,
  getCountries,
  getCountryName,
  getVisitedCountryIso2,
  iso2ToFlagEmoji,
} from '../../src/lib/geo/countries';

describe('countries geo engine', () => {
  it('converte ISO2 em emoji de bandeira', () => {
    expect(iso2ToFlagEmoji('BR')).toBe('🇧🇷');
    expect(iso2ToFlagEmoji('jp')).toBe('🇯🇵');
    expect(iso2ToFlagEmoji('FR')).toBe('🇫🇷');
    expect(iso2ToFlagEmoji('')).toBe('');
  });

  it('resolve nomes localizados via Intl.DisplayNames', () => {
    expect(getCountryName('BR', 'Brazil', 'pt-BR')).toBe('Brasil');
    expect(getCountryName('JP', 'Japan', 'pt-BR')).toBe('Japão');
    expect(getCountryName('FR', 'France', 'en-US')).toBe('France');
    expect(getCountryName('XK', 'Kosovo', 'pt-BR')).toBe('Kosovo');
  });

  it('identifica países offline por coordenadas conhecidas e retorna null no oceano', () => {
    expect(findCountryAt(-15.79, -47.88)?.iso2).toBe('BR');
    expect(findCountryAt(48.8566, 2.3522)?.iso2).toBe('FR');
    expect(findCountryAt(35.6895, 139.6917)?.iso2).toBe('JP');
    expect(findCountryAt(40.7128, -74.006)?.iso2).toBe('US');
    expect(findCountryAt(0, -30)).toBeNull();
  });

  it('calcula países visitados únicos', () => {
    const visited = getVisitedCountryIso2([
      { lat: -22.9, lon: -43.2 },
      { lat: -23.5, lon: -46.6 },
      { lat: 48.85, lon: 2.35 },
      { lat: 0, lon: -30 },
    ]);
    expect([...visited].sort()).toEqual(['BR', 'FR']);
  });

  it('atribui cores distintas a todos os países vizinhos e cobre todos os estilos', () => {
    const topology = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
    const adj = neighbors(topology.objects.countries.geometries);
    const countries = getCountries();
    expect(countries.length).toBeGreaterThanOrEqual(170);

    for (let i = 0; i < Math.min(adj.length, countries.length); i++) {
      const c = countries[i]!;
      for (const nbIdx of adj[i]!) {
        // topojson.neighbors pode incluir self-loop em arcos internos (ex.: Coreia do Norte).
        if (nbIdx === i) continue;
        const nb = countries[nbIdx];
        if (!nb) continue;
        expect(c.colorIndex).not.toBe(nb.colorIndex);
      }
    }

    for (const palette of Object.values(COUNTRY_PALETTES)) {
      expect(palette).toHaveLength(8);
    }
    expect(getBorderArcs().length).toBeGreaterThan(100);
  });
});
