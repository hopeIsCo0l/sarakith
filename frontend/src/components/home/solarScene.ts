import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Texture,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { batteryLevel, panelOutput, sunAngle } from '@/lib/solarDay';

export type HotspotId = 'panels' | 'inverter' | 'battery' | 'lantern';

export interface SolarSceneOptions {
  canvas: HTMLCanvasElement;
  hour: number;
  /** Renders single frames on change instead of a continuous animation. */
  still: boolean;
  onHotspots: (positions: Record<HotspotId, { x: number; y: number }>) => void;
}

export interface SolarSceneHandle {
  setHour: (hour: number) => void;
  rotateBy: (radians: number) => void;
  setRunning: (running: boolean) => void;
  dispose: () => void;
}

/** World size the camera always keeps in view, matching the 4:3 stage. */
const FRAME_WIDTH = 12.8;
const FRAME_HEIGHT = 9.6;
const ARC_RADIUS = 5.7;
const ARC_Z = -1.4;
const ARC_Y = -0.4;
const REST_ROTATION = -0.62;
const MAX_TURN = 0.75;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const smooth = (edge0: number, edge1: number, v: number) => {
  const t = clamp((v - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function panelTexture(): Texture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c9d2da';
  g.fillRect(0, 0, 192, 256);
  const cols = 6;
  const rows = 8;
  const w = 180 / cols;
  const h = 244 / rows;
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      const shade = g.createLinearGradient(0, 6 + y * h, 0, 6 + (y + 1) * h);
      shade.addColorStop(0, '#1d4290');
      shade.addColorStop(1, '#122c69');
      g.fillStyle = shade;
      g.fillRect(6 + x * w + 1, 6 + y * h + 1, w - 2, h - 2);
      g.fillStyle = 'rgba(200,215,235,.35)';
      g.fillRect(6 + x * w + w / 3, 6 + y * h, 1, h);
      g.fillRect(6 + x * w + (2 * w) / 3, 6 + y * h, 1, h);
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function glowTexture(): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export function createSolarScene(options: SolarSceneOptions): SolarSceneHandle {
  const { canvas, still, onHotspots } = options;
  const small = window.matchMedia('(max-width: 767px)').matches;

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.75 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Shadows are redrawn only when the sun or the house moves.
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 4 / 3, 1, 80);
  const cameraDirection = new Vector3(0, 0.34, 1).normalize();
  const target = new Vector3(0, 1.75, 0);

  const model = new Group();
  model.rotation.y = REST_ROTATION;
  scene.add(model);

  const lambert = (color: string) => new MeshLambertMaterial({ color });
  const materials = {
    wall: lambert('#f4ece1'),
    plinth: lambert('#9b9187'),
    roof: lambert('#7d2a22'),
    wood: lambert('#8a5a36'),
    darkWood: lambert('#5b3a24'),
    grass: lambert('#7fa650'),
    soil: lambert('#a4552f'),
    deepSoil: lambert('#6f3520'),
    path: lambert('#d9c3a0'),
    leaf: lambert('#4f8240'),
    leafLight: lambert('#6b9c48'),
    metal: lambert('#d3d8dc'),
    dark: lambert('#23272e'),
    white: lambert('#fbfbfa'),
    red: lambert('#6f0f10'),
  };

  const add = (geometry: BufferGeometry, material: Material | Material[], position: [number, number, number], parent: Object3D = model) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (size: [number, number, number], material: Material, position: [number, number, number], parent?: Object3D) =>
    add(new BoxGeometry(...size), material, position, parent);

  /* Ground: a cut-out piece of land with a grass top and red soil. */
  add(new CylinderGeometry(4.75, 4.7, 0.22, 72), materials.grass, [0, -0.11, 0]);
  add(new CylinderGeometry(4.7, 4.3, 0.5, 72), materials.soil, [0, -0.47, 0]);
  add(new CylinderGeometry(4.3, 3.3, 0.5, 72), materials.deepSoil, [0, -0.97, 0]);

  /* House */
  const W = 5.2;
  const D = 3.2;
  const H = 1.75;
  const RISE = 1.15;
  const house = new Group();
  house.position.set(-0.35, 0, -0.45);
  model.add(house);

  box([W + 0.5, 0.16, D + 0.5], materials.plinth, [0, 0.08, 0], house);
  const profile = new Shape();
  profile.moveTo(-D / 2, 0);
  profile.lineTo(D / 2, 0);
  profile.lineTo(D / 2, H);
  profile.lineTo(0, H + RISE);
  profile.lineTo(-D / 2, H);
  profile.closePath();
  const walls = add(new ExtrudeGeometry(profile, { depth: W, bevelEnabled: false }), materials.wall, [W / 2, 0.16, 0], house);
  walls.rotation.y = -Math.PI / 2;

  const slope = Math.atan2(RISE, D / 2);
  const slopeLength = Math.hypot(RISE, D / 2) + 0.5;
  const roofSide = (sign: 1 | -1) => {
    const side = new Group();
    side.position.set(0, 0.16 + H + RISE, 0);
    side.rotation.x = sign * slope;
    house.add(side);
    box([W + 0.8, 0.12, slopeLength], materials.roof, [0, 0.06, (sign * slopeLength) / 2], side);
    return side;
  };
  const frontRoof = roofSide(1);
  roofSide(-1);
  box([W + 0.84, 0.1, 0.22], materials.roof, [0, 0.16 + H + RISE + 0.12, 0], house);

  /* Solar array on the front slope */
  const texture = panelTexture();
  const panelFace = new MeshPhongMaterial({ map: texture, specular: new Color('#8fb2dd'), shininess: 60, emissive: new Color('#2457c4'), emissiveMap: texture, emissiveIntensity: 0 });
  const COLS = 5;
  const ROWS = 2;
  const pw = 1.02;
  const ph = (slopeLength - 0.35) / ROWS;
  const panelGeometry = new BoxGeometry(pw - 0.05, 0.06, ph - 0.05);
  const panelMaterials = [materials.metal, materials.metal, panelFace, materials.metal, materials.metal, materials.metal];
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      add(panelGeometry, panelMaterials, [(c - (COLS - 1) / 2) * pw, 0.2, 0.2 + ph / 2 + r * ph], frontRoof);
    }
  }

  /* Windows and door */
  const windowMaterial = new MeshPhongMaterial({ color: '#9fc4da', emissive: new Color('#ffb648'), emissiveIntensity: 0, shininess: 80 });
  const windowAt = (x: number, y: number, w: number, h: number) => {
    box([w + 0.14, h + 0.14, 0.06], materials.darkWood, [x, y, D / 2 + 0.02], house);
    box([w, h, 0.06], windowMaterial, [x, y, D / 2 + 0.05], house);
    box([0.05, h, 0.03], materials.darkWood, [x, y, D / 2 + 0.09], house);
  };
  windowAt(-1.55, 1.05, 1.25, 0.95);
  windowAt(1.45, 1.05, 1.25, 0.95);
  box([0.95, 1.4, 0.06], materials.darkWood, [0, 0.86, D / 2 + 0.02], house);
  box([0.8, 1.3, 0.06], materials.red, [0, 0.83, D / 2 + 0.05], house);
  box([1.4, 0.1, 0.6], materials.plinth, [0, 0.05, D / 2 + 0.5], house);

  // Round window in the gable
  const gable = add(new CircleGeometry(0.27, 32), windowMaterial, [W / 2 + 0.02, H + 0.55, 0], house);
  gable.rotation.y = Math.PI / 2;

  /* Inverter and batteries on the side wall, a little larger than life */
  const side = W / 2;
  box([0.2, 0.82, 0.68], materials.white, [side + 0.1, 1.28, -0.55], house);
  box([0.02, 0.24, 0.36], materials.dark, [side + 0.21, 1.42, -0.55], house);
  const screen = new MeshBasicMaterial({ color: '#ffb648' });
  box([0.02, 0.1, 0.24], screen, [side + 0.225, 1.43, -0.55], house);
  box([0.02, 0.05, 0.36], materials.red, [side + 0.21, 1.08, -0.55], house);

  box([0.62, 0.12, 1.5], materials.plinth, [side + 0.52, 0.06, 0.72], house);
  box([0.5, 1.05, 0.62], materials.white, [side + 0.52, 0.64, 0.36], house);
  box([0.5, 1.05, 0.62], materials.white, [side + 0.52, 0.64, 1.06], house);
  const levelOff = new MeshBasicMaterial({ color: '#c4c8cc' });
  const levelOn = new MeshBasicMaterial({ color: '#2fa35b' });
  const levelBars: Mesh[] = [];
  for (const z of [0.36, 1.06]) {
    for (let i = 0; i < 5; i++) {
      const bar = box([0.02, 0.1, 0.34], levelOff, [side + 0.78, 0.32 + i * 0.16, z], house);
      bar.castShadow = false;
      levelBars.push(bar);
    }
  }

  /* Energy running from the panels to the inverter, battery and house */
  const wire = (points: [number, number, number][]) =>
    new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', 0.05);
  const x = side + 0.07;
  const panelWire = wire([[x, 2.35, 0.72], [x, 2.05, 0.4], [x, 2.05, -0.55], [x, 1.7, -0.55]]);
  const batteryWire = wire([[x, 0.88, -0.55], [x, 0.6, -0.55], [x, 0.6, -0.1], [x + 0.35, 0.6, 0.1]]);
  const houseWire = wire([[x, 1.28, -0.9], [x, 1.28, -1.25], [x, 0.4, -1.25]]);
  for (const curve of [panelWire, batteryWire, houseWire]) {
    add(new TubeGeometry(curve, 32, 0.028, 6), materials.dark, [0, 0, 0], house);
  }
  const PULSES = 4;
  const pulseMaterial = new MeshBasicMaterial({ color: '#ff9d1c' });
  const pulses = new InstancedMesh(new SphereGeometry(0.065, 10, 8), pulseMaterial, PULSES * 3);
  pulses.frustumCulled = false;
  house.add(pulses);

  /* Garden */
  for (const [px, pz, s] of [[-0.35, 2.15, 1], [-0.2, 2.75, 0.94], [0.1, 3.3, 0.98], [0.3, 3.85, 0.88]] as const) {
    const stone = add(new CylinderGeometry(0.42 * s, 0.45 * s, 0.06, 20), materials.path, [px, 0.02, pz]);
    stone.scale.z = 0.62;
  }
  const bush = (bx: number, bz: number, s: number, light: boolean) => {
    const m = add(new IcosahedronGeometry(s, 1), light ? materials.leafLight : materials.leaf, [bx, s * 0.6, bz]);
    m.scale.y = 0.85;
  };
  bush(-2.75, 1.75, 0.38, false);
  bush(-2.2, 1.95, 0.27, true);
  bush(1.75, 1.75, 0.3, true);
  bush(-3.6, 0.7, 0.32, true);
  bush(3.5, -1.5, 0.34, false);

  // Flat-topped acacia behind the house
  const tree = new Group();
  tree.position.set(-3.55, 0, -1.55);
  model.add(tree);
  const limb = (from: Vector3, to: Vector3, r: number) => {
    const length = from.distanceTo(to);
    const m = add(new CylinderGeometry(r * 0.7, r, length, 8), materials.darkWood, [0, 0, 0], tree);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
  };
  const fork = new Vector3(0.1, 1.6, 0);
  limb(new Vector3(0, 0, 0), fork, 0.15);
  for (const end of [[-0.9, 2.9, 0.1], [0.75, 3.05, -0.2], [0, 3.15, 0.45]] as const) limb(fork, new Vector3(...end), 0.09);
  for (const [cx, cy, cz, r, light] of [[-0.8, 3, 0.1, 0.95, 0], [0.55, 3.15, -0.2, 1, 1], [-0.1, 3.35, 0.35, 0.95, 1]] as const) {
    const canopy = add(new IcosahedronGeometry(r, 2), light ? materials.leafLight : materials.leaf, [cx, cy, cz], tree);
    canopy.scale.y = 0.3;
  }

  // Solar lantern on a post beside the path
  const lantern = new Group();
  lantern.position.set(1.35, 0, 3.05);
  model.add(lantern);
  add(new CylinderGeometry(0.045, 0.06, 1.15, 10), materials.dark, [0, 0.57, 0], lantern);
  const lanternGlass = new MeshBasicMaterial({ color: '#fff3d6' });
  add(new CylinderGeometry(0.15, 0.12, 0.32, 12), lanternGlass, [0, 1.3, 0], lantern).castShadow = false;
  add(new ConeGeometry(0.27, 0.16, 4), materials.dark, [0, 1.54, 0], lantern).rotation.y = Math.PI / 4;

  /* Sun, moon, arc and stars stay still while the house turns */
  const arcPoints: Vector3[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI;
    arcPoints.push(new Vector3(-Math.cos(a) * ARC_RADIUS, ARC_Y + Math.sin(a) * ARC_RADIUS, ARC_Z));
  }
  scene.add(new Line(new BufferGeometry().setFromPoints(arcPoints), new LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4 })));

  const glow = glowTexture();
  const sprite = (color: string, size: number, parent: Object3D) => {
    const s = new Sprite(new SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false }));
    s.scale.setScalar(size);
    parent.add(s);
    return s;
  };
  const sun = new Mesh(new SphereGeometry(0.46, 32, 24), new MeshBasicMaterial({ color: '#ffd25a' }));
  const sunGlow = sprite('#ffc861', 2.6, sun);
  scene.add(sun);
  const moon = new Mesh(new SphereGeometry(0.33, 32, 24), new MeshBasicMaterial({ color: '#eef1f6' }));
  sprite('#b9c8ea', 1.7, moon).material.opacity = 0.5;
  scene.add(moon);
  const lanternGlow = sprite('#ffb648', 1.6, lantern);
  lanternGlow.position.y = 1.3;

  const starPositions: number[] = [];
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) starPositions.push((random() - 0.5) * 24, random() * 13 - 3, -9);
  const starMaterial = new PointsMaterial({ color: '#ffffff', size: 1.8, sizeAttenuation: false, transparent: true, depthWrite: false });
  const stars = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(starPositions, 3)), starMaterial);
  scene.add(stars);

  /* Lights */
  const ambient = new AmbientLight('#ffffff', 0.5);
  const hemisphere = new HemisphereLight('#dcecff', '#8d7a5c', 1);
  const key = new DirectionalLight('#ffffff', 2);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  const porch = new PointLight('#ffb35a', 0, 5, 1.6);
  porch.position.set(-0.35, 1.2, 2.2);
  model.add(porch);
  const lanternLight = new PointLight('#ffb35a', 0, 4, 1.6);
  lanternLight.position.set(1.35, 1.35, 3.05);
  model.add(lanternLight);
  scene.add(ambient, hemisphere, key);

  const lowSun = new Color('#ff9a52');
  const highSun = new Color('#fff4e0');
  const moonLight = new Color('#9db4ea');
  const nightSky = new Color('#8fa4dc');
  const daySky = new Color('#dcecff');

  let hour = options.hour;
  let turn = 0;
  let output = 0;

  const applyHour = () => {
    const a = sunAngle(hour);
    const height = Math.sin(a);
    const isDay = hour > 5.6 && hour < 18.4;
    const daylight = smooth(-0.12, 0.3, height);
    output = panelOutput(hour);

    sun.visible = isDay;
    sun.position.set(-Math.cos(a) * ARC_RADIUS, ARC_Y + height * ARC_RADIUS, ARC_Z);
    (sun.material as MeshBasicMaterial).color.set('#ff8a3c').lerp(new Color('#ffe08a'), smooth(0, 0.6, height));
    sunGlow.material.opacity = 0.65 + 0.35 * (1 - height);

    // The moon follows the sun by twelve hours on the same arc.
    const m = sunAngle(hour < 12 ? hour + 12 : hour - 12);
    moon.visible = !isDay;
    moon.position.set(-Math.cos(m) * ARC_RADIUS, ARC_Y + Math.sin(m) * ARC_RADIUS, ARC_Z);

    if (isDay) {
      key.color.copy(lowSun).lerp(highSun, smooth(0.05, 0.6, height));
      key.intensity = 2.7 * smooth(-0.1, 0.35, height);
      key.position.set(-Math.cos(a), Math.max(height, 0.12), 0.45);
    } else {
      key.color.copy(moonLight);
      key.intensity = 0.75;
      key.position.set(-0.55, 0.9, 0.6);
    }
    key.position.normalize().multiplyScalar(14);
    ambient.intensity = 0.3 + 0.35 * daylight;
    hemisphere.intensity = 0.5 + 0.9 * daylight;
    hemisphere.color.copy(nightSky).lerp(daySky, daylight);

    const night = 1 - smooth(0.02, 0.35, height);
    windowMaterial.emissiveIntensity = night * 1.1;
    porch.intensity = night * 7;
    lanternLight.intensity = night * 6;
    lanternGlow.material.opacity = night * 0.9;
    starMaterial.opacity = 1 - smooth(-0.3, 0.05, height);
    panelFace.emissiveIntensity = output * 0.35;

    const lit = Math.round((batteryLevel(hour) / 100) * 5);
    levelBars.forEach((bar, i) => (bar.material = i % 5 < lit ? levelOn : levelOff));
    renderer.shadowMap.needsUpdate = true;
  };

  /* Pulses */
  const matrix = new Matrix4();
  const point = new Vector3();
  const placePulses = (time: number) => {
    const charging = output > 0.3;
    [
      { curve: panelWire, on: output > 0, forward: true },
      { curve: batteryWire, on: true, forward: charging },
      { curve: houseWire, on: true, forward: true },
    ].forEach(({ curve, on, forward }, w) => {
      for (let i = 0; i < PULSES; i++) {
        const t = (time * 0.35 + i / PULSES) % 1;
        curve.getPointAt(forward ? t : 1 - t, point);
        const s = on ? Math.min(1, Math.sin(t * Math.PI) * 3) : 0;
        matrix.makeScale(s, s, s).setPosition(point);
        pulses.setMatrixAt(w * PULSES + i, matrix);
      }
    });
    pulses.instanceMatrix.needsUpdate = true;
  };

  /* Hotspots, projected to percentages of the stage */
  const anchors: Record<HotspotId, [Object3D, Vector3]> = {
    panels: [frontRoof, new Vector3(-1, 0.3, 1)],
    inverter: [house, new Vector3(side + 0.2, 1.75, -0.6)],
    battery: [house, new Vector3(side + 0.8, 0.62, 0.9)],
    lantern: [lantern, new Vector3(0, 0.72, 0)],
  };
  const reportHotspots = () => {
    const result = {} as Record<HotspotId, { x: number; y: number }>;
    (Object.keys(anchors) as HotspotId[]).forEach((id) => {
      const [parent, local] = anchors[id];
      point.copy(local);
      parent.localToWorld(point).project(camera);
      result[id] = { x: (point.x + 1) * 50, y: (1 - point.y) * 50 };
    });
    onHotspots(result);
  };

  const draw = (time: number) => {
    placePulses(time);
    renderer.render(scene, camera);
  };

  let frame = 0;
  let running = false;
  let pending = 0;
  const loop = (ms: number) => {
    draw(ms / 1000);
    frame = requestAnimationFrame(loop);
  };
  const requestDraw = () => {
    if (running || pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      draw(0.4);
    });
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const halfFov = Math.tan((camera.fov * Math.PI) / 360);
    const distance = Math.max(FRAME_HEIGHT / 2 / halfFov, FRAME_WIDTH / 2 / (halfFov * camera.aspect));
    camera.position.copy(target).addScaledVector(cameraDirection, distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    reportHotspots();
    requestDraw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  applyHour();
  resize();
  draw(0.4);

  return {
    setHour(next) {
      hour = next;
      applyHour();
      requestDraw();
    },
    rotateBy(radians) {
      turn = clamp(turn + radians, -MAX_TURN, MAX_TURN);
      model.rotation.y = REST_ROTATION + turn;
      model.updateMatrixWorld(true);
      renderer.shadowMap.needsUpdate = true;
      reportHotspots();
      requestDraw();
    },
    setRunning(next) {
      if (still || next === running) return;
      running = next;
      cancelAnimationFrame(frame);
      if (running) frame = requestAnimationFrame(loop);
    },
    dispose() {
      running = false;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(pending);
      observer.disconnect();
      scene.traverse((object) => {
        const mesh = object as Mesh;
        mesh.geometry?.dispose();
        if (mesh.material) [mesh.material].flat().forEach((m) => m.dispose());
      });
      texture.dispose();
      glow.dispose();
      renderer.dispose();
    },
  };
}
