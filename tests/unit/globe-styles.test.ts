import { describe, expect, it } from 'vitest';
import { WORLD_STYLES } from '../../src/lib/state/style.svelte';
import {
  LAND_THRESHOLD,
  LOWPOLY_PALETTE,
  WORLD_STYLE_CONFIG,
  classifyLowPolyBiome,
  latLonToPixel,
  latLonToUv,
  lowPolyRadius,
  shadeVariantHex,
} from '../../src/lib/globe/palettes';

describe('latLonToUv / latLonToPixel', () => {
  it('mapeia centro, leste, oeste e polos conforme a convenção da SphereGeometry', () => {
    const center = latLonToUv(0, 0);
    expect(center.u).toBeCloseTo(0.5, 5);
    expect(center.v).toBeCloseTo(0.5, 5);

    const east = latLonToUv(0, 90);
    expect(east.u).toBeCloseTo(0.75, 5);
    expect(east.v).toBeCloseTo(0.5, 5);

    const west = latLonToUv(0, -90);
    expect(west.u).toBeCloseTo(0.25, 5);
    expect(west.v).toBeCloseTo(0.5, 5);

    const north = latLonToUv(90, 0);
    expect(north.v).toBe(0);

    const south = latLonToUv(-90, 0);
    expect(south.v).toBe(1);
  });

  it('converte para pixels dentro dos limites do canvas', () => {
    const w = 1024;
    const h = 512;

    expect(latLonToPixel(0, 0, w, h)).toEqual({ px: Math.round(0.5 * (w - 1)), py: Math.round(0.5 * (h - 1)) });
    expect(latLonToPixel(0, 90, w, h).px).toBe(Math.round(0.75 * (w - 1)));
    expect(latLonToPixel(0, -90, w, h).px).toBe(Math.round(0.25 * (w - 1)));
    expect(latLonToPixel(90, 0, w, h).py).toBe(0);
    expect(latLonToPixel(-90, 0, w, h).py).toBe(h - 1);
  });

  it('faz wrap de longitudes fora de [-180, 180]', () => {
    expect(latLonToUv(0, 270).u).toBeCloseTo(latLonToUv(0, -90).u, 5);
    expect(latLonToUv(0, -270).u).toBeCloseTo(latLonToUv(0, 90).u, 5);
  });
});

describe('classifyLowPolyBiome', () => {
  it('classifica oceano profundo, médio e água costeira', () => {
    expect(
      classifyLowPolyBiome({ isLand: false, elevation: 0, r: 0.04, g: 0.12, b: 0.28, absLat: 0.2 }).name,
    ).toBe('deep-ocean');

    expect(
      classifyLowPolyBiome({ isLand: false, elevation: 0, r: 0.12, g: 0.28, b: 0.48, absLat: 0.2 }).name,
    ).toBe('mid-ocean');

    expect(
      classifyLowPolyBiome({ isLand: false, elevation: 0, r: 0.06, g: 0.18, b: 0.32, absLat: 0.2, nearLand: true })
        .name,
    ).toBe('coastal-water');
  });

  it('classifica floresta, deserto, montanha e neve polar', () => {
    expect(
      classifyLowPolyBiome({ isLand: true, elevation: 0.15, r: 0.14, g: 0.28, b: 0.12, absLat: 0.1 }).name,
    ).toBe('forest');

    expect(
      classifyLowPolyBiome({ isLand: true, elevation: 0.2, r: 0.72, g: 0.62, b: 0.38, absLat: 0.25 }).name,
    ).toBe('desert');

    expect(
      classifyLowPolyBiome({ isLand: true, elevation: 0.7, r: 0.45, g: 0.42, b: 0.38, absLat: 0.3 }).name,
    ).toBe('mountain');

    expect(
      classifyLowPolyBiome({ isLand: true, elevation: 0.25, r: 0.85, g: 0.86, b: 0.88, absLat: 0.85 }).name,
    ).toBe('polar-snow');
  });

  it('retorna sempre uma cor hex válida da paleta', () => {
    const result = classifyLowPolyBiome({
      isLand: true,
      elevation: 0.3,
      r: 0.55,
      g: 0.48,
      b: 0.25,
      absLat: 0.15,
    });
    expect(result.hex).toBe(LOWPOLY_PALETTE[result.name]);
    expect(result.hex).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe('lowPolyRadius / shadeVariantHex', () => {
  it('mantém oceano em raio 1 e eleva terra sem ultrapassar os marcadores do lowpoly', () => {
    expect(lowPolyRadius(false, 0.5)).toBe(1);
    expect(lowPolyRadius(true, 0)).toBeGreaterThan(1);
    expect(lowPolyRadius(true, 1)).toBeGreaterThan(lowPolyRadius(true, 0.2));
    expect(lowPolyRadius(true, 1)).toBeLessThan(WORLD_STYLE_CONFIG.lowpoly.markerBaseRadius);
    expect(LAND_THRESHOLD).toBeCloseTo(0.68, 5);
  });

  it('gera micro-variação determinística em formato hex válido', () => {
    const a = shadeVariantHex('#3d7d4d', 42);
    const b = shadeVariantHex('#3d7d4d', 42);
    const c = shadeVariantHex('#3d7d4d', 99);
    expect(a).toBe(b);
    expect(a).toMatch(/^#[0-9a-f]{6}$/i);
    expect(c).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe('WORLD_STYLE_CONFIG', () => {
  it('possui configuração válida para todos os 4 estilos com raios seguros', () => {
    for (const style of WORLD_STYLES) {
      const cfg = WORLD_STYLE_CONFIG[style];
      expect(cfg.markerBaseRadius).toBeGreaterThan(1);
      expect(cfg.markerCardRadius).toBeGreaterThan(cfg.markerBaseRadius);
      expect(cfg.markerDotColor).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(WORLD_STYLE_CONFIG.lowpoly.markerBaseRadius).toBeGreaterThan(
      WORLD_STYLE_CONFIG.realistic.markerBaseRadius,
    );
    expect(WORLD_STYLE_CONFIG.realistic.showAtmosphere).toBe(true);
    expect(WORLD_STYLE_CONFIG.realistic.showStars).toBe(true);
    expect(WORLD_STYLE_CONFIG.lowpoly.showAtmosphere).toBe(false);
    expect(WORLD_STYLE_CONFIG.cartoon.showAtmosphere).toBe(false);
    expect(WORLD_STYLE_CONFIG.atlas.showAtmosphere).toBe(false);
  });
});
