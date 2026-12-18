import * as THREE from 'three';

export const WORLD_BOUNDS = { minX: -540, maxX: 540, minZ: -170, maxZ: 170 };

function createRoadTileTexture(edgeColor = 'rgba(0, 235, 255, 0.72)', centerColor = 'rgba(252, 238, 10, 0.85)') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f121a';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 14 + Math.random() * 20;
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.fillStyle = edgeColor;
  ctx.fillRect(14, 0, 7, 512);
  ctx.fillRect(491, 0, 7, 512);
  ctx.fillStyle = centerColor;
  ctx.fillRect(249, 0, 5, 512);
  ctx.fillRect(258, 0, 5, 512);
  ctx.fillStyle = 'rgba(225, 235, 248, 0.45)';
  for (let y = 16; y < 512; y += 128) {
    ctx.fillRect(134, y, 5, 64);
    ctx.fillRect(373, y, 5, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createWindowFacade(accent) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090c13';
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 10; y < 502; y += 16) {
    for (let x = 8; x < 248; x += 14) {
      const r = Math.random();
      if (r > 0.64) {
        ctx.fillStyle = r > 0.9 ? accent : 'rgba(195, 220, 255, 0.55)';
        ctx.fillRect(x, y, 9, 9);
      } else {
        ctx.fillStyle = '#121724';
        ctx.fillRect(x, y, 9, 9);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createScanlineOverlay() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 64, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createFallbackPoster(title, sub, accent, bgTop = '#0b0e18', bgBot = '#1a1026') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 768;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 768);
  g.addColorStop(0, bgTop);
  g.addColorStop(1, bgBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 768);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, 468, 724);
  ctx.fillStyle = accent;
  ctx.fillRect(42, 44, 140, 12);
  ctx.fillStyle = '#f5f8ff';
  ctx.font = 'bold 44px "Microsoft YaHei", sans-serif';
  ctx.fillText(title, 42, 560);
  ctx.fillStyle = accent;
  ctx.font = '20px Consolas, monospace';
  ctx.fillText(sub, 42, 608);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '15px Consolas, monospace';
  ctx.fillText('DROP 2K ARTWORK INTO billboards/', 42, 700);
  return new THREE.CanvasTexture(c);
}

// Smooth biome weights for seamless real-time sky/fog/bloom blending
export function getBiomeWeights(x) {
  // West: Monolith 2049 (x <= -260) | Center: Night City (-180..+180) | East: Horizon Bay (x >= +260)
  const wHorizon = THREE.MathUtils.smoothstep(x, 140, 310);
  const wMonolith = 1 - THREE.MathUtils.smoothstep(x, -310, -140);
  const wNightCity = Math.max(0, 1 - wHorizon - wMonolith);

  let currentKey = 'nightcity';
  let currentTitle = 'NEO-SHIBUYA // 夜之城霓虹核心';
  if (wHorizon > 0.55) {
    currentKey = 'horizon';
    currentTitle = 'HORIZON BAY // 阳光海湾高速';
  } else if (wMonolith > 0.55) {
    currentKey = 'monolith';
    currentTitle = 'SECTOR 2049 // 废土混凝土巨构';
  } else if (x > 160 && x <= 310) {
    currentKey = 'bridge';
    currentTitle = 'NEON BAY BRIDGE // 跨海发光大桥';
  } else if (x < -160 && x >= -310) {
    currentKey = 'tunnel';
    currentTitle = 'BRUTALIST TUNNEL // 防沙混凝土隧道';
  }

  return { wNightCity, wHorizon, wMonolith, currentKey, currentTitle };
}

export function buildThreeDistrictWorld(scene) {
  const texLoader = new THREE.TextureLoader();
  const scanlineTex = createScanlineOverlay();
  const colliders = [];
  const videoElements = [];
  const animatedFallbackScreens = [];

  function addCollider(cx, cz, w, d) {
    colliders.push({
      minX: cx - w / 2 - 1.3,
      maxX: cx + w / 2 + 1.3,
      minZ: cz - d / 2 - 1.3,
      maxZ: cz + d / 2 + 1.3,
      cx, cz, w, d,
    });
  }

  function mountScreen({ x, y, z, rotY, width, height, accent, url, isVideo, title, sub, bgTop, bgBot }) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(width + 1.0, height + 1.0, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x0b0d14, roughness: 0.4, metalness: 0.85 })
    );
    frame.position.z = -0.3;
    group.add(frame);

    const trimMat = new THREE.MeshBasicMaterial({ color: accent });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.18, 0.18), trimMat);
    topBar.position.set(0, height / 2 + 0.38, 0.04);
    group.add(topBar);
    const botBar = topBar.clone();
    botBar.position.y = -(height / 2 + 0.38);
    group.add(botBar);

    const screenMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    group.add(new THREE.Mesh(new THREE.PlaneGeometry(width, height), screenMat));

    const scanOverlay = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: scanlineTex, transparent: true, opacity: 0.38, depthWrite: false })
    );
    scanOverlay.position.z = 0.04;
    group.add(scanOverlay);

    if (isVideo) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 288;
      const ctx = c.getContext('2d');
      const fTex = new THREE.CanvasTexture(c);
      screenMat.map = fTex;
      const entry = { ctx, tex: fTex, title, sub, accent, active: true };
      animatedFallbackScreens.push(entry);

      const video = document.createElement('video');
      video.src = url;
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.crossOrigin = 'anonymous';
      video.onloadeddata = () => {
        const vTex = new THREE.VideoTexture(video);
        vTex.colorSpace = THREE.SRGBColorSpace;
        screenMat.map = vTex;
        screenMat.needsUpdate = true;
        entry.active = false;
        video.play().catch(() => {});
      };
      videoElements.push(video);
    } else {
      screenMat.map = createFallbackPoster(title, sub, accent, bgTop, bgBot);
      const tryUrls = Array.isArray(url) ? url : [url, url.replace(/\.jpg$/i, '.png')];
      const loadNext = (idx) => {
        if (idx >= tryUrls.length) return;
        texLoader.load(tryUrls[idx], (loaded) => {
          loaded.colorSpace = THREE.SRGBColorSpace;
          screenMat.map = loaded;
          screenMat.needsUpdate = true;
        }, undefined, () => loadNext(idx + 1));
      };
      loadNext(0);
    }

    scene.add(group);
  }

  // =========================================================
  // A. MAIN EAST-WEST TRANS-CITY SUPERHIGHWAY + WET PUDDLE SHADER MAPS
  // =========================================================
  function createPuddleRoughnessMap() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;

    // Seamless tileable multi-octave value noise (fBm) — zero circular/polka-dot artifacts!
    const hash = (x, y, seed) => {
      let n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
      return n - Math.floor(n);
    };
    const tileNoise = (u, v, period, seed) => {
      const fx = u * period;
      const fy = v * period;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
      const xx0 = ((x0 % period) + period) % period;
      const yy0 = ((y0 % period) + period) % period;
      const n00 = hash(xx0, yy0, seed), n10 = hash(x1, yy0, seed);
      const n01 = hash(xx0, y1, seed), n11 = hash(x1, y1, seed);
      return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
    };

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // Stretch slightly along road length (v) for realistic rain runoff & tire sheen
        const n =
          tileNoise(u, v, 4, 1.1) * 0.48 +
          tileNoise(u, v, 8, 2.3) * 0.28 +
          tileNoise(u, v, 16, 4.7) * 0.16 +
          tileNoise(u, v, 32, 8.9) * 0.08;
        // Subtle glossy tire-track bands along lanes
        const laneDist = Math.min(Math.abs(u - 0.32), Math.abs(u - 0.42), Math.abs(u - 0.58), Math.abs(u - 0.68));
        const tireGloss = Math.max(0, 1 - laneDist / 0.055) * 0.14;
        // Smooth organic wet patches: roughness smoothly varies between ~0.26 (wet sheen) and ~0.82 (damp asphalt)
        const rough = Math.min(0.88, Math.max(0.22, 0.20 + Math.pow(n, 1.35) * 0.72 - tireGloss));
        const byte = Math.round(rough * 255);
        const idx = (y * size + x) * 4;
        data[idx] = byte;
        data[idx + 1] = byte;
        data[idx + 2] = byte;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  }

  const wetRoadMaterials = [];
  const highwayRoughMap = createPuddleRoughnessMap();
  highwayRoughMap.repeat.set(1, 36);
  const highwayTex = createRoadTileTexture();
  highwayTex.repeat.set(1, 56);
  const highwayMat = new THREE.MeshStandardMaterial({
    map: highwayTex,
    roughnessMap: highwayRoughMap,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.9,
  });
  wetRoadMaterials.push(highwayMat);

  const mainHighway = new THREE.Mesh(new THREE.PlaneGeometry(24, 1120), highwayMat);
  mainHighway.rotation.x = -Math.PI / 2;
  mainHighway.rotation.z = Math.PI / 2;
  mainHighway.position.set(0, 0.025, 0);
  mainHighway.receiveShadow = true;
  scene.add(mainHighway);

  // =========================================================
  // B. DISTRICT 1 (CENTER): NEO-SHIBUYA NIGHT CITY (-160..+160)
  // =========================================================
  const ncGround = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 360),
    new THREE.MeshStandardMaterial({ color: 0x0b0e15, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.28 })
  );
  ncGround.rotation.x = -Math.PI / 2;
  ncGround.position.set(0, -0.02, 0);
  ncGround.receiveShadow = true;
  scene.add(ncGround);

  const ncRoadTex = createRoadTileTexture();
  [-96, 0, 96].forEach((coord) => {
    const nsTex = ncRoadTex.clone();
    nsTex.needsUpdate = true;
    nsTex.repeat.set(1, 18);
    const nsRough = highwayRoughMap.clone();
    nsRough.needsUpdate = true;
    nsRough.repeat.set(1, 14);
    const nsMat = new THREE.MeshStandardMaterial({
      map: nsTex,
      roughnessMap: nsRough,
      roughness: 0.72,
      metalness: 0.0,
      envMapIntensity: 0.95,
    });
    wetRoadMaterials.push(nsMat);
    const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(22, 340), nsMat);
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.set(coord, 0.015, 0);
    nsRoad.receiveShadow = true;
    scene.add(nsRoad);

    if (coord !== 0) {
      const ewTex = ncRoadTex.clone();
      ewTex.needsUpdate = true;
      ewTex.repeat.set(1, 18);
      const ewRough = highwayRoughMap.clone();
      ewRough.needsUpdate = true;
      ewRough.repeat.set(1, 14);
      const ewMat = new THREE.MeshStandardMaterial({
        map: ewTex,
        roughnessMap: ewRough,
        roughness: 0.72,
        metalness: 0.0,
        envMapIntensity: 0.95,
      });
      wetRoadMaterials.push(ewMat);
      const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(22, 340), ewMat);
      ewRoad.rotation.x = -Math.PI / 2;
      ewRoad.rotation.z = Math.PI / 2;
      ewRoad.position.set(0, 0.018, coord);
      ewRoad.receiveShadow = true;
      scene.add(ewRoad);
    }
  });

  // Attach Colab-generated wet asphalt normal map to all Night City & Highway roads
  texLoader.load('./assets/textures/road_asphalt_wet_normal.png', (ntex) => {
    ntex.wrapS = THREE.RepeatWrapping;
    ntex.wrapT = THREE.RepeatWrapping;
    wetRoadMaterials.forEach((m, idx) => {
      const nClone = ntex.clone();
      nClone.needsUpdate = true;
      nClone.repeat.set(2, idx === 0 ? 72 : 24);
      m.normalMap = nClone;
      m.normalScale = new THREE.Vector2(0.75, 0.75);
      m.needsUpdate = true;
    });
  }, undefined, () => {});

  // GTA-style Elongated Wet-Road Neon Reflection Streaks along Main Avenue
  function createReflectionStreakTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 128, 4, 64, 128, 62);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 256);
    // Horizontal asphalt ripple modulation so reflections look broken by wet texture
    ctx.globalCompositeOperation = 'destination-in';
    for (let y = 0; y < 256; y += 3) {
      const a = 0.45 + Math.sin(y * 0.45) * 0.25 + Math.random() * 0.3;
      ctx.fillStyle = `rgba(255,255,255,${Math.min(1, a)})`;
      ctx.fillRect(0, y, 128, 2);
    }
    return new THREE.CanvasTexture(c);
  }
  const streakTex = createReflectionStreakTexture();
  const wetStreakMats = [];
  const streakSpecs = [
    // Warm 2200K sodium streetlamp reflections + restrained cyan/magenta billboard reflections
    { x: -8.2, z: 33, w: 3.4, l: 14, color: 0xffa84c, baseOp: 0.22 },
    { x: 8.2,  z: 33, w: 3.4, l: 14, color: 0xffa84c, baseOp: 0.22 },
    { x: -8.2, z: 66, w: 3.4, l: 14, color: 0xffa84c, baseOp: 0.20 },
    { x: 8.2,  z: 66, w: 3.4, l: 14, color: 0xffa84c, baseOp: 0.20 },
    { x: -8.2, z: -33, w: 3.4, l: 14, color: 0xffa84c, baseOp: 0.20 },
    { x: 8.2,  z: -33, w: 3.4, l: 14, color: 0xffa84c, baseOp: 0.20 },
    { x: -6.5, z: 26, w: 4.5, l: 18, color: 0x00d8f0, baseOp: 0.16 },
    { x: 6.5,  z: 56, w: 4.5, l: 18, color: 0xff3068, baseOp: 0.16 },
    { x: 6.5,  z: -24, w: 5.0, l: 20, color: 0xff3068, baseOp: 0.16 },
    { x: -6.5, z: -68, w: 5.0, l: 20, color: 0x00d8f0, baseOp: 0.16 },
  ];
  streakSpecs.forEach((s) => {
    const m = new THREE.MeshBasicMaterial({
      map: streakTex,
      color: s.color,
      transparent: true,
      opacity: s.baseOp,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    wetStreakMats.push({ mat: m, baseOp: s.baseOp });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.l), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(s.x, 0.032, s.z);
    scene.add(mesh);
  });

  // Distant Dark Megalopolis Skyline Silhouette Ring (eliminates street-end black void / HDRI gap)
  function createSkylineTexture() {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 2048, 512);
    // Far hazy tier
    let x = 0;
    while (x < 2048) {
      const bw = 28 + Math.floor(Math.random() * 58);
      const bh = 120 + Math.floor(Math.random() * 230);
      ctx.fillStyle = '#090e18';
      ctx.fillRect(x, 512 - bh, bw, bh);
      // Sparse tiny distant office windows
      for (let wy = 512 - bh + 14; wy < 488; wy += 11) {
        for (let wx = x + 6; wx < x + bw - 6; wx += 9) {
          if (Math.random() < 0.14) {
            ctx.fillStyle = Math.random() < 0.72 ? 'rgba(255,195,120,0.45)' : 'rgba(110,210,245,0.4)';
            ctx.fillRect(wx, wy, 4, 3);
          }
        }
      }
      x += bw + Math.floor(Math.random() * 14);
    }
    // Lower atmospheric mist fade so base merges seamlessly into horizon fog
    const haze = ctx.createLinearGradient(0, 350, 0, 512);
    haze.addColorStop(0, 'rgba(9, 14, 24, 0)');
    haze.addColorStop(1, 'rgba(9, 14, 24, 0.92)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 350, 2048, 162);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const skylineRing = new THREE.Mesh(
    new THREE.CylinderGeometry(430, 430, 175, 48, 1, true),
    new THREE.MeshBasicMaterial({
      map: createSkylineTexture(),
      transparent: true,
      opacity: 0.92,
      side: THREE.BackSide,
      depthWrite: false,
      fog: true,
    })
  );
  skylineRing.position.set(0, 74, 0);
  scene.add(skylineRing);

  // Extract ONLY bright window pixels into a clean emissive mask so bright grey concrete walls stay dark at night
  function createWindowEmissiveMask(image, rx, ry) {
    const w = Math.min(512, image.width || 512);
    const h = Math.min(512, image.height || 512);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(image, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      // Require either very bright window highlight (>0.66) or clearly lit colorful interior (>0.50 + saturation)
      const score = lum + sat * 0.45;
      if (score < 0.66) {
        d[i] = 0;
        d[i + 1] = 0;
        d[i + 2] = 0;
      } else {
        const gain = Math.min(1, (score - 0.66) / 0.26);
        d[i] = Math.round(d[i] * gain);
        d[i + 1] = Math.round(d[i + 1] * gain);
        d[i + 2] = Math.round(d[i + 2] * gain);
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const maskTex = new THREE.CanvasTexture(c);
    maskTex.wrapS = THREE.RepeatWrapping;
    maskTex.wrapT = THREE.RepeatWrapping;
    maskTex.repeat.set(rx, ry);
    maskTex.colorSpace = THREE.SRGBColorSpace;
    maskTex.anisotropy = 4;
    return maskTex;
  }

  const facades = [
    createWindowFacade('#00f0ff'),
    createWindowFacade('#fcee0a'),
    createWindowFacade('#ff2a5f'),
  ];
  const facadeMats = facades.map((f) => new THREE.MeshStandardMaterial({
    color: 0x9aa4b4,
    map: f,
    roughness: 0.78,
    metalness: 0.08,
    envMapIntensity: 0.30,
    emissive: new THREE.Color(0xffe6c4),
    emissiveIntensity: 0.0,
  }));

  // Auto-upgrade building facades & normal maps from Flow 2K / Colab PBR textures if present
  [
    { idx: 0, url: './assets/textures/facade_cyber_01.jpg', norm: './assets/textures/facade_cyber_01_normal.png', rx: 2, ry: 4 },
    { idx: 1, url: './assets/textures/facade_cyber_02.jpg', norm: './assets/textures/facade_cyber_02_normal.png', rx: 2, ry: 4 },
    { idx: 2, url: './assets/textures/facade_cyber_03.jpg', norm: './assets/textures/facade_cyber_03_normal.png', rx: 2, ry: 4 },
  ].forEach(({ idx, url, norm, rx, ry }) => {
    texLoader.load(url, (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      facadeMats[idx].map = tex;
      facadeMats[idx].emissive = new THREE.Color(0xffffff);
      facadeMats[idx].emissiveMap = createWindowEmissiveMask(tex.image, rx, ry);
      facadeMats[idx].emissiveIntensity = 0.75;
      facadeMats[idx].needsUpdate = true;
    }, undefined, () => {});
    texLoader.load(norm, (ntex) => {
      ntex.wrapS = THREE.RepeatWrapping;
      ntex.wrapT = THREE.RepeatWrapping;
      ntex.repeat.set(rx, ry);
      facadeMats[idx].normalMap = ntex;
      facadeMats[idx].normalScale = new THREE.Vector2(1.1, 1.1);
      facadeMats[idx].needsUpdate = true;
    }, undefined, () => {});
  });

  // Street-level 1F Shopfront Materials (6 distinct shops: Ramen / Tuning Garage / Neon Bar / 24h Mart / Arcade / Vinyl)
  const shopfrontUrls = [
    { url: './assets/shopfronts/shop_ramen.jpg', accent: 0xff6b35 },
    { url: './assets/shopfronts/shop_garage.jpg', accent: 0x00f0ff },
    { url: './assets/shopfronts/shop_bar.jpg', accent: 0xff2a5f },
    { url: './assets/shopfronts/shop_convenience.jpg', accent: 0xfcee0a },
    { url: './assets/shopfronts/shop_arcade.jpg', accent: 0xff3df0 },
    { url: './assets/shopfronts/shop_vinyl.jpg', accent: 0xffa62b },
  ];
  const shopfrontMats = shopfrontUrls.map((cfg) => {
    const m = new THREE.MeshBasicMaterial({ color: 0x101420 });
    texLoader.load(cfg.url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      m.map = tex;
      m.color.setHex(0xffffff);
      m.needsUpdate = true;
    }, undefined, () => {});
    return { mat: m, accent: cfg.accent };
  });

  const crownColors = [0x00d4e8, 0xe82858, 0xe8a838];
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x161a24, roughness: 0.84, metalness: 0.0, envMapIntensity: 0.4 });
  texLoader.load('./assets/textures/ground_sidewalk.jpg', (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    tex.colorSpace = THREE.SRGBColorSpace;
    sidewalkMat.map = tex;
    sidewalkMat.color.setHex(0xffffff);
    sidewalkMat.needsUpdate = true;
  }, undefined, () => {});
  texLoader.load('./assets/textures/ground_sidewalk_normal.png', (ntex) => {
    ntex.wrapS = THREE.RepeatWrapping;
    ntex.wrapT = THREE.RepeatWrapping;
    ntex.repeat.set(8, 8);
    sidewalkMat.normalMap = ntex;
    sidewalkMat.needsUpdate = true;
  }, undefined, () => {});
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x111520, roughness: 0.3, metalness: 0.85 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2040 });
  const beacons = [];

  let bIdx = 0;
  [-48, 48].forEach((bxBlock) => {
    [-144, -48, 48, 144].forEach((bzBlock) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(72, 0.35, 72), sidewalkMat);
      pad.position.set(bxBlock, 0.175, bzBlock);
      pad.receiveShadow = true;
      scene.add(pad);

      [[-17, -17], [17, -17], [-17, 17], [17, 17]].forEach(([ox, oz]) => {
        const bw = 24 + ((bIdx * 5) % 5);
        const bd = 24 + ((bIdx * 7) % 5);
        const bh = 42 + ((bIdx * 17) % 58);
        const tx = bxBlock + ox;
        const tz = bzBlock + oz;
        const accentHex = crownColors[bIdx % 3];
        const accentMat = new THREE.MeshBasicMaterial({ color: accentHex });

        // Main tower body
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          facadeMats[bIdx % 3]
        );
        tower.position.set(tx, bh / 2 + 0.35, tz);
        tower.castShadow = true;
        tower.receiveShadow = true;
        scene.add(tower);

        // Multi-tier architectural setback crown (eliminates plain box look!)
        const upperH = 10 + (bIdx % 4) * 5;
        const upperTower = new THREE.Mesh(
          new THREE.BoxGeometry(bw * 0.66, upperH, bd * 0.66),
          facadeMats[(bIdx + 1) % 3]
        );
        upperTower.position.set(tx, bh + upperH / 2 + 0.35, tz);
        upperTower.castShadow = true;
        upperTower.receiveShadow = true;
        scene.add(upperTower);

        // Ground-floor (1F) Street-Level Shopfront + Awning facing the main avenue!
        if (Math.abs(tx) < 42) {
          const shop = shopfrontMats[bIdx % shopfrontMats.length];
          const faceSign = tx > 0 ? -1 : 1;
          const shopW = bd * 0.78;
          const shopH = 5.4;
          const shopPlane = new THREE.Mesh(new THREE.PlaneGeometry(shopW, shopH), shop.mat);
          shopPlane.position.set(tx + faceSign * (bw / 2 + 0.08), shopH / 2 + 0.4, tz);
          shopPlane.rotation.y = faceSign > 0 ? Math.PI / 2 : -Math.PI / 2;
          scene.add(shopPlane);

          // Metallic storefront canopy + neon under-strip
          const awning = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.24, shopW + 0.8), darkMetalMat);
          awning.position.set(tx + faceSign * (bw / 2 + 0.9), shopH + 0.45, tz);
          scene.add(awning);
          const awningNeon = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.14, shopW + 0.6),
            new THREE.MeshBasicMaterial({ color: shop.accent })
          );
          awningNeon.position.set(tx + faceSign * (bw / 2 + 1.75), shopH + 0.32, tz);
          scene.add(awningNeon);
        }

        // Glowing mid-crown & top-crown neon strips
        const crown = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.45, 0.42, bd + 0.45), accentMat);
        crown.position.set(tx, bh + 0.35, tz);
        scene.add(crown);

        const topCrown = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.68, 0.32, bd * 0.68), accentMat);
        topCrown.position.set(tx, bh + upperH + 0.35, tz);
        scene.add(topCrown);

        // Vertical corner neon edge light bar
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, bh * 0.82, 0.32), accentMat);
        vBar.position.set(tx + (ox < 0 ? bw / 2 + 0.12 : -bw / 2 - 0.12), bh * 0.48, tz + (oz < 0 ? bd / 2 + 0.12 : -bd / 2 - 0.12));
        scene.add(vBar);

        // Rooftop communications spire & blinking aviation beacon on tall towers
        if (bIdx % 2 === 0) {
          const spireH = 14 + (bIdx % 3) * 6;
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, spireH, 6), darkMetalMat);
          spire.position.set(tx, bh + upperH + spireH / 2 + 0.35, tz);
          scene.add(spire);
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), beaconMat.clone());
          beacon.position.set(tx, bh + upperH + spireH + 0.5, tz);
          scene.add(beacon);
          beacons.push({ mesh: beacon, phase: bIdx * 0.9 });
        }

        addCollider(tx, tz, bw, bd);
        bIdx++;
      });
    });
  });

  // Glowing Cyberpunk Elevated Skybridges spanning Main Avenue
  const skybridgeGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1628,
    roughness: 0.15,
    metalness: 0.85,
    envMapIntensity: 1.6,
  });
  [-62, 18, 84].forEach((sz, idx) => {
    const sbY = 24 + idx * 5;
    const bridgeBody = new THREE.Mesh(new THREE.BoxGeometry(36, 3.2, 5.2), skybridgeGlassMat);
    bridgeBody.position.set(0, sbY, sz);
    scene.add(bridgeBody);
    const sbNeon = new THREE.Mesh(
      new THREE.BoxGeometry(36.4, 0.28, 5.5),
      new THREE.MeshBasicMaterial({ color: crownColors[idx % 3] })
    );
    sbNeon.position.set(0, sbY - 1.55, sz);
    scene.add(sbNeon);
  });

  // Cyberpunk Roadside Streetlamps along Main North-South Avenue (2200K warm sodium-amber + ground light pools)
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffb866 });
  function createLampPoolTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255, 190, 105, 0.85)');
    g.addColorStop(0.42, 'rgba(255, 160, 70, 0.32)');
    g.addColorStop(1, 'rgba(255, 140, 50, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: createLampPoolTexture(),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (let lz = -132; lz <= 132; lz += 33) {
    if (Math.abs(lz) < 16 || Math.abs(Math.abs(lz) - 96) < 16) continue;
    [-12.2, 12.2].forEach((lx) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 9.5, 6), darkMetalMat);
      pole.position.set(lx, 4.75, lz);
      pole.castShadow = true;
      scene.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.18), darkMetalMat);
      arm.position.set(lx + (lx < 0 ? 1.2 : -1.2), 9.4, lz);
      arm.castShadow = true;
      scene.add(arm);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.36), lampHeadMat);
      bulb.position.set(lx + (lx < 0 ? 1.7 : -1.7), 9.26, lz);
      scene.add(bulb);
      // Warm 2200K light pool on the wet asphalt directly under the lamp arm
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5), lampPoolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lx + (lx < 0 ? 2.2 : -2.2), 0.034, lz);
      scene.add(pool);
    });
  }

  // =========================================================
  // B2. HERO STREET FURNITURE (InstancedMesh: Curbs, Bollards, Utility Boxes)
  // =========================================================
  const bollardPositions = [];
  const utilityPositions = [];
  for (let fz = -138; fz <= 138; fz += 7.5) {
    if (Math.abs(fz) < 15 || Math.abs(Math.abs(fz) - 96) < 15) continue;
    bollardPositions.push([-11.6, fz], [11.6, fz]);
    if (Math.round(fz) % 22 === 0) {
      utilityPositions.push([-13.8, fz + 2.5], [13.8, fz - 2.5]);
    }
  }
  const bollardGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.95, 8);
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.45, metalness: 0.72 });
  const bollardInst = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardPositions.length);
  bollardInst.castShadow = true;
  bollardInst.receiveShadow = true;
  const bollardTipGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.10, 8);
  const bollardTipMat = new THREE.MeshBasicMaterial({ color: 0xffa84c });
  const bollardTipInst = new THREE.InstancedMesh(bollardTipGeo, bollardTipMat, bollardPositions.length);
  const dummy = new THREE.Object3D();
  bollardPositions.forEach(([bx, bz], i) => {
    dummy.position.set(bx, 0.65, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(bx, 1.05, bz);
    dummy.updateMatrix();
    bollardTipInst.setMatrixAt(i, dummy.matrix);
  });
  scene.add(bollardInst, bollardTipInst);

  const utilGeo = new THREE.BoxGeometry(0.95, 1.45, 0.75);
  const utilMat = new THREE.MeshStandardMaterial({ color: 0x222834, roughness: 0.68, metalness: 0.35 });
  const utilInst = new THREE.InstancedMesh(utilGeo, utilMat, utilityPositions.length);
  utilInst.castShadow = true;
  utilInst.receiveShadow = true;
  utilityPositions.forEach(([ux, uz], i) => {
    dummy.position.set(ux, 0.95, uz);
    dummy.rotation.set(0, ux < 0 ? 0 : Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    utilInst.setMatrixAt(i, dummy.matrix);
  });
  scene.add(utilInst);

  // Concrete Curb Strips framing Main Avenue sidewalks
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.85, metalness: 0.05 });
  [[-11.3, -48], [11.3, -48], [-11.3, 48], [11.3, 48], [-11.3, -144], [11.3, -144], [-11.3, 144], [11.3, 144]].forEach(([cx, cz]) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 72), curbMat);
    curb.position.set(cx, 0.17, cz);
    curb.receiveShadow = true;
    scene.add(curb);
  });

  // =========================================================
  // B3. VISTA LANDMARK MEGATOWER (North End of Main Avenue, x=0, z=-195)
  // =========================================================
  const landmarkGroup = new THREE.Group();
  landmarkGroup.position.set(0, 0, -195);
  const monolithDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0f1624,
    roughness: 0.65,
    metalness: 0.2,
    envMapIntensity: 0.35,
  });
  // Fog-piercing restrained architectural ribs so the megatower looms through storm mist like Blade Runner 2049
  const monolithAmberMat = new THREE.MeshBasicMaterial({ color: 0xd98234, transparent: true, opacity: 0.72, fog: false });
  const monolithCyanMat = new THREE.MeshBasicMaterial({ color: 0x00b8d4, transparent: true, opacity: 0.68, fog: false });

  // Stepped brutalist-cyber ziggurat spire (~185m tall, framed right through the F2 street canyon!)
  const lmBase = new THREE.Mesh(new THREE.BoxGeometry(46, 68, 36), monolithDarkMat);
  lmBase.position.y = 34;
  const lmMid = new THREE.Mesh(new THREE.BoxGeometry(30, 56, 26), monolithDarkMat);
  lmMid.position.y = 92;
  const lmTop = new THREE.Mesh(new THREE.BoxGeometry(16, 36, 16), monolithDarkMat);
  lmTop.position.y = 136;
  const lmSpireL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.65, 32, 6), monolithDarkMat);
  lmSpireL.position.set(-4.5, 168, 0);
  const lmSpireR = lmSpireL.clone();
  lmSpireR.position.x = 4.5;
  landmarkGroup.add(lmBase, lmMid, lmTop, lmSpireL, lmSpireR);

  // Vertical architectural light ribs (restrained 15% amber + 10% cyan)
  [-14, 14].forEach((rx) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.55, 62, 0.55), monolithAmberMat);
    rib.position.set(rx, 34, 18.2);
    landmarkGroup.add(rib);
  });
  [-9, 9].forEach((rx) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.48, 50, 0.48), monolithCyanMat);
    rib.position.set(rx, 92, 13.2);
    landmarkGroup.add(rib);
  });
  const lmCrownRing = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.85, 17.5), monolithAmberMat);
  lmCrownRing.position.y = 152;
  landmarkGroup.add(lmCrownRing);
  const lmHalo = new THREE.Mesh(
    new THREE.TorusGeometry(13.5, 0.42, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0x00c8e0, transparent: true, opacity: 0.62, fog: false })
  );
  lmHalo.rotation.x = Math.PI * 0.48;
  lmHalo.position.set(0, 118, 9);
  landmarkGroup.add(lmHalo);
  // Twin aviation beacons at spire tips (fog-piercing)
  [-4.5, 4.5].forEach((bx, idx) => {
    const bMat = beaconMat.clone();
    bMat.fog = false;
    const bMesh = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), bMat);
    bMesh.position.set(bx, 184, 0);
    landmarkGroup.add(bMesh);
    beacons.push({ mesh: bMesh, phase: idx * 1.5 });
  });
  scene.add(landmarkGroup);

  // Night City 3 Colossal LED Video Screens + 6 Edgerunners/Dark Luxury/HK Neon Billboards
  mountScreen({ x: 14, y: 15, z: -26, rotY: -Math.PI / 2, width: 22, height: 12.4, accent: '#ff2a5f', url: './assets/videos/screen_01.mp4', isVideo: true, title: 'NIGHT CITY // CH-01', sub: 'screen_01.mp4' });
  mountScreen({ x: -14, y: 16, z: -70, rotY: Math.PI / 2, width: 22, height: 12.4, accent: '#00f0ff', url: './assets/videos/screen_02.mp4', isVideo: true, title: 'EDGERUNNERS // CH-02', sub: 'screen_02.mp4' });
  mountScreen({ x: 64, y: 15, z: -14, rotY: 0, width: 22, height: 12.4, accent: '#fcee0a', url: './assets/videos/screen_03.mp4', isVideo: true, title: 'KOWLOON 1994 // CH-03', sub: 'screen_03.mp4' });

  [
    { x: -14, y: 15, z: 28, rotY: Math.PI / 2, accent: '#00f0ff', url: './assets/billboards/billboard_01.jpg', title: 'KINETIC ZERO', sub: 'NIGHT CITY EDITION' },
    { x: 14,  y: 16, z: 62, rotY: -Math.PI / 2, accent: '#ff2a5f', url: './assets/billboards/billboard_02.jpg', title: 'APEX MOTORSPORT', sub: '320 KM/H PRECISION' },
    { x: -14, y: 15, z: -26, rotY: Math.PI / 2, accent: '#fcee0a', url: './assets/billboards/billboard_03.jpg', title: 'NOIR ATELIER', sub: 'AUTUMN 2077' },
    { x: 32,  y: 15, z: 14, rotY: Math.PI, accent: '#fcee0a', url: './assets/billboards/billboard_04.jpg', title: 'MOONLIGHT RUNNERS', sub: 'NOW IN IMAX' },
    { x: -64, y: 16, z: -14, rotY: 0, accent: '#ff2a5f', url: './assets/billboards/billboard_05.jpg', title: 'KOWLOON 1994', sub: 'FILM ARCHIVE' },
    { x: 110, y: 15, z: -32, rotY: -Math.PI / 2, accent: '#00f0ff', url: ['./assets/billboards/billboard_06.jpg', './assets/billboards/billboard_01.jpg'], title: 'KINETIC ZERO', sub: 'NIGHT CITY EDITION' },
  ].forEach((p) => mountScreen({ ...p, width: 10.5, height: 14.5, isVideo: false }));

  // =========================================================
  // C. TRANSITION 1: NEON BAY SUSPENSION BRIDGE (x: +165 .. +315)
  // =========================================================
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0a1e30,
    roughness: 0.24,
    metalness: 0.15,
    envMapIntensity: 0.85,
  });
  const oceanPlane = new THREE.Mesh(new THREE.PlaneGeometry(460, 560), oceanMat);
  oceanPlane.rotation.x = -Math.PI / 2;
  oceanPlane.position.set(370, -1.2, 0);
  scene.add(oceanPlane);

  // Suspension Bridge Pylons & Glowing Cables
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 0.35, metalness: 0.85 });
  const cableCyan = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  [205, 275].forEach((px) => {
    [-13.5, 13.5].forEach((pz) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 38, 2.4), pylonMat);
      tower.position.set(px, 18, pz);
      scene.add(tower);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 36, 0.4), cableCyan);
      strip.position.set(px, 18, pz + (pz > 0 ? -1.3 : 1.3));
      scene.add(strip);
      addCollider(px, pz, 2.4, 2.4);
    });
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 29), pylonMat);
    crossBar.position.set(px, 34, 0);
    scene.add(crossBar);

    // Cable-stayed glowing cyan suspension cables
    [-13.2, 13.2].forEach((pz) => {
      [-28, -18, -9, 9, 18, 28].forEach((dx) => {
        const len = Math.hypot(dx, 32);
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 5), cableCyan);
        cable.position.set(px + dx / 2, 18, pz);
        cable.rotation.z = Math.atan2(dx, 32);
        scene.add(cable);
      });
    });
  });

  // Bridge guardrails so you never fall off the bridge into the sea
  [-12.6, 12.6].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(156, 1.0, 0.5), pylonMat);
    rail.position.set(240, 0.5, rz);
    scene.add(rail);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(156, 0.16, 0.16), cableCyan);
    glow.position.set(240, 1.05, rz);
    scene.add(glow);
    addCollider(240, rz, 156, 0.8);
  });

  // =========================================================
  // D. DISTRICT 2 (EAST): HORIZON BAY COASTAL HIGHWAY (x: +320..+540)
  // =========================================================
  const coastDeck = new THREE.Mesh(
    new THREE.BoxGeometry(230, 0.6, 350),
    new THREE.MeshStandardMaterial({ color: 0x252c36, roughness: 0.78, metalness: 0.05 })
  );
  coastDeck.position.set(435, -0.32, 0);
  coastDeck.receiveShadow = true;
  scene.add(coastDeck);

  // Coastal Loop Roads (North-South boulevard + Cross Ave)
  const coastTex = createRoadTileTexture('rgba(255, 255, 255, 0.78)', 'rgba(255, 195, 70, 0.9)');
  coastTex.repeat.set(1, 18);
  const coastRoadMat = new THREE.MeshStandardMaterial({ map: coastTex, roughness: 0.80, metalness: 0.0, envMapIntensity: 0.5 });
  [365, 485].forEach((cx) => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(24, 330), coastRoadMat);
    r.rotation.x = -Math.PI / 2;
    r.position.set(cx, 0.02, 0);
    r.receiveShadow = true;
    scene.add(r);
  });

  // Modern White-Glass Horizon Coastal Pavilions & Luxury Showrooms
  const glassPavMat = new THREE.MeshStandardMaterial({ color: 0x8ec5e8, roughness: 0.1, metalness: 0.72, envMapIntensity: 1.8 });
  texLoader.load('./assets/textures/facade_horizon_glass.jpg', (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    glassPavMat.map = tex;
    glassPavMat.color.setHex(0xffffff);
    glassPavMat.needsUpdate = true;
  }, undefined, () => {});
  texLoader.load('./assets/textures/facade_horizon_glass_normal.png', (ntex) => {
    ntex.wrapS = THREE.RepeatWrapping;
    ntex.wrapT = THREE.RepeatWrapping;
    ntex.repeat.set(3, 1);
    glassPavMat.normalMap = ntex;
    glassPavMat.needsUpdate = true;
  }, undefined, () => {});
  const whiteConcreteMat = new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.45, metalness: 0.15 });
  [[425, -85, 58, 18, 42], [425, 85, 58, 22, 42], [520, -90, 26, 32, 65], [520, 90, 26, 28, 65]].forEach(([px, pz, pw, ph, pd]) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), glassPavMat);
    base.position.set(px, ph / 2, pz);
    scene.add(base);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(pw + 4, 1.4, pd + 4), whiteConcreteMat);
    roof.position.set(px, ph + 0.7, pz);
    scene.add(roof);
    addCollider(px, pz, pw, pd);
  });

  // 4 Horizon Bay Hypercar & Industrial Luxury Exhibition Billboards
  [
    { x: 396, y: 12, z: -85, rotY: -Math.PI / 2, accent: '#00e5ff', url: './assets/billboards/billboard_07.jpg', title: 'HORIZON BAY', sub: 'COASTAL GRAND PRIX' },
    { x: 396, y: 12, z: 85,  rotY: -Math.PI / 2, accent: '#f5a623', url: './assets/billboards/billboard_08.jpg', title: 'VELOCE CORSA', sub: 'V12 HERITAGE' },
    { x: 454, y: 12, z: -85, rotY: Math.PI / 2,  accent: '#00e5ff', url: ['./assets/billboards/billboard_09.jpg', './assets/billboards/billboard_02.jpg'], title: 'APEX MOTORSPORT', sub: 'PERFORMANCE' },
    { x: 454, y: 12, z: 85,  rotY: Math.PI / 2,  accent: '#f5a623', url: ['./assets/billboards/billboard_10.jpg', './assets/billboards/billboard_07.jpg'], title: 'HORIZON BAY', sub: 'FESTIVAL 2026' },
  ].forEach((p) => mountScreen({ ...p, width: 11, height: 14.5, isVideo: false, bgTop: '#0d1a26', bgBot: '#1c2b3a' }));

  // =========================================================
  // E. TRANSITION 2: BRUTALIST CONCRETE DUST TUNNEL (x: -165 .. -305)
  // =========================================================
  const brutalMat = new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.78, metalness: 0.15 });
  const amberLampMat = new THREE.MeshBasicMaterial({ color: 0xff9b35 });

  // Tunnel Side Walls & Heavy Ribbed Roof
  [-13.5, 13.5].forEach((tz) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(142, 14, 2.2), brutalMat);
    wall.position.set(-235, 7, tz);
    scene.add(wall);
    addCollider(-235, tz, 142, 2.2);
  });
  for (let tx = -298; tx <= -172; tx += 18) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.2, 29), brutalMat);
    rib.position.set(tx, 14.2, 0);
    scene.add(rib);
    const sconce = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 0.3), amberLampMat);
    sconce.position.set(tx, 10.5, -12.2);
    scene.add(sconce);
    const sconce2 = sconce.clone();
    sconce2.position.z = 12.2;
    scene.add(sconce2);
  }

  // =========================================================
  // F. DISTRICT 3 (WEST): SECTOR 2049 MONOLITH WASTELAND (x: -540..-310)
  // =========================================================
  const desertMat = new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.85, metalness: 0.08 });
  texLoader.load('./assets/textures/ground_desert_2049.jpg', (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 22);
    tex.colorSpace = THREE.SRGBColorSpace;
    desertMat.map = tex;
    desertMat.color.setHex(0xb89572);
    desertMat.needsUpdate = true;
  }, undefined, () => {});
  texLoader.load('./assets/textures/ground_desert_2049_normal.png', (ntex) => {
    ntex.wrapS = THREE.RepeatWrapping;
    ntex.wrapT = THREE.RepeatWrapping;
    ntex.repeat.set(16, 22);
    desertMat.normalMap = ntex;
    desertMat.needsUpdate = true;
  }, undefined, () => {});
  const desertGround = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 420),
    desertMat
  );
  desertGround.rotation.x = -Math.PI / 2;
  desertGround.position.set(-435, -0.02, 0);
  desertGround.receiveShadow = true;
  scene.add(desertGround);

  // Brutalist Wasteland Plaza Road
  const wasteTex = createRoadTileTexture('rgba(255, 155, 55, 0.65)', 'rgba(255, 185, 95, 0.75)');
  wasteTex.repeat.set(1, 16);
  const wasteRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 320),
    new THREE.MeshStandardMaterial({ map: wasteTex, roughness: 0.82, metalness: 0.0 })
  );
  wasteRoad.rotation.x = -Math.PI / 2;
  wasteRoad.position.set(-415, 0.02, 0);
  wasteRoad.receiveShadow = true;
  scene.add(wasteRoad);

  // 4 Colossal Tyrell/Wallace Brutalist Sloped Concrete Pyramids
  const pyramidGeo = new THREE.CylinderGeometry(16, 42, 95, 4);
  const pyramidMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.72, metalness: 0.22 });
  texLoader.load('./assets/textures/facade_brutalist.jpg', (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    pyramidMat.map = tex;
    pyramidMat.color.setHex(0xffffff);
    pyramidMat.needsUpdate = true;
  }, undefined, () => {});
  texLoader.load('./assets/textures/facade_brutalist_normal.png', (ntex) => {
    ntex.wrapS = THREE.RepeatWrapping;
    ntex.wrapT = THREE.RepeatWrapping;
    ntex.repeat.set(3, 3);
    pyramidMat.normalMap = ntex;
    pyramidMat.needsUpdate = true;
  }, undefined, () => {});
  [[-360, -95], [-360, 95], [-495, -95], [-495, 95]].forEach(([px, pz]) => {
    const pyr = new THREE.Mesh(pyramidGeo, pyramidMat);
    pyr.rotation.y = Math.PI / 4;
    pyr.position.set(px, 47.5, pz);
    scene.add(pyr);
    addCollider(px, pz, 54, 54);
  });

  // Colossal Rotating Amber Holographic Ring hovering over Sector 2049
  const holoRingGroup = new THREE.Group();
  holoRingGroup.position.set(-428, 72, 0);
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(46, 0.55, 10, 72),
    new THREE.MeshBasicMaterial({ color: 0xff8c32, transparent: true, opacity: 0.85 })
  );
  outerRing.rotation.x = Math.PI * 0.42;
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(34, 0.35, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0xffc875, transparent: true, opacity: 0.7 })
  );
  innerRing.rotation.x = Math.PI * 0.56;
  holoRingGroup.add(outerRing, innerRing);
  scene.add(holoRingGroup);

  // 4 Monumental Dark Gothic & Surreal Art Oil-Painting Screens in Sector 2049
  [
    { x: -395, y: 18, z: -58, rotY: -Math.PI / 2, accent: '#ff7b3a', url: './assets/billboards/billboard_11.jpg', title: 'MONOLITH CORP', sub: 'SECTOR 2049' },
    { x: -395, y: 18, z: 58,  rotY: -Math.PI / 2, accent: '#d4a373', url: ['./assets/billboards/billboard_12.jpg', './assets/billboards/billboard_03.jpg'], title: 'NOIR ATELIER', sub: 'ARCHIVE 2077' },
    { x: -435, y: 18, z: -58, rotY: Math.PI / 2,  accent: '#ff7b3a', url: ['./assets/billboards/billboard_13.jpg', './assets/billboards/billboard_11.jpg'], title: 'MONOLITH CORP', sub: 'AREA 04' },
    { x: -435, y: 18, z: 58,  rotY: Math.PI / 2,  accent: '#d4a373', url: ['./assets/billboards/billboard_14.jpg', './assets/billboards/billboard_05.jpg'], title: 'KOWLOON 1994', sub: 'ARCHIVE FILM' },
  ].forEach((p) => mountScreen({ ...p, width: 13, height: 18, isVideo: false, bgTop: '#1d110a', bgBot: '#2e1612' }));

  // =========================================================
  // G. AI ROAMING TRAFFIC (Sleek Dark Stealth Coupes instead of boxy blocks)
  // =========================================================
  const aiCars = [];
  const aiBodyMat = new THREE.MeshStandardMaterial({ color: 0x0e121a, roughness: 0.28, metalness: 0.45, envMapIntensity: 0.55 });
  const aiGlassMat = new THREE.MeshStandardMaterial({ color: 0x05080f, roughness: 0.12, metalness: 0.25, envMapIntensity: 0.85 });
  const aiWheelMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.85, metalness: 0.1 });
  const aiHeadMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff });
  const aiTailMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });
  const aiShadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false });

  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.52, 4.35), aiBodyMat);
    chassis.position.y = 0.44;
    chassis.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.42, 2.05), aiGlassMat);
    cabin.position.set(0, 0.84, 0.18);
    cabin.castShadow = true;
    const headL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.08), aiHeadMat);
    headL.position.set(-0.62, 0.48, -2.18);
    const headR = headL.clone();
    headR.position.x = 0.62;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.10, 0.08), aiTailMat);
    tail.position.set(0, 0.54, 2.18);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.8), aiShadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.036;
    g.add(chassis, cabin, headL, headR, tail, shadow);
    [[-0.92, -1.3], [0.92, -1.3], [-0.92, 1.3], [0.92, 1.3]].forEach(([wx, wz]) => {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10), aiWheelMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(wx, 0.32, wz);
      g.add(wh);
    });

    const onHighway = i < 8;
    const dir = i % 2 === 0 ? 1 : -1;
    if (onHighway) {
      g.position.set((Math.random() - 0.5) * 900, 0, -dir * 5.2);
      g.rotation.y = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      aiCars.push({ mesh: g, axis: 'x', dir, speed: 18 + Math.random() * 14, min: -520, max: 520 });
    } else {
      const laneX = [-96, 0, 96][i % 3];
      g.position.set(laneX + dir * 4.8, 0, (Math.random() - 0.5) * 300);
      g.rotation.y = dir === 1 ? Math.PI : 0;
      aiCars.push({ mesh: g, axis: 'z', dir, speed: 12 + Math.random() * 10, min: -160, max: 160 });
    }
    scene.add(g);
  }

  // =========================================================
  // H. CRISP ARCHITECTURAL LANDMARKS (Replaced mangled TripoSR blobs with clean sharp geometry!)
  // =========================================================
  // Sleek Horizon Bay Motorsport Start-Finish Gantry Archway at (365, 0, 20)
  const archGroup = new THREE.Group();
  archGroup.position.set(365, 0, 20);
  const archWhite = new THREE.MeshStandardMaterial({ color: 0xe8eef5, roughness: 0.28, metalness: 0.35 });
  const archCyan = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  [-13.2, 13.2].forEach((ax) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 12.5, 2.2), archWhite);
    leg.position.set(ax, 6.25, 0);
    archGroup.add(leg);
    const legGlow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 11.8, 2.35), archCyan);
    legGlow.position.set(ax + (ax < 0 ? 0.72 : -0.72), 6.25, 0);
    archGroup.add(legGlow);
  });
  const gantryTop = new THREE.Mesh(new THREE.BoxGeometry(28.4, 1.8, 2.8), archWhite);
  gantryTop.position.set(0, 12.8, 0);
  archGroup.add(gantryTop);
  const gantryStrip = new THREE.Mesh(new THREE.BoxGeometry(26.8, 0.32, 2.95), archCyan);
  gantryStrip.position.set(0, 11.95, 0);
  archGroup.add(gantryStrip);
  scene.add(archGroup);

  // =========================================================
  // I. V1.0 EXPLORATION LOOP: 6 CHALLENGE GATES + 2 JUMP RAMPS + MIDNIGHT AURORA
  // =========================================================
  const explorationGates = [];
  const gateSpecs = [
    { x: 0,    z: -48, rotY: 0,           color: 0x00e5ff, name: '夜之城 · 中央霓虹门' },
    { x: 96,   z: 36,  rotY: 0,           color: 0xff3068, name: '夜之城 · 涩谷漂移门' },
    { x: 240,  z: 0,   rotY: Math.PI / 2, color: 0x00e5ff, name: '跨海大桥 · 极速拱门' },
    { x: 365,  z: -45, rotY: 0,           color: 0xffb444, name: '地平线海湾 · 海岸极速门' },
    { x: -235, z: 0,   rotY: Math.PI / 2, color: 0xff8c32, name: '混凝土隧道 · 穿越门' },
    { x: -415, z: -35, rotY: 0,           color: 0xff8c32, name: '2049 巨构 · 废土圣殿门' },
  ];
  const gatePillarMat = new THREE.MeshStandardMaterial({ color: 0x151a24, roughness: 0.4, metalness: 0.78 });
  gateSpecs.forEach((gs) => {
    const g = new THREE.Group();
    g.position.set(gs.x, 0, gs.z);
    g.rotation.y = gs.rotY;
    const glowMat = new THREE.MeshBasicMaterial({ color: gs.color, transparent: true, opacity: 0.92 });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 8.2, 0.9), gatePillarMat);
    pL.position.set(-7.6, 4.1, 0);
    const pR = pL.clone();
    pR.position.x = 7.6;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.55, 0.9), gatePillarMat);
    topBar.position.set(0, 8.2, 0);
    const innerL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 7.6, 0.25), glowMat);
    innerL.position.set(-7.2, 4.0, 0);
    const innerR = innerL.clone();
    innerR.position.x = 7.2;
    const innerTop = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.22, 0.25), glowMat);
    innerTop.position.set(0, 7.85, 0);
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowMat);
    beacon.position.set(0, 10.2, 0);
    g.add(pL, pR, topBar, innerL, innerR, innerTop, beacon);
    scene.add(g);
    explorationGates.push({
      x: gs.x,
      z: gs.z,
      name: gs.name,
      color: gs.color,
      collected: false,
      glowMat,
      beacon,
    });
  });

  // 2 Sleek Launch Jump Ramps (East Horizon Bay + West Sector 2049)
  const jumpRamps = [
    { x: 365,  z: 96, width: 9.2, length: 16, height: 2.6, accent: 0x00e5ff, name: '海湾飞跃跳台' },
    { x: -415, z: 96, width: 9.2, length: 16, height: 2.6, accent: 0xff8c32, name: '2049 废土跳台' },
  ];
  const rampBodyMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.55, metalness: 0.4 });
  jumpRamps.forEach((rmp) => {
    const rg = new THREE.Group();
    rg.position.set(rmp.x, 0, rmp.z);
    // Sloped deck rising toward -Z (driving north launches off the high lip!)
    const deckLen = Math.hypot(rmp.length, rmp.height);
    const slopeAngle = Math.atan2(rmp.height, rmp.length);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(rmp.width, 0.32, deckLen), rampBodyMat);
    deck.position.set(0, rmp.height * 0.5, 0);
    deck.rotation.x = slopeAngle;
    deck.receiveShadow = true;
    deck.castShadow = true;
    rg.add(deck);
    const stripMat = new THREE.MeshBasicMaterial({ color: rmp.accent });
    [-rmp.width * 0.48, rmp.width * 0.48].forEach((sx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, deckLen), stripMat);
      strip.position.set(sx, rmp.height * 0.5 + 0.18, 0);
      strip.rotation.x = slopeAngle;
      rg.add(strip);
    });
    scene.add(rg);
  });

  // Hidden 6/6 Unlock: Midnight Aurora Sky Curtains
  const auroraGroup = new THREE.Group();
  auroraGroup.visible = false;
  function createAuroraTexture(c1, c2) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.45, c1);
    g.addColorStop(0.75, c2);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }
  const auroraRibbons = [];
  [
    { z: -180, y: 145, c1: 'rgba(30,245,180,0.48)', c2: 'rgba(40,140,255,0.28)' },
    { z: -90,  y: 168, c1: 'rgba(130,90,255,0.38)', c2: 'rgba(20,230,210,0.26)' },
  ].forEach((cfg, idx) => {
    const geo = new THREE.PlaneGeometry(760, 110, 32, 4);
    const mat = new THREE.MeshBasicMaterial({
      map: createAuroraTexture(cfg.c1, cfg.c2),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, cfg.y, cfg.z);
    m.rotation.x = 0.22;
    auroraGroup.add(m);
    auroraRibbons.push({ mesh: m, geo, phase: idx * 2.1 });
  });
  scene.add(auroraGroup);

  return {
    colliders,
    videoElements,
    animatedFallbackScreens,
    aiCars,
    oceanPlane,
    explorationGates,
    jumpRamps,
    unlockAurora() {
      auroraGroup.visible = true;
    },
    setNightFactor(nightBoost) {
      // Windows glow warmly at night/dusk and turn off completely during bright daytime
      const targetEmissive = Math.max(0, (nightBoost - 0.18) / 0.82) * 0.88;
      for (let i = 0; i < facadeMats.length; i++) {
        facadeMats[i].emissiveIntensity = targetEmissive;
      }
      lampPoolMat.opacity = 0.04 + nightBoost * 0.38;
    },
    setWetness(wetness, nightBoost) {
      // Dynamically transition road from matte dry asphalt -> storm-wet reflective puddles
      const w = THREE.MathUtils.clamp(wetness, 0, 1);
      const rScale = THREE.MathUtils.lerp(0.96, 0.62, w);
      const envScale = THREE.MathUtils.lerp(0.32, 0.92, w);
      for (let i = 0; i < wetRoadMaterials.length; i++) {
        wetRoadMaterials[i].roughness = rScale;
        wetRoadMaterials[i].envMapIntensity = envScale;
      }
      const streakFactor = w * (0.25 + nightBoost * 0.75);
      for (let i = 0; i < wetStreakMats.length; i++) {
        wetStreakMats[i].mat.opacity = wetStreakMats[i].baseOp * streakFactor;
      }
    },
    update(dt, elapsed) {
      // Shimmering bay water slight elevation breath
      oceanPlane.position.y = -1.2 + Math.sin(elapsed * 1.4) * 0.12;
      // Rotate colossal 2049 holographic rings
      holoRingGroup.rotation.y += dt * 0.16;
      innerRing.rotation.z -= dt * 0.24;
      // Rotate exploration gate beacons
      for (let i = 0; i < explorationGates.length; i++) {
        const g = explorationGates[i];
        g.beacon.rotation.y += dt * (g.collected ? 0.6 : 2.1);
        g.beacon.position.y = 10.2 + Math.sin(elapsed * 2.6 + i) * 0.45;
      }
      // Undulate Midnight Aurora sky curtains once unlocked
      if (auroraGroup.visible) {
        auroraRibbons.forEach((r) => {
          const pos = r.geo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const px = pos.getX(i);
            pos.setZ(i, Math.sin(px * 0.014 + elapsed * 0.7 + r.phase) * 26);
          }
          pos.needsUpdate = true;
        });
      }
      // Blink skyscraper aviation beacons
      for (let i = 0; i < beacons.length; i++) {
        const b = beacons[i];
        const pulse = Math.sin(elapsed * 3.2 + b.phase) > 0.35 ? 1 : 0.18;
        b.mesh.material.color.setRGB(pulse, pulse * 0.1, pulse * 0.22);
      }
      aiCars.forEach((c) => {
        if (c.axis === 'x') {
          c.mesh.position.x += c.dir * c.speed * dt;
          if (c.mesh.position.x > c.max) c.mesh.position.x = c.min;
          if (c.mesh.position.x < c.min) c.mesh.position.x = c.max;
        } else {
          c.mesh.position.z += c.dir * c.speed * dt;
          if (c.mesh.position.z > c.max) c.mesh.position.z = c.min;
          if (c.mesh.position.z < c.min) c.mesh.position.z = c.max;
        }
      });
    },
  };
}
