import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { buildThreeDistrictWorld, getBiomeWeights, WORLD_BOUNDS } from './world.js';
import { FlowMusicRadio } from './radio.js';
import './style.css';

// =========================================================
// 1. Renderer, Scene, Camera, HDRI & Cinematic Bloom
// =========================================================
const canvas = document.getElementById('webgl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 950);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.24, 0.35, 0.88
);
composer.addPass(bloomPass);

const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.enabled = false;
orbitControls.maxPolarAngle = Math.PI * 0.49;

// Restrained Slate-Blue + Warm Amber fallback PMREM while Poly Haven HDRI loads (eliminates purple cast!)
const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();

function createRestrainedNightEnvMap() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x090d16);

  const strips = [
    { pos: [0, 18, 0], size: [36, 0.8, 36], color: 0x1b2b44, intensity: 1.1 },
    { pos: [-18, 6, 0], size: [1.5, 6, 30], color: 0xffa654, intensity: 1.4 },
    { pos: [18, 6, 0], size: [1.5, 6, 30], color: 0x3b6ea5, intensity: 1.2 },
    { pos: [0, 5, -20], size: [28, 4, 1.5], color: 0x264466, intensity: 1.2 },
    { pos: [0, -8, 0], size: [40, 1, 40], color: 0x0a0d12, intensity: 0.5 },
  ];
  strips.forEach((s) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(s.color).multiplyScalar(s.intensity) });
    const m = new THREE.Mesh(new THREE.BoxGeometry(...s.size), mat);
    m.position.set(...s.pos);
    envScene.add(m);
  });

  return pmremGenerator.fromScene(envScene, 0.04).texture;
}
scene.environment = createRestrainedNightEnvMap();

// Real Poly Haven CC0 Night City HDRI (shanghai_bund_2k.hdr) via PMREM — ONLY for PBR reflections, NEVER as sky background!
scene.environmentIntensity = 0.52;
new RGBELoader().load('./assets/env/night_city.hdr', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const envRT = pmremGenerator.fromEquirectangular(hdr);
  scene.environment = envRT.texture;
  hdr.dispose();
}, undefined, () => {});

const radio = new FlowMusicRadio();
const world = buildThreeDistrictWorld(scene);

// =========================================================
// 2. Cyberpunk Sports Car + Nitro Flames + Auto-Normalized GLB
// =========================================================
const carGroup = new THREE.Group();
carGroup.position.set(0, 0, 48);
scene.add(carGroup);

const carBodyPivot = new THREE.Group();
carGroup.add(carBodyPivot);

const wheels = [];
const frontWheelPivots = [];
const glbWheels = [];
const glbFrontWheels = [];
const glbPaintMaterials = [];
const glbTailMaterials = [];
const headLightSpots = [];
const nitroFlames = [];

const PAINT_PRESETS = [
  { name: '圣阿加塔红', hex: 0xc80815, metalness: 0.78, roughness: 0.14 },
  { name: '午夜魅影黑', hex: 0x0b0e14, metalness: 0.88, roughness: 0.12 },
  { name: '赛博电光紫', hex: 0x5c14d9, metalness: 0.86, roughness: 0.12 },
  { name: '地平线冰川蓝', hex: 0x0088cc, metalness: 0.84, roughness: 0.13 },
  { name: '亮橘超跑橙', hex: 0xe8480c, metalness: 0.8, roughness: 0.14 },
];
let paintIdx = 0;

function applyCarPaintPreset(idx) {
  const p = PAINT_PRESETS[idx];
  glbPaintMaterials.forEach((mat) => {
    mat.color.setHex(p.hex);
    mat.metalness = p.metalness;
    mat.roughness = p.roughness;
    if ('clearcoat' in mat) {
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.04;
    }
    mat.envMapIntensity = 2.3;
    mat.needsUpdate = true;
  });
  const btn = document.getElementById('paintBtn');
  if (btn) btn.textContent = `车漆：${p.name} (V)`;
}

function buildFallbackSportsCar() {
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f121b, roughness: 0.16, metalness: 0.92 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x04070e, roughness: 0.05, metalness: 0.96 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.52, 4.7), bodyMat);
  chassis.position.set(0, 0.56, 0);
  carBodyPivot.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 2.25), glassMat);
  cabin.position.set(0, 0.98, 0.22);
  carBodyPivot.add(cabin);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.08, 0.42), bodyMat);
  spoiler.position.set(0, 1.08, 2.18);
  carBodyPivot.add(spoiler);

  const trimMat = new THREE.MeshBasicMaterial({ color: 0xfcee0a });
  [-1.08, 1.08].forEach((sx) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 2.9), trimMat);
    skirt.position.set(sx, 0.34, 0);
    carBodyPivot.add(skirt);
  });

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e4d });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.13, 0.08), tailMat);
  tailBar.position.set(0, 0.72, 2.36);
  carBodyPivot.add(tailBar);

  const headMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff });
  [-0.75, 0.75].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.08), headMat);
    hl.position.set(hx, 0.62, -2.36);
    carBodyPivot.add(hl);
  });

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0a0b0f, roughness: 0.8 });
  const rimMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  [
    [-1.08, 0.38, -1.45, true],
    [1.08, 0.38, -1.45, true],
    [-1.1, 0.38, 1.45, false],
    [1.1, 0.38, 1.45, false],
  ].forEach(([wx, wy, wz, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const wGroup = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.31, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    wGroup.add(tire, rim);
    pivot.add(wGroup);
    carGroup.add(pivot);
    wheels.push(wGroup);
    if (isFront) frontWheelPivots.push(pivot);
  });

  return { tailMat };
}
const { tailMat } = buildFallbackSportsCar();

[-0.75, 0.75].forEach((hx) => {
  const spot = new THREE.SpotLight(0xd9f7ff, 60, 68, Math.PI / 5, 0.55, 1.35);
  spot.position.set(hx, 0.85, -2.1);
  const target = new THREE.Object3D();
  target.position.set(hx * 1.1, -0.3, -28);
  carGroup.add(target);
  spot.target = target;
  carGroup.add(spot);
  headLightSpots.push(spot);

  // Dual-layer plasma nitro exhaust (outer violet + inner incandescent white core)
  const flameGroup = new THREE.Group();
  const outerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 1.85, 12),
    new THREE.MeshBasicMaterial({ color: 0x8a38ff, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  outerFlame.rotation.x = Math.PI / 2;
  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 1.15, 10),
    new THREE.MeshBasicMaterial({ color: 0xe8faff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  innerFlame.rotation.x = Math.PI / 2;
  innerFlame.position.z = -0.25;
  flameGroup.add(outerFlame, innerFlame);
  flameGroup.position.set(hx * 0.52, 0.44, 3.05);
  flameGroup.visible = false;
  carGroup.add(flameGroup);
  nitroFlames.push(flameGroup);
});

// Soft radial underglow decal + point light under the Lamborghini
function createGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.38)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
// Ground Contact Shadow (Ambient Occlusion Decal) glues all 4 tires firmly to the asphalt
function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 256, 28, 128, 256, 122);
  g.addColorStop(0, 'rgba(0,0,0,0.92)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.68)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  return new THREE.CanvasTexture(c);
}
const contactShadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(2.75, 5.45),
  new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  })
);
contactShadowPlane.rotation.x = -Math.PI / 2;
contactShadowPlane.position.set(0, 0.036, 0);
carGroup.add(contactShadowPlane);

const glowTex = createGlowTexture();
const underglowMat = new THREE.MeshBasicMaterial({
  map: glowTex,
  color: 0x00e0ff,
  transparent: true,
  opacity: 0.18,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const underglowPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 5.4), underglowMat);
underglowPlane.rotation.x = -Math.PI / 2;
underglowPlane.position.set(0, 0.044, 0);
carGroup.add(underglowPlane);

const underglowLight = new THREE.PointLight(0x00e0ff, 1.1, 6.8);
underglowLight.position.set(0, 0.35, 0);
carGroup.add(underglowLight);

const tailSpill = new THREE.PointLight(0xff1e4d, 3.5, 8.0);
tailSpill.position.set(0, 0.65, 2.95);
carGroup.add(tailSpill);

// Auto-load & auto-normalize Lamborghini Aventador LP750-4 SV (DRACO + Clearcoat + Brake Glow + Real Wheels!)
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
gltfLoader.load('./assets/models/car.glb', (gltf) => {
  const model = gltf.scene;

  // Lamborghini GLB has taillights at -Z (front at +Z); rotate 180 deg so front faces -Z driving direction!
  model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = 4.78 / (Math.max(size.x, size.z) || 1);
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);

  const sBox = new THREE.Box3().setFromObject(model);
  const center = sBox.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -sBox.min.y, -center.z);

  // Enhance PBR materials for cinematic night-city reflections & brake lights
  model.traverse((obj) => {
    const nUpper = (obj.name || '').toUpperCase();
    if (nUpper.startsWith('3DWHEEL')) {
      glbWheels.push(obj);
      if (nUpper.includes('FRONT')) glbFrontWheels.push(obj);
    }
    if (!obj.isMesh || !obj.material) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      const mName = (m.name || '').toUpperCase();
      m.envMapIntensity = 2.0;
      if (mName.includes('RED_PAINT') || mName === 'PAINT') {
        if ('clearcoat' in m) {
          m.clearcoat = 1.0;
          m.clearcoatRoughness = 0.04;
        }
        m.metalness = 0.78;
        m.roughness = 0.14;
        m.envMapIntensity = 2.35;
        if (!glbPaintMaterials.includes(m)) glbPaintMaterials.push(m);
      } else if (mName.includes('RED_GLASS')) {
        m.emissive = new THREE.Color(0xff143c);
        m.emissiveIntensity = 1.6;
        if (!glbTailMaterials.includes(m)) glbTailMaterials.push(m);
      } else if (mName.includes('LIGHTA')) {
        m.emissive = new THREE.Color(0xd8f8ff);
        m.emissiveIntensity = 0.55;
      } else if (mName.includes('CARBON') || mName.includes('PAINT_BLACK')) {
        if ('clearcoat' in m) {
          m.clearcoat = 0.85;
          m.clearcoatRoughness = 0.08;
        }
        m.envMapIntensity = 1.9;
      }
      m.needsUpdate = true;
    });
  });

  carBodyPivot.clear();
  wheels.forEach((w) => { w.visible = false; });
  carBodyPivot.add(model);
}, undefined, () => {});

// =========================================================
// 3. Persistent Skid Marks & 3D Drift Sparks
// =========================================================
const MAX_SKIDS = 260;
const skidMeshes = [];
const skidGeo = new THREE.PlaneGeometry(0.32, 0.9);
const skidMat = new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0.68, depthWrite: false });
for (let i = 0; i < MAX_SKIDS; i++) {
  const m = new THREE.Mesh(skidGeo, skidMat);
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  scene.add(m);
  skidMeshes.push(m);
}
let skidCursor = 0;
function spawnSkidPair(cx, cz, hdg) {
  const rX = Math.cos(hdg), rZ = -Math.sin(hdg);
  const bX = Math.sin(hdg), bZ = Math.cos(hdg);
  [-0.95, 0.95].forEach((side) => {
    const m = skidMeshes[skidCursor];
    skidCursor = (skidCursor + 1) % MAX_SKIDS;
    m.position.set(cx + rX * side + bX * 1.4, 0.04, cz + rZ * side + bZ * 1.4);
    m.rotation.z = hdg;
    m.visible = true;
  });
}

const SPARK_COUNT = 90;
const sparkGeo = new THREE.BufferGeometry();
const sparkPositions = new Float32Array(SPARK_COUNT * 3);
const sparkVelocities = Array.from({ length: SPARK_COUNT }, () => ({ vx: 0, vy: -9, vz: 0, life: 0 }));
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
const sparkMat = new THREE.PointsMaterial({ color: 0xffb830, size: 0.24, transparent: true, opacity: 0.95 });
scene.add(new THREE.Points(sparkGeo, sparkMat));
let sparkIdx = 0;
function emitDriftSparks(cx, cz, hdg, isNitro) {
  sparkMat.color.setHex(isNitro ? 0xb56bff : 0xffb830);
  const bX = Math.sin(hdg), bZ = Math.cos(hdg);
  for (let k = 0; k < 3; k++) {
    const s = sparkVelocities[sparkIdx];
    const side = (Math.random() - 0.5) * 1.8;
    sparkPositions[sparkIdx * 3] = cx + Math.cos(hdg) * side + bX * 1.8;
    sparkPositions[sparkIdx * 3 + 1] = 0.22;
    sparkPositions[sparkIdx * 3 + 2] = cz - Math.sin(hdg) * side + bZ * 1.8;
    s.vx = bX * (6 + Math.random() * 6) + (Math.random() - 0.5) * 4;
    s.vy = 2.2 + Math.random() * 3.5;
    s.vz = bZ * (6 + Math.random() * 6) + (Math.random() - 0.5) * 4;
    s.life = 0.45 + Math.random() * 0.25;
    sparkIdx = (sparkIdx + 1) % SPARK_COUNT;
  }
}

// Volumetric-feel Drift Tire Smoke Particle System
const SMOKE_COUNT = 75;
const smokeGeo = new THREE.BufferGeometry();
const smokePositions = new Float32Array(SMOKE_COUNT * 3);
const smokeData = Array.from({ length: SMOKE_COUNT }, () => ({ vx: 0, vy: 0, vz: 0, life: 0 }));
for (let i = 0; i < SMOKE_COUNT; i++) smokePositions[i * 3 + 1] = -30;
smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
const smokeMat = new THREE.PointsMaterial({
  map: glowTex,
  color: 0xcbd8e8,
  size: 2.2,
  transparent: true,
  opacity: 0.36,
  depthWrite: false,
});
scene.add(new THREE.Points(smokeGeo, smokeMat));
let smokeIdx = 0;
function emitTireSmoke(cx, cz, hdg) {
  const rX = Math.cos(hdg), rZ = -Math.sin(hdg);
  const bX = Math.sin(hdg), bZ = Math.cos(hdg);
  [-0.95, 0.95].forEach((side) => {
    const s = smokeData[smokeIdx];
    smokePositions[smokeIdx * 3] = cx + rX * side + bX * 1.55;
    smokePositions[smokeIdx * 3 + 1] = 0.35;
    smokePositions[smokeIdx * 3 + 2] = cz + rZ * side + bZ * 1.55;
    s.vx = bX * (1.2 + Math.random() * 1.6) + (Math.random() - 0.5) * 2.2;
    s.vy = 1.4 + Math.random() * 1.5;
    s.vz = bZ * (1.2 + Math.random() * 1.6) + (Math.random() - 0.5) * 2.2;
    s.life = 0.85 + Math.random() * 0.4;
    smokeIdx = (smokeIdx + 1) % SMOKE_COUNT;
  });
}

// 2D Radial High-Speed Streamlines Overlay (triggers > 200 KM/H or during Nitro!)
const speedCanvas = document.getElementById('speedLines');
const speedCtx = speedCanvas.getContext('2d');
function resizeSpeedCanvas() {
  speedCanvas.width = window.innerWidth;
  speedCanvas.height = window.innerHeight;
}
resizeSpeedCanvas();
function drawSpeedLines(kmh, boosting) {
  speedCtx.clearRect(0, 0, speedCanvas.width, speedCanvas.height);
  const intensity = boosting ? 0.95 : THREE.MathUtils.clamp((kmh - 190) / 110, 0, 0.65);
  if (intensity <= 0.03) return;
  const cx = speedCanvas.width / 2;
  const cy = speedCanvas.height / 2;
  const maxR = Math.hypot(cx, cy);
  const count = boosting ? 42 : 24;
  speedCtx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const inner = maxR * (0.48 + Math.random() * 0.25);
    const outer = maxR * (0.85 + Math.random() * 0.2);
    speedCtx.strokeStyle = boosting
      ? `rgba(${i % 2 === 0 ? '170, 95, 255' : '0, 240, 255'}, ${(0.18 + Math.random() * 0.32) * intensity})`
      : `rgba(210, 245, 255, ${(0.14 + Math.random() * 0.24) * intensity})`;
    speedCtx.lineWidth = boosting ? 2.4 : 1.5;
    speedCtx.beginPath();
    speedCtx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    speedCtx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    speedCtx.stroke();
  }
}

// =========================================================
// 4. Real-Time Biome Blending + 24h Day-Night + Dynamic Weather
// =========================================================
const hemiLight = new THREE.HemisphereLight(0x6e94c8, 0x11141c, 0.65);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xffffff, 1.15);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 260;
const SHADOW_RANGE = 55;
sunLight.shadow.camera.left = -SHADOW_RANGE;
sunLight.shadow.camera.right = SHADOW_RANGE;
sunLight.shadow.camera.top = SHADOW_RANGE;
sunLight.shadow.camera.bottom = -SHADOW_RANGE;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.04;
scene.add(sunLight);
scene.add(sunLight.target);

// Slanted High-Speed Rain Streaks (LineSegments instead of square snow dots!)
const RAIN_COUNT = 1400;
const RAIN_LEN = 1.45;
const RAIN_SLANT = -0.18;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_COUNT * 6);
for (let i = 0; i < RAIN_COUNT; i++) {
  const rx = (Math.random() - 0.5) * 65;
  const ry = Math.random() * 34;
  const rz = (Math.random() - 0.5) * 65;
  rainPos[i * 6] = rx;
  rainPos[i * 6 + 1] = ry;
  rainPos[i * 6 + 2] = rz;
  rainPos[i * 6 + 3] = rx + RAIN_SLANT;
  rainPos[i * 6 + 4] = ry - RAIN_LEN;
  rainPos[i * 6 + 5] = rz;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.LineBasicMaterial({ color: 0x9ab8d4, transparent: true, opacity: 0.38 });
const rainSystem = new THREE.LineSegments(rainGeo, rainMat);
scene.add(rainSystem);

// Weighted Night-First Cycle (~24 min full cycle): 45% Midnight, 20% Blue Hour, 20% Golden Hour, 15% Overcast Noon
let cyclePhase = 0.12; // Starts right in Midnight Neon!
const CYCLE_SPEED = 1 / 1440;
let timeOfDay = 21.5;

const WEATHER_STATES = [
  { key: 'clear', label: '晴朗通透', rainOpacity: 0, fogExtra: 0, wetness: 0.12 },
  { key: 'drizzle', label: '细雨微澜', rainOpacity: 0.24, fogExtra: 0.0018, wetness: 0.65 },
  { key: 'storm', label: '暴雨霓虹', rainOpacity: 0.44, fogExtra: 0.0036, wetness: 1.0 },
];
let targetWeatherIdx = 2;
let weatherTimer = 42;
let curRainOpacity = 0.44;
let curWetness = 0.95;
let curFogDensity = 0.0058;
let lastDistrictKey = '';

// 4 Hand-Tuned Cinematic Lighting Keyframes (75% slate base / 15% warm amber / 10% restrained neon)
const LIGHTING_KEYFRAMES = [
  { // 0.00 -> 0.45: Midnight Neon (45%)
    t: 0.0, hour: 21.5, label: '午夜',
    sky: new THREE.Color(0x070b14), sun: new THREE.Color(0x5278b0), sunInt: 0.38,
    hemiSky: new THREE.Color(0x284068), hemiGround: new THREE.Color(0x0c0e14), hemiInt: 0.34,
    envInt: 0.48, bloom: 0.28, nightBoost: 1.0, sunElev: 38,
  },
  { // 0.45 -> 0.65: Blue Hour (20%)
    t: 0.45, hour: 5.5, label: '蓝调时刻',
    sky: new THREE.Color(0x16243a), sun: new THREE.Color(0x7ca2d4), sunInt: 0.62,
    hemiSky: new THREE.Color(0x4b6e9e), hemiGround: new THREE.Color(0x141822), hemiInt: 0.48,
    envInt: 0.56, bloom: 0.22, nightBoost: 0.72, sunElev: 28,
  },
  { // 0.65 -> 0.80: Overcast Noon (15%)
    t: 0.65, hour: 12.5, label: '阴天正午',
    sky: new THREE.Color(0x566a80), sun: new THREE.Color(0xedf2f8), sunInt: 1.28,
    hemiSky: new THREE.Color(0x8fa4bc), hemiGround: new THREE.Color(0x262c36), hemiInt: 0.76,
    envInt: 0.68, bloom: 0.12, nightBoost: 0.0, sunElev: 92,
  },
  { // 0.80 -> 1.00: Golden Hour (20%)
    t: 0.80, hour: 17.8, label: '黄金黄昏',
    sky: new THREE.Color(0x4c2d28), sun: new THREE.Color(0xff9c54), sunInt: 1.15,
    hemiSky: new THREE.Color(0xc47e58), hemiGround: new THREE.Color(0x1e181c), hemiInt: 0.54,
    envInt: 0.58, bloom: 0.20, nightBoost: 0.45, sunElev: 26,
  },
];

const skyColor = new THREE.Color();
const fogColor = new THREE.Color();
const horizonBayTint = new THREE.Color(0x1a4866);
const monolithAmberTint = new THREE.Color(0x522b12);
const tmpSunColor = new THREE.Color();
const tmpHemiSky = new THREE.Color();
const tmpHemiGround = new THREE.Color();

function sampleLightingKeyframes(phase) {
  const p = ((phase % 1) + 1) % 1;
  let i0 = 0;
  for (let i = 0; i < LIGHTING_KEYFRAMES.length; i++) {
    if (p >= LIGHTING_KEYFRAMES[i].t) i0 = i;
  }
  const i1 = (i0 + 1) % LIGHTING_KEYFRAMES.length;
  const k0 = LIGHTING_KEYFRAMES[i0];
  const k1 = LIGHTING_KEYFRAMES[i1];
  const span = (i1 === 0 ? 1.0 : k1.t) - k0.t;
  const rawU = Math.min(1, Math.max(0, (p - k0.t) / (span || 1)));
  // Hold the core mood for the first 60% of each window, then smoothly ease into the next keyframe
  const blendU = rawU < 0.60 ? 0 : (rawU - 0.60) / 0.40;
  const u = blendU * blendU * (3 - 2 * blendU);
  let h1 = k1.hour;
  if (h1 < k0.hour) h1 += 24;
  const hour = (k0.hour + (h1 - k0.hour) * rawU) % 24;
  return { k0, k1, u, hour };
}

function showDistrictBanner(title) {
  const el = document.getElementById('districtBanner');
  document.getElementById('districtTitle').textContent = title;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2800);
}

function updateEnvironment(dt) {
  cyclePhase = (cyclePhase + CYCLE_SPEED * dt) % 1;
  weatherTimer -= dt;
  if (weatherTimer <= 0) {
    targetWeatherIdx = Math.floor(Math.random() * WEATHER_STATES.length);
    weatherTimer = 35 + Math.random() * 20;
    document.getElementById('weatherStatus').textContent = `自动天气：${WEATHER_STATES[targetWeatherIdx].label}`;
  }
  const w = WEATHER_STATES[targetWeatherIdx];
  const biome = getBiomeWeights(carGroup.position.x);

  if (biome.currentKey !== lastDistrictKey) {
    lastDistrictKey = biome.currentKey;
    showDistrictBanner(biome.currentTitle);
  }

  // Smoothly reduce rain & wetness inside dry Sector 2049 dust zone
  const targetRain = w.rainOpacity * (1 - biome.wMonolith * 0.85);
  curRainOpacity += (targetRain - curRainOpacity) * Math.min(1, dt * 0.8);
  rainMat.opacity = curRainOpacity;
  rainSystem.visible = curRainOpacity > 0.02;

  const targetWet = w.wetness * (1 - biome.wMonolith * 0.9);
  curWetness += (targetWet - curWetness) * Math.min(1, dt * 0.35);

  const { k0, k1, u, hour } = sampleLightingKeyframes(cyclePhase);
  timeOfDay = hour;

  skyColor.lerpColors(k0.sky, k1.sky, u);
  fogColor.copy(skyColor);
  if (biome.wHorizon > 0.01) fogColor.lerp(horizonBayTint, biome.wHorizon * 0.38);
  if (biome.wMonolith > 0.01) fogColor.lerp(monolithAmberTint, biome.wMonolith * 0.75);
  scene.background = fogColor;

  const nightBoost = THREE.MathUtils.lerp(k0.nightBoost, k1.nightBoost, u);
  const targetFog = 0.0028 + nightBoost * 0.0020 + w.fogExtra + biome.wMonolith * 0.0062 - biome.wHorizon * 0.0012;
  curFogDensity += (Math.max(0.0018, targetFog) - curFogDensity) * Math.min(1, dt * 1.1);
  if (!scene.fog) scene.fog = new THREE.FogExp2(fogColor.getHex(), curFogDensity);
  else { scene.fog.color.copy(fogColor); scene.fog.density = curFogDensity; }

  // Car-centered dynamic soft shadow frustum so shadows stay razor-sharp around the supercar
  const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
  const sunElev = THREE.MathUtils.lerp(k0.sunElev, k1.sunElev, u);
  const sunDirX = Math.cos(sunAngle) * 95;
  const sunDirZ = 48;
  const snapX = Math.round(carGroup.position.x / 2) * 2;
  const snapZ = Math.round(carGroup.position.z / 2) * 2;
  sunLight.target.position.set(snapX, 0, snapZ);
  sunLight.position.set(snapX + sunDirX, sunElev, snapZ + sunDirZ);

  tmpSunColor.lerpColors(k0.sun, k1.sun, u);
  if (biome.wMonolith > 0.5) tmpSunColor.lerp(new THREE.Color(0xff9b48), 0.7);
  sunLight.color.copy(tmpSunColor);
  sunLight.intensity = THREE.MathUtils.lerp(k0.sunInt, k1.sunInt, u) + biome.wHorizon * 0.18;

  tmpHemiSky.lerpColors(k0.hemiSky, k1.hemiSky, u);
  tmpHemiGround.lerpColors(k0.hemiGround, k1.hemiGround, u);
  hemiLight.color.copy(tmpHemiSky);
  hemiLight.groundColor.copy(tmpHemiGround);
  hemiLight.intensity = THREE.MathUtils.lerp(k0.hemiInt, k1.hemiInt, u);
  scene.environmentIntensity = THREE.MathUtils.lerp(k0.envInt, k1.envInt, u);

  world.setNightFactor(nightBoost);
  world.setWetness(curWetness, nightBoost);
  headLightSpots.forEach((s) => { s.intensity = 6 + nightBoost * 48 + biome.wMonolith * 16; });
  bloomPass.strength = THREE.MathUtils.lerp(k0.bloom, k1.bloom, u) + biome.wNightCity * 0.04;

  const hh = String(Math.floor(timeOfDay)).padStart(2, '0');
  const mm = String(Math.floor((timeOfDay % 1) * 60)).padStart(2, '0');
  document.getElementById('clockBadge').textContent = `${hh}:${mm} // ${k0.label}`;
}

// =========================================================
// 5. Controls, Instant District Teleport & 3-District Minimap
// =========================================================
const keys = { w: false, a: false, s: false, d: false, space: false, shift: false };
let heading = 0;
let vx = 0, vz = 0;
let carY = 0, carVy = 0;
let collectedGates = 0;
let steerAngle = 0;
let nitro = 50;
let driftComboScore = 0;
let driftMultiplier = 1.0;
let totalDriftScore = 0;
let driftGraceTimer = 0;
let cameraMode = 0;
const CAMERA_LABELS = ['追尾 (F1)', '贴地 (F1)', '环绕 (F1)'];
let photoMode = false;
let activeGoldenShot = -1;

// 5 Fixed Golden Shots (F2~F6) for strict before/after aesthetic comparison
const GOLDEN_SHOTS = [
  { key: 'F2', name: '机位 1 · 夜之城主街追尾基准', pos: [0, 3.1, 57.5], look: [0, 4.2, -18], fov: 60 },
  { key: 'F3', name: '机位 2 · 兰博基尼低角度特写', pos: [-5.4, 1.35, 42.2], look: [0, 1.05, 48], fov: 48 },
  { key: 'F4', name: '机位 3 · 一楼拉面店与路面质感', pos: [-9.2, 2.3, 35.0], look: [11, 3.4, 48], fov: 54 },
  { key: 'F5', name: '机位 4 · 摩天楼群窗户与天桥仰视', pos: [4.2, 2.2, 56.0], look: [0, 24, -12], fov: 62 },
  { key: 'F6', name: '机位 5 · 东区地平线海湾对照', pos: [345, 7.5, 48], look: [375, 4.0, 10], fov: 58 },
];

function setGoldenShot(idx) {
  const hint = document.getElementById('goldenShotHint');
  if (idx < 0 || idx >= GOLDEN_SHOTS.length || activeGoldenShot === idx) {
    activeGoldenShot = -1;
    if (hint) hint.style.display = 'none';
    orbitControls.enabled = photoMode || cameraMode === 2;
    return;
  }
  activeGoldenShot = idx;
  orbitControls.enabled = false;
  const g = GOLDEN_SHOTS[idx];
  camera.fov = g.fov;
  camera.updateProjectionMatrix();
  camera.position.set(...g.pos);
  camera.lookAt(...g.look);
  if (hint) {
    hint.textContent = `${g.key} ${g.name} · 按 WASD 或 F1 返回驾驶`;
    hint.style.display = 'block';
  }
}

function teleportTo(x, z, hdg) {
  carGroup.position.set(x, 0, z);
  carY = 0;
  carVy = 0;
  heading = hdg;
  vx = 0;
  vz = 0;
}

const minimapCtx = document.getElementById('minimap').getContext('2d');
const eqSpans = Array.from(document.querySelectorAll('#eqBars span'));

function drawMinimap() {
  const ctx = minimapCtx;
  const W = 210, H = 92;
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, W, H);

  // District tinted bands: West 2049 | Center Night City | East Horizon Bay
  ctx.fillStyle = 'rgba(255, 145, 55, 0.14)';
  ctx.fillRect(0, 0, W * 0.28, H);
  ctx.fillStyle = 'rgba(255, 42, 95, 0.12)';
  ctx.fillRect(W * 0.34, 0, W * 0.32, H);
  ctx.fillStyle = 'rgba(0, 220, 255, 0.14)';
  ctx.fillRect(W * 0.72, 0, W * 0.28, H);

  // Main East-West superhighway line
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, H / 2 - 2, W, 4);

  const toX = (x) => ((x - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * W;
  const toY = (z) => ((z - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * H;

  // Draw 6 exploration gate markers on minimap
  world.explorationGates.forEach((g) => {
    ctx.fillStyle = g.collected ? 'rgba(56, 242, 168, 0.45)' : '#00f0ff';
    ctx.beginPath();
    ctx.arc(toX(g.x), toY(g.z), g.collected ? 2.2 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Player arrow
  const px = toX(carGroup.position.x);
  const py = toY(carGroup.position.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-heading);
  ctx.fillStyle = '#fcee0a';
  ctx.beginPath();
  ctx.moveTo(0, -5.5);
  ctx.lineTo(4, 4.5);
  ctx.lineTo(-4, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function showRadioBanner(st) {
  const b = document.getElementById('radioBanner');
  document.getElementById('radioFreq').textContent = st.freq;
  document.getElementById('radioName').textContent = st.name;
  document.getElementById('radioBtn').textContent = `电台 ${st.freq} (F9)`;
  b.classList.add('show');
  clearTimeout(b._t);
  b._t = setTimeout(() => b.classList.remove('show'), 2400);
}

function toggleCamera() {
  cameraMode = (cameraMode + 1) % 3;
  orbitControls.enabled = cameraMode === 2;
  document.getElementById('cameraBtn').textContent = `视角：${CAMERA_LABELS[cameraMode]}`;
}

function togglePhotoMode() {
  photoMode = !photoMode;
  document.getElementById('hud').classList.toggle('hidden', photoMode);
  document.getElementById('photoHint').style.display = photoMode ? 'block' : 'none';
  if (photoMode) {
    orbitControls.enabled = true;
    orbitControls.target.copy(carGroup.position).add(new THREE.Vector3(0, 1.4, 0));
  } else {
    orbitControls.enabled = cameraMode === 2;
  }
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') { keys.w = true; if (activeGoldenShot >= 0) setGoldenShot(-1); }
  if (k === 's' || k === 'arrowdown') { keys.s = true; if (activeGoldenShot >= 0) setGoldenShot(-1); }
  if (k === 'a' || k === 'arrowleft') { keys.a = true; if (activeGoldenShot >= 0) setGoldenShot(-1); }
  if (k === 'd' || k === 'arrowright') { keys.d = true; if (activeGoldenShot >= 0) setGoldenShot(-1); }
  if (e.code === 'Space') keys.space = true;
  if (e.key === 'Shift') keys.shift = true;
  if (k === '1') { setGoldenShot(-1); teleportTo(0, 48, 0); }
  if (k === '2') { setGoldenShot(-1); teleportTo(365, 55, 0); }
  if (k === '3') { setGoldenShot(-1); teleportTo(-415, 65, 0); }
  if (k === 't') {
    // Jump cleanly to next lighting keyframe (Midnight -> Blue Hour -> Overcast Noon -> Golden Hour)
    const nextIdx = LIGHTING_KEYFRAMES.findIndex((kf) => kf.t > cyclePhase + 0.02);
    cyclePhase = nextIdx >= 0 ? LIGHTING_KEYFRAMES[nextIdx].t + 0.01 : 0.01;
  }
  if (e.code === 'F9') {
    e.preventDefault();
    showRadioBanner(radio.nextStation());
  }
  if (e.code === 'F1') {
    e.preventDefault();
    if (activeGoldenShot >= 0) setGoldenShot(-1);
    else toggleCamera();
  }
  if (e.code === 'F2' || e.code === 'F3' || e.code === 'F4' || e.code === 'F5' || e.code === 'F6') {
    e.preventDefault();
    setGoldenShot(Number(e.code.slice(1)) - 2);
  }
  if (k === 'v') {
    paintIdx = (paintIdx + 1) % PAINT_PRESETS.length;
    applyCarPaintPreset(paintIdx);
  }
  if (k === 'p') togglePhotoMode();
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') keys.w = false;
  if (k === 's' || k === 'arrowdown') keys.s = false;
  if (k === 'a' || k === 'arrowleft') keys.a = false;
  if (k === 'd' || k === 'arrowright') keys.d = false;
  if (e.code === 'Space') keys.space = false;
  if (e.key === 'Shift') keys.shift = false;
});

document.getElementById('startBtn').onclick = () => {
  document.getElementById('startSplash').classList.add('hidden');
  radio.init();
  showRadioBanner(radio.getCurrent());
  world.videoElements.forEach((v) => v.play().catch(() => {}));
};
document.getElementById('tp1Btn').onclick = () => teleportTo(0, 48, 0);
document.getElementById('tp2Btn').onclick = () => teleportTo(365, 55, 0);
document.getElementById('tp3Btn').onclick = () => teleportTo(-415, 65, 0);
document.getElementById('timeBtn').onclick = () => {
  const nextIdx = LIGHTING_KEYFRAMES.findIndex((kf) => kf.t > cyclePhase + 0.02);
  cyclePhase = nextIdx >= 0 ? LIGHTING_KEYFRAMES[nextIdx].t + 0.01 : 0.01;
};
document.getElementById('radioBtn').onclick = () => showRadioBanner(radio.nextStation());
document.getElementById('cameraBtn').onclick = toggleCamera;
document.getElementById('paintBtn').onclick = () => {
  paintIdx = (paintIdx + 1) % PAINT_PRESETS.length;
  applyCarPaintPreset(paintIdx);
};
document.getElementById('photoBtn').onclick = togglePhotoMode;
document.getElementById('guideBtn').onclick = () => document.getElementById('guideModal').classList.add('open');
document.getElementById('closeGuideBtn').onclick = () => document.getElementById('guideModal').classList.remove('open');

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  resizeSpeedCanvas();
});

// =========================================================
// 6. Main 60FPS Simulation Loop
// =========================================================
const clock = new THREE.Clock();
const speedEl = document.getElementById('speedVal');
const gearEl = document.getElementById('gearVal');
const rpmFill = document.getElementById('rpmFill');
const nitroFill = document.getElementById('nitroFill');
const driftHud = document.getElementById('driftHud');
const driftScoreVal = document.getElementById('driftScoreVal');
const driftMultVal = document.getElementById('driftMultVal');
const totalScorePill = document.getElementById('totalScorePill');
const camTargetPos = new THREE.Vector3();
const camLookTarget = new THREE.Vector3();
let skidTick = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  updateEnvironment(dt);
  world.update(dt, elapsed);

  const fwdX = -Math.sin(heading), fwdZ = -Math.cos(heading);
  const rightX = Math.cos(heading), rightZ = -Math.sin(heading);
  let forwardSpeed = vx * fwdX + vz * fwdZ;
  let lateralSpeed = vx * rightX + vz * rightZ;

  const boosting = keys.shift && nitro > 1 && forwardSpeed > 4;
  if (boosting) nitro = Math.max(0, nitro - 28 * dt);
  nitroFlames.forEach((f) => {
    f.visible = boosting;
    if (boosting) f.scale.set(1, 0.85 + Math.random() * 0.45, 1);
  });

  const maxFwd = boosting ? 76 : 58;
  const maxRev = -16;
  let isBraking = false;

  if (keys.w || boosting) {
    const boostMul = boosting ? 1.72 : 1.0;
    const torque = (30 * (1 - Math.max(0, forwardSpeed) / (maxFwd * 1.15)) + 7) * boostMul;
    forwardSpeed += torque * dt;
  } else if (keys.s) {
    if (forwardSpeed > 1.2) {
      forwardSpeed = Math.max(0, forwardSpeed - 48 * dt);
      isBraking = true;
    } else {
      forwardSpeed = Math.max(maxRev, forwardSpeed - 18 * dt);
    }
  } else {
    forwardSpeed *= Math.pow(0.55, dt);
    if (Math.abs(forwardSpeed) < 0.08) forwardSpeed = 0;
  }

  if (keys.space) {
    forwardSpeed *= Math.pow(0.84, dt);
    isBraking = true;
  }

  forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, maxRev, maxFwd);

  const steerInput = (keys.a ? 1 : 0) - (keys.d ? 1 : 0);
  const speedNorm = Math.min(1, Math.abs(forwardSpeed) / 58);
  const maxSteer = THREE.MathUtils.lerp(0.68, 0.28, speedNorm);
  steerAngle += (steerInput * maxSteer - steerAngle) * Math.min(1, dt * 10);

  if (Math.abs(forwardSpeed) > 0.35) {
    const dirSign = forwardSpeed >= 0 ? 1 : -1;
    const driftTurnBoost = keys.space ? 1.65 : 1.0;
    heading += steerAngle * (1.95 + speedNorm * 0.85) * driftTurnBoost * dirSign * dt;
  }

  const grip = keys.space ? 1.35 : 8.2;
  lateralSpeed *= Math.exp(-grip * dt);

  const nFwdX = -Math.sin(heading), nFwdZ = -Math.cos(heading);
  const nRightX = Math.cos(heading), nRightZ = -Math.sin(heading);
  vx = nFwdX * forwardSpeed + nRightX * lateralSpeed;
  vz = nFwdZ * forwardSpeed + nRightZ * lateralSpeed;

  carGroup.position.x = THREE.MathUtils.clamp(carGroup.position.x + vx * dt, WORLD_BOUNDS.minX + 6, WORLD_BOUNDS.maxX - 6);
  carGroup.position.z = THREE.MathUtils.clamp(carGroup.position.z + vz * dt, WORLD_BOUNDS.minZ + 6, WORLD_BOUNDS.maxZ - 6);

  // Jump Ramp Elevation & Airborne Gravity Physics
  let groundY = 0;
  let onRamp = false;
  for (let i = 0; i < world.jumpRamps.length; i++) {
    const r = world.jumpRamps[i];
    if (Math.abs(carGroup.position.x - r.x) < r.width * 0.52 && Math.abs(carGroup.position.z - r.z) < r.length * 0.5) {
      const progress = THREE.MathUtils.clamp((r.z + r.length * 0.5 - carGroup.position.z) / r.length, 0, 1);
      groundY = progress * r.height;
      onRamp = true;
      if (progress > 0.85 && Math.hypot(vx, vz) > 16 && carVy < 5) {
        carVy = Math.min(18, Math.hypot(vx, vz) * 0.34);
        nitro = Math.min(100, nitro + 25);
        showDistrictBanner(`🚀 飞跃成功 · ${r.name}`);
      }
      break;
    }
  }
  if (carY > groundY || carVy > 0) {
    carVy -= 24 * dt;
    carY += carVy * dt;
    if (carY <= groundY) {
      if (carVy < -7) emitDriftSparks(carGroup.position.x, carGroup.position.z, heading, true);
      carY = groundY;
      carVy = 0;
    }
  } else {
    carY = groundY;
  }
  carGroup.position.y = carY;

  // 6 Exploration Gates Detection + 6/6 Midnight Aurora Unlock
  for (let i = 0; i < world.explorationGates.length; i++) {
    const g = world.explorationGates[i];
    if (!g.collected && Math.hypot(carGroup.position.x - g.x, carGroup.position.z - g.z) < 8.6) {
      g.collected = true;
      g.glowMat.color.setHex(0x38f2a8);
      g.glowMat.opacity = 0.38;
      collectedGates++;
      nitro = Math.min(100, nitro + 40);
      totalDriftScore += 1500;
      totalScorePill.textContent = `总漂移分：${totalDriftScore.toLocaleString()}`;
      const gatePill = document.getElementById('gatePill');
      if (gatePill) gatePill.textContent = `探索门：${collectedGates} / 6`;
      if (collectedGates === world.explorationGates.length) {
        world.unlockAurora();
        showDistrictBanner('✨ 6/6 全图探索达成 · 解锁隐藏天象「午夜极光」');
      } else {
        showDistrictBanner(`⚡ 突破 ${g.name} (${collectedGates}/6) +1,500`);
      }
    }
  }

  // World Colliders (Buildings, Bridge Rails, Tunnel Walls, 2049 Pyramids)
  let crashed = false;
  for (let i = 0; i < world.colliders.length; i++) {
    const b = world.colliders[i];
    if (
      carGroup.position.x > b.minX && carGroup.position.x < b.maxX &&
      carGroup.position.z > b.minZ && carGroup.position.z < b.maxZ
    ) {
      const dxL = Math.abs(carGroup.position.x - b.minX);
      const dxR = Math.abs(b.maxX - carGroup.position.x);
      const dzT = Math.abs(carGroup.position.z - b.minZ);
      const dzB = Math.abs(b.maxZ - carGroup.position.z);
      const m = Math.min(dxL, dxR, dzT, dzB);
      if (m === dxL) { carGroup.position.x = b.minX; vx = -Math.abs(vx) * 0.45; }
      else if (m === dxR) { carGroup.position.x = b.maxX; vx = Math.abs(vx) * 0.45; }
      else if (m === dzT) { carGroup.position.z = b.minZ; vz = -Math.abs(vz) * 0.45; }
      else { carGroup.position.z = b.maxZ; vz = Math.abs(vz) * 0.45; }
      crashed = true;
      break;
    }
  }

  const kmh = Math.round(Math.hypot(vx, vz) * 4.3);
  const isDrifting = Math.abs(lateralSpeed) > 2.6 && kmh > 32 && !crashed;

  if (crashed && driftComboScore > 0) {
    driftComboScore = 0;
    driftMultiplier = 1.0;
    driftHud.classList.remove('active');
  } else if (isDrifting) {
    driftGraceTimer = 1.25;
    driftMultiplier = Math.min(5.0, driftMultiplier + 0.35 * dt);
    driftComboScore += Math.abs(lateralSpeed) * kmh * 0.14 * dt;
    nitro = Math.min(100, nitro + 22 * dt);
    skidTick += dt;
    if (skidTick > 0.03) {
      skidTick = 0;
      spawnSkidPair(carGroup.position.x, carGroup.position.z, heading);
      emitTireSmoke(carGroup.position.x, carGroup.position.z, heading);
    }
    emitDriftSparks(carGroup.position.x, carGroup.position.z, heading, boosting);
    driftHud.classList.add('active');
    driftScoreVal.textContent = `+${Math.round(driftComboScore)}`;
    driftMultVal.textContent = `× ${driftMultiplier.toFixed(1)}`;
  } else {
    if (boosting) emitDriftSparks(carGroup.position.x, carGroup.position.z, heading, true);
    if (driftGraceTimer > 0) {
      driftGraceTimer -= dt;
      if (driftGraceTimer <= 0 && driftComboScore > 0) {
        totalDriftScore += Math.round(driftComboScore * driftMultiplier);
        totalScorePill.textContent = `总漂移分：${totalDriftScore.toLocaleString()}`;
        driftComboScore = 0;
        driftMultiplier = 1.0;
        driftHud.classList.remove('active');
      }
    }
  }

  for (let i = 0; i < SPARK_COUNT; i++) {
    const s = sparkVelocities[i];
    if (s.life > 0) {
      s.life -= dt;
      s.vy -= 14 * dt;
      sparkPositions[i * 3] += s.vx * dt;
      sparkPositions[i * 3 + 1] = Math.max(0.05, sparkPositions[i * 3 + 1] + s.vy * dt);
      sparkPositions[i * 3 + 2] += s.vz * dt;
    } else {
      sparkPositions[i * 3 + 1] = -20;
    }
  }
  sparkGeo.attributes.position.needsUpdate = true;

  for (let i = 0; i < SMOKE_COUNT; i++) {
    const s = smokeData[i];
    if (s.life > 0) {
      s.life -= dt;
      smokePositions[i * 3] += s.vx * dt;
      smokePositions[i * 3 + 1] += s.vy * dt;
      smokePositions[i * 3 + 2] += s.vz * dt;
    } else {
      smokePositions[i * 3 + 1] = -30;
    }
  }
  smokeGeo.attributes.position.needsUpdate = true;

  carGroup.rotation.y = heading;
  const targetRoll = -steerAngle * speedNorm * (keys.space ? 0.15 : 0.08);
  const targetPitch = isBraking ? 0.035 : boosting ? -0.04 : keys.w ? -0.02 : 0;
  carBodyPivot.rotation.z += (targetRoll - carBodyPivot.rotation.z) * 0.14;
  carBodyPivot.rotation.x += (targetPitch - carBodyPivot.rotation.x) * 0.14;
  tailMat.color.setHex(isBraking ? 0xff5478 : 0xbf1134);
  glbTailMaterials.forEach((m) => { m.emissiveIntensity = isBraking ? 4.8 : 1.6; });
  tailSpill.intensity = boosting ? 12 : isBraking ? 9 : 3.5;
  tailSpill.color.setHex(boosting ? 0x9b5cff : 0xff1e4d);

  // Dynamic Underglow color (restrained so it never blows out into a blinding orb)
  const underHex = boosting ? 0xa64dff : lastDistrictKey === 'monolith' ? 0xff8c2b : 0x00e0ff;
  underglowMat.color.setHex(underHex);
  underglowLight.color.setHex(underHex);
  underglowLight.intensity = boosting ? 3.2 : 1.1;

  wheels.forEach((w) => { w.rotation.x -= forwardSpeed * dt * 2.2; });
  frontWheelPivots.forEach((p) => { p.rotation.y = steerAngle * 0.75; });
  glbWheels.forEach((w) => { w.rotation.x += forwardSpeed * dt * 2.2; });
  glbFrontWheels.forEach((w) => { w.rotation.y = steerAngle * 0.55; });

  if (rainSystem.visible) {
    const pos = rainGeo.attributes.position.array;
    const fallY = 38 * dt;
    const driftX = -4.2 * dt;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const idx = i * 6;
      let x = pos[idx] + driftX;
      let y = pos[idx + 1] - fallY;
      let z = pos[idx + 2];
      if (y < 0) {
        x = carGroup.position.x + (Math.random() - 0.5) * 65;
        y = 26 + Math.random() * 10;
        z = carGroup.position.z + (Math.random() - 0.5) * 65;
      }
      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      pos[idx + 3] = x + RAIN_SLANT;
      pos[idx + 4] = y - RAIN_LEN;
      pos[idx + 5] = z;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  world.animatedFallbackScreens.forEach((s, idx) => {
    if (!s.active) return;
    const { ctx, tex, title, sub, accent } = s;
    ctx.fillStyle = '#070912';
    ctx.fillRect(0, 0, 512, 288);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y = 144 + Math.sin(x * 0.025 + elapsed * 3.0 + idx) * 44;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#f2f6ff';
    ctx.font = 'bold 34px Consolas, monospace';
    ctx.fillText(title, 32, 70);
    ctx.fillStyle = accent;
    ctx.font = '18px Consolas, monospace';
    ctx.fillText(sub, 32, 248);
    tex.needsUpdate = true;
  });

  if (activeGoldenShot >= 0) {
    const g = GOLDEN_SHOTS[activeGoldenShot];
    camera.position.set(...g.pos);
    camera.lookAt(...g.look);
  } else if (!photoMode && cameraMode !== 2) {
    const targetFov = 60 + speedNorm * 14 + (boosting ? 11 : 0);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.09);
    camera.updateProjectionMatrix();

    const dist = cameraMode === 0 ? 8.8 + speedNorm * 2.8 + (boosting ? 1.4 : 0) : 5.1;
    const height = cameraMode === 0 ? 3.2 + speedNorm * 0.45 : 1.3;
    const shake = boosting ? 0.09 : (isDrifting ? 0.03 : 0);
    camTargetPos.set(
      carGroup.position.x + Math.sin(heading) * dist + (Math.random() - 0.5) * shake,
      carGroup.position.y + height + (Math.random() - 0.5) * shake,
      carGroup.position.z + Math.cos(heading) * dist
    );
    camera.position.lerp(camTargetPos, 1 - Math.pow(0.005, dt));
    camLookTarget.set(
      carGroup.position.x - Math.sin(heading) * 14,
      carGroup.position.y + 1.5,
      carGroup.position.z - Math.cos(heading) * 14
    );
    camera.lookAt(camLookTarget);
  } else {
    orbitControls.target.lerp(
      new THREE.Vector3(carGroup.position.x, carGroup.position.y + 1.4, carGroup.position.z),
      0.08
    );
    orbitControls.update();
  }

  drawSpeedLines(kmh, boosting && !photoMode);

  speedEl.textContent = String(kmh).padStart(3, '0');
  if (forwardSpeed < -0.5) {
    gearEl.textContent = 'R';
    rpmFill.style.width = `${Math.min(100, 25 + kmh * 1.1)}%`;
  } else {
    const gear = Math.min(6, Math.max(1, Math.floor(kmh / 48) + 1));
    gearEl.textContent = String(gear);
    const gearRpm = ((kmh % 48) / 48) * 78 + 18;
    rpmFill.style.width = `${kmh < 2 ? 12 : Math.min(100, gearRpm)}%`;
  }
  nitroFill.style.width = `${nitro.toFixed(1)}%`;

  const bars = radio.getSpectrumBars();
  eqSpans.forEach((sp, i) => { sp.style.height = `${Math.round(bars[i] * 100)}%`; });

  drawMinimap();
  composer.render();
}

animate();
