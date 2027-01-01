// [incheon-dep] 제1터미널 3층 보안구역 — 보안검색, 자동 출국심사, 면세구역, 탑승구 11–14, 탑승교, 계류장 비행기.
//   incheon.js 가 근처에 왔을 때만 불러오고 멀어지면 해제한다.
import * as THREE from 'three';
import { GeoBuf, hex3 } from './myeongdongGeo.js';
import { SignAtlas, instancedBoxes, canvasTexture, fitFont } from './incheonDetails.js';
import { INCHEON_T1, INCHEON_Y3 } from './incheonFlags.js';
import { DEP_GATES, DEP_LAYOUT as L } from './incheonPass.js';

const Y = INCHEON_Y3;
const C = hex3;

export function createIncheonAirside({ parent, mobile = false }) {
  const root = new THREE.Group(); root.name = 'incheon-airside';
  root.position.set(INCHEON_T1.x, 0, INCHEON_T1.z);
  parent.add(root);
  const owned = [];
  const b = new GeoBuf({ uv: false, color: true });
  const bright = new GeoBuf({ uv: false, color: true });
  const blockers = [];
  const signs = new SignAtlas({ cols: 4, rows: 12, cw: 512, ch: 160 });
  const big = new SignAtlas({ cols: 4, rows: 2, cw: 512, ch: 256 });
  const box = (x, y, z, sx, sy, sz, col, ry = 0) => b.box(x, Y + y, z, sx, sy, sz, ry, undefined, C(col));
  const light = (x, y, z, sx, sy, sz, col, ry = 0) => bright.box(x, Y + y, z, sx, sy, sz, ry, undefined, C(col));
  const block = (x0, x1, z0, z1) => blockers.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
  const solid = (x, y, z, sx, sy, sz, col) => { box(x, y, z, sx, sy, sz, col); block(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2); };
  const sign = (lines, w, h, x, y, z, o = {}) => signs.add(lines, w, h, x, Y + y, z, o);
  const floor = (x0, x1, z0, z1, col, h = 0.012) => b.quad([x0, Y + h, z1], [x1, Y + h, z1], [x1, Y + h, z0], [x0, Y + h, z0], undefined, C(col));
  const W = L.halfW;

  floor(-W, W, -73.8, L.securityZ + 0.1, '#e7e3d8');
  floor(-68, 68, -73.8, -47, '#d6e1eb', 0.014);
  for (let x = -W; x <= W; x += 4) floor(x, x + 0.05, -73.8, -4, '#c5c8c8', 0.02);
  for (let z = -72; z <= -4; z += 4) floor(-W, W, z, z + 0.05, '#c5c8c8', 0.02);

  // 바깥 경계: 보안구역 옆벽
  solid(-W - 0.4, 3.6, -39, 0.8, 7.2, 70, '#e4ebf2');
  solid(W + 0.4, 3.6, -39, 0.8, 7.2, 70, '#e4ebf2');

  // ---------- 보안검색 ----------
  floor(-16, 16, -16, -4, '#dfe9f1', 0.025);
  for (const sx of [-1, 1]) {
    // 보안검색 구역을 가두는 낮은 칸막이와 벽
    solid(sx < 0 ? -42 : 42, 3.2, -4.4, 52, 6.4, 0.6, '#e3eaf2');
    solid(sx * 16.4, 2.6, -13, 0.5, 5.2, 18, '#edf1f5');
  }
  const lane = L.walkX;
  const machines = [];
  for (const mx of [lane - 3.0, lane + 6.0, lane + 11.5]) {
    machines.push(mx);
    box(mx, 0.55, -10, 1.5, 1.1, 8.4, '#687585');                 // 벨트 받침
    box(mx, 1.13, -10, 1.25, 0.06, 8.2, '#242b35');               // 컨베이어
    for (const side of [-1, 1]) box(mx + side * 0.85, 1.75, -10, 0.25, 2.3, 3.4, '#e8edf2');
    box(mx, 2.95, -10, 1.95, 0.45, 3.4, '#2c6db5');
    box(mx, 1.95, -8.28, 1.45, 1.5, 0.04, '#343e4c');             // X-ray 입구 커튼
    for (let k = -3; k <= 3; k++) box(mx + k * 0.19, 1.92, -8.24, 0.16, 1.4, 0.03, k % 2 ? '#454f5d' : '#535e6d');
    box(mx, 1.15, -14.5, 1.9, 2.3, 0.3, '#dfe5eb');
    // 모니터
    box(mx - 1.25, 1.15, -13.8, 0.12, 2.3, 0.12, '#aab5c1');
    light(mx - 1.25, 2.35, -13.8, 1.0, 0.7, 0.08, '#1e5f9f');
    block(mx - 1.0, mx + 1.0, -14.6, -5.8);
  }
  // 본체 검색 게이트
  for (const dx of [lane, lane + 3.0, lane + 8.8, lane + 14.0]) {
    box(dx - 1.25, 1.35, L.detectorZ, 0.25, 2.7, 0.7, '#f4f6f8');
    box(dx + 1.25, 1.35, L.detectorZ, 0.25, 2.7, 0.7, '#f4f6f8');
    box(dx, 2.78, L.detectorZ, 2.75, 0.26, 0.75, '#f4f6f8');
    light(dx - 1.25, 1.7, L.detectorZ + 0.36, 0.1, 0.5, 0.02, '#55d98a');
    light(dx + 1.25, 1.7, L.detectorZ + 0.36, 0.1, 0.5, 0.02, '#55d98a');
    block(dx - 1.4, dx - 1.1, L.detectorZ - 0.35, L.detectorZ + 0.35);
    block(dx + 1.1, dx + 1.4, L.detectorZ - 0.35, L.detectorZ + 0.35);
  }
  // 탑승권 확인대
  solid(2.0, 0.65, -3.0, 0.8, 1.3, 0.8, '#1d559f');
  light(2.0, 1.33, -3.0, 0.6, 0.05, 0.5, '#8fe0ff');
  sign(['보안검색', 'SECURITY CHECK'], 7, 1.4, -9.5, 4.0, -10, { bg: '#0f7a4a' });
  for (const dx of [-12.8, -6.2]) box(dx, 2.7, -10.05, 0.15, 5.4, 0.15, '#e8edf2');

  // ---------- 출국심사 ----------
  const ez = L.emigrationZ;
  const egates = [lane - 4.5, lane, lane + 4.5, lane + 9];
  solid(-42, 3.2, ez, 52, 6.4, 0.5, '#e3eaf2');
  solid(42, 3.2, ez, 52, 6.4, 0.5, '#e3eaf2');
  // 가운데 16 m 안에서 자동심사 게이트 사이 채움
  const edges = [-16];
  for (const gx of egates) edges.push(gx - 1.15, gx + 1.15);
  edges.push(16);
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i], c = edges[i + 1];
    if (c > a) { box((a + c) / 2, 0.6, ez, c - a, 1.2, 0.5, '#d5dee8'); block(a, c, ez - 0.3, ez + 0.3); }
  }
  for (const gx of egates) {
    for (const side of [-1, 1]) {
      box(gx + side * 1.15, 1.25, ez, 0.45, 2.5, 2.8, '#f3f5f7');
      light(gx + side * 1.15, 2.15, ez + 1.41, 0.3, 0.3, 0.03, '#54dc93');
      light(gx + side * 1.15, 1.25, ez, 0.47, 0.08, 2.82, '#2f78c4');
      block(gx + side * 1.15 - 0.23, gx + side * 1.15 + 0.23, ez - 1.4, ez + 1.4);
    }
    floor(gx - 0.7, gx + 0.7, ez - 0.6, ez + 1.0, '#4b83c6', 0.03);
  }
  box(0, 4.5, ez, 32, 1.8, 0.6, '#173f86');
  box(-16.2, 2.7, ez, 0.5, 5.4, 0.6, '#f3f5f7'); box(16.2, 2.7, ez, 0.5, 5.4, 0.6, '#f3f5f7');
  sign(['출국심사 자동심사대', 'AUTOMATED IMMIGRATION'], 12, 1.65, 0, 4.5, ez + 0.32, { bg: '#173f86' });
  sign(['출국심사 후 일반구역으로 돌아갈 수 없습니다'], 10, 0.8, 0, 4.0, ez - 0.32, { bg: '#173f86', ry: Math.PI });

  const moveMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#202428' });
  owned.push(moveMat);
  const unit = new THREE.BoxGeometry(1, 1, 1); owned.push(unit);
  const dynamic = (sx, sy, sz, color) => {
    const m = moveMat.clone(); m.color.set(color); owned.push(m);
    const mesh = new THREE.Mesh(unit, m); mesh.scale.set(sx, sy, sz); root.add(mesh); return mesh;
  };
  const doors = egates.map((gx) => {
    const left = dynamic(0.9, 1.15, 0.08, '#4e91c9'), right = dynamic(0.9, 1.15, 0.08, '#4e91c9');
    left.position.set(gx - 0.45, Y + 0.75, ez); right.position.set(gx + 0.45, Y + 0.75, ez);
    return { gx, left, right };
  });
  const indicator = dynamic(0.36, 0.18, 0.08, '#e2574c');
  indicator.position.set(lane, Y + 2.5, L.detectorZ + 0.4);

  const bags = [];
  const bagColors = ['#e0a33c', '#d45d54', '#3678bd', '#4c9b78', '#8d6ab5'];
  machines.forEach((mx, i) => {
    for (let k = 0; k < 2; k++) {
      const tray = new THREE.Group();
      const t = dynamic(0.95, 0.1, 1.15, '#8e9aa8');
      const bag = dynamic(0.65, 0.42, 0.8, bagColors[(i + k * 2) % bagColors.length]);
      tray.add(t, bag); t.position.y = 0; bag.position.y = 0.26;
      root.add(tray); bags.push({ tray, mx, offset: k * 4 + i * 1.3 });
    }
  });

  // ---------- 면세구역 ----------
  const shops = [
    { name: ['면세 화장품', 'DUTY FREE · COSMETICS'], bg: '#8e3f65', col: '#f4d9e4', accent: '#c96d98' },
    { name: ['면세 기념품', 'DUTY FREE · SOUVENIRS'], bg: '#1c6b68', col: '#dcefe9', accent: '#3b9c91' },
    { name: ['면세 패션', 'DUTY FREE · FASHION'], bg: '#343b70', col: '#e4e1f2', accent: '#6d70b4' },
    { name: ['면세 식품', 'DUTY FREE · FOOD'], bg: '#9a5b22', col: '#f6e7c9', accent: '#d19a45' },
  ];
  const products = [];
  let si = 0;
  const shop = (cx, cz, facing) => {
    // facing: +1 남쪽(+z), 또는 'east'/'west'
    const sh = shops[si++ % shops.length];
    const depth = 5, width = 11;
    // 로컬 매장 좌표: u = 가로, v = 매장 앞 방향
    const ry = facing === 'south' ? 0 : facing === 'east' ? Math.PI / 2 : -Math.PI / 2;
    const co = Math.cos(ry), sn = Math.sin(ry);
    const P = (u, v) => [cx + u * co + v * sn, cz - u * sn + v * co];
    const B = (u, y, v, su, sy, sv, col, glow = false) => {
      const [x, z] = P(u, v);
      (glow ? light : box)(x, y, z, su, sy, sv, col, ry);
    };
    B(0, 2.7, -depth / 2, width, 5.4, 0.4, sh.col);
    for (const s of [-1, 1]) B(s * width / 2, 2.7, 0, 0.35, 5.4, depth, sh.col);
    B(0, 5.25, 0, width + 0.4, 0.5, depth + 0.2, '#faf8f2');
    B(0, 4.45, depth / 2, width, 1.35, 0.3, sh.bg);
    B(0, 0.035, 0, width, 0.04, depth, sh.col);
    B(0, 0.5, depth / 2 - 0.4, width - 1.2, 1.0, 0.8, '#ffffff');
    B(0, 1.03, depth / 2 - 0.4, width - 1, 0.08, 0.9, sh.accent);
    for (const y of [1.5, 2.45, 3.4]) {
      B(0, y, -depth / 2 + 0.55, width - 1, 0.1, 0.7, '#fffdf7');
      for (let k = 0; k < 10; k++) {
        const [x, z] = P(-4.5 + k, -depth / 2 + 0.55);
        const h = 0.35 + ((k + Math.round(y * 3)) % 3) * 0.12;
        products.push([x, Y + y + 0.05 + h / 2, z, 0.38, h, 0.32]);
      }
    }
    for (const s of [-1, 1]) {
      B(s * 2.5, 0.5, -0.2, 1.8, 1.0, 1.4, sh.accent);
      for (let k = -1; k <= 1; k++) {
        const [x, z] = P(s * 2.5 + k * 0.5, -0.2);
        products.push([x, Y + 1.2, z, 0.3, 0.4, 0.3]);
      }
    }
    const [ax, az] = P(facing === 'south' && cx > 0 ? -4.0 : 0, depth / 2 + 0.17);
    sign(sh.name, facing === 'south' && cx > 0 ? 7.4 : 9.6, 1.2, ax, 4.45, az, { bg: sh.bg, ry });
    const hw = facing === 'south' ? width / 2 : depth / 2;
    const hd = facing === 'south' ? depth / 2 : width / 2;
    block(cx - hw, cx + hw, cz - hd, cz + hd);
  };
  // 양옆 매장: 서쪽 매장은 동쪽을, 동쪽 매장은 서쪽을 본다
  shop(-11, -29, 'east');
  shop(10, -29, 'west');
  shop(-11, -44.3, 'south');
  shop(10, -44.3, 'south');
  shop(-31, -36.5, 'east');
  shop(29, -36.5, 'west');
  shop(-48, -26, 'south');
  shop(48, -26, 'south');

  // 바닥 안내선과 방향 표지
  floor(-2.0, -1.0, -52, -22, '#e8c64f', 0.028);
  floor(-48, 48, -52.3, -51.7, '#e8c64f', 0.028);
  for (const g of DEP_GATES) floor(g.x - 0.3, g.x + 0.3, -72, -52, '#e8c64f', 0.028);
  const floorSign = (lines, x, z, w = 6.4, h = 2.6, bg = '#12306e') => signs.add(lines, w, h, x, Y + 0.045, z, { floor: true, bg, accent: '#ffd23f' });
  floorSign(['면세구역 ↑', 'DUTY FREE'], -5.8, -25.5, 5.2, 2.2, '#0f7a4a');
  floorSign(['탑승구 11 · 12 · 13 · 14 ↑', 'GATES'], 2.6, -29, 7, 2.8);
  floorSign(['← 11 · 12     13 · 14 →', '탑승구 GATES'], 2.6, -37.5, 7, 2.8);
  floorSign(['탑승구 11 – 14 ↑', 'STARBASE, TX'], -0.7, -44.5, 5.2, 2.6);
  floorSign(['← 탑승구 11 · 12', 'GATES 11 · 12'], -33, -55.5, 7, 2.6);
  floorSign(['탑승구 13 · 14 →', 'GATES 13 · 14'], 33, -55.5, 7, 2.6);
  for (const z of [-34, -46]) {
    sign(z === -34 ? ['면세구역', 'DUTY FREE ZONE'] : ['탑승구 11 – 14', 'GATES 11 – 14'], 9, 1.8, -1, 6.3, z, { bg: z === -34 ? '#0f7a4a' : '#12306e', back: true });
    for (const dx of [-4.2, 4.2]) box(-1 + dx, 9, z - 0.03, 0.08, 3.6, 0.08, '#dfe5eb');
  }
  // 화분
  for (const [x, z] of [[-24, -45], [22, -45], [-60, -44], [60, -44]]) {
    solid(x, 0.35, z, 2.4, 0.7, 2.4, '#f2eee4');
    box(x, 1.0, z, 1.8, 0.8, 1.8, '#5f9c5c');
    box(x, 1.6, z, 1.1, 0.7, 1.1, '#72ad64');
  }

  // ---------- 탑승구 ----------
  const seatParts = [], backParts = [], legParts = [];
  for (const g of DEP_GATES) {
    const gx = g.x;
    for (const side of [-1, 1]) {
      for (let r = 0; r < (mobile ? 2 : 3); r++) {
        const z = -59 - r * 3.2;
        const cx = gx + side * 8.5;
        for (let k = 0; k < 8; k++) {
          const x = cx - 3.15 + k * 0.9;
          seatParts.push([x, Y + 0.48, z, 0.72, 0.14, 0.66]);
          backParts.push([x, Y + 0.82, z + 0.31, 0.72, 0.68, 0.12]);
        }
        for (const dx of [-3.0, 0, 3.0]) legParts.push([cx + dx, Y + 0.22, z, 0.1, 0.44, 0.52]);
        legParts.push([cx, Y + 0.35, z, 7.0, 0.08, 0.12]);
        block(cx - 3.6, cx + 3.6, z - 0.4, z + 0.42);
      }
    }
    // 탑승 데스크
    solid(gx - 3.6, 0.58, -70.5, 2.8, 1.16, 1.1, '#245b9a');
    box(gx - 3.6, 1.19, -70.5, 3.0, 0.08, 1.25, '#f7f5ee');
    light(gx - 3.6, 1.55, -70.7, 0.8, 0.55, 0.08, '#18345f');
    solid(gx + 2.5, 0.6, -70.8, 0.65, 1.2, 0.9, '#eef2f5');
    light(gx + 2.5, 1.23, -70.8, 0.45, 0.04, 0.55, '#63d995');

    // 탑승교 입구
    for (const side of [-1, 1]) {
      box(gx + side * 2.15, 1.75, -73.5, 0.4, 3.5, 0.8, '#f4f6f8');
      box(gx + side * 2.15, 1.65, -84.5, 0.18, 3.3, 21, '#e8edf1');
      // 탑승교 옆창
      light(gx + side * 2.04, 2.0, -84.5, 0.03, 1.25, 18, '#8fc7e8');
      for (let z = -75; z >= -95; z -= 3) box(gx + side * 2.0, 1.65, z, 0.08, 3.3, 0.16, '#f9fafb');
    }
    box(gx, 3.4, -73.5, 4.7, 0.4, 0.8, '#f4f6f8');
    box(gx, -0.15, -84.5, 4.4, 0.3, 22, '#778391');
    floor(gx - 2.1, gx + 2.1, -95.5, -73.2, '#6f7d8d', 0.015);
    box(gx, 3.4, -84.5, 4.5, 0.2, 21, '#f4f6f8');
    for (let z = -76; z >= -94; z -= 4) light(gx, 3.27, z, 1.0, 0.04, 1.8, '#fff8df');
    box(gx, 1.65, -95.6, 4.4, 3.3, 0.2, '#33445a');
    // 탑승교 지지대
    b.box(gx, (Y - 0.3) / 2, -87, 0.7, Y - 0.3, 0.7, 0, undefined, C('#b9c2ca'));

    // 탑승구 안내판
    big.add([g.gate, '탑승구 ' + g.gate + ' · STARBASE'], 5.2, 3.0, gx, Y + 5.25, -73.25, { bg: '#12306e', accent: '#ffd23f' });
    box(gx, 5.25, -73.4, 5.4, 3.2, 0.2, '#1b2230');
    sign(['탑승구 ' + g.gate, 'GATE ' + g.gate], 4.4, 1.4, gx, 5.7, -56, { bg: '#12306e', back: true });

    // FIDS 기둥
    for (const dx of [-2.4, 2.4]) {
      box(gx + 7.5 + dx, 1.7, -71.8, 0.16, 3.4, 0.16, '#dfe5eb');
    }
    box(gx + 7.5, 4.5, -71.9, 6.6, 3.5, 0.22, '#1b2230');
    block(gx + 4.2, gx + 10.8, -72.1, -71.6);
  }

  // ---------- 비행기 ----------
  const addGeo = (geo, matrix, col) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matrix);
    const pos = g.attributes.position, nor = g.attributes.normal;
    b.raw(Array.from(pos.array), Array.from({ length: pos.count }, (_, i) => i), Array.from(nor.array), null, C(col));
    g.dispose(); geo.dispose();
  };
  const M = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); return o.matrix.clone();
  };
  for (const g of DEP_GATES) {
    // 먼저 x축 방향으로 만든 뒤 회전한다
    const bStart = b.count, lStart = bright.count;
    const cx = g.x + 12, cz = -99.2, cy = 8.4;
    addGeo(new THREE.CylinderGeometry(3.1, 3.1, 25, 16), M(cx, cy, cz, 1, 1, 1, 0, 0, Math.PI / 2), '#f5f6f7');
    addGeo(new THREE.SphereGeometry(3.1, 16, 10), M(cx - 12.5, cy, cz, 1.55, 1, 1), '#f5f6f7');
    addGeo(new THREE.ConeGeometry(3.1, 11, 16), M(cx + 18, cy + 0.6, cz, 1, 1, 1, 0, 0, -Math.PI / 2), '#e9edf0');
    // 파란 띠(글자·로고 없음)
    b.box(cx, cy - 0.75, cz + 3.02, 25, 0.55, 0.16, 0, undefined, C('#1764b0'));
    b.box(cx, cy - 0.75, cz - 3.02, 25, 0.55, 0.16, 0, undefined, C('#1764b0'));
    b.box(cx, cy - 1.35, cz + 2.78, 25, 0.16, 0.12, 0, undefined, C('#e6bd45'));
    for (let k = 0; k < 24; k++) {
      const x = cx - 11.5 + k;
      bright.box(x, cy + 0.65, cz + 3.08, 0.48, 0.66, 0.08, 0, undefined, C('#203b5c'));
      bright.box(x, cy + 0.65, cz - 3.08, 0.48, 0.66, 0.08, 0, undefined, C('#203b5c'));
    }
    // 조종석 창
    bright.box(cx - 15.2, cy + 1.15, cz, 1.4, 0.85, 4.4, 0, undefined, C('#203b5c'));
    // 날개: 평면 사각형
    const wing = (side) => {
      const pts = [
        [cx - 5, cy - 1.2, cz + side * 2],
        [cx + 4, cy - 1.2, cz + side * 2],
        [cx + 11, cy - 0.1, cz + side * 18],
        [cx + 7, cy - 0.1, cz + side * 18],
      ];
      // 앞쪽(남) 날개는 터미널에 너무 가깝지 않게 줄인다
      if (side > 0) { pts[2][2] = cz + 15; pts[3][2] = cz + 15; }
      const a = pts[0], c = pts[2], d = pts[3], bb = pts[1];
      b.quad(a, bb, c, d, undefined, C('#d5dde4'));
      b.quad(d, c, bb, a, undefined, C('#b8c3ce'));
      const ex = cx + 1.5, ez2 = cz + side * 8.5;
      addGeo(new THREE.CylinderGeometry(1.25, 1.05, 4.4, 12), M(ex, cy - 2.5, ez2, 1, 1, 1, 0, 0, Math.PI / 2), '#e7ebef');
      addGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 12), M(ex - 2.25, cy - 2.5, ez2, 1, 1, 1, 0, 0, Math.PI / 2), '#394554');
    };
    wing(1); wing(-1);
    // 꼬리날개
    const tx = cx + 19;
    const tail = [[tx - 4, cy + 1.8, cz], [tx + 4, cy + 1.8, cz], [tx + 5, cy + 9.5, cz], [tx + 1, cy + 9.5, cz]];
    b.quad(tail[0], tail[1], tail[2], tail[3], undefined, C('#1764b0'));
    b.quad(tail[3], tail[2], tail[1], tail[0], undefined, C('#1764b0'));
    b.box(tx + 1, cy + 1.5, cz, 4.5, 0.3, 15, 0, undefined, C('#dce3e9'));
    for (const lx of [cx - 12, cx + 4]) {
      for (const dz of lx === cx - 12 ? [0] : [-2, 2]) {
        b.box(lx, 2.6, cz + dz, 0.35, 5.2, 0.35, 0, undefined, C('#7b8793'));
        addGeo(new THREE.CylinderGeometry(0.75, 0.75, 0.6, 10), M(lx, 0.78, cz + dz, 1, 1, 1, Math.PI / 2, 0, 0), '#2c3036');
      }
    }
    // 기수를 터미널 쪽으로 향한 배치: 창밖에서 기수·양쪽 날개·꼬리날개가 보인다
    const sc = 0.8;
    const ox = g.x - 2.3 - 3.1 * sc, oz = -93.5 - 9 * sc;
    for (const [buf, from] of [[b, bStart], [bright, lStart]]) {
      for (let i = from; i < buf.count; i++) {
        const k = i * 3, dx = buf.p[k] - cx, dz = buf.p[k + 2] - cz;
        buf.p[k] = ox + dz * sc;
        buf.p[k + 2] = oz - dx * sc;
        const nx = buf.n[k], nz = buf.n[k + 2];
        buf.n[k] = nz; buf.n[k + 2] = -nx;
      }
    }
    // 계류장 유도선
    b.quad([cx - 22, 0.07, -80], [cx - 21.7, 0.07, -80], [cx - 21.7, 0.07, -125], [cx - 22, 0.07, -125], undefined, C('#e5c64f'));
  }

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#303336', side: THREE.DoubleSide });
  const brightMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  owned.push(mat, brightMat);
  const mesh = new THREE.Mesh(b.build(), mat); mesh.name = 'incheon-airside-solid'; root.add(mesh);
  const glow = new THREE.Mesh(bright.build(), brightMat); glow.name = 'incheon-airside-bright'; root.add(glow);

  const colored = (list, color, name, emissive = '#222222') => {
    const m = new THREE.MeshLambertMaterial({ color, emissive }); owned.push(m);
    return instancedBoxes(root, list, m, name, owned);
  };
  const prods = colored(products, '#ffffff', 'incheon-dutyfree-products', '#333333');
  const palette = ['#e8b65c', '#d7788f', '#6aa8c8', '#8dbb82', '#b495d0', '#f0e6d2'].map((c) => new THREE.Color(c));
  for (let i = 0; i < products.length; i++) prods.setColorAt(i, palette[i % palette.length]);
  if (prods.instanceColor) prods.instanceColor.needsUpdate = true;
  colored(seatParts, '#2f6db5', 'incheon-gate-seats');
  colored(backParts, '#285f9f', 'incheon-gate-seat-backs');
  colored(legParts, '#aeb7c0', 'incheon-gate-seat-legs');
  signs.build(root, owned, 'incheon-airside-signs');
  big.build(root, owned, 'incheon-airside-gates');

  // 탑승구별 FIDS (탑승권과 카운트다운에 맞춰 갱신)
  const fids = DEP_GATES.map((g, i) => {
    const tex = canvasTexture(768, 400, () => {});
    const m = new THREE.MeshBasicMaterial({ map: tex });
    const geo = new THREE.PlaneGeometry(6.3, 3.25);
    const f = new THREE.Mesh(geo, m);
    f.position.set(g.x + 7.5, Y + 4.5, -71.77); root.add(f);
    owned.push(tex, m, geo);
    return { g, tex, last: '', i };
  });

  let openAmount = 0, openTarget = 0, time = 0;
  const api = {
    root, blockers,
    setGateInfo(pass, countdown = null) {
      for (const f of fids) {
        const mine = pass && !pass.used && pass.gate === f.g.gate;
        const status = mine ? (countdown != null ? '탑승까지 ' + Math.ceil(countdown) + '초' : '탑승 가능') : (pass && !pass.used ? '대기' : '탑승 안내');
        const key = [mine ? pass.boardingTime : '', mine ? pass.seat : '', status].join('|');
        if (key === f.last) continue;
        f.last = key;
        const c = f.tex.image.getContext('2d'), w = 768, h = 400;
        c.fillStyle = '#0b1530'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#163f8c'; c.fillRect(0, 0, w, 105);
        c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#ffffff';
        fitFont(c, 'GATE ' + f.g.gate, 68, 700); c.fillText('GATE ' + f.g.gate, 28, 54);
        c.textAlign = 'right'; c.font = 'bold 48px sans-serif'; c.fillText(f.g.flight, w - 28, 54);
        c.textAlign = 'left'; c.fillStyle = '#ffffff';
        fitFont(c, '스타베이스  Starbase, TX', 54, 710); c.fillText('스타베이스  Starbase, TX', 28, 165);
        c.fillStyle = '#b9d4f5'; c.font = 'bold 36px sans-serif';
        c.fillText(mine ? '탑승 ' + pass.boardingTime + '    좌석 ' + pass.seat : '인천 ICN  →  브라운즈빌 BRO', 28, 245);
        c.fillStyle = mine ? '#8ff0a4' : '#ffd23f'; c.font = 'bold 52px sans-serif'; c.fillText(status, 28, 335);
        f.tex.needsUpdate = true;
      }
    },
    openEmigration(open) { openTarget = open ? 1 : 0; },
    setDetector(ok) { indicator.material.color.set(ok ? '#45d77e' : '#e2574c'); },
    update(dt) {
      time += dt;
      openAmount += (openTarget - openAmount) * Math.min(1, dt * 7);
      for (const d of doors) {
        d.left.position.x = d.gx - 0.45 - openAmount * 0.75;
        d.right.position.x = d.gx + 0.45 + openAmount * 0.75;
        d.left.visible = d.right.visible = openAmount < 0.97;
      }
      for (const bag of bags) {
        const z = -6.6 - ((time * 1.25 + bag.offset) % 7.2);
        bag.tray.position.set(bag.mx, Y + 1.21, z);
      }
    },
    dispose() {
      root.removeFromParent();
      const set = new Set(owned);
      root.traverse((o) => {
        if (o.geometry) set.add(o.geometry);
        if (o.isInstancedMesh) o.dispose();
      });
      for (const o of set) o.dispose?.();
    },
  };
  api.setGateInfo(null);
  api.update(0);
  return api;
}
