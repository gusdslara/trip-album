import {
  BackSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshBasicNodeMaterial,
  SphereGeometry,
  Vector3,
  type Texture,
} from 'three/webgpu';
import {
  abs,
  cameraPosition,
  clamp,
  color,
  dot,
  float,
  floor,
  fract,
  hash,
  luminance,
  max,
  min,
  mix,
  normalWorld,
  normalize,
  positionWorld,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
} from 'three/tsl';

export interface AtlasWorld {
  group: Group;
  sunDirUniform: { value: Vector3 };
  dispose(): void;
}

export function buildAtlasWorld(mapTexture: Texture, surfaceTexture: Texture): AtlasWorld {
  const sunDirUniform = uniform(new Vector3(-0.5, 0.55, 0.65).normalize());
  const material = new MeshBasicNodeMaterial();

  const baseUv = uv();
  const mapSample = texture(mapTexture, baseUv);
  const surfSample = texture(surfaceTexture, baseUv);

  const g0 = surfSample.g;
  const elev = surfSample.r;
  const isLand = step(float(0.68), g0);

  // Costas gravadas em tinta sépia-carvão via 4-tap em surface.g.
  const dx = float(1 / 1600);
  const dy = float(1 / 800);
  const gN = texture(surfaceTexture, baseUv.add(vec2(float(0), dy))).g;
  const gS = texture(surfaceTexture, baseUv.sub(vec2(float(0), dy))).g;
  const gE = texture(surfaceTexture, baseUv.add(vec2(dx, float(0)))).g;
  const gW = texture(surfaceTexture, baseUv.sub(vec2(dx, float(0)))).g;

  const edge = max(max(abs(gN.sub(g0)), abs(gS.sub(g0))), max(abs(gE.sub(g0)), abs(gW.sub(g0))));
  const coastLine = smoothstep(float(0.14), float(0.32), edge);

  // Lavagem batimétrica sutil perto das costas (4-tap largo).
  const dx2 = float(1 / 220);
  const dy2 = float(1 / 110);
  const nearAvg = texture(surfaceTexture, baseUv.add(vec2(float(0), dy2))).g
    .add(texture(surfaceTexture, baseUv.sub(vec2(float(0), dy2))).g)
    .add(texture(surfaceTexture, baseUv.add(vec2(dx2, float(0)))).g)
    .add(texture(surfaceTexture, baseUv.sub(vec2(dx2, float(0)))).g)
    .mul(float(0.25));
  const coastalWash = smoothstep(float(0.45), float(0.68), nearAvg);

  const parchment = color('#efe6d4');
  const bathymetry = color('#e2d7c0');
  const oceanBase = mix(parchment, bathymetry, coastalWash.mul(float(0.9)));

  // Graticule cartográfico (paralelos e meridianos a cada 15°).
  const lonCells = baseUv.x.mul(float(24)); // 360 / 15 = 24
  const latCells = baseUv.y.mul(float(12)); // 180 / 15 = 12
  const distLon = min(fract(lonCells), float(1).sub(fract(lonCells)));
  const distLat = min(fract(latCells), float(1).sub(fract(latCells)));
  const minorGrid = max(
    float(1).sub(smoothstep(float(0.008), float(0.022), distLon)),
    float(1).sub(smoothstep(float(0.01), float(0.026), distLat)),
  );

  // Equador (uv.y = 0.5) e Meridiano de Greenwich (uv.x = 0.5) um pouco mais firmes.
  const equator = float(1).sub(smoothstep(float(0.0012), float(0.0032), abs(baseUv.y.sub(float(0.5)))));
  const meridian = float(1).sub(smoothstep(float(0.0008), float(0.0022), abs(baseUv.x.sub(float(0.5)))));
  const majorGrid = max(equator, meridian);

  const oceanWithMinor = mix(oceanBase, color('#b8a98f'), minorGrid.mul(float(0.42)));
  const oceanColor = mix(oceanWithMinor, color('#9b8b72'), majorGrid.mul(float(0.65)));

  // Continentes em paleta cartográfica editorial suave.
  const absLat = abs(baseUv.y.sub(float(0.5))).mul(float(2));
  const landLum = luminance(mapSample.rgb);
  const warmth = mapSample.r.sub(mapSample.b);
  const desertMask = smoothstep(float(0.16), float(0.32), warmth);
  const polarMask = smoothstep(float(0.76), float(0.86), absLat).add(
    smoothstep(float(0.66), float(0.8), absLat).mul(smoothstep(float(0.58), float(0.72), landLum)),
  );

  const sage = color('#b3c09d');
  const ochre = color('#dec89c');
  const terracotta = color('#c99878');
  const polarCream = color('#f3ede0');

  const dryTone = mix(ochre, terracotta, smoothstep(float(0.28), float(0.62), elev));
  const baseLand = mix(mix(sage, dryTone, desertMask), polarCream, clamp(polarMask, float(0), float(1)));

  // Hillshade suave NW->SE via gradiente 2-tap em surface.r.
  const hDx = float(1 / 1200);
  const hDy = float(1 / 600);
  const hNW = texture(surfaceTexture, baseUv.add(vec2(hDx.negate(), hDy))).r;
  const hSE = texture(surfaceTexture, baseUv.add(vec2(hDx, hDy.negate()))).r;
  const slope = hSE.sub(hNW).mul(float(2.2));
  const hillshade = clamp(float(1).sub(slope), float(0.78), float(1.12));
  const landShaded = baseLand.mul(hillshade);

  // Graticule bem sutil sobre a terra para manter aspecto de mapa impresso.
  const landColor = mix(landShaded, color('#9b8b72'), max(minorGrid.mul(float(0.1)), majorGrid.mul(float(0.18))));

  const mapColor = mix(oceanColor, landColor, isLand);

  // Granulação determinística de papel fosco.
  const grainSeed = floor(baseUv.x.mul(float(900))).add(floor(baseUv.y.mul(float(450))).mul(float(901)));
  const grain = hash(grainSeed).sub(float(0.5)).mul(float(0.032));
  const paperColor = mapColor.add(grain);

  // Iluminação difusa suave acoplada à câmera para evitar sombras escuras.
  const n = normalize(normalWorld);
  const l = normalize(sunDirUniform);
  const v = normalize(cameraPosition.sub(positionWorld));
  const diffuse = float(0.78).add(max(dot(n, l), float(0)).mul(float(0.26)));
  const edgeDarken = float(1).sub(max(dot(n, v), float(0))).mul(float(0.08));
  const lit = paperColor.mul(diffuse.sub(edgeDarken));

  // Costas em tinta sépia-carvão.
  material.colorNode = mix(lit, color('#3b3126'), coastLine.mul(float(0.92)));

  const sphereGeo = new SphereGeometry(1, 128, 64);
  const sphere = new Mesh(sphereGeo, material);

  // Contorno ultrafino de globo de mesa/atlas.
  const rimGeo = new SphereGeometry(1.007, 64, 48);
  const rimMat = new MeshBasicMaterial({ color: '#4c4033', side: BackSide });
  const rim = new Mesh(rimGeo, rimMat);

  const group = new Group();
  group.name = 'world-atlas';
  group.add(rim, sphere);

  return {
    group,
    sunDirUniform,
    dispose() {
      sphereGeo.dispose();
      material.dispose();
      rimGeo.dispose();
      rimMat.dispose();
    },
  };
}
