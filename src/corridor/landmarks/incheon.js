// [incheon] 인천공항 제1터미널 대표 구간(가운데 약 360 m) 바깥 — 곡면 지붕 두 장, 유리 외벽, 3층 출발층 도로(버스 하차),
//   1층 도착층 도로(9A 승차장 자리), 주기장 쪽 계류장. 정자동 월드 안의 섬.
//   실내(incheonInterior.js)는 터미널 가까이 오면 불러 짓고 멀어지면 해제한다. 멀어지면 섬 전체를 숨기고 폰은 GPU 사본을 내린다(성수와 같은 방식).
//   ?incheon=0 이면 짓지 않는다. 실제 공항·항공사 로고는 쓰지 않는다.
import * as THREE from 'three';
import { GeoBuf, hex3 } from './myeongdongGeo.js';
import { syncLandmarkDormant } from './lazyLandmarks.js';
import { fitFont, instancedBoxes, skyGlassTexture } from './incheonDetails.js';
import { addIncheonRoads } from './incheonRoads.js';
import { incheonDepEnabled, readPass, DEP_GATES, DEP_LAYOUT } from './incheonPass.js';
import { incheonCabinEnabled, cabinAxis, CABIN, hideAircraftInsideCabin } from './incheonCabin.js';
import {
  INCHEON_T1, INCHEON_BOUNDS, INCHEON_Y1, INCHEON_Y3, INCHEON_DROP_3F, INCHEON_BUS_9A, INCHEON_SPAWN, incheonLocal,
} from './incheonFlags.js';

const C = (h) => hex3(h);
const HALF_L = 180;          // 대표 구간 길이 360 m
const ZF = 74;               // 육지 쪽(남) 외벽
const ZA = -74;              // 주기장 쪽(북) 외벽
const Y3 = INCHEON_Y3, Y1 = INCHEON_Y1;
const EAVE = 18.2, RISE = 16; // 처마 높이, 가운데 솟음
const ROOF_T = 1.5;               // 처마 띠 두께
const DECK = { z0: 74, z1: 106, x0: -200, x1: 200 }; // 3층 출발층 도로 상판
const DOORS = [-60, 0, 60];   // 3층 출입문 가운데
const DOOR_W = 9, DOOR_H = 5.2;
const distBox = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

/** 지붕 높이(로컬): 길이 방향 세 물결(정면에서 보이는 윤곽) + 폭 방향 활 모양 */
export function roofY(lx, lz) {
  const u = Math.max(-1, Math.min(1, lx / HALF_L)), v = Math.max(-1, Math.min(1, lz / ZF));
  const p = (u + 1) / 2;
  const wave = (0.5 - 0.5 * Math.cos(p * Math.PI * 10)) ** 0.7;
  const center = Math.exp(-((lx / 40) ** 4));
  return EAVE + Math.max(5.2 * wave, 8.0 * center) + RISE * Math.cos((v * Math.PI) / 2) ** 1.15;
}

function roofSheet(buf, soffit, z0, z1, col, thick = ROOF_T) {
  const nx = 120, nz = 16, T = INCHEON_T1;
  const P = (i, j, dy) => {
    const lx = -HALF_L - 4 + ((2 * HALF_L + 8) * i) / nx, lz = z0 + ((z1 - z0) * j) / nz;
    return [T.x + lx, roofY(lx, lz) + dy, T.z + lz];
  };
  const edge = C('#f8fafc'), under = C('#d2dee6');
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    buf.quad(P(i, j + 1, 0), P(i + 1, j + 1, 0), P(i + 1, j, 0), P(i, j, 0), undefined, col);
    soffit.quad(P(i, j, -thick), P(i + 1, j, -thick), P(i + 1, j + 1, -thick), P(i, j + 1, -thick), undefined, under);
  }
  for (let i = 0; i < nx; i++) {
    for (const j of [0, nz]) {
      buf.quad(P(i, j, 0), P(i + 1, j, 0), P(i + 1, j, -thick), P(i, j, -thick), undefined, edge);
    }
    if (z1 > 0) {
      const q = (k, dy) => { const v = P(k, nz, dy); v[2] += 0.04; return v; };
      buf.quad(q(i, -thick + 0.32), q(i + 1, -thick + 0.32), q(i + 1, -thick + 0.08), q(i, -thick + 0.08), undefined, C('#78a9c9'));
    }
  }
  for (const i of [0, nx]) for (let j = 0; j < nz; j++) {
    buf.quad(P(i, j, 0), P(i, j + 1, 0), P(i, j + 1, -thick), P(i, j, -thick), undefined, edge);
  }
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function facadeSignTexture() {
  return canvasTex(2048, 320, (g, w, h) => {
    g.fillStyle = '#0f3478'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 8);
    g.fillStyle = '#d7e8f7'; g.fillRect(0, h - 8, w, 8);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    const ko = '인천국제공항 제1여객터미널';
    fitFont(g, ko, 150, w - 120);
    g.fillText(ko, w / 2, 112);
    const en = 'Incheon International Airport Terminal 1';
    g.fillStyle = '#e8f3ff';
    fitFont(g, en, 86, w - 160, '600');
    g.fillText(en, w / 2, 238);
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
  const dep = incheonDepEnabled();
  const root = new THREE.Group(); root.name = 'incheon';
  scene.add(root);
  const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glassTex = skyGlassTexture();
  const glassMat = new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, opacity: 0.68, depthWrite: false, side: THREE.DoubleSide });
  const lowerGlassMat = new THREE.MeshBasicMaterial({ map: glassTex, color: '#d8e8f2', side: THREE.DoubleSide });
  const soffitMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const steelMat = new THREE.MeshLambertMaterial({ color: '#f2f5f8', emissive: '#5d646b' });
  const roofMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#26384a' });
  const owned = [solidMat, glassTex, glassMat, lowerGlassMat, roofMat, soffitMat, steelMat];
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
  s.box(T.x, Y3 / 2, wz(0), HALF_L * 2, Y3, (ZF - ZA), 0, undefined, C('#284e70'));
  // 3층 바닥 슬래브(실내)
  s.box(T.x, Y3 - 0.15, wz(0), HALF_L * 2 - 1, 0.3, ZF - ZA - 1, 0, undefined, C('#e9e4d8'), 16 | 32);

  // 3층 출발층 도로 상판 + 기둥
  s.box(T.x, Y3 - 0.45, wz((DECK.z0 + DECK.z1) / 2), DECK.x1 - DECK.x0, 0.9, DECK.z1 - DECK.z0, 0, undefined, C('#4a4d53'));
  for (let lx = DECK.x0 + 10; lx <= DECK.x1 - 10; lx += 20) for (const lz of [84, 102]) s.box(wx(lx), (Y3 - 0.9) / 2, wz(lz), 1.6, Y3 - 0.9, 1.6, 0, undefined, C('#bfc4ca'));
  // 상판 바깥 난간
  s.box(T.x, Y3 + 0.6, wz(DECK.z1 - 0.3), DECK.x1 - DECK.x0, 1.2, 0.3, 0, undefined, C('#e6e9ee'));
  for (const ex of [DECK.x0, DECK.x1]) s.box(wx(ex), Y3 + 0.6, wz((DECK.z0 + DECK.z1) / 2), 0.3, 1.2, DECK.z1 - DECK.z0, 0, undefined, C('#e6e9ee'));
  // 하차 자리 표시
  s.box(wx(INCHEON_DROP_3F.local[0]), Y3 + 0.025, wz(INCHEON_DROP_3F.local[1]), 22, 0.02, 3.4, 0, undefined, C('#3f78c8'), 16);
  // 1층 9A 기둥 표지 자리(작은 받침만 — 정류소는 공항버스 작업에서)
  s.box(wx(INCHEON_BUS_9A.local[0] - 12.5), Y1 + 0.1, wz(101), 0.6, 0.2, 0.6, 0, undefined, C('#e2b93b'));

  // 지붕 위 돛대 기둥(경사) — 육지 쪽 처마 앞
  for (const lx of [-160, -120, -80, -34, 34, 80, 120, 160]) {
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
  const sb = new GeoBuf({ uv: false, color: true });
  roofSheet(rb, sb, ZA - 6, 0, C('#a8c4d8'));
  roofSheet(rb, sb, 0, ZF + 8, C('#b4cddd'));
  const roof = new THREE.Mesh(rb.build(), roofMat); roof.name = 'incheon-roof'; root.add(roof);
  const soffit = new THREE.Mesh(sb.build(), soffitMat); soffit.name = 'incheon-soffit'; root.add(soffit);
  await tick('incheon-roof');

  // ---------- 유리 커튼월 ----------
  const gl = new GeoBuf({ uv: true, color: false });
  const low = new GeoBuf({ uv: true, color: false });
  const vertical = [], horizontal = [];
  const clearGlass = new GeoBuf({ uv: true, color: false });
  const curtain = (axis, fixed, a0, a1, outward) => {
    const P = (p, y, off = 0) => (axis === 'x' ? [wx(p), y, wz(fixed + outward * off)] : [wx(fixed + outward * off), y, wz(p)]);
    const top = (p) => (axis === 'x' ? roofY(p, fixed) : roofY(fixed, p)) - ROOF_T;
    const n = Math.round((a1 - a0) / 3);
    const put = (list, p, y, sw, sh, sd, off = 0.22) => {
      const q = P(p, y, off);
      list.push(axis === 'x' ? [q[0], q[1], q[2], sw, sh, sd] : [q[0], q[1], q[2], sd, sh, sw]);
    };
    for (let i = 0; i < n; i++) {
      const p0 = a0 + ((a1 - a0) * i) / n, p1 = a0 + ((a1 - a0) * (i + 1)) / n;
      const u0 = (p0 - a0) / 48, u1 = (p1 - a0) / 48;
      const view = dep && axis === 'x' && fixed === ZA && p0 >= -DEP_LAYOUT.halfW && p1 <= DEP_LAYOUT.halfW;
      const bridge = view && DEP_GATES.some((g) => p1 > g.x - 2.1 && p0 < g.x + 2.1);
      if (bridge) {
        clearGlass.quad(P(p0, Y3 + 3.6), P(p1, Y3 + 3.6), P(p1, top(p1)), P(p0, top(p0)), [u0, 0.45, u1, 1]);
      } else {
        (view ? clearGlass : gl).quad(P(p0, Y3), P(p1, Y3), P(p1, top(p1)), P(p0, top(p0)), [u0, 0.28, u1, 1]);
      }
      low.quad(P(p0, 0.15, 0.08), P(p1, 0.15, 0.08), P(p1, Y3 - 0.9, 0.08), P(p0, Y3 - 0.9, 0.08), [u0, 0, u1, 0.62]);
    }
    for (let i = 0; i <= n; i++) {
      const p = a0 + ((a1 - a0) * i) / n;
      const tp = top(p);
      const inDoor = axis === 'x' && fixed === ZF && DOORS.some((d) => Math.abs(p - d) < DOOR_W / 2 + 0.3);
      const atBridge = dep && axis === 'x' && fixed === ZA && DEP_GATES.some((g) => Math.abs(p - g.x) < 1.9);
      const y0 = inDoor ? Y3 + DOOR_H + 0.4 : atBridge ? Y3 + 3.6 : Y3;
      put(vertical, p, (y0 + tp) / 2, 0.16, tp - y0, 0.32);
      put(vertical, p, (Y3 - 0.9) / 2, 0.14, Y3 - 0.9, 0.3, 0.25);
      if (i % 4 === 0) {
        const b0 = inDoor ? Y3 + DOOR_H + 0.4 : 0;
        put(vertical, p, (b0 + tp) / 2, 0.65, tp - b0, 1.0, 0.45);
      }
      for (const y of [4.2, Y3 + 5.6, Y3 + 8.0, 19.5, 22.5, 25.5, 28.5, 31.5]) {
        const p1 = a0 + ((a1 - a0) * Math.min(n, i + 1)) / n;
        if (i === n || top(p) < y || top(p1) < y) continue;
        put(horizontal, (p + p1) / 2, y, p1 - p, 0.16, 0.32, 0.2);
      }
    }
    for (const y of [0.3, Y3 - 0.5]) put(horizontal, (a0 + a1) / 2, y, a1 - a0, 0.65, 0.7, 0.3);
  };
  curtain('x', ZF, -HALF_L, HALF_L, 1);
  curtain('x', ZA, -HALF_L, HALF_L, -1);
  curtain('z', -HALF_L, ZA, ZF, -1);
  curtain('z', HALF_L, ZA, ZF, 1);

  const glass = new THREE.Mesh(gl.build(), glassMat); glass.name = 'incheon-glass'; glass.renderOrder = 2; root.add(glass);
  const lowerGlass = new THREE.Mesh(low.build(), lowerGlassMat); lowerGlass.name = 'incheon-glass-lower'; root.add(lowerGlass);
  if (dep) {
    const clearMat = new THREE.MeshBasicMaterial({ color: '#cfe8f5', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    const clear = new THREE.Mesh(clearGlass.build(), clearMat); clear.name = 'incheon-airside-windows'; clear.renderOrder = 2; root.add(clear);
    owned.push(clearMat);
  }
  instancedBoxes(root, vertical, steelMat, 'incheon-mullions', owned);
  instancedBoxes(root, horizontal, steelMat, 'incheon-transoms', owned);
  addIncheonRoads(root, solidMat, owned);
  await tick('incheon-glass');

  // ---------- 출입문·간판 ----------
  const signs = new THREE.Group(); signs.name = 'incheon-signs'; root.add(signs);
  const addPlane = (tex, w, h, x, y, z, ry = 0) => {
    const geo = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.y = ry; signs.add(mesh);
    owned.push(geo, m, tex); return mesh;
  };
  // 출입문: 흰 문틀 + 문 번호
  const doors = new GeoBuf({ uv: false, color: true });
  DOORS.forEach((dx, i) => {
    for (const side of [-1, 1]) doors.box(wx(dx + side * DOOR_W / 2), Y3 + DOOR_H / 2, wz(ZF + 0.22), 0.4, DOOR_H, 0.5, 0, undefined, C('#f4f6f8'));
    doors.box(wx(dx), Y3 + DOOR_H + 0.2, wz(ZF + 0.22), DOOR_W + 1.2, 0.4, 0.5, 0, undefined, C('#f4f6f8'));
    addPlane(doorSignTexture(i + 2), 1.8, 1.8, wx(dx + DOOR_W / 2 + 1.4), Y3 + DOOR_H - 1.1, wz(ZF + 0.9));
  });
  const doorMesh = new THREE.Mesh(doors.build(), solidMat); doorMesh.name = 'incheon-doors'; root.add(doorMesh);
  // 정면 간판 한 장: 기본 평면(+z)이 남쪽 바깥을 본다
  const mainSign = addPlane(facadeSignTexture(), 44, 6.875, T.x, Y3 + 5.65 + 6.875 / 2, wz(ZF + 1.35));
  mainSign.material.side = THREE.FrontSide;
  mainSign.renderOrder = 3;
  // 도로 안내: 3층 하차, 1층 9A
  const dropSign = roadSignTexture(['3층 출발', '버스 하차']);
  addPlane(dropSign, 5, 2.5, wx(-76), Y3 + 3.2, wz(104.2));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6), solidMat); pole.position.set(wx(-76), Y3 + 1.6, wz(104.1)); root.add(pole); owned.push(pole.geometry);
  const bay = roadSignTexture(['9A', '공항버스 승차장'], '#b8860b');
  addPlane(bay, 5, 2.5, wx(INCHEON_BUS_9A.local[0]), Y1 + 3.0, wz(101));
  const pole2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.0, 6), solidMat); pole2.position.set(wx(INCHEON_BUS_9A.local[0]), Y1 + 1.5, wz(100.8)); root.add(pole2); owned.push(pole2.geometry);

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
  for (const lx of [-160, -120, -80, -34, 34, 80, 120, 160]) blockers.push({ x0: lx - 0.6, x1: lx + 0.6, z0: 79.4, z1: 80.6 }); // 돛대 기둥 받침
  let interior = null, interiorLoading = null, interiorBlockers = [];
  let airside = null, airsideLoading = null, airsideRetry = 0;
  const cleared = () => { const p = readPass(); return !!p && !p.used && p.stage === 'airside'; };
  function ensureAirside() {
    if (!dep || airside || airsideLoading || !interior || performance.now() < airsideRetry) return airsideLoading;
    const owner = interior;
    airsideLoading = import('./incheonAirside.js').then((m) => {
      airsideLoading = null;
      if (interior !== owner) return null;
      airside = m.createIncheonAirside({ parent: root, mobile });
      if (cabin && !cabin.restoreShell) cabin.restoreShell = hideAircraftInsideCabin(airside.root, DEP_GATES.find((g) => g.gate === cabinGate));
      return airside;
    }, (e) => {
      airsideLoading = null; airsideRetry = performance.now() + 5000;
      console.warn('[incheon] airside', e); return null;
    });
    return airsideLoading;
  }
  function dropAirside() {
    if (!airside) return;
    cabin?.restoreShell?.();
    if (cabin) cabin.restoreShell = null;
    airside.dispose(); airside = null;
  }
  const cabinOn = dep && incheonCabinEnabled();
  let cabin = null, cabinLoading = null, cabinRetry = 0, cabinGate = '';
  function ensureCabin(gate, seat) {
    if (!cabinOn || cabin || cabinLoading || performance.now() < cabinRetry) return cabinLoading;
    cabinLoading = import('./incheonCabin.js').then((m) => {
      cabinLoading = null;
      if (!interior) return null;
      cabin = m.createIncheonCabin({ parent: root, gate, seat });
      cabinGate = gate.gate;
      cabin.restoreShell = hideAircraftInsideCabin(airside?.root, gate);
      return cabin;
    }, (e) => {
      cabinLoading = null; cabinRetry = performance.now() + 5000;
      console.warn('[incheon] cabin', e); return null;
    });
    return cabinLoading;
  }
  function dropCabin() {
    if (!cabin) return;
    cabin.restoreShell?.();
    cabin.dispose(); cabin = null; cabinGate = '';
  }
  function tickAirside(dt, lx, lz, y) {
    if (!dep) return;
    const near = y > Y3 - 3 && Math.abs(lx) < 230;
    // 출국장 안쪽(보안검색에서 55 m 이내)으로 오면 불러오고, 멀어지면 해제
    const d = Math.hypot(Math.max(0, Math.abs(lx) - DEP_LAYOUT.halfW), Math.max(0, lz - DEP_LAYOUT.securityZ, -74 - lz));
    if (near && d < 55) void ensureAirside();
    else if (y < Y3 - 3 || d > 120) dropAirside();
    airside?.update(dt);
    if (!cabinOn) return;
    const pass = readPass();
    const gate = pass && !pass.used ? DEP_GATES.find((g) => g.gate === pass.gate) : null;
    const nearBridge = !!gate && y > Y3 - 3 && lz < -62 && lz > -122 && Math.abs(lx - gate.x) < 16;
    if (nearBridge) void ensureCabin(gate, pass.seat);
    else if (!nearBridge && (y < Y3 - 3 || lz > -48 || !gate || (gate && Math.abs(lx - gate.x) > 36))) dropCabin();
    cabin?.update(dt, false);
  }

  const localHit = (list, lx, lz, r) => list.some((b) => lx > b.x0 - r && lx < b.x1 + r && lz > b.z0 - r && lz < b.z1 + r);

  function surfaceY(x, z, refY = Y1) {
    if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return null;
    const [lx, lz] = incheonLocal(x, z);
    const onDeck = lx >= DECK.x0 && lx <= DECK.x1 && lz >= DECK.z0 && lz <= DECK.z1;
    const inHall = lx >= -HALF_L && lx <= HALF_L && lz >= ZA && lz <= ZF;
    if ((onDeck || inHall) && refY > Y3 - 3) return Y3;
    if (cabinOn && refY > Y3 - 3 && lz < ZA + 0.6 && lz > CABIN.rearZ - 1) {
      for (const g of DEP_GATES) {
        const ax = cabinAxis(g.x);
        if (Math.abs(lx - g.x) < 2.4 && lz > -96.2) return Y3; // 탑승교
        if (lx > ax + CABIN.halfW - 0.3 && lx < g.x + 0.6 && Math.abs(lz - CABIN.doorZ) < 1.4) return Y3; // 출입문
        if (Math.abs(lx - ax) < CABIN.halfW + 0.3 && lz < CABIN.frontZ + 0.4) return Y3; // 기내
      }
    }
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
    dropCabin();
    dropAirside();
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
      if (dep && on3 && Math.abs(lx) <= HALF_L && lz < DEP_LAYOUT.securityZ + 0.6 + (r || 0) && lz > -73.8) {
        r = r || 0;
        // 보안검색 입구와 출국심사는 안내된 절차로만 지난다
        if (!cleared()) {
          if (lz < DEP_LAYOUT.securityZ + 0.4 + r) return true;
        } else {
          if (!airside) return true;
          if (lz > DEP_LAYOUT.emigrationZ - 1.6 - r && lz < DEP_LAYOUT.emigrationZ + 0.2) return true;
          if (localHit(airside.blockers, lx, lz, r)) return true;
        }
      }
      for (const b of blockers) {
        if (!on3 && railSet.has(b)) continue;
        if (lx > b.x0 - r && lx < b.x1 + r && lz > b.z0 - r && lz < b.z1 + r) return true;
      }
      if (interior && on3 && localHit(interiorBlockers, lx, lz, r)) return true;
      if (cabin && on3 && localHit(cabin.blockers, lx, lz, r || 0)) return true;
      return false;
    },
    get interior() { return interior; },
    get airside() { return airside; },
    loadAirside: () => ensureAirside(),
    get cabin() { return cabin; },
    clampCabinCamera(camPos, playerPos) {
      if (!cabin || !camPos || !playerPos) return;
      const [lx, lz] = incheonLocal(playerPos.x, playerPos.z);
      if (lz > -74 || lz < CABIN.rearZ - 2 || playerPos.y < Y3 - 2) return;
      const g = DEP_GATES.find((o) => o.gate === cabinGate) || DEP_GATES[0];
      const ax = cabinAxis(g.x);
      const cx = camPos.x - T.x, cz = camPos.z - T.z;
      const inBridge = Math.abs(cx - g.x) < 2.6 && cz > -96.2 && cz < -73.2;
      const inDoor = cx > ax && cx < g.x + 0.8 && Math.abs(cz - CABIN.doorZ) < 1.6;
      const inCab = Math.abs(cx - ax) < CABIN.halfW + 0.4 && cz < CABIN.frontZ + 0.6 && cz > CABIN.rearZ - 0.4;
      if (!inBridge && !inDoor && !inCab && !(lz < -73.5)) return;
      if (inCab || (!inBridge && !inDoor)) {
        camPos.x = T.x + Math.max(ax - CABIN.halfW + 0.25, Math.min(ax + CABIN.halfW - 0.25, cx));
        camPos.z = T.z + Math.max(CABIN.rearZ + 0.3, Math.min(CABIN.frontZ - 0.3, cz));
      } else if (inBridge) {
        camPos.x = T.x + Math.max(g.x - 1.7, Math.min(g.x + 1.7, cx));
      }
      camPos.y = Math.max(Y3 + 0.9, Math.min(Y3 + 1.85, camPos.y));
    },
    // [incheon-cabin] 앉으면 창가 좌석에서 창밖을 크게 보는 1인칭에 가까운 시점. 내 아바타는 숨긴다
    seatCamera(camera, player) {
      const on = !!player?.userData?.cabinSit && !!cabin && !!cabin.seat;
      if (player) {
        if (on && player.visible) { player.visible = false; player.userData.cabinHidden = true; }
        else if (!on && player.userData.cabinHidden) { player.visible = true; player.userData.cabinHidden = false; }
      }
      if (!on) return false;
      const seat = cabin.seat;
      const side = seat.letter === 'C' || seat.letter === 'D' ? 1 : -1;
      const g = DEP_GATES.find((o) => o.gate === cabinGate) || DEP_GATES[0];
      const ax = cabinAxis(g.x);
      player.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2;
      // 좌석 눈높이, 창 쪽으로 조금 나가서 창과 그 옆 창들이 크게 보이게
      camera.position.set(T.x + seat.x + side * 0.05, Y3 + 1.28, T.z + seat.z + 0.12);
      camera.lookAt(T.x + ax + side * (CABIN.halfW + 0.6), Y3 + 1.02, T.z + seat.z - 0.55);
      return true;
    },
    loadCabin: () => {
      const pass = readPass();
      const gate = pass ? DEP_GATES.find((g) => g.gate === pass.gate) : null;
      return gate ? ensureCabin(gate, pass.seat) : null;
    },
    tickPlayer(dt, player) {
      lastP = player?.position || null; if (!lastP) return;
      if (!syncLandmarkDormant(root, distBox(B, lastP.x, lastP.z))) { dropCabin(); dropAirside(); if (interior && distBox(B, lastP.x, lastP.z) > 3200) dropInterior(); return; }
      const d = Math.hypot(lastP.x - T.x, lastP.z - T.z);
      if (d < 420) void ensureInterior();
      else if (d > 620) dropInterior();
      tickAirside(dt, lastP.x - T.x, lastP.z - T.z, lastP.y);
    },
    update() {},
    stats: () => ({ interior: !!interior, airside: !!airside, interiorStats: interior?.stats?.() || null, dropOff3F: INCHEON_DROP_3F, bus9A: INCHEON_BUS_9A }),
    dispose() { dropInterior(); unregSurface?.(); root.removeFromParent(); root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); for (const o of owned) o.dispose?.(); },
  };
  return api;
}
