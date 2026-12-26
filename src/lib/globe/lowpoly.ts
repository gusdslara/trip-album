import {
  AmbientLight,
  BufferAttribute,
  Color,
  DirectionalLight,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Texture,
} from 'three/webgpu';
import {
  COUNTRY_PALETTES,
  VISITED_COUNTRY_COLOR,
  findCountryAt,
} from '../geo/countries';
import {
  LAND_THRESHOLD,
  classifyLowPolyBiome,
  latLonToPixel,
  lowPolyRadius,
  shadeVariantHex,
} from './palettes';

const SAMPLE_W = 1024;
const SAMPLE_H = 512;
const RAD = Math.PI / 180;

export interface LowPolyWorld {
  group: Group;
  updateColors(countryColors: boolean, visitedIso2: ReadonlySet<string>): void;
  dispose(): void;
}

interface ImageSampler {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

function createSampler(image: unknown, width: number, height: number): ImageSampler {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Falha ao criar canvas 2D para amostragem do globo low-poly.');
  ctx.drawImage(image as CanvasImageSource, 0, 0, width, height);
  return {
    width,
    height,
    data: ctx.getImageData(0, 0, width, height).data,
  };
}

function sampleAt(sampler: ImageSampler, lat: number, lon: number): [number, number, number] {
  const { px, py } = latLonToPixel(lat, lon, sampler.width, sampler.height);
  const idx = (py * sampler.width + px) * 4;
  return [
    (sampler.data[idx] ?? 0) / 255,
    (sampler.data[idx + 1] ?? 0) / 255,
    (sampler.data[idx + 2] ?? 0) / 255,
  ];
}

function vectorToLatLon(v: Vector3): { lat: number; lon: number } {
  const len = v.length() || 1;
  const nx = v.x / len;
  const ny = Math.min(1, Math.max(-1, v.y / len));
  const nz = v.z / len;
  return { lat: Math.asin(ny) / RAD, lon: Math.atan2(-nz, nx) / RAD };
}

function hasNearbyLand(surface: ImageSampler, lat: number, lon: number): boolean {
  const offsets: [number, number][] = [
    [2.2, 0],
    [-2.2, 0],
    [0, 2.8],
    [0, -2.8],
    [1.6, 2.0],
    [-1.6, -2.0],
    [1.6, -2.0],
    [-1.6, 2.0],
  ];
  for (const [dLat, dLon] of offsets) {
    const clampedLat = Math.min(89.5, Math.max(-89.5, lat + dLat));
    const [, g] = sampleAt(surface, clampedLat, lon + dLon);
    if (g > LAND_THRESHOLD) return true;
  }
  return false;
}

export function buildLowPolyWorld(mapTexture: Texture, surfaceTexture: Texture): LowPolyWorld {
  const colorSampler = createSampler(mapTexture.image, SAMPLE_W, SAMPLE_H);
  const surfaceSampler = createSampler(surfaceTexture.image, SAMPLE_W, SAMPLE_H);

  // Detalhe 18 => 20 * 19^2 = 7.220 triângulos (leve no SwiftShader e bem facetado).
  const baseGeometry = new IcosahedronGeometry(1, 18);
  const posAttr = baseGeometry.getAttribute('position') as BufferAttribute;
  const vertex = new Vector3();

  // Desloca vértices ANTES do toNonIndexed para manter a malha contínua sem rachaduras.
  for (let i = 0; i < posAttr.count; i++) {
    vertex.fromBufferAttribute(posAttr, i);
    const { lat, lon } = vectorToLatLon(vertex);
    const [elev, rough] = sampleAt(surfaceSampler, lat, lon);
    const isLand = rough > LAND_THRESHOLD;
    const radius = lowPolyRadius(isLand, elev);
    vertex.normalize().multiplyScalar(radius);
    posAttr.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
  posAttr.needsUpdate = true;

  const geometry = baseGeometry.toNonIndexed();
  baseGeometry.dispose();
  geometry.computeVertexNormals();

  const nonIndexedPos = geometry.getAttribute('position') as BufferAttribute;
  const triCount = nonIndexedPos.count / 3;
  const biomeHexes = new Array<string>(triCount);
  const countryIso2 = new Array<string | null>(triCount);
  const countryColorIndices = new Array<number>(triCount);
  const triSeeds = new Float32Array(triCount);
  const colors = new Float32Array(nonIndexedPos.count * 3);
  const vA = new Vector3();
  const vB = new Vector3();
  const vC = new Vector3();
  const centroid = new Vector3();
  const color = new Color();

  for (let i = 0; i < nonIndexedPos.count; i += 3) {
    const tri = i / 3;
    vA.fromBufferAttribute(nonIndexedPos, i);
    vB.fromBufferAttribute(nonIndexedPos, i + 1);
    vC.fromBufferAttribute(nonIndexedPos, i + 2);

    const anyLandVertex = vA.length() > 1.005 || vB.length() > 1.005 || vC.length() > 1.005;

    centroid.copy(vA).add(vB).add(vC).divideScalar(3);
    const { lat, lon } = vectorToLatLon(centroid);
    const [elev, rough] = sampleAt(surfaceSampler, lat, lon);
    const [r, g, b] = sampleAt(colorSampler, lat, lon);
    const isLand = rough > LAND_THRESHOLD;
    const nearLand = !isLand && (anyLandVertex || rough > 0.56 || hasNearbyLand(surfaceSampler, lat, lon));
    const absLat = Math.abs(lat) / 90;

    const biome = classifyLowPolyBiome({
      isLand,
      elevation: elev,
      r,
      g,
      b,
      absLat,
      nearLand,
    });

    const country = isLand ? findCountryAt(lat, lon) : null;
    biomeHexes[tri] = biome.hex;
    countryIso2[tri] = country?.iso2 || null;
    countryColorIndices[tri] = country ? country.colorIndex : -1;
    triSeeds[tri] = tri + centroid.x * 13.7 + centroid.y * 29.3 + centroid.z * 7.1;
  }

  const colorAttr = new BufferAttribute(colors, 3);
  geometry.setAttribute('color', colorAttr);

  let appliedKey = '';
  const applyColors = (countryColors: boolean, visitedIso2: ReadonlySet<string>) => {
    const key = countryColors ? `1|${[...visitedIso2].sort().join(',')}` : '0';
    if (key === appliedKey) return;
    appliedKey = key;
    const palette = COUNTRY_PALETTES.lowpoly;
    const visitedHex = VISITED_COUNTRY_COLOR.lowpoly;

    for (let tri = 0; tri < triCount; tri++) {
      let baseHex = biomeHexes[tri]!;
      const cIdx = countryColorIndices[tri]!;
      if (countryColors && cIdx >= 0) {
        const iso2 = countryIso2[tri];
        baseHex = iso2 && visitedIso2.has(iso2) ? visitedHex : (palette[cIdx % palette.length] ?? baseHex);
      }
      // color.set() já converte o hex sRGB para linear internamente no Three.js.
      color.set(shadeVariantHex(baseHex, triSeeds[tri]!));

      const baseOffset = tri * 9;
      for (let k = 0; k < 3; k++) {
        const offset = baseOffset + k * 3;
        colors[offset] = color.r;
        colors[offset + 1] = color.g;
        colors[offset + 2] = color.b;
      }
    }
    colorAttr.needsUpdate = true;
  };

  applyColors(false, new Set());

  const material = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.88,
    metalness: 0,
  });

  const mesh = new Mesh(geometry, material);

  // Iluminação crisp de estúdio: ativa apenas enquanto este grupo estiver visível.
  const keyLight = new DirectionalLight('#fff4df', 2.35);
  keyLight.position.set(-2.6, 3.0, 2.8);
  const fillLight = new DirectionalLight('#d6e5f5', 0.85);
  fillLight.position.set(2.8, -1.2, 1.8);
  const ambientLight = new AmbientLight('#dbe3ee', 0.95);

  const group = new Group();
  group.name = 'world-lowpoly';
  group.add(mesh, keyLight, fillLight, ambientLight);

  return {
    group,
    updateColors: applyColors,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
