import {
  AmbientLight, BackSide, CanvasTexture, CircleGeometry, Color, DirectionalLight, DoubleSide, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshBasicNodeMaterial, MeshStandardMaterial, NoColorSpace, AdditiveBlending, PerspectiveCamera, PlaneGeometry, Quaternion,
  Raycaster, SRGBColorSpace, Scene, Sphere, SphereGeometry, TextureLoader, Vector2, Vector3, WebGPURenderer, type Texture,
} from 'three/webgpu';
import { cameraPosition, color, cross, positionWorld } from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { WorldStyle } from '../state/style.svelte';
import { WORLD_STYLE_CONFIG } from './palettes';
import { buildLowPolyWorld, type LowPolyWorld } from './lowpoly';
import { buildCartoonWorld, type CartoonWorld } from './cartoon';
import { buildAtlasWorld, type AtlasWorld } from './atlas';
import {
  buildCountryBorders,
  buildPoliticalOverlay,
  supportsFlagEmoji,
  type CountryBordersLayer,
  type PoliticalOverlayLayer,
} from './countries-layer';
import { COUNTRY_PALETTES, getCountries, getCountryName, getVisitedCountryIso2, type CountryRecord } from '../geo/countries';

export interface GlobeTrip {
  id: string;
  lat: number;
  lon: number;
  /** Até três fotos, da frente para trás. */
  photoIds: string[];
}
export interface GlobeOptions {
  forceWebGL?: boolean;
  worldStyle?: WorldStyle;
  showCountries?: boolean;
  countryColors?: boolean;
  lang?: string;
  loadThumb(photoId: string): Promise<Blob | undefined>;
  onTap(target: { tripId: string } | { lat: number; lon: number } | null): void;
  onAdd(lat: number, lon: number): void;
  onLost(): void;
}

const MAX_COUNTRY_LABELS = 26;

const CARD = 0.24;
const MIN_DISTANCE = 1.22;
const HIGH_RES_DISTANCE = 2.2;
const FOV = 40;
const RAD = Math.PI / 180;
const UP = new Vector3(0, 1, 0);
const SUN_LOCAL = new Vector3(-1.6, 1.8, 2).normalize();

/** Mesma convenção do mapeamento UV da SphereGeometry: longitude 0 em +X, leste em -Z. */
export function toVector(lat: number, lon: number, radius = 1) {
  const cos = Math.cos(lat * RAD);
  return new Vector3(cos * Math.cos(lon * RAD), Math.sin(lat * RAD), -cos * Math.sin(lon * RAD)).multiplyScalar(radius);
}
export function toLatLon(point: Vector3) {
  const { x, y, z } = point.clone().normalize();
  return { lat: Math.asin(y) / RAD, lon: Math.atan2(-z, x) / RAD };
}

interface Marker {
  key: string;
  group: Group;
  cards: Mesh[];
  position: Vector3;
}

export class Globe {
  readonly backend: 'WebGPU' | 'WebGL 2';
  #scene = new Scene();
  #camera = new PerspectiveCamera(FOV, 1, 0.01, 100);
  #controls: OrbitControls;
  #earth: Mesh<SphereGeometry, MeshStandardMaterial>;
  #atmosphere: Mesh;
  #stars: InstancedMesh;
  #realisticAmbient: AmbientLight;
  #realisticSun: DirectionalLight;
  #map: Texture;
  #surface: Texture;
  #worldStyle: WorldStyle = 'realistic';
  #lowpoly: LowPolyWorld | null = null;
  #cartoon: CartoonWorld | null = null;
  #atlas: AtlasWorld | null = null;
  #borders: CountryBordersLayer | null = null;
  #politicalOverlay: PoliticalOverlayLayer | null = null;
  #showCountries = true;
  #countryColors = false;
  #lang = 'pt-BR';
  #visitedIso2 = new Set<string>();
  #countryPool: HTMLSpanElement[] = [];
  #countryNodes: { country: CountryRecord; position: Vector3 }[] = [];
  #hasFlagEmoji = false;
  #countryLayerEl: HTMLDivElement;
  #sunWorldDir = new Vector3();
  #dot = new CircleGeometry(0.011, 24);
  #dotMaterial = new MeshBasicMaterial({ color: WORLD_STYLE_CONFIG.realistic.markerDotColor, side: DoubleSide });
  #markers = new Map<string, Marker>();
  #labels = new Map<string, HTMLElement>();
  #selected: string | null = null;
  #hovered: string | null = null;
  #frame = 0;
  #flight: { from: Vector3; to: Vector3; start: number; fromDistance: number; toDistance: number } | null = null;
  #inset = { x: 0, y: 0, targetX: 0, targetY: 0 };
  #highRes: 'idle' | 'loading' | 'done' = 'idle';
  #size = { width: 1, height: 1 };
  #disposed = false;
  #abort = new AbortController();
  #resize: ResizeObserver;
  #calm = matchMedia('(prefers-reduced-motion: reduce)');

  static async create(container: HTMLElement, options: GlobeOptions): Promise<Globe> {
    const renderer = new WebGPURenderer({ antialias: true, alpha: true, forceWebGL: options.forceWebGL });
    // Sem adaptador WebGPU, o próprio three troca para WebGL 2 aqui; sem nenhum dos dois, lança erro.
    await renderer.init();
    const loader = new TextureLoader();
    const [map, surface] = await Promise.all([loader.loadAsync('./earth/color-4k.webp'), loader.loadAsync('./earth/surface-4k.webp')]);
    return new Globe(container, options, renderer, map, surface);
  }

  private constructor(private container: HTMLElement, private options: GlobeOptions, private renderer: WebGPURenderer, map: Texture, surface: Texture) {
    this.backend = 'isWebGPUBackend' in renderer.backend ? 'WebGPU' : 'WebGL 2';
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    let lost = false;
    const onLost = () => {
      if (lost || this.#disposed) return;
      lost = true;
      options.onLost();
    };
    renderer.onDeviceLost = onLost;
    // Se o processo de GPU cai, o Chrome informa "destroyed" e o three ignora: a tela ficaria preta.
    void (renderer.backend as { device?: GPUDevice }).device?.lost.then(onLost);
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    container.prepend(canvas);

    this.#map = map;
    this.#surface = surface;
    map.colorSpace = SRGBColorSpace;
    surface.colorSpace = NoColorSpace;
    map.anisotropy = surface.anisotropy = 8;
    this.#earth = new Mesh(
      new SphereGeometry(1, 128, 64),
      new MeshStandardMaterial({ map, bumpMap: surface, bumpScale: 6, roughnessMap: surface, roughness: 1.45, metalness: 0 }),
    );
    // A luz acompanha a câmera: o lado que a pessoa olha está sempre claro.
    this.#realisticSun = new DirectionalLight('#fff6e6', 2.8);
    this.#realisticSun.position.set(-1.6, 1.8, 2);
    this.#realisticAmbient = new AmbientLight('#b9cdf0', 0.9);
    this.#atmosphere = atmosphere();
    this.#stars = stars();
    this.#camera.add(this.#realisticSun, this.#realisticSun.target);
    this.#scene.add(this.#earth, this.#camera, this.#realisticAmbient, this.#atmosphere, this.#stars);

    this.#controls = new OrbitControls(this.#camera, canvas);
    this.#controls.enablePan = false;
    this.#controls.enableDamping = true;
    this.#controls.dampingFactor = 0.08;
    this.#controls.minDistance = MIN_DISTANCE;
    this.#controls.zoomSpeed = 0.7;
    this.#controls.addEventListener('change', this.invalidate);
    this.#controls.addEventListener('start', () => (this.#flight = null));

    this.#camera.position.copy(toVector(8, -30, 4));
    this.#resize = new ResizeObserver(() => this.#onResize());
    this.#resize.observe(container);
    this.#onResize();
    this.#camera.position.setLength(this.#restDistance());
    this.#listen(canvas);
    this.#controls.update();

    const initialStyle = options.worldStyle ?? 'realistic';
    this.#worldStyle = initialStyle;
    this.#showCountries = options.showCountries ?? true;
    this.#countryColors = options.countryColors ?? false;
    this.#lang = options.lang ?? 'pt-BR';
    this.#hasFlagEmoji = supportsFlagEmoji();
    container.dataset.worldStyle = initialStyle;
    container.dataset.countries = String(this.#showCountries);
    container.dataset.countryColors = String(this.#countryColors);

    // Pool leve de até 26 <span> para rótulos de países (pointer-events: none).
    this.#countryLayerEl = document.createElement('div');
    this.#countryLayerEl.className = 'country-labels-layer';
    this.#countryLayerEl.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < MAX_COUNTRY_LABELS; i++) {
      const span = document.createElement('span');
      span.className = 'country-label';
      span.dataset.visible = 'false';
      this.#countryLayerEl.append(span);
      this.#countryPool.push(span);
    }
    container.append(this.#countryLayerEl);

    this.#countryNodes = getCountries()
      .filter((c) => c.areaWeight > 0)
      .map((country) => ({ country, position: toVector(country.centroid.lat, country.centroid.lon) }));

    if (initialStyle !== 'realistic') {
      this.setWorldStyle(initialStyle);
    }
    this.#syncCountriesLayers();
    this.invalidate();
  }

  /** Ativa/desativa fronteiras, bandeiras, cores políticas por país e idioma dos nomes. */
  setCountriesOptions(opts: { showCountries: boolean; countryColors: boolean; lang: string }): void {
    const changed =
      this.#showCountries !== opts.showCountries ||
      this.#countryColors !== opts.countryColors ||
      this.#lang !== opts.lang;
    this.#showCountries = opts.showCountries;
    this.#countryColors = opts.countryColors;
    this.#lang = opts.lang;
    this.container.dataset.countries = String(opts.showCountries);
    this.container.dataset.countryColors = String(opts.countryColors);
    if (!changed) return;
    this.#syncCountriesLayers();
    this.invalidate();
  }

  #syncCountriesLayers(): void {
    const style = this.#worldStyle;
    if (this.#showCountries) {
      if (!this.#borders) {
        this.#borders = buildCountryBorders(style);
        this.#scene.add(this.#borders.lines);
      }
      this.#borders.applyStyle(style);
      this.#borders.lines.visible = true;
    } else if (this.#borders) {
      this.#borders.lines.visible = false;
    }

    if (this.#countryColors) {
      if (style === 'lowpoly') {
        this.#lowpoly?.updateColors(true, this.#visitedIso2);
        if (this.#politicalOverlay) this.#politicalOverlay.mesh.visible = false;
      } else {
        if (!this.#politicalOverlay) {
          this.#politicalOverlay = buildPoliticalOverlay(style, this.#visitedIso2);
          this.#scene.add(this.#politicalOverlay.mesh);
        }
        this.#politicalOverlay.update(style, this.#visitedIso2);
      }
    } else {
      this.#lowpoly?.updateColors(false, this.#visitedIso2);
      if (this.#politicalOverlay) this.#politicalOverlay.mesh.visible = false;
    }
  }

  /** Troca o estilo 3D em tempo real sem recriar o WebGPURenderer nem perder a câmera. */
  setWorldStyle(style: WorldStyle): void {
    this.#worldStyle = style;
    this.container.dataset.worldStyle = style;
    const config = WORLD_STYLE_CONFIG[style];

    // Criação lazy dos mundos alternativos, mantendo em cache para trocas instantâneas.
    if (style === 'lowpoly' && !this.#lowpoly) {
      this.#lowpoly = buildLowPolyWorld(this.#map, this.#surface);
      this.#scene.add(this.#lowpoly.group);
    } else if (style === 'cartoon' && !this.#cartoon) {
      this.#cartoon = buildCartoonWorld(this.#map, this.#surface);
      this.#scene.add(this.#cartoon.group);
    } else if (style === 'atlas' && !this.#atlas) {
      this.#atlas = buildAtlasWorld(this.#map, this.#surface);
      this.#scene.add(this.#atlas.group);
    }

    const isRealistic = style === 'realistic';
    this.#earth.visible = isRealistic;
    this.#realisticSun.visible = isRealistic;
    this.#realisticAmbient.visible = isRealistic;
    this.#atmosphere.visible = config.showAtmosphere;
    this.#stars.visible = config.showStars;

    if (this.#lowpoly) this.#lowpoly.group.visible = style === 'lowpoly';
    if (this.#cartoon) this.#cartoon.group.visible = style === 'cartoon';
    if (this.#atlas) this.#atlas.group.visible = style === 'atlas';

    this.#dotMaterial.color.set(config.markerDotColor);
    for (const marker of this.#markers.values()) {
      marker.group.position.copy(marker.position).multiplyScalar(config.markerBaseRadius);
      const count = marker.cards.length;
      for (const [index, card] of marker.cards.entries()) {
        card.position.z = config.markerCardRadius - 1 + (count - index) * 0.006;
      }
    }

    this.#syncCountriesLayers();
    this.invalidate();
  }

  /** Desenha só quando algo muda: parado, o globo não gasta bateria. */
  invalidate = () => {
    if (!this.#frame && !this.#disposed) this.#frame = requestAnimationFrame(this.#render);
  };

  setTrips(trips: GlobeTrip[]) {
    this.#visitedIso2 = getVisitedCountryIso2(trips);
    const alive = new Set(trips.map((trip) => trip.id));
    for (const [id, marker] of this.#markers) if (!alive.has(id)) this.#removeMarker(id, marker);
    for (const trip of trips) {
      const key = [trip.lat, trip.lon, ...trip.photoIds].join();
      const current = this.#markers.get(trip.id);
      if (current?.key === key) continue;
      if (current) this.#removeMarker(trip.id, current);
      this.#addMarker(trip, key);
    }
    if (this.#countryColors) this.#syncCountriesLayers();
    this.invalidate();
  }

  registerLabel(id: string, element: HTMLElement) {
    this.#labels.set(id, element);
    this.invalidate();
    return () => void this.#labels.delete(id);
  }

  select(id: string | null) {
    this.#selected = id;
    this.invalidate();
  }

  flyTo(lat: number, lon: number) {
    const fromDistance = this.#camera.position.length();
    this.#flight = {
      from: this.#camera.position.clone().normalize(),
      to: toVector(Math.max(-80, Math.min(80, lat)), lon),
      start: this.#calm.matches ? -Infinity : performance.now(),
      fromDistance,
      toDistance: Math.min(fromDistance, this.#restDistance() * 0.72),
    };
    this.invalidate();
  }

  /** Aproxima (< 1) ou afasta (> 1) mantendo a direção atual da câmera. */
  zoomBy(factor: number) {
    const fromDistance = this.#camera.position.length();
    const toDistance = Math.min(this.#controls.maxDistance, Math.max(MIN_DISTANCE, fromDistance * factor));
    const direction = this.#camera.position.clone().normalize();
    if (this.#calm.matches) {
      this.#flight = null;
      this.#camera.position.copy(direction).setLength(toDistance);
      this.invalidate();
      return;
    }
    this.#flight = {
      from: direction,
      to: direction,
      start: performance.now(),
      fromDistance,
      toDistance,
    };
    this.invalidate();
  }

  /** Volta suavemente à visão panorâmica inicial do globo. */
  resetView() {
    this.#flight = {
      from: this.#camera.position.clone().normalize(),
      to: toVector(8, -30),
      start: this.#calm.matches ? -Infinity : performance.now(),
      fromDistance: this.#camera.position.length(),
      toDistance: this.#restDistance(),
    };
    this.invalidate();
  }

  /** Desloca o centro do globo para a área que os painéis deixam livre (px). */
  setInset(right: number, bottom: number) {
    this.#inset.targetX = right / 2;
    this.#inset.targetY = bottom / 2;
    if (this.#calm.matches) Object.assign(this.#inset, { x: right / 2, y: bottom / 2 });
    this.invalidate();
  }

  dispose() {
    this.#disposed = true;
    cancelAnimationFrame(this.#frame);
    this.#abort.abort();
    this.#resize.disconnect();
    this.#controls.dispose();
    for (const [id, marker] of this.#markers) this.#removeMarker(id, marker);
    this.#lowpoly?.dispose();
    this.#cartoon?.dispose();
    this.#atlas?.dispose();
    this.#borders?.dispose();
    this.#politicalOverlay?.dispose();
    this.#countryLayerEl.remove();
    // Se a textura 8K substituiu a base 4K, libera ambas sem double-dispose.
    const currentMap = this.#earth.material.map;
    if (currentMap && currentMap !== this.#map) currentMap.dispose();
    this.#map.dispose();
    this.#surface.dispose();
    this.#earth.geometry.dispose();
    this.#earth.material.dispose();
    this.#atmosphere.geometry.dispose();
    (this.#atmosphere.material as MeshBasicNodeMaterial).dispose();
    this.#stars.geometry.dispose();
    (this.#stars.material as MeshBasicMaterial).dispose();
    this.#dot.dispose();
    this.#dotMaterial.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  #restDistance() {
    const half = Math.atan(Math.tan((FOV / 2) * RAD) * Math.min(1, this.#camera.aspect));
    return 1.22 / Math.sin(half);
  }

  #onResize() {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (!width || !height) return;
    this.#size = { width, height };
    this.#camera.aspect = width / height;
    this.#controls.maxDistance = this.#restDistance() * 1.5;
    this.renderer.setSize(width, height);
    this.#applyInset();
    this.invalidate();
  }

  #applyInset() {
    const { width, height } = this.#size;
    this.#camera.setViewOffset(width, height, this.#inset.x, this.#inset.y, width, height);
  }

  #render = (now: number) => {
    this.#frame = 0;
    if (this.#flight) {
      const flight = this.#flight;
      const t = Math.min(1, (now - flight.start) / 900);
      const eased = 1 - (1 - t) ** 3;
      const turn = new Quaternion().slerp(new Quaternion().setFromUnitVectors(flight.from, flight.to), eased);
      const distance = flight.fromDistance + (flight.toDistance - flight.fromDistance) * eased;
      this.#camera.position.copy(flight.from).applyQuaternion(turn).setLength(distance);
      if (t === 1) this.#flight = null;
      this.invalidate();
    }
    const inset = this.#inset;
    if (inset.x !== inset.targetX || inset.y !== inset.targetY) {
      const step = (from: number, to: number) => (Math.abs(to - from) < 0.5 ? to : from + (to - from) * 0.16);
      inset.x = step(inset.x, inset.targetX);
      inset.y = step(inset.y, inset.targetY);
      this.#applyInset();
      this.invalidate();
    }
    const distance = this.#camera.position.length();
    // Perto do chão, o mesmo gesto deve girar menos.
    this.#controls.rotateSpeed = Math.max(0.08, Math.min(0.75, (distance - 1) * 0.38));
    this.#controls.update();
    if (this.#cartoon?.group.visible || this.#atlas?.group.visible) {
      this.#sunWorldDir.copy(SUN_LOCAL).applyQuaternion(this.#camera.quaternion).normalize();
      if (this.#cartoon?.group.visible) this.#cartoon.sunDirUniform.value.copy(this.#sunWorldDir);
      if (this.#atlas?.group.visible) this.#atlas.sunDirUniform.value.copy(this.#sunWorldDir);
    }
    this.#updateMarkers(distance);
    this.renderer.render(this.#scene, this.#camera);
    if (this.#worldStyle === 'realistic' && distance < HIGH_RES_DISTANCE) void this.#loadHighRes();
  };

  /** 8K comprimida: o WASM do Basis converte para o formato nativo da GPU (BC, ASTC ou ETC). */
  async #loadHighRes() {
    const connection = (navigator as { connection?: { saveData?: boolean } }).connection;
    if (this.#highRes !== 'idle' || connection?.saveData) return;
    this.#highRes = 'loading';
    try {
      const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js');
      const loader = new KTX2Loader().setWorkerLimit(1).detectSupport(this.renderer);
      const texture = await loader.loadAsync('./earth/color-8k.ktx2').finally(() => loader.dispose());
      if (this.#disposed) return texture.dispose();
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 8;
      const previous = this.#earth.material.map;
      this.#earth.material.map = texture;
      this.#earth.material.needsUpdate = true;
      previous?.dispose();
      this.#highRes = 'done';
      this.container.dataset.texture = '8k';
      this.invalidate();
    } catch (error) {
      // A base 4K continua no lugar.
      console.warn('Textura 8K indisponível', error);
    }
  }

  #addMarker(trip: GlobeTrip, key: string) {
    const group = new Group();
    const position = toVector(trip.lat, trip.lon);
    const config = WORLD_STYLE_CONFIG[this.#worldStyle];
    group.position.copy(position).multiplyScalar(config.markerBaseRadius);
    group.up.copy(UP);
    group.lookAt(position.clone().multiplyScalar(2));
    const dot = new Mesh(this.#dot, this.#dotMaterial);
    group.add(dot);
    const marker: Marker = { key, group, cards: [], position };
    this.#markers.set(trip.id, marker);
    this.#scene.add(group);
    void this.#loadCards(trip, marker);
  }

  async #loadCards(trip: GlobeTrip, marker: Marker) {
    const blobs = await Promise.all(trip.photoIds.map((id) => this.options.loadThumb(id).catch(() => undefined)));
    for (const [index, blob] of blobs.entries()) {
      if (!blob) continue;
      const canvas = await drawCard(blob).catch(() => null);
      if (!canvas) continue;
      if (this.#disposed || this.#markers.get(trip.id) !== marker) return;
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      const scale = CARD / Math.max(canvas.width, canvas.height);
      const card = new Mesh(new PlaneGeometry(canvas.width * scale, canvas.height * scale), new MeshBasicMaterial({ map: texture }));
      const cardRadius = WORLD_STYLE_CONFIG[this.#worldStyle].markerCardRadius;
      card.position.set(index * 0.014, 0.03 + index * 0.012, cardRadius - 1 + (blobs.length - index) * 0.006);
      card.rotation.z = [0, -0.09, 0.08][index] ?? 0;
      card.userData.tripId = trip.id;
      marker.cards.push(card);
      marker.group.add(card);
      this.invalidate();
    }
  }

  #removeMarker(id: string, marker: Marker) {
    this.#markers.delete(id);
    this.#scene.remove(marker.group);
    for (const card of marker.cards) {
      const material = card.material as MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
      card.geometry.dispose();
    }
  }

  #updateMarkers(distance: number) {
    const direction = this.#camera.position.clone().normalize();
    const base = Math.min(1.25, Math.max(0.16, (distance - 1) * 0.62));
    this.#camera.updateMatrixWorld();
    const ranked = [...this.#markers].map(([id, marker]) => ({ id, marker, facing: marker.position.dot(direction) }));
    ranked.sort((a, b) => Number(b.id === this.#selected) - Number(a.id === this.#selected) || b.facing - a.facing);
    const taken: { x: number; y: number; w: number; h?: number }[] = [];
    for (const { id, marker, facing } of ranked) {
      const visible = facing > 1 / distance + 0.03;
      marker.group.visible = visible;
      const scale = base * (id === this.#hovered || id === this.#selected ? 1.18 : 1);
      marker.group.scale.set(scale, scale, 1);
      const label = this.#labels.get(id);
      if (!label) continue;
      // Ancora na borda inferior da foto da frente, já com a inclinação dela.
      marker.group.updateMatrixWorld();
      const card = marker.cards[0];
      const cardParams = card ? (card.geometry as PlaneGeometry).parameters : null;
      const drop = card && cardParams ? cardParams.height / 2 - card.position.y : 0;
      const anchor = marker.group.localToWorld(new Vector3(0, -drop, card?.position.z ?? 0)).project(this.#camera);
      const x = (anchor.x * 0.5 + 0.5) * this.#size.width;
      const y = (-anchor.y * 0.5 + 0.5) * this.#size.height + 8;
      const w = (label.textContent?.length ?? 0) * 7.5 + 28;
      const free = !taken.some((other) => Math.abs(other.x - x) < (other.w + w) / 2 && Math.abs(other.y - y) < (other.h ?? 34));
      const show = visible && free;
      if (show) {
        taken.push({ x, y, w, h: 34 });
        if (card && cardParams) {
          // Reserva também a área aproximada da foto acima do rótulo para países não sobreporem.
          const top = marker.group.localToWorld(new Vector3(0, card.position.y + cardParams.height / 2, card.position.z)).project(this.#camera);
          const left = marker.group.localToWorld(new Vector3(-cardParams.width / 2, card.position.y, card.position.z)).project(this.#camera);
          const right = marker.group.localToWorld(new Vector3(cardParams.width / 2, card.position.y, card.position.z)).project(this.#camera);
          const topY = (-top.y * 0.5 + 0.5) * this.#size.height;
          const cardW = Math.max(48, Math.abs(right.x - left.x) * 0.5 * this.#size.width + 16);
          const cardH = Math.max(40, Math.abs(y - topY) + 12);
          taken.push({ x, y: (topY + y) / 2, w: cardW, h: cardH });
        }
      }
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
      label.dataset.visible = String(show);
    }
    this.#updateCountryLabels(direction, distance, taken);
  }

  #updateCountryLabels(direction: Vector3, distance: number, taken: { x: number; y: number; w: number; h?: number }[]) {
    if (!this.#showCountries) {
      for (const el of this.#countryPool) el.dataset.visible = 'false';
      return;
    }
    // Zoom mais próximo revela países menores.
    const rest = this.#restDistance();
    const zoomFactor = Math.max(0, Math.min(1, (rest - distance) / Math.max(0.2, rest - MIN_DISTANCE)));
    const minArea = zoomFactor > 0.55 ? 2 : zoomFactor > 0.25 ? 8 : 24;
    const maxLabels = zoomFactor > 0.45 ? MAX_COUNTRY_LABELS : 16;
    const labelRadius = WORLD_STYLE_CONFIG[this.#worldStyle].markerBaseRadius;
    const palette = COUNTRY_PALETTES[this.#worldStyle];

    const candidates: { country: CountryRecord; position: Vector3; visited: boolean }[] = [];
    for (const node of this.#countryNodes) {
      const visited = Boolean(node.country.iso2 && this.#visitedIso2.has(node.country.iso2));
      if (!visited && node.country.areaWeight < minArea) continue;
      if (node.position.dot(direction) <= 1 / distance + 0.14) continue;
      candidates.push({ country: node.country, position: node.position, visited });
    }
    candidates.sort((a, b) => Number(b.visited) - Number(a.visited) || b.country.areaWeight - a.country.areaWeight);

    let used = 0;
    const proj = new Vector3();
    const visibleRight = Math.max(120, this.#size.width - this.#inset.targetX * 2);
    const visibleBottom = Math.max(120, this.#size.height - this.#inset.targetY * 2);
    for (const { country, position, visited } of candidates) {
      if (used >= maxLabels) break;
      proj.copy(position).multiplyScalar(labelRadius).project(this.#camera);
      const x = (proj.x * 0.5 + 0.5) * this.#size.width;
      const y = (-proj.y * 0.5 + 0.5) * this.#size.height;
      const name = getCountryName(country.iso2, country.fallbackName, this.#lang);
      const w = name.length * 6.5 + 42;
      const h = 24;
      if (x - w / 2 < 10 || x + w / 2 > visibleRight - 10 || y < 56 || y > visibleBottom - 20) continue;

      const collides = taken.some((other) => Math.abs(other.x - x) < (other.w + w) / 2 && Math.abs(other.y - y) < ((other.h ?? h) + h) / 2 + 4);
      if (collides) continue;

      taken.push({ x, y, w, h });
      const el = this.#countryPool[used++]!;
      const badgeColor = palette[country.colorIndex % palette.length] ?? '#666';
      el.dataset.visible = 'true';
      el.dataset.visited = String(visited);
      el.dataset.iso = country.iso2;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;

      const badgeText = this.#hasFlagEmoji && country.flag ? country.flag : country.iso2;
      const badgeClass = this.#hasFlagEmoji && country.flag ? 'country-flag' : 'country-code';
      const key = `${this.#lang}|${country.iso2}|${badgeClass}`;
      if (el.dataset.key !== key) {
        el.dataset.key = key;
        el.textContent = '';
        if (badgeText) {
          const badge = document.createElement('span');
          badge.className = badgeClass;
          badge.textContent = badgeText;
          if (badgeClass === 'country-code') badge.style.setProperty('--flag-accent', badgeColor);
          el.append(badge);
        }
        const label = document.createElement('span');
        label.className = 'country-name';
        label.textContent = name;
        el.append(label);
      }
    }

    for (let i = used; i < this.#countryPool.length; i++) {
      this.#countryPool[i]!.dataset.visible = 'false';
    }
  }

  #pick(event: PointerEvent | MouseEvent) {
    const bounds = this.renderer.domElement.getBoundingClientRect();
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(((event.clientX - bounds.left) / bounds.width) * 2 - 1, 1 - ((event.clientY - bounds.top) / bounds.height) * 2), this.#camera);
    const cards = [...this.#markers.values()].filter((marker) => marker.group.visible).flatMap((marker) => marker.cards);
    const tripId = ray.intersectObjects(cards, false)[0]?.object.userData.tripId as string | undefined;
    const ground = ray.ray.intersectSphere(new Sphere(new Vector3(), 1), new Vector3());
    return { tripId, ground: ground && toLatLon(ground) };
  }

  #listen(canvas: HTMLCanvasElement) {
    const { signal } = this.#abort;
    let down: { x: number; y: number; time: number } | null = null;
    canvas.addEventListener('pointerdown', (event) => {
      down = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY, time: event.timeStamp } : null;
    }, { signal });
    canvas.addEventListener('pointerup', (event) => {
      if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8 || event.timeStamp - down.time > 500) return;
      const { tripId, ground } = this.#pick(event);
      this.options.onTap(tripId ? { tripId } : ground);
    }, { signal });
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || event.buttons) return;
      const id = this.#pick(event).tripId ?? null;
      if (id === this.#hovered) return;
      this.#hovered = id;
      canvas.style.cursor = id ? 'pointer' : '';
      this.invalidate();
    }, { signal });
    canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      down = null;
      const { ground } = this.#pick(event);
      if (ground) this.options.onAdd(ground.lat, ground.lon);
    }, { signal });
  }
}

/** Foto impressa: borda branca e proporção da imagem. */
async function drawCard(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const ratio = Math.max(0.72, Math.min(1.4, bitmap.width / bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = ratio >= 1 ? 320 : Math.round(320 * ratio);
  canvas.height = ratio >= 1 ? Math.round(320 / ratio) : 320;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fbfaf6';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const border = 12;
  const w = canvas.width - border * 2;
  const h = canvas.height - border * 2;
  const cover = Math.max(w / bitmap.width, h / bitmap.height);
  const sw = w / cover;
  const sh = h / cover;
  context.drawImage(bitmap, (bitmap.width - sw) / 2, (bitmap.height - sh) / 2, sw, sh, border, border, w, h);
  bitmap.close();
  return canvas;
}

/** Brilho pela distância do raio de visão à superfície, igual nos dois backends. */
function atmosphere() {
  const outer = 1.16;
  const material = new MeshBasicNodeMaterial({ side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending });
  const closest = cross(cameraPosition, positionWorld.sub(cameraPosition).normalize()).length();
  material.colorNode = color('#6fb4ff');
  material.opacityNode = closest.oneMinus().add(outer - 1).div(outer - 1).saturate().pow(3).mul(0.7);
  return new Mesh(new SphereGeometry(outer, 64, 48), material);
}

function stars(count = 1400) {
  const mesh = new InstancedMesh(new CircleGeometry(1, 5), new MeshBasicMaterial({ side: DoubleSide }), count);
  const matrix = new Matrix4();
  const position = new Vector3();
  const tint = new Color();
  for (let index = 0; index < count; index++) {
    position.randomDirection().multiplyScalar(50);
    matrix.lookAt(position, new Vector3(), UP).setPosition(position).scale(new Vector3().setScalar(0.02 + Math.random() ** 4 * 0.06));
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, tint.setHSL(Math.random() < 0.5 ? 0.1 : 0.6, 0.35, 0.35 + Math.random() * 0.55));
  }
  mesh.frustumCulled = false;
  return mesh;
}
