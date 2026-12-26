import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  SphereGeometry,
} from 'three/webgpu';
import {
  BORDER_LINE_STYLE,
  COUNTRY_PALETTES,
  VISITED_COUNTRY_COLOR,
  getBorderArcs,
  getCountries,
  getInternalBorderArcs,
  type LonLat,
} from '../geo/countries';
import type { WorldStyle } from '../state/style.svelte';

const RAD = Math.PI / 180;
const SUBDIV_DEG = 2.5;
const OVERLAY_W = 2048;
const OVERLAY_H = 1024;

function lonLatToUnitVec(lon: number, lat: number): [number, number, number] {
  const cos = Math.cos(lat * RAD);
  return [cos * Math.cos(lon * RAD), Math.sin(lat * RAD), -cos * Math.sin(lon * RAD)];
}

function buildArcGeometry(arcs: LonLat[][]): BufferGeometry {
  const positions: number[] = [];

  for (const arc of arcs) {
    for (let i = 0; i < arc.length - 1; i++) {
      const [lon1, lat1] = arc[i]!;
      const [lon2, lat2] = arc[i + 1]!;
      // Pula saltos do antimeridiano.
      if (Math.abs(lon2 - lon1) > 180) continue;
      const dist = Math.hypot(lon2 - lon1, lat2 - lat1);
      const steps = Math.max(1, Math.ceil(dist / SUBDIV_DEG));
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const [x0, y0, z0] = lonLatToUnitVec(lon1 + (lon2 - lon1) * t0, lat1 + (lat2 - lat1) * t0);
        const [x1, y1, z1] = lonLatToUnitVec(lon1 + (lon2 - lon1) * t1, lat1 + (lat2 - lat1) * t1);
        positions.push(x0, y0, z0, x1, y1, z1);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  return geometry;
}

export interface CountryBordersLayer {
  lines: Group;
  applyStyle(style: WorldStyle): void;
  dispose(): void;
}

/**
 * Constrói fronteiras unitárias para os 4 estilos:
 * - realistic: todas as fronteiras (incluindo costas)
 * - lowpoly / cartoon / atlas: apenas fronteiras internas (evita linhas soltas na costa/silhueta)
 */
export function buildCountryBorders(initialStyle: WorldStyle): CountryBordersLayer {
  const allGeo = buildArcGeometry(getBorderArcs());
  const internalGeo = buildArcGeometry(getInternalBorderArcs());

  const styleCfg = BORDER_LINE_STYLE[initialStyle];
  const material = new LineBasicMaterial({
    color: new Color(styleCfg.color),
    transparent: true,
    opacity: styleCfg.opacity,
    depthWrite: false,
  });

  const allLines = new LineSegments(allGeo, material);
  allLines.name = 'country-borders-all';
  allLines.renderOrder = 2;

  const internalLines = new LineSegments(internalGeo, material);
  internalLines.name = 'country-borders-internal';
  internalLines.renderOrder = 2;

  const group = new Group();
  group.name = 'country-borders';
  group.add(allLines, internalLines);

  const layer: CountryBordersLayer = {
    lines: group,
    applyStyle(style: WorldStyle) {
      const cfg = BORDER_LINE_STYLE[style];
      material.color.set(cfg.color);
      material.opacity = style === 'lowpoly' ? 0.35 : cfg.opacity;
      const isRealistic = style === 'realistic';
      allLines.visible = isRealistic;
      internalLines.visible = !isRealistic;
      // Escala ligeiramente acima do raio de cada globo para evitar z-fighting.
      group.scale.setScalar(style === 'lowpoly' ? 1.032 : style === 'cartoon' ? 1.003 : 1.0025);
    },
    dispose() {
      allGeo.dispose();
      internalGeo.dispose();
      material.dispose();
    },
  };
  layer.applyStyle(initialStyle);
  return layer;
}

export interface PoliticalOverlayLayer {
  mesh: Mesh<SphereGeometry, MeshBasicMaterial>;
  update(style: WorldStyle, visitedIso2: ReadonlySet<string>): void;
  dispose(): void;
}

const OVERLAY_OPACITY: Record<WorldStyle, number> = {
  realistic: 0.56,
  lowpoly: 0,
  cartoon: 0.78,
  atlas: 0.74,
};

const OVERLAY_BORDER_COLOR: Record<WorldStyle, string> = {
  realistic: '#161b24',
  lowpoly: '#1e242c',
  cartoon: '#182130',
  atlas: '#4c3e2e',
};

function drawPoliticalCanvas(canvas: HTMLCanvasElement, style: WorldStyle, visitedIso2: ReadonlySet<string>) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const palette = COUNTRY_PALETTES[style];
  const visitedColor = VISITED_COUNTRY_COLOR[style];
  const countries = getCountries();

  ctx.lineJoin = 'round';
  ctx.strokeStyle = OVERLAY_BORDER_COLOR[style];
  ctx.lineWidth = style === 'cartoon' ? 1.6 : 1.1;

  for (const country of countries) {
    const isVisited = Boolean(country.iso2 && visitedIso2.has(country.iso2));
    ctx.fillStyle = isVisited ? visitedColor : (palette[country.colorIndex % palette.length] ?? '#888');

    for (const poly of country.polygons) {
      ctx.beginPath();
      for (const ring of poly) {
        let prevLon: number | null = null;
        for (let i = 0; i < ring.length; i++) {
          const [lon, lat] = ring[i]!;
          const x = ((lon + 180) / 360) * w;
          const y = ((90 - lat) / 180) * h;
          if (i === 0 || (prevLon !== null && Math.abs(lon - prevLon) > 180)) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          prevLon = lon;
        }
        ctx.closePath();
      }
      ctx.fill('evenodd');
      ctx.stroke();
    }
  }
}

/** Cria uma casca esférica política criativa (lazy) compatível com WebGPU e WebGL 2. */
export function buildPoliticalOverlay(style: WorldStyle, visitedIso2: ReadonlySet<string>): PoliticalOverlayLayer {
  const canvas = document.createElement('canvas');
  canvas.width = OVERLAY_W;
  canvas.height = OVERLAY_H;
  drawPoliticalCanvas(canvas, style, visitedIso2);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;

  const geometry = new SphereGeometry(1.0018, 96, 48);
  // MeshBasicMaterial evita escurecer em estilos que desligam as luzes realistas (atlas/cartoon).
  const material = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: OVERLAY_OPACITY[style],
    depthWrite: false,
  });

  const mesh = new Mesh(geometry, material);
  mesh.name = 'country-political-overlay';
  mesh.renderOrder = 1;

  let currentKey = `${style}|${[...visitedIso2].sort().join(',')}`;

  return {
    mesh,
    update(nextStyle: WorldStyle, nextVisited: ReadonlySet<string>) {
      const nextKey = `${nextStyle}|${[...nextVisited].sort().join(',')}`;
      material.opacity = OVERLAY_OPACITY[nextStyle];
      mesh.visible = OVERLAY_OPACITY[nextStyle] > 0;
      if (nextKey === currentKey || !mesh.visible) return;
      currentKey = nextKey;
      drawPoliticalCanvas(canvas, nextStyle, nextVisited);
      texture.needsUpdate = true;
    },
    dispose() {
      texture.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}

let cachedSupportsFlag: boolean | undefined;

/** Detecta se o ambiente renderiza emoji colorido de bandeira (no Linux/Windows sem fonte, exibe badge ISO2). */
export function supportsFlagEmoji(): boolean {
  if (cachedSupportsFlag !== undefined) return cachedSupportsFlag;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      cachedSupportsFlag = false;
      return false;
    }
    ctx.textBaseline = 'top';
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#000';
    ctx.fillText('🇧🇷', 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    // Se houver pixels coloridos (verde/amarelo da bandeira do Brasil), o SO suporta bandeiras emoji!
    let colored = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] ?? 0;
      if (a < 80) continue;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 30) colored++;
    }
    cachedSupportsFlag = colored >= 6;
  } catch {
    cachedSupportsFlag = false;
  }
  return cachedSupportsFlag;
}
