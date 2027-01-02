// [bro] 브라운즈빌/사우스 패드레 아일랜드 국제공항(BRO) 도착 구역.
//   스타베이스 지도 bbox(서쪽 끝 x≈-1701) 밖의 실제 좌표(약 x=-24300, z=9400)에는 들어가지 않아
//   스타베이스 지역의 별도 구역으로 둔다. 인천 출발 항공편으로 왔을 때만 여기에 내린다.
import * as THREE from 'three';
import { createTaxi, disposeTaxi } from '../entities/taxiModel.js';
import { createParkedCar } from '../entities/roadsterModel.js';
import { distanceToBroRoute } from './broRoad.js';

// [bro-taxi] BRO 구역 전용 미국식 노란 택시. 공유 재질은 바꾸지 않고 이 인스턴스만 새 재질로 바꾼다.
function makeUsTaxi(taxi) {
  const yellow = new THREE.MeshLambertMaterial({ color: '#f6c21a' });
  const bodyMats = new Set();
  taxi.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const hex = o.material.color?.getHexString?.();
    if (hex === 'ee7a20') { bodyMats.add(o.material); o.material = yellow; }
  });
  const sign = taxi.children.find((o) => o.isMesh && Array.isArray(o.material) && o.position.y > 1.5);
  if (sign) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 48;
    const g = cv.getContext('2d');
    g.fillStyle = '#fff4c2'; g.fillRect(0, 0, 128, 48);
    g.fillStyle = '#141414'; g.font = 'bold 32px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('TAXI', 64, 26);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshBasicMaterial({ map: tex });
    const side = new THREE.MeshLambertMaterial({ color: '#f2c230', emissive: '#f2c230', emissiveIntensity: 0.35 });
    sign.material = [side, side, side, side, face, face];
    sign.scale.set(1.1, 1, 1);
  }
  // 체커 띠
  const checker = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 4.2), new THREE.MeshLambertMaterial({ color: '#1b1b1b' }));
  checker.position.set(0, 0.62, 0);
  taxi.add(checker);
  taxi.name = 'bro-us-taxi';
}

export const BRO_ORIGIN = { x: -24990, z: 9600 }; // 실제 BRO 터미널 부근 (스타베이스 로컬 좌표)
export const BRO_BOUNDS = { x0: BRO_ORIGIN.x - 70, x1: BRO_ORIGIN.x + 70, z0: BRO_ORIGIN.z - 80, z1: BRO_ORIGIN.z + 55 };
export const BRO_ARRIVAL = { x: BRO_ORIGIN.x, z: BRO_ORIGIN.z + 28, yaw: Math.PI };

export function broEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  const q = new URLSearchParams(search || '');
  return q.get('incheon') !== '0' && q.get('incheondep') !== '0' && q.get('bro') !== '0';
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function label(text, sub, w, h) {
  return canvasTexture(1024, 256, (g, W, H) => {
    g.fillStyle = '#0d2c5c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 92px sans-serif'; g.fillText(text, W / 2, sub ? H * 0.38 : H / 2, W - 48);
    if (sub) { g.font = 'bold 42px sans-serif'; g.fillStyle = '#ffd23f'; g.fillText(sub, W / 2, H * 0.74, W - 48); }
  });
}

export function createBroZone({ scene }) {
  const root = new THREE.Group();
  root.name = 'bro-zone';
  scene.add(root);
  const owned = [];
  const reusedTaxis = [];
  const parkedCars = [];
  const O = BRO_ORIGIN;
  const blockers = [];
  const block = (x0, x1, z0, z1) => blockers.push({ x0: O.x + Math.min(x0, x1), x1: O.x + Math.max(x0, x1), z0: O.z + Math.min(z0, z1), z1: O.z + Math.max(z0, z1) });
  const mat = (color) => { const m = new THREE.MeshLambertMaterial({ color }); owned.push(m); return m; };
  const box = (x, y, z, sx, sy, sz, color, solid = false) => {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const mesh = new THREE.Mesh(geo, mat(color));
    mesh.position.set(O.x + x, y, O.z + z);
    root.add(mesh);
    owned.push(geo);
    if (solid) block(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2);
    return mesh;
  };
  const sign = (tex, w, h, x, y, z, ry = 0) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const m = new THREE.MeshBasicMaterial({ map: tex });
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(O.x + x, y, O.z + z);
    mesh.rotation.y = ry;
    root.add(mesh);
    owned.push(geo, m, tex);
    return mesh;
  };

  // 남부 텍사스: 마른 풀밭(분할 평면을 도로 아래로 내려 로그 깊이 오차로 아스팔트를 덮지 않게), 주기장 콘크리트, 활주로
  const groundGeo = new THREE.PlaneGeometry(1200, 1200, 24, 24);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMesh = new THREE.Mesh(groundGeo, mat('#b9a56a'));
  groundMesh.position.set(O.x, -0.04, O.z - 10);
  root.add(groundMesh);
  owned.push(groundGeo);
  box(0, 0.025, 34, 120, 0.03, 44, '#cfc9bb');
  box(0, 0.04, 52, 150, 0.03, 14, '#5d6268');
  for (let x = -66; x <= 66; x += 12) box(x, 0.06, 52, 6, 0.01, 0.5, '#f2f0e6');
  // 탑승교: 낮은 벽과 유리로 바깥 주기장이 보이게
  box(0, 0.08, 26, 4.2, 0.12, 22, '#a9a89f');
  const bridgeGlass = new THREE.MeshLambertMaterial({ color: '#cfeaf5', transparent: true, opacity: 0.22, depthWrite: false });
  owned.push(bridgeGlass);
  const bridgeGlassGeo = new THREE.BoxGeometry(0.06, 1.25, 22);
  owned.push(bridgeGlassGeo);
  for (const side of [-1, 1]) {
    box(side * 2.2, 0.5, 26, 0.16, 0.8, 22, '#f1ebdd', true);
    const glass = new THREE.Mesh(bridgeGlassGeo, bridgeGlass);
    glass.position.set(O.x + side * 2.2, 1.52, O.z + 26);
    root.add(glass);
    box(side * 2.2, 2.18, 26, 0.18, 0.1, 22, '#f5f0e5');
  }
  // 계류 항공기 (글자·로고 없음). 탑승교 옆 도착기와 창밖으로 보이는 주기 항공기
  const airliner = (x, z, ry, scale = 1) => {
    const g = new THREE.Group();
    const white = mat('#f4f6f8'), blue = mat('#2b5ea7'), grey = mat('#8d959e');
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 24, 16), white);
    fuse.rotation.x = Math.PI / 2; fuse.position.y = 3.1;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 10), white);
    nose.position.set(0, 3.1, 12); nose.scale.set(1, 1, 1.5);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6, 14), white);
    tail.rotation.x = -Math.PI / 2; tail.position.set(0, 3.6, -14.5);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.26, 0.35, 22), blue);
    stripe.position.y = 2.7;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(30, 0.28, 4.2), grey);
    wing.position.set(0, 2.4, 1);
    const stab = new THREE.Mesh(new THREE.BoxGeometry(10, 0.22, 2.2), grey);
    stab.position.set(0, 4.6, -15.5);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 3.6), blue);
    fin.position.set(0, 6.6, -15.2);
    g.add(fuse, nose, tail, stripe, wing, stab, fin);
    for (const sx of [-1, 1]) {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 3.2, 12), white);
      eng.rotation.x = Math.PI / 2; eng.position.set(sx * 6.2, 1.7, 2.2);
      g.add(eng);
      for (const gz of [4.5, -6]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.3), grey);
        leg.position.set(sx * (gz > 0 ? 0 : 2.2), 0.8, gz);
        g.add(leg);
      }
    }
    g.traverse((o) => { if (o.isMesh) owned.push(o.geometry); });
    g.position.set(O.x + x, 0, O.z + z);
    g.rotation.y = ry;
    g.scale.setScalar(scale);
    root.add(g);
    return g;
  };
  airliner(-9, 36, 0, 1);
  airliner(36, -3, 0, 0.9);
  airliner(-38, -12, Math.PI, 0.9);

  // 맑은 남부 텍사스 하늘
  const skyGeo = new THREE.SphereGeometry(500, 24, 12);
  const skyColors = [];
  const top = new THREE.Color('#1678d0'), horizon = new THREE.Color('#a9dcf7');
  const sp = skyGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const c = horizon.clone().lerp(top, Math.pow(Math.max(0, sp.getY(i) / 500), 0.55));
    skyColors.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(skyColors, 3));
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.name = 'bro-sky';
  sky.position.set(O.x, 0, O.z);
  sky.renderOrder = -1000;
  sky.frustumCulled = false;
  sky.onBeforeRender = (_r, _s, camera) => {
    sky.position.copy(camera.position);
    sky.updateMatrixWorld();
  };
  root.add(sky);
  owned.push(skyGeo, skyMat);

  // 터미널: z 14 게이트 → z -8 CBP → z -22 수하물 → z -32 출구
  box(0, 0.06, -9, 28, 0.08, 48, '#e7e1d4');
  // 옆벽: 밝은 벽 + 큰 유리창. 충돌은 벽 전체가 막는다
  const glassMat = new THREE.MeshLambertMaterial({ color: '#bfe3f2', transparent: true, opacity: 0.32, depthWrite: false });
  owned.push(glassMat);
  for (const side of [-1, 1]) {
    const wx = side * 14.2;
    box(wx, 0.5, -9, 0.4, 1.0, 48, '#f6f1e6');
    box(wx, 4.25, -9, 0.4, 1.1, 48, '#f8f4ea');
    const gg = new THREE.BoxGeometry(0.12, 2.7, 47.2);
    const glass = new THREE.Mesh(gg, glassMat);
    glass.position.set(O.x + wx, 2.35, O.z - 9);
    root.add(glass); owned.push(gg);
    for (let z = -31; z <= 13; z += 4) box(wx, 2.35, z, 0.46, 2.7, 0.22, '#e9e2d2');
    block(wx - 0.2, wx + 0.2, -33, 15);
  }
  // 지붕은 둔다. 실내에서는 카메라를 천장 아래·벽 안으로 가둔다
  box(0, 4.92, -9, 29.2, 0.24, 48.6, '#f3efe6');
  box(0, 4.74, -9, 28.2, 0.08, 47.6, '#fbf8f1');
  for (const x of [-7, 0, 7]) box(x, 4.66, -9, 0.5, 0.06, 44, '#fffdf2');
  for (let z = -29; z <= 11; z += 8) box(0, 4.65, z, 27.6, 0.1, 0.18, '#e3d6bd');
  // 바닥 무늬
  const floorTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#efe6d4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e2d3b8'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
    g.strokeStyle = '#cdbf9f'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(14, 24);
  owned.push(floorTex);
  const floorMesh = root.children.find((m) => m.position.y === 0.06 && m.geometry?.parameters?.width === 28);
  if (floorMesh) { floorMesh.material.map = floorTex; floorMesh.material.color.set('#ffffff'); floorMesh.material.needsUpdate = true; }
  // 게이트 쪽 벽, 탑승교 입구만 연다
  const facade = (x0, x1, z) => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    box(cx, 0.45, z, w, 0.9, 0.4, '#f6f1e6');
    box(cx, 4.2, z, w, 1.2, 0.4, '#f8f4ea');
    const geo = new THREE.BoxGeometry(w, 2.7, 0.12);
    const glass = new THREE.Mesh(geo, glassMat);
    glass.position.set(O.x + cx, 2.25, O.z + z);
    root.add(glass); owned.push(geo);
    const n = Math.max(2, Math.round(w / 3));
    for (let i = 0; i <= n; i++) box(x0 + (w * i) / n, 2.25, z, 0.2, 2.7, 0.46, '#e5d9c2');
    block(x0, x1, z - 0.2, z + 0.2);
  };
  facade(-14.2, -2.2, 14.2);
  facade(2.2, 14.2, 14.2);
  box(0, 4.2, 14.2, 4.6, 1.2, 0.4, '#f6f1e6');

  const broSign = label('BRO', 'Brownsville / South Padre Island International Airport', 14, 3.2);
  box(0, 4.25, 14.65, 29.2, 1.65, 0.3, '#234f7c');
  sign(broSign, 6.0, 1.5, 0, 4.25, 14.82, 0); // 탑승교 쪽에서 보이게
  sign(label('GATE 3', 'Arrivals · 도착', 4.2, 1.4), 3.4, 0.85, 5.2, 3.15, 13.95, Math.PI);

  // CBP 부스: 낮은 카운터, 뒤 칸막이, 심사관, 부스 조명
  const officer = (x, z) => {
    const g = new THREE.Group();
    g.name = 'bro-cbp-officer';
    const add = (geo, c, px, py, pz) => {
      const mesh = new THREE.Mesh(geo, mat(c));
      mesh.position.set(px, py, pz);
      g.add(mesh); owned.push(geo);
      return mesh;
    };
    add(new THREE.BoxGeometry(0.22, 0.65, 0.26), '#1d2d50', -0.13, 0.33, 0);
    add(new THREE.BoxGeometry(0.22, 0.65, 0.26), '#1d2d50', 0.13, 0.33, 0);
    add(new THREE.BoxGeometry(0.5, 0.64, 0.3), '#6f9fd0', 0, 0.98, 0);
    add(new THREE.BoxGeometry(0.52, 0.08, 0.32), '#17243d', 0, 0.68, 0);
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(0.15, 0.5, 0.18), '#6f9fd0', side * 0.33, 1.0, 0);
      add(new THREE.SphereGeometry(0.08, 8, 6), '#e8b890', side * 0.33, 0.72, 0);
      add(new THREE.SphereGeometry(0.025, 6, 4), '#222222', side * 0.065, 1.52, 0.17);
    }
    add(new THREE.BoxGeometry(0.07, 0.32, 0.03), '#17284d', 0, 1.1, 0.16);
    add(new THREE.SphereGeometry(0.19, 12, 10), '#e8b890', 0, 1.5, 0);
    add(new THREE.CylinderGeometry(0.21, 0.19, 0.12, 12), '#14284d', 0, 1.68, 0);
    add(new THREE.BoxGeometry(0.3, 0.035, 0.16), '#14284d', 0, 1.63, 0.2);
    g.scale.setScalar(1.2);
    g.position.set(O.x + x, 0.2, O.z + z);
    root.add(g);
  };
  const boothLight = new THREE.MeshBasicMaterial({ color: '#fff4c4' });
  owned.push(boothLight);
  for (const bx of [-4.6, 4.6]) {
    box(bx, 0.48, -5.6, 3.0, 0.86, 0.9, '#f4efe4', true);
    box(bx, 0.95, -5.6, 3.1, 0.08, 1.0, '#1e4d8c');
    box(bx, 1.5, -6.9, 3.2, 3.0, 0.16, '#d9e5ef', true);
    box(bx, 0.55, -6.8, 3.2, 1.1, 0.05, '#1e4d8c');
    box(bx - 1.55, 1.55, -6.3, 0.14, 3.1, 1.4, '#245aa0');
    box(bx + 1.55, 1.55, -6.3, 0.14, 3.1, 1.4, '#245aa0');
    box(bx, 3.05, -6.2, 3.3, 0.22, 1.8, '#1e4d8c');
    const lg = new THREE.BoxGeometry(2.6, 0.08, 0.08);
    const lm = new THREE.Mesh(lg, boothLight);
    lm.position.set(O.x + bx, 2.9, O.z - 5.3);
    root.add(lm); owned.push(lg);
    officer(bx, -6.4);
  }
  box(-1.7, 1.1, -6, 0.3, 2.2, 1.4, '#245aa0', true);
  box(1.7, 1.1, -6, 0.3, 2.2, 1.4, '#245aa0', true);
  for (const bx of [-4.6, 4.6]) sign(label('U.S. ENTRY', '', 6.4, 1.5), 2.4, 0.4, bx, 0.52, -5.13, 0);

  const flagTex = canvasTexture(380, 200, (g, w, h) => {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#b22234'; g.fillRect(0, (h / 13) * i, w, h / 13 + 1); }
    g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, w * 0.4, h * 7 / 13);
    g.fillStyle = '#ffffff';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { g.beginPath(); g.arc(10 + c * 24, 8 + r * 20, 3.2, 0, Math.PI * 2); g.fill(); }
  });
  
  sign(flagTex, 1.9, 1.0, 0.7, 2.72, -4.88, 0);
  const welcomeTex = canvasTexture(1536, 256, (g, w, h) => {
    g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d2c5c'; g.fillRect(0, 0, w, 18); g.fillRect(0, h - 18, w, 18);
    g.fillStyle = '#0d2c5c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 104px sans-serif'; g.fillText('Welcome to the United States', w / 2, h / 2, w - 80);
  });
  sign(welcomeTex, 7.8, 1.3, 0.8, 4.0, -4.9, 0);

  const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.0, 8);
  const postMat = mat('#c9ced6');
  owned.push(postGeo);
  const posts = [];
  for (const x of [-2.6, 2.6]) for (const z of [-0.2, -1.8, -3.4, -4.8]) posts.push([x, z]);
  const postMesh = new THREE.InstancedMesh(postGeo, postMat, posts.length);
  const pm = new THREE.Matrix4();
  posts.forEach(([x, z], i) => { pm.makeTranslation(O.x + x, 0.6, O.z + z); postMesh.setMatrixAt(i, pm); });
  root.add(postMesh);
  for (const x of [-2.6, 2.6]) box(x, 0.95, -2.5, 0.05, 0.08, 4.6, '#1d3f7a');
  box(0, 0.115, -1.2, 4.6, 0.015, 0.16, '#d7b23a');
  box(0, 0.115, -2.6, 4.6, 0.015, 0.16, '#d7b23a');
  const waitTex = canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = '#d7b23a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a2744'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('PLEASE WAIT HERE', w / 2, h / 2);
  });
  const waitGeo = new THREE.PlaneGeometry(3.6, 0.9);
  const waitMat = new THREE.MeshBasicMaterial({ map: waitTex });
  const wait = new THREE.Mesh(waitGeo, waitMat);
  wait.rotation.x = -Math.PI / 2;
  wait.position.set(O.x, 0.12, O.z - 1.9);
  root.add(wait);
  owned.push(waitGeo, waitMat, waitTex);
  // 심사 전에는 가운데 통로를 막는다
  const cbpGate = box(0, 0.85, -7.4, 3.2, 0.32, 0.18, '#d7b23a');

  // 수하물: 움직이는 컨베이어 + 가방
  box(0, 0.42, -20, 10.4, 0.64, 3.4, '#5c6772', true);
  const beltTex = canvasTexture(256, 64, (g, w, h) => {
    g.fillStyle = '#2a3038'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3d4652';
    for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 14, h);
    g.fillStyle = '#1b2026'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
  });
  beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping;
  beltTex.repeat.set(6, 1);
  owned.push(beltTex);
  const beltGeo = new THREE.BoxGeometry(9.2, 0.1, 2.3);
  const beltMat2 = new THREE.MeshLambertMaterial({ map: beltTex });
  const belt = new THREE.Mesh(beltGeo, beltMat2);
  belt.position.set(O.x, 0.8, O.z - 20);
  root.add(belt);
  owned.push(beltGeo, beltMat2);
  const bagGeo = new THREE.BoxGeometry(0.78, 0.48, 0.52);
  const bagMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const bagCols = ['#a84438', '#2f5f9a', '#3e3a36', '#d0a84e', '#4d8060', '#7b5a91'];
  const bags = new THREE.InstancedMesh(bagGeo, bagMat, bagCols.length);
  bags.name = 'bro-baggage-bags';
  bags.frustumCulled = false;
  const handleGeo = new THREE.BoxGeometry(0.28, 0.1, 0.08);
  const handles = new THREE.InstancedMesh(handleGeo, mat('#22262b'), bagCols.length);
  handles.frustumCulled = false;
  const bagDummy = new THREE.Object3D();
  bagCols.forEach((c, i) => bags.setColorAt(i, new THREE.Color(c)));
  root.add(bags, handles);
  owned.push(bagGeo, bagMat, handleGeo);
  sign(label('Baggage Claim', '수하물 찾는 곳', 7.2, 1.5), 5.6, 1.4, 0, 3.65, -22.0, 0);
  for (const x of [-2.4, 2.4]) box(x, 4.53, -22.02, 0.04, 0.3, 0.04, '#8a8f96');
  box(-5.4, 0.9, -20, 0.5, 1.8, 3.0, '#e4dccb', true);
  let beltT = 0;

  // 출구 벽, 가운데 문
  facade(-14.0, -2.8, -32.2);
  facade(2.8, 14.0, -32.2);
  box(0, 4.3, -32.2, 5.6, 1.0, 0.4, '#f6f1e6');
  sign(label('ARRIVALS EXIT', '도착 출구', 6.2, 1.4), 4.0, 0.9, 0, 4.25, -31.98, 0);

  // 바깥 승차장, 출구 캐노피, 짧은 도로
  box(0, 0.002, -40, 36, 0.02, 16, '#cfc6b2');
  box(0, 0.012, -48, 8, 0.02, 32, '#5c6168');
  box(0, 3.85, -37.2, 16, 0.22, 9.6, '#f4efe4');
  box(0, 3.83, -42.0, 16.1, 0.36, 0.12, '#234f7c');
  // 출구 캐노피에 가리지 않도록 캐노피 앞쪽 위에 공항 표지를 단다
  box(0, 4.43, -41.96, 5.8, 1.0, 0.12, '#0d2c5c');
  sign(label('BRO', 'Brownsville / South Padre Island International Airport', 14, 3.2), 5.6, 0.9, 0, 4.43, -42.03, Math.PI);
  for (const x of [-7.2, 7.2]) for (const z of [-33.4, -41]) box(x, 1.88, z, 0.32, 3.76, 0.32, '#e7e0d2', true);
  box(0, 3.73, -37.2, 15.9, 0.02, 9.5, '#fbf8f1');
  for (const x of [-4, 0, 4]) box(x, 3.71, -37.2, 0.35, 0.02, 7.5, '#fffdf2');
  // 출구 캐노피 아래 승차 안내판 (양쪽에서 읽힘)
  const pickupX = -3.1, pickupZ = -40.8;
  for (const x of [pickupX - 1.25, pickupX + 1.25]) box(x, 1.85, pickupZ, 0.08, 3.7, 0.08, '#6f7780');
  box(pickupX, 2.65, pickupZ, 2.8, 1.15, 0.12, '#0d2c5c');
  const pickupTex = canvasTexture(1024, 400, (g, w, h) => {
    g.fillStyle = '#0d2c5c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 112px sans-serif'; g.fillText('SHUTTLE · TAXI', w / 2, h * 0.32, w - 60);
    g.font = 'bold 66px sans-serif'; g.fillStyle = '#ffd23f'; g.fillText('Starbase · 요금 0 bum', w / 2, h * 0.72, w - 60);
  });
  sign(pickupTex, 2.7, 1.05, pickupX, 2.65, pickupZ + 0.07, 0);
  sign(pickupTex, 2.7, 1.05, pickupX, 2.65, pickupZ - 0.07, Math.PI);

  const shuttle = new THREE.Group();
  shuttle.name = 'bro-shuttle';
  const taxi = createTaxi('orange');
  reusedTaxis.push(taxi);
  makeUsTaxi(taxi);
  taxi.scale.setScalar(1.15);
  shuttle.add(taxi);
  shuttle.position.set(O.x + 2.8, 0.03, O.z - 39.5);
  shuttle.rotation.y = Math.PI;
  root.add(shuttle);
  block(1.6, 4.0, -42.6, -36.4);

  // 주차장
  for (const side of [-1, 1]) {
    box(side * 30, 0.04, -46, 26, 0.03, 22, '#6a6e74');
    for (let i = 0; i < 7; i++) box(side * (20 + i * 3.2), 0.065, -42, 0.12, 0.01, 5.2, '#ece7da');
    ['#b23a3a', '#d9d4c8', '#2f4d73', '#4d6b52', '#3d3d3d'].forEach((c, i) => {
      const car = createParkedCar(c);
      car.position.set(O.x + side * (21.6 + i * 3.2), 0.05, O.z - 42);
      root.add(car);
      parkedCars.push(car);
      block(side * (21.6 + i * 3.2) - 0.9, side * (21.6 + i * 3.2) + 0.9, -44.2, -39.8);
    });
  }

  // 야자수
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 5.2, 7);
  const frondGeo = new THREE.ConeGeometry(0.55, 3.2, 5);
  const trunkMat = mat('#8a6a43'), frondMat = mat('#3f7a3a');
  owned.push(trunkGeo, frondGeo);
  const palms = [];
  for (let i = 0; i < 8; i++) palms.push([-24 - (i % 2) * 4, 20 - i * 7]);
  for (let i = 0; i < 6; i++) palms.push([24 + (i % 2) * 3, 16 - i * 8]);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) palms.push([side * (10 + i * 4.5), -61 - (i % 2) * 2]);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) palms.push([side * (11 + i * 5), 17.5]);
  const clearPalms = palms.filter(([x, z]) => distanceToBroRoute(O.x + x, O.z + z) >= 6.5);
  palms.length = 0;
  palms.push(...clearPalms);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palms.length);
  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, palms.length * 5);
  const mtx = new THREE.Matrix4(), qq = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
  let fi = 0;
  palms.forEach(([x, z], i) => {
    mtx.compose(new THREE.Vector3(O.x + x, 2.6, O.z + z), qq.identity(), sc);
    trunks.setMatrixAt(i, mtx);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + i;
      qq.setFromEuler(new THREE.Euler(Math.PI / 2.3, a, 0, 'YXZ'));
      mtx.compose(new THREE.Vector3(O.x + x + Math.sin(a) * 1.2, 5.0, O.z + z + Math.cos(a) * 1.2), qq, sc);
      fronds.setMatrixAt(fi++, mtx);
    }
    block(x - 0.4, x + 0.4, z - 0.4, z + 0.4);
  });
  root.add(trunks, fronds);

  // 마른 풀과 남부 텍사스의 낮은 관목
  const tuftGeo = new THREE.ConeGeometry(0.32, 0.75, 4);
  const shrubGeo = new THREE.IcosahedronGeometry(0.75, 0);
  owned.push(tuftGeo, shrubGeo);
  const tuftSpots = [], shrubSpots = [];
  let seed = 17;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 1200 && tuftSpots.length < 360; i++) {
    const x = -100 + rnd() * 200, z = -100 + rnd() * 150;
    if (Math.abs(x) < 16 && z > -49 && z < 16) continue;
    if (z > 11 && z < 61 && Math.abs(x) < 62) continue;
    if (Math.abs(x) < 17 && z < -30) continue; // 주차장 차량 주변은 비워 둔다
    if (Math.abs(x) > 16 && Math.abs(x) < 44 && z > -58 && z < -34) continue;
    if (distanceToBroRoute(O.x + x, O.z + z) < 6.0) continue;
    tuftSpots.push([x, z]);
    if (tuftSpots.length % 6 === 0 && distanceToBroRoute(O.x + x + 0.8, O.z + z + 0.5) >= 6.5) shrubSpots.push([x + 0.8, z + 0.5]);
  }
  const tufts = new THREE.InstancedMesh(tuftGeo, mat('#ffffff'), tuftSpots.length * 3);
  tuftSpots.forEach(([x, z], i) => {
    for (let k = 0; k < 3; k++) {
      qq.setFromEuler(new THREE.Euler((k - 1) * 0.35, rnd() * 3, (rnd() - 0.5) * 0.6));
      const size = 0.7 + rnd() * 1.1;
      mtx.compose(new THREE.Vector3(O.x + x + (k - 1) * 0.2, 0.3, O.z + z), qq, sc.set(size, size, size));
      tufts.setMatrixAt(i * 3 + k, mtx);
      tufts.setColorAt(i * 3 + k, new THREE.Color(['#cbb778', '#a58e50', '#d6c48d', '#9d9258'][(i + k) % 4]));
    }
  });
  const shrubs = new THREE.InstancedMesh(shrubGeo, mat('#8b8b4d'), shrubSpots.length);
  shrubSpots.forEach(([x, z], i) => {
    const size = 0.6 + rnd() * 0.9;
    mtx.compose(new THREE.Vector3(O.x + x, 0.3 * size, O.z + z), qq.identity(), sc.set(size * 1.3, size * 0.7, size));
    shrubs.setMatrixAt(i, mtx);
  });
  root.add(tufts, shrubs);

  // 지붕 아래에서도 실내가 어둡게 보이지 않도록 벽·천장을 밝게 유지
  const bright = new Set(['f6f1e6', 'f8f4ea', 'e9e2d2', 'f3efe6', 'fbf8f1', 'fffdf2', 'f1ebdd', 'f5f0e5', 'e5d9c2', 'e3d6bd', 'd9e5ef']);
  for (const o of root.children) {
    if (!o.isMesh || Array.isArray(o.material) || !o.material?.isMeshLambertMaterial || o.material.transparent || o.material.map) continue;
    if (bright.has(o.material.color.getHexString())) {
      const m = new THREE.MeshBasicMaterial({ color: o.material.color });
      o.material = m;
      owned.push(m);
    }
  }

  const baseDome = scene.getObjectByName('sky-dome');
  const domeVisible = baseDome ? baseDome.visible : null;
  if (baseDome) baseDome.visible = false;

  let cbpOpen = false;
  return {
    root, blockers, shuttle,
    update(dt) {
      beltT += dt;
      beltTex.offset.x = (beltTex.offset.x - dt * 0.3) % 1;
      // 타원형 컨베이어를 따라 가방이 계속 돈다
      const straight = 7.4, radius = 0.62;
      const arc = Math.PI * radius;
      const total = straight * 2 + arc * 2;
      for (let i = 0; i < bagCols.length; i++) {
        let d = ((beltT * 0.8 + (i * total) / bagCols.length) % total);
        let x, z, ry;
        if (d < straight) { x = -straight / 2 + d; z = radius; ry = 0; }
        else if ((d -= straight) < arc) { const t = d / radius; x = straight / 2 + Math.sin(t) * radius; z = Math.cos(t) * radius; ry = t; }
        else if ((d -= arc) < straight) { x = straight / 2 - d; z = -radius; ry = Math.PI; }
        else { d -= straight; const t = d / radius; x = -straight / 2 - Math.sin(t) * radius; z = -Math.cos(t) * radius; ry = Math.PI + t; }
        bagDummy.position.set(O.x + x, 1.09, O.z - 20 + z);
        bagDummy.rotation.set(0, ry, 0);
        bagDummy.updateMatrix();
        bags.setMatrixAt(i, bagDummy.matrix);
        bagDummy.position.y = 1.38;
        bagDummy.updateMatrix();
        handles.setMatrixAt(i, bagDummy.matrix);
      }
      bags.instanceMatrix.needsUpdate = true;
      handles.instanceMatrix.needsUpdate = true;
    },
    insideTerminal(x, z) {
      return x > O.x - 14.0 && x < O.x + 14.0 && z < O.z + 14.0 && z > O.z - 32.0;
    },
    clampCamera(camPos, playerPos) {
      if (!this.insideTerminal(playerPos.x, playerPos.z)) {
        // 출구·게이트 밖으로 나갔을 때 카메라가 터미널 벽 안에 남지 않게 한다
        if (Math.abs(playerPos.x - O.x) < 14.6) {
          let boundary = null;
          if (playerPos.z <= O.z - 32 && playerPos.z > O.z - 50 && camPos.z > O.z - 32.8) boundary = O.z - 32.8;
          else if (playerPos.z >= O.z + 14 && playerPos.z < O.z + 38 && camPos.z < O.z + 14.8) boundary = O.z + 14.8;
          if (boundary !== null) {
            const t = Math.max(0.15, Math.min(1, (boundary - playerPos.z) / (camPos.z - playerPos.z)));
            const eye = playerPos.y + 1.6;
            camPos.x = playerPos.x + (camPos.x - playerPos.x) * t;
            camPos.z = playerPos.z + (camPos.z - playerPos.z) * t;
            camPos.y = eye + (camPos.y - eye) * t;
          }
        }
        // 출구 캐노피를 가로지르는 카메라만 캐노피 아래로 내린다
        const eyeY = playerPos.y + 1.6;
        if (eyeY < 3.7 && camPos.y > 3.35) {
          for (let i = 1; i <= 20; i++) {
            const t = i / 20;
            const x = playerPos.x + (camPos.x - playerPos.x) * t - O.x;
            const y = eyeY + (camPos.y - eyeY) * t;
            const z = playerPos.z + (camPos.z - playerPos.z) * t - O.z;
            if (Math.abs(x) < 8.2 && z < -32.2 && z > -42.2 && y > 3.35 && y < 4.3) {
              camPos.y = 3.35;
              break;
            }
          }
        }
        return false;
      }
      camPos.x = Math.min(O.x + 13.5, Math.max(O.x - 13.5, camPos.x));
      camPos.z = Math.min(O.z + 13.5, Math.max(O.z - 31.5, camPos.z));
      camPos.y = Math.min(4.35, Math.max(0.6, camPos.y));
      return true;
    },
    setCbpOpen(open) {
      cbpOpen = !!open;
      cbpGate.visible = !cbpOpen;
    },
    blocks(x, z, r = 0.35) {
      if (!cbpOpen && Math.abs(x - O.x) < 1.8 + r && Math.abs(z - (O.z - 7.4)) < 0.4 + r) return true;
      return blockers.some((b) => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r);
    },
    contains(x, z) {
      return x >= BRO_BOUNDS.x0 && x <= BRO_BOUNDS.x1 && z >= BRO_BOUNDS.z0 && z <= BRO_BOUNDS.z1;
    },
    get beltTime() { return beltT; },
    dispose() {
      const dome = scene.getObjectByName('sky-dome');
      if (dome && domeVisible !== null) dome.visible = domeVisible;
      root.removeFromParent();
      root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      for (const t of reusedTaxis) disposeTaxi(t);
      for (const car of parkedCars) car.traverse((o) => {
        if (o.isMesh) { o.geometry?.dispose(); if (!Array.isArray(o.material)) o.material?.dispose?.(); }
      });
      for (const o of new Set(owned)) o.dispose?.();
    },
  };
}
