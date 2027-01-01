// [incheon] 인천공항 제1터미널 대표 구간(가운데 약 360 m) 바깥 — 곡면 지붕 두 장, 유리 외벽, 3층 출발층 도로(버스 하차),
//   1층 도착층 도로(9A 승차장 자리), 주기장 쪽 계류장. 정자동 월드 안의 섬.
//   실내(incheonInterior.js)는 터미널 가까이 오면 불러 짓고 멀어지면 해제한다. 멀어지면 섬 전체를 숨기고 폰은 GPU 사본을 내린다(성수와 같은 방식).
//   ?incheon=0 이면 짓지 않는다. 실제 공항·항공사 로고는 쓰지 않는다.
import * as THREE from 'three';
import { GeoBuf, hex3 } from './myeongdongGeo.js';
import { syncLandmarkDormant } from './lazyLandmarks.js';
import {
  INCHEON_T1, INCHEON_BOUNDS, INCHEON_Y1, INCHEON_Y3, INCHEON_DROP_3F, INCHEON_BUS_9A, INCHEON_SPAWN, incheonLocal,
} from './incheonFlags.js';

const C = (h) => hex3(h);
const HALF_L = 180;          // 대표 구간 길이 360 m
const ZF = 74;               // 육지 쪽(남) 외벽
const ZA = -74;              // 주기장 쪽(북) 외벽
const Y3 = INCHEON_Y3, Y1 = INCHEON_Y1;
const EAVE = 17.5, RISE = 14; // 처마 높이, 가운데 솟음
const DECK = { z0: 74, z1: 106, x0: -200, x1: 200 }; // 3층 출발층 도로 상판
const DOORS = [-60, 0, 60];   // 3층 출입문 가운데
const DOOR_W = 9, DOOR_H = 5.2;
const distBox = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

/** 지붕 높이(로컬): 폭 방향 활 모양 + 길이 방향 끝으로 살짝 낮아짐 */
export function roofY(lx, lz) {
  const u = Math.max(-1, Math.min(1, lx / HALF_L)), v = Math.max(-1, Math.min(1, lz / ZF));
  return EAVE + RISE * Math.cos((v * Math.PI) / 2) ** 1.2 - 3.2 * u * u;
}

function roofSheet(buf, z0, z1, col, thick = 0.6) {
  const nx = 40, nz = 12, T = INCHEON_T1;
  const P = (i, j, dy) => {
    const lx = -HALF_L - 4 + ((2 * HALF_L + 8) * i) / nx, lz = z0 + ((z1 - z0) * j) / nz;
    return [T.x + lx, roofY(lx, lz) + dy, T.z + lz];
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a = P(i, j, 0), b = P(i + 1, j, 0), c = P(i + 1, j + 1, 0), d = P(i, j + 1, 0);
    buf.quad(d, c, b, a, undefined, col);            // 윗면(+y)
    const a2 = P(i, j, -thick), b2 = P(i + 1, j, -thick), c2 = P(i + 1, j + 1, -thick), d2 = P(i, j + 1, -thick);
    buf.quad(a2, b2, c2, d2, undefined, C('#d9dde3')); // 아랫면(실내 천장)
  }
  // 가장자리 두께
  for (let i = 0; i < nx; i++) {
    for (const [j, flip] of [[0, false], [nz, true]]) {
      const a = P(i, j, 0), b = P(i + 1, j, 0), a2 = P(i, j, -thick), b2 = P(i + 1, j, -thick);
      if (flip) buf.quad(a, b, b2, a2, undefined, col); else buf.quad(b, a, a2, b2, undefined, col);
    }
  }
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function facadeSignTexture() {
  return canvasTex(2048, 256, (g, w, h) => {
    g.translate(w, 0); g.scale(-1, 1); // 바깥(+z)에서 보면 좌우가 뒤집혀 보여 미리 뒤집어 그린다
    g.fillStyle = '#12306e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd23f'; g.fillRect(0, h - 18, w, 18);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 128px sans-serif'; g.fillText('인천국제공항   제1여객터미널', w / 2 - 120, h / 2 - 6);
    g.font = 'bold 84px sans-serif'; g.fillStyle = '#bcd6ff'; g.fillText('DEPARTURES  출발', w / 2 + 760, h / 2 - 4);
  });
}

function doorSignTexture(n) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w / 2, h / 2, 118, 0, Math.PI * 2); g.fill();
    g.lineWidth = 14; g.strokeStyle = '#12306e'; g.stroke();
    g.fillStyle = '#12306e'; g.font = 'bold 150px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), w / 2, h / 2 + 8);
  });
}

function roadSignTexture(lines, bg = '#0f7a4a') {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, i) => { g.font = i === 0 ? 'bold 78px sans-serif' : 'bold 52px sans-serif'; g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 78); });
  });
}

export async function createIncheonAsync({ scene, terrain, mobile = false }, slicer = null) {
  const T = INCHEON_T1, B = INCHEON_BOUNDS;
  const root = new THREE.Group(); root.name = 'incheon';
  scene.add(root);
  const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glassMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const roofMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const owned = [solidMat, glassMat, roofMat];
  const tick = async (l) => { if (slicer) await slicer.tick(l); };

  // ---------- 땅 ----------
  const g = new GeoBuf({ uv: false, color: true });
  const quadXZ = (buf, x0, z0, x1, z1, y, col) => buf.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], undefined, col);
  quadXZ(g, B.x0, B.z0, B.x1, B.z1, 0.0, C('#8f9a86'));                 // 섬 바탕(잔디빛)
  quadXZ(g, T.x - 250, T.z + 106, T.x + 250, T.z + 190, 0.02, C('#5a5e66')); // 1층 앞 도로·주차장 쪽 포장
  quadXZ(g, T.x - 250, T.z - 215, T.x + 250, T.z + ZA + 2, 0.02, C('#9b9ea3')); // 주기장(계류장)
  quadXZ(g, T.x - 250, T.z + 74, T.x + 250, T.z + 106, 0.03, C('#4a4d53'));  // 1층 도착층 도로
  quadXZ(g, T.x - 250, T.z + 106, T.x + 250, T.z + 112, 0.06, C('#c9c3b6')); // 1층 바깥 인도
  // 섬 가장자리 옆면(두께)
  const skirt = (x0, z0, x1, z1) => g.quad([x0, -6, z0], [x1, -6, z1], [x1, 0, z1], [x0, 0, z0], undefined, C('#6f7668'));
  skirt(B.x0, B.z1, B.x1, B.z1); skirt(B.x1, B.z0, B.x0, B.z0);
  g.quad([B.x0, -6, B.z0], [B.x0, -6, B.z1], [B.x0, 0, B.z1], [B.x0, 0, B.z0], undefined, C('#6f7668'));
  g.quad([B.x1, -6, B.z1], [B.x1, -6, B.z0], [B.x1, 0, B.z0], [B.x1, 0, B.z1], undefined, C('#6f7668'));
  // 1층 9A 자리 표시(자리만): 노란 칸 + 글자판
  quadXZ(g, T.x - 48, T.z + 90, T.x - 24, T.z + 100, 0.05, C('#e2b93b'));
  quadXZ(g, T.x - 46.5, T.z + 91.2, T.x - 25.5, T.z + 98.8, 0.06, C('#4a4d53'));
  const ground = new THREE.Mesh(g.build(), solidMat); ground.name = 'incheon-ground'; ground.receiveShadow = true; root.add(ground);
  await tick('incheon-ground');

  // ---------- 터미널 몸체 ----------
  const s = new GeoBuf({ uv: false, color: true });
  const wx = (lx) => T.x + lx, wz = (lz) => T.z + lz;
  // 아래층(1·2층) 외벽: 돌빛 띠
  s.box(T.x, Y3 / 2, wz(0), HALF_L * 2, Y3, (ZF - ZA), 0, undefined, C('#cfcabe'));
  // 3층 바닥 슬래브(실내)
  s.box(T.x, Y3 - 0.15, wz(0), HALF_L * 2 - 1, 0.3, ZF - ZA - 1, 0, undefined, C('#e9e4d8'), 16 | 32);
  // 양 끝 벽(동·서)
  for (const ex of [-HALF_L, HALF_L]) s.box(wx(ex), (Y3 + roofY(ex, 0)) / 2, wz(0), 1.2, roofY(ex, 0) - Y3, ZF - ZA, 0, undefined, C('#dfe4ea'));

  // 3층 출발층 도로 상판 + 기둥
  s.box(T.x, Y3 - 0.45, wz((DECK.z0 + DECK.z1) / 2), DECK.x1 - DECK.x0, 0.9, DECK.z1 - DECK.z0, 0, undefined, C('#4a4d53'));
  s.box(T.x, Y3 + 0.01, wz(77.5), DECK.x1 - DECK.x0, 0.04, 7, 0, undefined, C('#cfc8ba'), 16); // 터미널 쪽 인도
  for (let lx = DECK.x0 + 10; lx <= DECK.x1 - 10; lx += 20) for (const lz of [84, 102]) s.box(wx(lx), (Y3 - 0.9) / 2, wz(lz), 1.6, Y3 - 0.9, 1.6, 0, undefined, C('#bfc4ca'));
  // 상판 바깥 난간
  s.box(T.x, Y3 + 0.6, wz(DECK.z1 - 0.3), DECK.x1 - DECK.x0, 1.2, 0.3, 0, undefined, C('#e6e9ee'));
  for (const ex of [DECK.x0, DECK.x1]) s.box(wx(ex), Y3 + 0.6, wz((DECK.z0 + DECK.z1) / 2), 0.3, 1.2, DECK.z1 - DECK.z0, 0, undefined, C('#e6e9ee'));
  // 3층 도로 차선(점선)
  for (let lx = DECK.x0 + 4; lx < DECK.x1 - 4; lx += 8) s.box(wx(lx), Y3 + 0.02, wz(90), 4, 0.02, 0.25, 0, undefined, C('#f2f2f2'), 16);
  // 하차 자리 표시
  s.box(wx(INCHEON_DROP_3F.local[0]), Y3 + 0.025, wz(INCHEON_DROP_3F.local[1]), 22, 0.02, 3.4, 0, undefined, C('#3f78c8'), 16);
  // 1층 9A 기둥 표지 자리(작은 받침만 — 정류소는 공항버스 작업에서)
  s.box(wx(INCHEON_BUS_9A.local[0] - 12.5), Y1 + 0.1, wz(101), 0.6, 0.2, 0.6, 0, undefined, C('#e2b93b'));

  // 지붕 위 돛대 기둥(경사) — 육지 쪽 처마 앞
  for (let lx = -160; lx <= 160; lx += 40) {
    const base = new THREE.Vector3(wx(lx), Y3, wz(80)), top = new THREE.Vector3(wx(lx), roofY(lx, ZF) + 7, wz(ZF + 1));
    const dir = top.clone().sub(base), len = dir.length();
    const geo = new THREE.CylinderGeometry(0.35, 0.6, len, 8);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    geo.applyQuaternion(q); geo.translate((base.x + top.x) / 2, (base.y + top.y) / 2, (base.z + top.z) / 2);
    const ni = geo.index ? geo.toNonIndexed() : geo;
    s.raw(Array.from(ni.attributes.position.array), Array.from({ length: ni.attributes.position.count }, (_, k) => k), Array.from(ni.attributes.normal.array), null, C('#f1f3f6'));
    geo.dispose(); if (ni !== geo) ni.dispose();
  }
  const solid = new THREE.Mesh(s.build(), solidMat); solid.name = 'incheon-solid'; solid.castShadow = false; solid.receiveShadow = true; root.add(solid);
  await tick('incheon-solid');

  // ---------- 지붕: 곡면 두 장(주기장 쪽 · 육지 쪽) ----------
  const rb = new GeoBuf({ uv: false, color: true });
  roofSheet(rb, ZA - 6, 0, C('#c5ced8'));
  roofSheet(rb, 0, ZF + 8, C('#b9c4d0'));
  const roof = new THREE.Mesh(rb.build(), roofMat); roof.name = 'incheon-roof'; root.add(roof);
  await tick('incheon-roof');

  // ---------- 유리 외벽(3층) ----------
  const gl = new GeoBuf({ uv: false, color: true });
  const glassWall = (fixed, a0, a1, axis, col) => {
    // axis 'x': 벽이 x 방향, z = fixed. 지붕 밑까지 세로 띠로 나눠 윗변을 지붕에 맞춘다.
    const n = Math.ceil((a1 - a0) / 6);
    for (let i = 0; i < n; i++) {
      const p0 = a0 + ((a1 - a0) * i) / n, p1 = a0 + ((a1 - a0) * (i + 1)) / n;
      const top0 = axis === 'x' ? roofY(p0, fixed) - 0.6 : roofY(fixed, p0) - 0.6;
      const top1 = axis === 'x' ? roofY(p1, fixed) - 0.6 : roofY(fixed, p1) - 0.6;
      const P = (p, y) => (axis === 'x' ? [wx(p), y, wz(fixed)] : [wx(fixed), y, wz(p)]);
      gl.quad(P(p0, Y3), P(p1, Y3), P(p1, top1), P(p0, top0), undefined, col);
    }
  };
  glassWall(ZF, -HALF_L, HALF_L, 'x', C('#9cc4e4'));
  glassWall(ZA, -HALF_L, HALF_L, 'x', C('#9cc4e4'));
  // 멀리언(세로 창틀)
  const mull = new GeoBuf({ uv: false, color: true });
  for (let lx = -HALF_L; lx <= HALF_L; lx += 6) for (const fz of [ZF + 0.15, ZA - 0.15]) mull.box(wx(lx), (Y3 + roofY(lx, fz) - 0.6) / 2, wz(fz), 0.28, roofY(lx, fz) - 0.6 - Y3, 0.28, 0, undefined, C('#f4f6f8'));
  const glass = new THREE.Mesh(gl.build(), glassMat); glass.name = 'incheon-glass'; glass.renderOrder = 2; root.add(glass);
  const mullions = new THREE.Mesh(mull.build(), solidMat); mullions.name = 'incheon-mullions'; root.add(mullions);
  await tick('incheon-glass');

  // ---------- 출입문·간판 ----------
  const signs = new THREE.Group(); signs.name = 'incheon-signs'; root.add(signs);
  const addPlane = (tex, w, h, x, y, z, ry = 0) => {
    const geo = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.y = ry; signs.add(mesh);
    owned.push(geo, m, tex); return mesh;
  };
  // 출입문: 유리보다 진한 문짝 + 문 번호
  const doors = new GeoBuf({ uv: false, color: true });
  DOORS.forEach((dx, i) => {
    doors.box(wx(dx), Y3 + DOOR_H / 2, wz(ZF + 0.08), DOOR_W, DOOR_H, 0.12, 0, undefined, C('#5f8fb8'));
    doors.box(wx(dx), Y3 + DOOR_H + 0.2, wz(ZF + 0.2), DOOR_W + 1.2, 0.4, 0.4, 0, undefined, C('#f4f6f8'));
    addPlane(doorSignTexture(i + 2), 2.2, 2.2, wx(dx), Y3 + DOOR_H + 1.8, wz(ZF + 0.35));
  });
  const doorMesh = new THREE.Mesh(doors.build(), solidMat); doorMesh.name = 'incheon-doors'; root.add(doorMesh);
  addPlane(facadeSignTexture(), 96, 6, T.x, Y3 + 8.2, wz(ZF + 0.4), Math.PI);
  // 도로 안내: 3층 하차, 1층 9A
  const dropSign = roadSignTexture(['3층 출발', '버스 하차']);
  addPlane(dropSign, 6, 3, wx(14), Y3 + 3.2, wz(99.5));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6), solidMat); pole.position.set(wx(14), Y3 + 1.6, wz(99.7)); root.add(pole); owned.push(pole.geometry);
  const bay = roadSignTexture(['9A', '공항버스 승차장'], '#b8860b');
  addPlane(bay, 5, 2.5, wx(INCHEON_BUS_9A.local[0]), Y1 + 3.0, wz(101));
  const pole2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.0, 6), solidMat); pole2.position.set(wx(INCHEON_BUS_9A.local[0]), Y1 + 1.5, wz(101.2)); root.add(pole2); owned.push(pole2.geometry);

  // ---------- 충돌 ----------
  const blockers = [];
  // 외벽(문 틈 제외), 로컬
  const wallSegs = [];
  let cur = -HALF_L;
  for (const dx of DOORS) { wallSegs.push([cur, dx - DOOR_W / 2]); cur = dx + DOOR_W / 2; }
  wallSegs.push([cur, HALF_L]);
  for (const [a, b2] of wallSegs) blockers.push({ x0: a, x1: b2, z0: ZF - 0.8, z1: ZF + 0.4 });
  blockers.push({ x0: -HALF_L - 0.6, x1: HALF_L + 0.6, z0: ZA - 0.4, z1: ZA + 0.8 });
  blockers.push({ x0: -HALF_L - 0.6, x1: -HALF_L + 0.6, z0: ZA, z1: ZF }, { x0: HALF_L - 0.6, x1: HALF_L + 0.6, z0: ZA, z1: ZF });
  // 3층 상판 바깥 난간
  const rails = [
    { x0: DECK.x0, x1: DECK.x1, z0: DECK.z1 - 0.6, z1: DECK.z1 + 0.2 },
    { x0: DECK.x0 - 0.2, x1: DECK.x0 + 0.6, z0: DECK.z0, z1: DECK.z1 },
    { x0: DECK.x1 - 0.6, x1: DECK.x1 + 0.2, z0: DECK.z0, z1: DECK.z1 },
  ];
  for (const lx of [-160, -120, -80, -40, 40, 80, 120, 160]) blockers.push({ x0: lx - 0.6, x1: lx + 0.6, z0: 79.4, z1: 80.6 }); // 돛대 기둥 받침
  let interior = null, interiorLoading = null, interiorBlockers = [];

  const localHit = (list, lx, lz, r) => list.some((b) => lx > b.x0 - r && lx < b.x1 + r && lz > b.z0 - r && lz < b.z1 + r);

  function surfaceY(x, z, refY = Y1) {
    if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return null;
    const [lx, lz] = incheonLocal(x, z);
    const onDeck = lx >= DECK.x0 && lx <= DECK.x1 && lz >= DECK.z0 && lz <= DECK.z1;
    const inHall = lx >= -HALF_L && lx <= HALF_L && lz >= ZA && lz <= ZF;
    if ((onDeck || inHall) && refY > Y3 - 3) return Y3;
    return Y1;
  }
  const unregSurface = terrain?.addGroundSurface?.((x, z, refY) => surfaceY(x, z, refY));

  // 난간은 1층에서도 막으면 도로 기둥이 되므로 층별로 나눈다
  const railSet = new Set(rails);
  for (const r of rails) blockers.push(r);

  let lastP = null;
  let interiorGen = 0; // 불러오는 중에 멀어지면 늦게 도착한 실내를 버린다
  async function ensureInterior() {
    if (interior || interiorLoading) return interiorLoading;
    const gen = ++interiorGen;
    interiorLoading = import('./incheonInterior.js').then((m) => {
      interiorLoading = null;
      if (gen !== interiorGen) return null;
      interior = m.createIncheonInterior({ parent: root, mobile });
      interiorBlockers = interior.blockers;
      return interior;
    }, (e) => { interiorLoading = null; console.warn('[incheon] interior', e); return null; });
    return interiorLoading;
  }
  function dropInterior() {
    interiorGen++;
    if (!interior) return;
    interior.dispose(); interior = null; interiorBlockers = [];
  }

  const api = {
    root, bounds: { ...B }, spawn: { ...INCHEON_SPAWN }, face: INCHEON_SPAWN.face,
    dropOff3F: { ...INCHEON_DROP_3F }, bus9A: { ...INCHEON_BUS_9A },
    spawnY: () => INCHEON_SPAWN.y,
    surfaceY, heightAt: surfaceY, groundHeight: surfaceY,
    isBlocked: (x, z, r) => {
      if (x < B.x0 - 2 || x > B.x1 + 2 || z < B.z0 - 2 || z > B.z1 + 2) return false;
      const [lx, lz] = incheonLocal(x, z);
      if (x < B.x0 + 1 || x > B.x1 - 1 || z < B.z0 + 1 || z > B.z1 - 1) return true;
      const on3 = (lastP?.y ?? Y3) > Y3 - 3;
      for (const b of blockers) {
        if (!on3 && railSet.has(b)) continue;
        if (lx > b.x0 - r && lx < b.x1 + r && lz > b.z0 - r && lz < b.z1 + r) return true;
      }
      if (interior && on3 && localHit(interiorBlockers, lx, lz, r)) return true;
      return false;
    },
    get interior() { return interior; },
    tickPlayer(dt, player) {
      lastP = player?.position || null; if (!lastP) return;
      if (!syncLandmarkDormant(root, distBox(B, lastP.x, lastP.z))) { if (interior && distBox(B, lastP.x, lastP.z) > 3200) dropInterior(); return; }
      const d = Math.hypot(lastP.x - T.x, lastP.z - T.z);
      if (d < 420) void ensureInterior();
      else if (d > 620) dropInterior();
    },
    update() {},
    stats: () => ({ interior: !!interior, interiorStats: interior?.stats?.() || null, dropOff3F: INCHEON_DROP_3F, bus9A: INCHEON_BUS_9A }),
    dispose() { dropInterior(); unregSurface?.(); root.removeFromParent(); root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); for (const o of owned) o.dispose?.(); },
  };
  return api;
}
