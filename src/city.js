import * as THREE from 'three';

export const BLOCK_SIZE = 74;
export const ROAD_WIDTH = 22;
export const CELL_STEP = BLOCK_SIZE + ROAD_WIDTH; // 96m per city block pitch
export const GRID_HALF = 2; // 4x4 city blocks -> -192m to +192m
export const CITY_LIMIT = GRID_HALF * CELL_STEP + ROAD_WIDTH * 0.5;

function createRoadTileTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f121a';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const v = 14 + Math.random() * 20;
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Cyan curb stripes
  ctx.fillStyle = 'rgba(0, 235, 255, 0.72)';
  ctx.fillRect(14, 0, 7, 512);
  ctx.fillRect(491, 0, 7, 512);

  // Center double cyber-yellow lines
  ctx.fillStyle = 'rgba(252, 238, 10, 0.85)';
  ctx.fillRect(249, 0, 5, 512);
  ctx.fillRect(258, 0, 5, 512);

  // Dashed lane markers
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
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 64, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createCyberFallbackPoster(title, sub, accent) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 768;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 768);
  g.addColorStop(0, '#090b13');
  g.addColorStop(0.5, '#191026');
  g.addColorStop(1, '#07080e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 768);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, 468, 724);
  ctx.fillStyle = accent;
  ctx.fillRect(40, 44, 140, 12);
  ctx.fillStyle = '#f5f8ff';
  ctx.font = 'bold 46px "Microsoft YaHei", sans-serif';
  ctx.fillText(title, 44, 560);
  ctx.fillStyle = accent;
  ctx.font = '22px Consolas, monospace';
  ctx.fillText(sub, 44, 610);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '15px Consolas, monospace';
  ctx.fillText('NIGHT CITY 2077 // DROP 2K AD', 44, 700);
  return new THREE.CanvasTexture(c);
}

export function buildOpenNightCity(scene) {
  const texLoader = new THREE.TextureLoader();
  const scanlineTex = createScanlineOverlay();
  const roadTex = createRoadTileTexture();

  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.18,
    metalness: 0.42,
  });

  // Try loading optional CC0 Poly Haven / AmbientCG PBR asphalt maps if dropped in
  texLoader.load('./assets/textures/asphalt_normal.jpg', (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(16, 16);
    roadMat.normalMap = t;
    roadMat.needsUpdate = true;
  }, undefined, () => {});
  texLoader.load('./assets/textures/asphalt_rough.jpg', (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(16, 16);
    roadMat.roughnessMap = t;
    roadMat.needsUpdate = true;
  }, undefined, () => {});

  // Base city asphalt ground
  const citySpan = CITY_LIMIT * 2 + 40;
  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(citySpan, citySpan),
    new THREE.MeshStandardMaterial({ color: 0x0b0e15, roughness: 0.25, metalness: 0.35 })
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.y = -0.02;
  scene.add(baseGround);

  // Avenue coordinates along X and Z: -192, -96, 0, +96, +192
  const roadCoords = [];
  for (let i = -GRID_HALF; i <= GRID_HALF; i++) {
    roadCoords.push(i * CELL_STEP);
  }

  // Lay North-South & East-West intersecting boulevards
  roadCoords.forEach((coord) => {
    const nsTex = roadTex.clone();
    nsTex.needsUpdate = true;
    nsTex.repeat.set(1, 22);
    const nsMat = roadMat.clone();
    nsMat.map = nsTex;
    const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, citySpan), nsMat);
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.set(coord, 0.01, 0);
    scene.add(nsRoad);

    const ewTex = roadTex.clone();
    ewTex.needsUpdate = true;
    ewTex.repeat.set(1, 22);
    const ewMat = roadMat.clone();
    ewMat.map = ewTex;
    const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, citySpan), ewMat);
    ewRoad.rotation.x = -Math.PI / 2;
    ewRoad.rotation.z = Math.PI / 2;
    ewRoad.position.set(0, 0.015, coord);
    scene.add(ewRoad);
  });

  // Glowing Intersection Crosswalks
  const crosswalkMat = new THREE.MeshBasicMaterial({ color: 0xdbe9ff, transparent: true, opacity: 0.45 });
  roadCoords.forEach((rx) => {
    roadCoords.forEach((rz) => {
      for (let s = -7; s <= 7; s += 3.5) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), crosswalkMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(rx + s, 0.03, rz + ROAD_WIDTH / 2 + 2.2);
        scene.add(stripe);
      }
    });
  });

  // 4x4 City Blocks with Towering Skyscrapers & AABB Colliders
  const buildingColliders = [];
  const facades = [
    createWindowFacade('#00f0ff'),
    createWindowFacade('#fcee0a'),
    createWindowFacade('#ff2a5f'),
  ];
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x131722, roughness: 0.52, metalness: 0.25 });
  const trimNeonColors = [0x00f0ff, 0xff2a5f, 0xfcee0a];

  let bIdx = 0;
  for (let gx = -GRID_HALF; gx < GRID_HALF; gx++) {
    for (let gz = -GRID_HALF; gz < GRID_HALF; gz++) {
      const cx = (gx + 0.5) * CELL_STEP;
      const cz = (gz + 0.5) * CELL_STEP;

      // Raised city block sidewalk pad
      const pad = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE, 0.35, BLOCK_SIZE), sidewalkMat);
      pad.position.set(cx, 0.175, cz);
      scene.add(pad);

      // 4 distinct skyscrapers per block (forming dense Night City skyline)
      const subOffsets = [
        [-17, -17], [17, -17], [-17, 17], [17, 17],
      ];
      subOffsets.forEach(([ox, oz]) => {
        const bw = 24 + ((bIdx * 7) % 6);
        const bd = 24 + ((bIdx * 11) % 6);
        const bh = 38 + ((bIdx * 19) % 58);
        const bx = cx + ox;
        const bz = cz + oz;

        const mat = new THREE.MeshStandardMaterial({
          map: facades[bIdx % facades.length],
          roughness: 0.38,
          metalness: 0.55,
        });
        const tower = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
        tower.position.set(bx, bh / 2 + 0.35, bz);
        scene.add(tower);

        // Glowing rooftop neon crown strip
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.4, 0.45, bd + 0.4),
          new THREE.MeshBasicMaterial({ color: trimNeonColors[bIdx % trimNeonColors.length] })
        );
        crown.position.set(bx, bh + 0.35, bz);
        scene.add(crown);

        buildingColliders.push({
          minX: bx - bw / 2 - 1.4,
          maxX: bx + bw / 2 + 1.4,
          minZ: bz - bd / 2 - 1.4,
          maxZ: bz + bd / 2 + 1.4,
          cx: bx,
          cz: bz,
          w: bw,
          d: bd,
        });
        bIdx++;
      });
    }
  }

  // Mount 8 Recessed 2077 Billboards + 3 Colossal LED Video Screens facing central intersections!
  const videoElements = [];
  const animatedFallbackScreens = [];

  function mountScreen({ x, y, z, rotY, width, height, accent, url, isVideo, title, sub }) {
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
      new THREE.MeshBasicMaterial({ map: scanlineTex, transparent: true, opacity: 0.42, depthWrite: false })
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
      screenMat.map = createCyberFallbackPoster(title, sub, accent);
      texLoader.load(url, (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        screenMat.map = loaded;
        screenMat.needsUpdate = true;
      }, undefined, () => {});
    }

    scene.add(group);
  }

  // Place 3 Colossal LED Video Screens right at the heart of downtown (x=0, z=0 & nearby)
  mountScreen({ x: 14, y: 15, z: -26, rotY: -Math.PI / 2, width: 22, height: 12.4, accent: '#ff2a5f', url: './assets/videos/screen_01.mp4', isVideo: true, title: 'NIGHT CITY // CH-01', sub: 'screen_01.mp4' });
  mountScreen({ x: -14, y: 16, z: -72, rotY: Math.PI / 2, width: 22, height: 12.4, accent: '#00f0ff', url: './assets/videos/screen_02.mp4', isVideo: true, title: 'NIGHT CITY // CH-02', sub: 'screen_02.mp4' });
  mountScreen({ x: 70, y: 15, z: -14, rotY: 0, width: 22, height: 12.4, accent: '#fcee0a', url: './assets/videos/screen_03.mp4', isVideo: true, title: 'NIGHT CITY // CH-03', sub: 'screen_03.mp4' });

  // Place 8 Giant 2077 Posters along the main downtown avenues
  const posterDefs = [
    { x: -14, y: 15, z: 28,  rotY: Math.PI / 2,  accent: '#ff2a5f', url: './assets/billboards/billboard_01.jpg', title: 'MOX CLUB', sub: 'GLAMOUR // 01' },
    { x: 14,  y: 16, z: 62,  rotY: -Math.PI / 2, accent: '#fcee0a', url: './assets/billboards/billboard_02.jpg', title: 'MILITECH', sub: 'CYBERWARE // 02' },
    { x: -14, y: 15, z: -26, rotY: Math.PI / 2,  accent: '#00f0ff', url: './assets/billboards/billboard_03.jpg', title: 'SOLARIS GT', sub: 'HYPERCAR // 03' },
    { x: 14,  y: 16, z: -120,rotY: -Math.PI / 2, accent: '#ff2a5f', url: './assets/billboards/billboard_04.jpg', title: 'AETHER', sub: 'RAINWEAR // 04' },
    { x: 32,  y: 15, z: 14,  rotY: Math.PI,      accent: '#00f0ff', url: './assets/billboards/billboard_05.jpg', title: 'VORTEX', sub: 'AUDIO // 05' },
    { x: -64, y: 16, z: -14, rotY: 0,            accent: '#fcee0a', url: './assets/billboards/billboard_06.jpg', title: 'MIRAGE', sub: 'PERFUME // 06' },
    { x: 110, y: 15, z: -32, rotY: -Math.PI / 2, accent: '#ff2a5f', url: './assets/billboards/billboard_07.jpg', title: 'NETRUNNER', sub: 'CYBER // 07' },
    { x: -110,y: 16, z: 32,  rotY: Math.PI / 2,  accent: '#00f0ff', url: './assets/billboards/billboard_08.jpg', title: 'ORBITAL', sub: 'SECTOR 09 // 08' },
  ];
  posterDefs.forEach((p) =>
    mountScreen({ ...p, width: 10.5, height: 14.5, isVideo: false })
  );

  // 18 AI Roaming Neon Traffic Cars cruising through the city grid
  const aiCars = [];
  const aiBodyMat = new THREE.MeshStandardMaterial({ color: 0x161a24, roughness: 0.3, metalness: 0.8 });
  const aiHeadMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff });
  const aiTailMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });

  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 4.1), aiBodyMat);
    body.position.y = 0.56;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.1), aiHeadMat);
    head.position.set(0, 0.6, -2.06);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.1), aiTailMat);
    tail.position.set(0, 0.65, 2.06);
    g.add(body, head, tail);

    const axis = i % 2 === 0 ? 'z' : 'x';
    const laneCoord = roadCoords[i % roadCoords.length];
    const dir = i % 4 < 2 ? 1 : -1;
    const laneOffset = dir * 4.8;
    const startAlong = (Math.random() - 0.5) * 340;
    if (axis === 'z') {
      g.position.set(laneCoord + laneOffset, 0, startAlong);
      g.rotation.y = dir === 1 ? Math.PI : 0;
    } else {
      g.position.set(startAlong, 0, laneCoord - laneOffset);
      g.rotation.y = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    }
    scene.add(g);
    aiCars.push({ mesh: g, axis, dir, speed: 12 + Math.random() * 11 });
  }

  return {
    roadMat,
    buildingColliders,
    videoElements,
    animatedFallbackScreens,
    aiCars,
    updateTraffic(dt) {
      aiCars.forEach((c) => {
        if (c.axis === 'z') {
          c.mesh.position.z += c.dir * c.speed * dt;
          if (c.mesh.position.z > CITY_LIMIT) c.mesh.position.z = -CITY_LIMIT;
          if (c.mesh.position.z < -CITY_LIMIT) c.mesh.position.z = CITY_LIMIT;
        } else {
          c.mesh.position.x += c.dir * c.speed * dt;
          if (c.mesh.position.x > CITY_LIMIT) c.mesh.position.x = -CITY_LIMIT;
          if (c.mesh.position.x < -CITY_LIMIT) c.mesh.position.x = CITY_LIMIT;
        }
      });
    },
  };
}
