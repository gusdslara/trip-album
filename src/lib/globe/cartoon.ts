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
  luminance,
  max,
  mix,
  normalWorld,
  normalize,
  positionWorld,
  pow,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
} from 'three/tsl';

export interface CartoonWorld {
  group: Group;
  sunDirUniform: { value: Vector3 };
  dispose(): void;
}

export function buildCartoonWorld(mapTexture: Texture, surfaceTexture: Texture): CartoonWorld {
  const sunDirUniform = uniform(new Vector3(-0.5, 0.55, 0.65).normalize());
  const material = new MeshBasicNodeMaterial();

  const baseUv = uv();
  const mapSample = texture(mapTexture, baseUv);
  const surfSample = texture(surfaceTexture, baseUv);

  const g0 = surfSample.g;
  const elev = surfSample.r;
  const isLand = step(float(0.68), g0);

  // Detecção de costa 4-tap em surface.g (nítida e enxuta para SwiftShader).
  const dx = float(1 / 1500);
  const dy = float(1 / 750);
  const gN = texture(surfaceTexture, baseUv.add(vec2(float(0), dy))).g;
  const gS = texture(surfaceTexture, baseUv.sub(vec2(float(0), dy))).g;
  const gE = texture(surfaceTexture, baseUv.add(vec2(dx, float(0)))).g;
  const gW = texture(surfaceTexture, baseUv.sub(vec2(dx, float(0)))).g;

  const edge = max(max(abs(gN.sub(g0)), abs(gS.sub(g0))), max(abs(gE.sub(g0)), abs(gW.sub(g0))));
  const coastLine = smoothstep(float(0.14), float(0.3), edge);

  // Halo turquesa de água rasa próximo à costa (4-tap mais largo).
  const dx2 = float(1 / 260);
  const dy2 = float(1 / 130);
  const nearAvg = texture(surfaceTexture, baseUv.add(vec2(float(0), dy2))).g
    .add(texture(surfaceTexture, baseUv.sub(vec2(float(0), dy2))).g)
    .add(texture(surfaceTexture, baseUv.add(vec2(dx2, float(0)))).g)
    .add(texture(surfaceTexture, baseUv.sub(vec2(dx2, float(0)))).g)
    .mul(float(0.25));
  const shallowMask = smoothstep(float(0.45), float(0.66), nearAvg);

  // Paleta vibrante cartoon.
  const deepOcean = color('#2569b8');
  const midOcean = color('#398ee0');
  const shallowOcean = color('#57d0c9');
  const oceanLum = luminance(mapSample.rgb);
  const oceanBase = mix(deepOcean, midOcean, smoothstep(float(0.06), float(0.22), oceanLum));
  const oceanColor = mix(oceanBase, shallowOcean, shallowMask.mul(float(0.85)));

  const absLat = abs(baseUv.y.sub(float(0.5))).mul(float(2));
  const landLum = luminance(mapSample.rgb);
  const warmth = mapSample.r.sub(mapSample.b);
  const desertMask = smoothstep(float(0.18), float(0.34), warmth);
  const polarMask = smoothstep(float(0.76), float(0.86), absLat).add(
    smoothstep(float(0.66), float(0.8), absLat).mul(smoothstep(float(0.58), float(0.72), landLum)),
  );

  const greenLush = color('#47b05f');
  const greenBright = color('#78cc58');
  const sandGold = color('#f0c869');
  const terracotta = color('#d97848');
  const polarCream = color('#f7f4eb');

  const grassColor = mix(greenLush, greenBright, smoothstep(float(0.22), float(0.45), landLum));
  const aridColor = mix(sandGold, terracotta, smoothstep(float(0.32), float(0.62), elev));
  const landColor = mix(mix(grassColor, aridColor, desertMask), polarCream, clamp(polarMask, float(0), float(1)));

  const surfaceColor = mix(oceanColor, landColor, isLand);

  // Cel shading em 3 faixas com sombra azulada/índigo e luz cheia quente.
  const n = normalize(normalWorld);
  const l = normalize(sunDirUniform);
  const v = normalize(cameraPosition.sub(positionWorld));
  const nDotL = dot(n, l);

  const bandMid = step(float(0.08), nDotL);
  const bandLit = step(float(0.52), nDotL);

  const shadowTint = surfaceColor.mul(color('#7b8cb5')).mul(float(0.86));
  const midTint = surfaceColor.mul(color('#f4f6fb'));
  const litTint = surfaceColor.mul(color('#fff8e6')).mul(float(1.06));
  const celColor = mix(mix(shadowTint, midTint, bandMid), litTint, bandLit);

  // Brilho especular suave na água (sem disco rígido no meio do oceano).
  const halfVec = normalize(l.add(v));
  const nDotH = max(dot(n, halfVec), float(0));
  const specSoft = smoothstep(float(0.86), float(0.99), nDotH).mul(float(1).sub(isLand));
  const withSpec = mix(celColor, color('#b8e6ff'), specSoft.mul(float(0.22)));

  // Rim light sutil na silhueta interna.
  const rim = pow(float(1).sub(max(dot(n, v), float(0))), float(3.4)).mul(float(0.32));
  const withRim = mix(withSpec, color('#d8f2ff'), rim);

  // Contorno de tinta escura nas costas.
  const ink = color('#182130');
  material.colorNode = mix(withRim, ink, coastLine);

  const sphereGeo = new SphereGeometry(1, 128, 64);
  const sphere = new Mesh(sphereGeo, material);

  // Silhueta inverted-hull.
  const hullGeo = new SphereGeometry(1.022, 64, 48);
  const hullMat = new MeshBasicMaterial({ color: '#182130', side: BackSide });
  const hull = new Mesh(hullGeo, hullMat);

  const group = new Group();
  group.name = 'world-cartoon';
  group.add(hull, sphere);

  return {
    group,
    sunDirUniform,
    dispose() {
      sphereGeo.dispose();
      material.dispose();
      hullGeo.dispose();
      hullMat.dispose();
    },
  };
}
