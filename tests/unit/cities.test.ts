import { describe, expect, it } from 'vitest';
import {
  mergePlaceSuggestions,
  normalizeSearch,
  popularSuggestions,
  searchOfflinePlaces,
} from '../../src/lib/geo/cities';

describe('busca offline de cidades e países', () => {
  it('normaliza acentos e caixa', () => {
    expect(normalizeSearch('Tóquio')).toBe('toquio');
    expect(normalizeSearch('  São Paulo  ')).toBe('sao paulo');
  });

  it('encontra cidades sem acento em múltiplos idiomas com bandeira', () => {
    const tokyoPt = searchOfflinePlaces('toquio', 'pt-BR');
    expect(tokyoPt[0]?.name).toContain('Tóquio');
    expect(tokyoPt[0]?.iso2).toBe('JP');
    expect(tokyoPt[0]?.flag).toBe('🇯🇵');

    const lisbonEn = searchOfflinePlaces('lisbon', 'en-US');
    expect(lisbonEn[0]?.name).toContain('Lisbon');
    expect(lisbonEn[0]?.iso2).toBe('PT');

    const nyEs = searchOfflinePlaces('nueva york', 'es-ES');
    expect(nyEs[0]?.name).toContain('Nueva York');
    expect(nyEs[0]?.iso2).toBe('US');
  });

  it('encontra países do mundo offline quando não é cidade', () => {
    const results = searchOfflinePlaces('islandia', 'pt-BR');
    expect(results.some((r) => r.iso2 === 'IS' && r.kind === 'country')).toBe(true);
  });

  it('deduplica sugestões muito próximas em mergePlaceSuggestions', () => {
    const merged = mergePlaceSuggestions(
      [{ name: 'Paris, França', lat: 48.8566, lon: 2.3522, iso2: 'FR', kind: 'city' }],
      [
        { name: 'Paris, France', lat: 48.86, lon: 2.35, iso2: 'FR', kind: 'online' },
        { name: 'Tóquio, Japão', lat: 35.6762, lon: 139.6503, iso2: 'JP', kind: 'online' },
      ],
    );
    expect(merged).toHaveLength(2);
    expect(merged[0]?.name).toBe('Paris, França');
    expect(merged[1]?.name).toBe('Tóquio, Japão');
  });

  it('retorna destinos populares localizados', () => {
    expect(popularSuggestions('pt-BR')).toHaveLength(4);
  });
});
