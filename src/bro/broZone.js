// [bro] 브라운즈빌/사우스 패드레 아일랜드 국제공항(BRO) 도착 구역.
//   스타베이스 지도 bbox(서쪽 끝 x≈-1701) 밖의 실제 좌표(약 x=-24300, z=9400)에는 들어가지 않아
//   스타베이스 지역의 별도 구역으로 둔다. 인천 출발 항공편으로 왔을 때만 여기에 내린다.
import * as THREE from 'three';
import { createTaxi } from '../entities/taxiModel.js';

export const BRO_ORIGIN = { x: -2700, z: 40 };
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
    g.font = 'bold 92px sans-serif'; g.fillText(text, W / 2, sub ? H * 0.38 : H / 2);
    if (sub) { g.font = 'bold 42px sans-serif'; g.fillStyle = '#ffd23f'; g.fillText(sub, W / 2, H * 0.74, W - 48); }
  });
}

export function createBroZone({ scene }) {
  const root = new THREE.Group();
  root.name = 'bro-zone';
  scene.add(root);
  const owned = [];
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

  // 남부 텍사스: 마른 풀밭, 주기장 콘크리트, 활주로
  box(0, 0.01, -10, 260, 0.02, 240, '#b9a56a');
  box(0, 0.025, 34, 120, 0.03, 44, '#cfc9bb');
  box(0, 0.04, 52, 150, 0.03, 14, '#5d6268');
  for (let x = -66; x <= 66; x += 12) box(x, 0.06, 52, 6, 0.01, 0.5, '#f2f0e6');
  box(0, 0.04, 36, 18, 0.03, 36, '#6d737a');
  // 탑승교
  box(0, 0.08, 26, 4.2, 0.12, 22, '#7d8792');
  box(-2.2, 1.6, 26, 0.16, 3.1, 22, '#e6edf2', true);
  box(2.2, 1.6, 26, 0.16, 3.1, 22, '#e6edf2', true);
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
  airliner(40, 30, Math.PI / 2, 1.05);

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
  box(-8.2, 2.4, 14.2, 12, 4.8, 0.4, '#f6f1e6', true);
  box(8.2, 2.4, 14.2, 12, 4.8, 0.4, '#f6f1e6', true);
  box(0, 4.2, 14.2, 4.6, 1.2, 0.4, '#f6f1e6');

  const broSign = label('BRO', 'Brownsville / South Padre Island International Airport', 14, 3.2);
  sign(broSign, 16, 3.0, 0, 4.3, 14.6, 0); // 탑승교 쪽에서 보이게 게이트 바깥·상인방 위
  sign(label('GATE 3', 'Arrivals · 도착', 4.2, 1.4), 4.2, 1.4, 6.5, 2.8, 12.6, 0);

  // CBP 부스: 낮은 카운터, 뒤 칸막이, 심사관, 부스 조명
  const officer = (x, z) => {
    const g = new THREE.Group();
    const m = (c) => { const mm = new THREE.MeshLambertMaterial({ color: c }); owned.push(mm); return mm; };
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.26), m('#1c355e'));
    body.position.y = 1.02;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), m('#e8b890'));
    head.position.y = 1.56;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.66, 0.24), m('#16243f'));
    legs.position.y = 0.34;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.1, 10), m('#14284d'));
    cap.position.y = 1.72;
    g.add(body, head, legs, cap);
    g.traverse((o) => { if (o.isMesh) owned.push(o.geometry); });
    g.position.set(O.x + x, 0.1, O.z + z);
    root.add(g);
  };
  for (const bx of [-4.6, 4.6]) {
    box(bx, 0.55, -5.6, 3.0, 1.1, 0.9, '#f4efe4', true);
    box(bx, 1.14, -5.6, 3.1, 0.08, 1.0, '#1e4d8c');
    box(bx, 1.7, -6.9, 3.2, 2.6, 0.16, '#1e4d8c', true);
    box(bx - 1.55, 1.6, -6.2, 0.14, 2.4, 1.6, '#245aa0');
    box(bx + 1.55, 1.6, -6.2, 0.14, 2.4, 1.6, '#245aa0');
    box(bx, 2.85, -6.2, 3.3, 0.1, 1.8, '#e8eef6');
    box(bx, 2.76, -6.0, 1.4, 0.06, 0.3, '#fff6d2');
    officer(bx, -6.35);
  }
  box(-1.7, 1.1, -6, 0.3, 2.2, 1.4, '#245aa0', true);
  box(1.7, 1.1, -6, 0.3, 2.2, 1.4, '#245aa0', true);
  sign(label('U.S. ENTRY', '여권 심사 · CBP', 6.4, 1.5), 6.4, 1.5, 0, 3.55, -5.1, 0);

  const flagTex = canvasTexture(380, 200, (g, w, h) => {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#b22234'; g.fillRect(0, (h / 13) * i, w, h / 13 + 1); }
    g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, w * 0.4, h * 7 / 13);
    g.fillStyle = '#ffffff';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { g.beginPath(); g.arc(10 + c * 24, 8 + r * 20, 3.2, 0, Math.PI * 2); g.fill(); }
  });
  
  sign(flagTex, 2.6, 1.37, -13.85, 2.7, -3.2, Math.PI / 2);
  const welcomeTex = canvasTexture(1024, 256, (g, w, h) => {
    g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d2c5c'; g.fillRect(0, 0, w, 18); g.fillRect(0, h - 18, w, 18);
    g.fillStyle = '#0d2c5c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 78px sans-serif'; g.fillText('Welcome to the United States', w / 2, h / 2);
  });
  sign(welcomeTex, 8.0, 2.0, 13.85, 3.0, -3.2, -Math.PI / 2);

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
  const cbpGate = box(0, 1.1, -7.4, 3.4, 2.2, 0.25, '#d7b23a');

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
  const bagGeo = new THREE.BoxGeometry(0.7, 0.42, 0.46);
  const bagCols = ['#8d3b32', '#2f4f78', '#3e3a36', '#c2a15a', '#4d6b52'];
  const bags = bagCols.map((c, i) => {
    const m = new THREE.MeshLambertMaterial({ color: c }); owned.push(m);
    const mesh = new THREE.Mesh(bagGeo, m);
    mesh.position.set(O.x - 3.6 + i * 1.8, 1.06, O.z - 20 + (i % 2 ? 0.35 : -0.3));
    root.add(mesh);
    return mesh;
  });
  owned.push(bagGeo);
  sign(label('Baggage Claim', '수하물 찾는 곳', 7.2, 1.5), 7.2, 1.5, 0, 3.5, -17.6, 0);
  let beltT = 0;

  // 출구 벽, 가운데 문
  box(-8.4, 2.4, -32.2, 11.2, 4.8, 0.4, '#f6f1e6', true);
  box(8.4, 2.4, -32.2, 11.2, 4.8, 0.4, '#f6f1e6', true);
  sign(label('ARRIVALS EXIT', '도착 출구', 6.2, 1.4), 5.4, 1.2, 0, 5.5, -31.9, 0);

  // 바깥 승차장, 출구 캐노피, 짧은 도로
  box(0, 0.05, -40, 36, 0.06, 16, '#cfc6b2');
  box(0, 0.07, -48, 8, 0.04, 32, '#5c6168');
  box(0, 3.5, -37.2, 16, 0.22, 9.2, '#f4efe4');
  for (const x of [-7.2, 7.2]) for (const z of [-33.4, -41]) box(x, 1.75, z, 0.32, 3.5, 0.32, '#e7e0d2', true);
  sign(label('SHUTTLE · TAXI', 'Starbase · 요금 0 bum', 6.4, 1.5), 4.6, 1.05, 0, 3.05, -32.5, 0);
  const shuttle = createTaxi('white');
  shuttle.position.set(O.x + 4.6, 0.05, O.z - 40.2);
  shuttle.rotation.y = Math.PI;
  root.add(shuttle);
  block(2.0, 5.4, -40.4, -38.0);

  // 주차장
  box(30, 0.04, -46, 26, 0.03, 22, '#6a6e74');
  for (let i = 0; i < 7; i++) box(20 + i * 3.2, 0.06, -42, 0.12, 0.01, 5.2, '#ece7da');
  for (let i = 0; i < 4; i++) {
    const car = createTaxi('silver');
    car.position.set(O.x + 21.6 + i * 3.2, 0.05, O.z - 42);
    root.add(car);
  }

  // 야자수
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 5.2, 7);
  const frondGeo = new THREE.ConeGeometry(0.55, 3.2, 5);
  const trunkMat = mat('#8a6a43'), frondMat = mat('#3f7a3a');
  owned.push(trunkGeo, frondGeo);
  const palms = [];
  for (let i = 0; i < 8; i++) palms.push([-24 - (i % 2) * 4, 20 - i * 7]);
  for (let i = 0; i < 6; i++) palms.push([24 + (i % 2) * 3, 16 - i * 8]);
  for (let i = 0; i < 5; i++) palms.push([-18 + i * 9, -58]);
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

  let cbpOpen = false;
  return {
    root, blockers, shuttle,
    update(dt) {
      beltT += dt;
      beltTex.offset.x = (beltTex.offset.x - dt * 0.35) % 1;
      const span = 8.4;
      bags.forEach((b, i) => {
        let x = -3.6 + i * 1.8 + beltT * 0.7;
        x = ((x + 4.2) % span + span) % span - 4.2;
        b.position.x = O.x + x;
      });
    },
    insideTerminal(x, z) {
      return x > O.x - 14.0 && x < O.x + 14.0 && z < O.z + 14.0 && z > O.z - 32.0;
    },
    clampCamera(camPos, playerPos) {
      if (!this.insideTerminal(playerPos.x, playerPos.z)) return false;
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
    dispose() {
      root.removeFromParent();
      for (const o of owned) o.dispose?.();
    },
  };
}
