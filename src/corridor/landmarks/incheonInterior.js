// [incheon] 인천공항 제1터미널 3층 출발층 실내 — 체크인 카운터 섬, 출발 안내판(FIDS), 대기 의자, 보안검색 입구까지.
//   incheon.js 가 터미널 가까이(420 m) 오면 import() 로 불러 짓고, 멀어지면(620 m) 해제한다.
//   체크인 카운터·의자·검색대는 InstancedMesh. 안내판 글자는 캔버스 텍스처, 항공편은 가상 항공사만(실제 항공사 이름·로고 없음).
import * as THREE from 'three';
import { GeoBuf, hex3 } from './myeongdongGeo.js';
import { SignAtlas, instancedBoxes } from "./incheonDetails.js";
import { roofY } from "./incheon.js";
import { INCHEON_T1, INCHEON_Y3 } from './incheonFlags.js';
import { incheonDepEnabled, DEP_LAYOUT } from './incheonPass.js';

export const HALL = { x0: -176, x1: 176, zFront: 70.5, zSec: -4 }; // 실내 범위(로컬): 앞 유리벽 안쪽 ~ 보안검색 벽
const Y = INCHEON_Y3;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** 출발 안내판(FIDS) 그림 — 가상 항공편만 */
export function fidsTexture() {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#0b1530'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#16306b'; g.fillRect(0, 0, w, 84);
    g.fillStyle = '#ffd23f'; g.fillRect(0, 84, w, 6);
    g.fillStyle = '#ffffff'; g.font = 'bold 46px sans-serif'; g.textBaseline = 'middle';
    g.fillText('출발  ·  DEPARTURES', 28, 44);
    g.fillStyle = '#9fd3ff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'right'; g.fillText('제1터미널 T1', w - 28, 44);
    const cols = [['시간', 28], ['편명', 170], ['항공사', 330], ['도착지', 560], ['체크인', 820], ['현황', 930]];
    g.textAlign = 'left'; g.font = 'bold 28px sans-serif'; g.fillStyle = '#8fb4e8';
    for (const [t, x] of cols) g.fillText(t, x, 122);
    const rows = [
      ['08:10', 'BW001', '범에어', '스타베이스', 'A–B', '탑승중', '#5dff9a'],
      ['08:35', 'BW207', '범에어', '스타베이스', 'C', '수속중', '#ffd23f'],
      ['09:00', 'BP118', '범핀항공', '스타베이스', 'D–E', '예정', '#cfe3ff'],
      ['09:25', 'BW042', '범에어', '스타베이스', 'F', '예정', '#cfe3ff'],
      ['09:50', 'BM330', '미니미항공', '스타베이스', 'G–H', '지연', '#ff8a6b'],
      ['10:15', 'BW515', '범에어', '스타베이스', 'J', '예정', '#cfe3ff'],
      ['10:40', 'BP260', '범핀항공', '스타베이스', 'K–L', '예정', '#cfe3ff'],
    ];
    rows.forEach((r, i) => {
      const y = 164 + i * 49;
      if (i % 2) { g.fillStyle = '#101d40'; g.fillRect(12, y - 24, w - 24, 48); }
      g.font = 'bold 30px sans-serif';
      for (let k = 0; k < 5; k++) { g.fillStyle = k === 3 ? '#ffffff' : '#e6eeff'; g.fillText(r[k], cols[k][1], y); }
      g.fillStyle = r[6]; rr(g, 916, y - 20, 92, 40, 10); g.fill();
      g.fillStyle = '#0b1530'; g.font = 'bold 24px sans-serif'; g.fillText(r[5], 928, y + 1);
    });
  });
}

function securitySignTexture() {
  return canvasTex(1024, 192, (g, w, h) => {
    g.fillStyle = '#0f7a4a'; rr(g, 0, 0, w, h, 24); g.fill();
    g.fillStyle = '#ffffff'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('보안검색  Security Check', w / 2, h / 2 - 22);
    g.font = 'bold 40px sans-serif'; g.fillStyle = '#d8ffe9'; g.fillText('탑승권을 준비해 주세요', w / 2, h / 2 + 52);
  });
}

export function createIncheonInterior({ parent, mobile = false }) {
  const root = new THREE.Group(); root.name = 'incheon-interior';
  root.position.set(INCHEON_T1.x, 0, INCHEON_T1.z);
  parent.add(root);
  const owned = [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#292b2e' }); owned.push(mat);
  const white = new THREE.MeshLambertMaterial({ color: '#f4f6f8', emissive: '#777b80' }); owned.push(white);
  const b = new GeoBuf({ uv: false, color: true });
  const C = (h) => hex3(h);
  const secZ = HALL.zSec;
  const dep = incheonDepEnabled();

  // 반짝이는 석재 바닥: 타일 + 천장 조명이 비친 긴 반사 무늬
  const floorTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#d5d8d7'; g.fillRect(0, 0, w, h);
    const n = 4, sz = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const gr = g.createLinearGradient(i * sz, j * sz, (i + 1) * sz, (j + 1) * sz);
      gr.addColorStop(0, (i + j) % 2 ? '#e9e7e0' : '#f1efe9');
      gr.addColorStop(0.5, '#dcdedb');
      gr.addColorStop(1, '#eceae3');
      g.fillStyle = gr; g.fillRect(i * sz, j * sz, sz, sz);
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(i * sz + 20, j * sz + sz - 30);
      g.bezierCurveTo(i * sz + 80, j * sz + 110, i * sz + 150, j * sz + 150, i * sz + sz - 15, j * sz + 25); g.stroke();
      g.strokeStyle = '#9fa6aa'; g.lineWidth = 4; g.strokeRect(i * sz, j * sz, sz, sz);
    }
    const sheen = g.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.35, 'rgba(255,255,255,0.32)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.75, 'rgba(190,220,240,0.25)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen; g.fillRect(0, 0, w, h);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  const floorMat = new THREE.MeshPhongMaterial({ map: floorTex, emissive: '#3d4144', specular: '#ffffff', shininess: 90 });
  const fb = new GeoBuf({ uv: true, color: false });
  const fw = HALL.x1 - HALL.x0, fd = 73.8 - (secZ - 0.5);
  fb.quad([HALL.x0, Y + 0.012, 73.8], [HALL.x1, Y + 0.012, 73.8], [HALL.x1, Y + 0.012, secZ - 0.5], [HALL.x0, Y + 0.012, secZ - 0.5], [0, 0, fw / 8, fd / 8]);
  // 저렴한 정적 환경 반사: 천장 조명과 푸른 유리를 그린 큐브맵
  const envFaces = Array.from({ length: 6 }, (_, i) => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, i === 3 ? '#777d80' : '#eef4f7');
    gr.addColorStop(0.5, i === 3 ? '#888c8c' : '#a9c9df');
    gr.addColorStop(1, '#8c9294');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    if (i !== 3) {
      g.fillStyle = '#ffffff';
      for (let k = 8; k < 128; k += 24) g.fillRect(k, 12, 8, 70);
    }
    return c;
  });
  const env = new THREE.CubeTexture(envFaces);
  env.colorSpace = THREE.SRGBColorSpace; env.needsUpdate = true;
  floorMat.envMap = env; floorMat.combine = THREE.MixOperation; floorMat.reflectivity = 0.22;
  owned.push(env);
  const floor = new THREE.Mesh(fb.build(), floorMat); floor.name = 'incheon-interior-floor'; floor.receiveShadow = true; root.add(floor);
  owned.push(floorTex, floorMat);

  // 바닥 동선 띠
  b.box(0, Y + 0.02, 52, 344, 0.012, 0.35, 0, undefined, C('#6f9fc5'), 16);
  b.box(0, Y + 0.02, 55, 344, 0.012, 0.18, 0, undefined, C('#6f9fc5'), 16);

  // 보안검색 벽(뒤쪽): 가운데 입구만 열림
  const wallH = 7.2;
  b.box((-176 - 16) / 2, Y + wallH / 2, secZ, 176 - 16, wallH, 1.2, 0, undefined, C('#e3eaf2'));
  b.box((176 + 16) / 2, Y + wallH / 2, secZ, 176 - 16, wallH, 1.2, 0, undefined, C('#e3eaf2'));
  b.box(0, Y + wallH - 1.0, secZ, 32, 2.0, 1.2, 0, undefined, C('#e3eaf2'));
  for (const sx of [-1, 1]) b.box(sx * 96, Y + 1.2, secZ + 0.63, 160, 2.4, 0.08, 0, undefined, C('#5d91bb'));
  // 검색대 너머 통로 — 출국 흐름을 끈 경우에만 기존 막힌 통로를 둔다
  if (!dep) {
    b.box(0, Y - 0.04, secZ - 9, 34, 0.06, 17, 0, undefined, C('#dfe6ee'), 16);
    b.box(-17, Y + 3, secZ - 9, 0.6, 6, 17, 0, undefined, C('#c5cfdb'));
    b.box(17, Y + 3, secZ - 9, 0.6, 6, 17, 0, undefined, C('#c5cfdb'));
  }

  // 체크인 섬 A–M: 남북으로 긴 섬, 앞쪽에 글자 기둥
  const letters = 'ABCDEFGHIJKLM';
  const islands = [];
  for (let i = 0; i < letters.length; i++) islands.push(-156 + i * 26);

  const desks = [], tops = [], monitors = [], belts = [], posts = [], pillars = [];
  const atlas = new SignAtlas({ cols: 4, rows: 4, cw: 256, ch: 256 });
  islands.forEach((ix, i) => {
    // 가운데 설비대
    b.box(ix, Y + 1.25, 31, 1.6, 2.5, 23, 0, undefined, C('#f5f5f0'));
    b.box(ix, Y + 3.65, 31, 9.8, 0.35, 23.4, 0, undefined, C('#f8fafb'));   // 카운터 위 캐노피
    b.box(ix, Y + 3.48, 42.75, 9.8, 0.5, 0.15, 0, undefined, C('#245b9a'));
    for (const side of [-1, 1]) {
      b.box(ix + side * 4.85, Y + 3.48, 31, 0.12, 0.4, 23.4, 0, undefined, C('#245b9a'));
      for (let k = 0; k < 6; k++) {
        const z = 21 + k * 3.7;
        desks.push([ix + side * 3.1, Y + 0.55, z, 1.3, 1.1, 2.5]);
        tops.push([ix + side * 3.1, Y + 1.14, z, 1.6, 0.1, 2.7]);
        monitors.push([ix + side * 2.9, Y + 1.48, z, 0.12, 0.52, 0.7]);
        belts.push([ix + side * 3.2, Y + 0.38, z + 1.75, 1.6, 0.76, 0.9]);
      }
    }
    // 앞쪽 카운터
    desks.push([ix, Y + 0.55, 43.7, 5.4, 1.1, 1.2]);
    tops.push([ix, Y + 1.14, 43.7, 5.7, 0.1, 1.5]);

    // 글자 기둥: 카운터 앞
    const pz = 45.2;
    const ceiling = roofY(ix, pz) - 1.55;
    pillars.push([ix, (Y + ceiling) / 2, pz, 1.15, ceiling - Y, 1.15]);
    const letter = [letters[i], '체크인'];
    const colors = ['#15529e', '#12658f', '#1b4f91'][i % 3];
    const so = { bg: colors, fg: '#ffffff', accent: '#ffd23f' };
    // 네 면을 표지 상자의 바깥면에 붙여 서로 겹치지 않게 한다
    b.box(ix, Y + 5.5, pz, 3.2, 3.2, 3.2, 0, undefined, C(colors));
    atlas.add(letter, 3.2, 3.2, ix, Y + 5.5, pz + 1.62, so);
    atlas.add(letter, 3.2, 3.2, ix, Y + 5.5, pz - 1.62, { ...so, ry: Math.PI });
    atlas.add(letter, 3.2, 3.2, ix + 1.62, Y + 5.5, pz, { ...so, ry: Math.PI / 2 });
    atlas.add(letter, 3.2, 3.2, ix - 1.62, Y + 5.5, pz, { ...so, ry: -Math.PI / 2 });
    for (let k = -2; k <= 2; k++) posts.push([ix + k * 2.4, Y + 0.5, 49.2, 0.12, 1.0, 0.12]);
  });
  atlas.build(root, owned, 'incheon-checkin-letters');

  const solid = new THREE.Mesh(b.build(), mat); solid.name = 'incheon-interior-solid'; solid.receiveShadow = true; root.add(solid);

  const instances = (list, color, name, basic = false) => {
    const m = basic ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.18) });
    owned.push(m);
    return instancedBoxes(root, list, m, name, owned);
  };
  instances(desks, '#2f70b5', 'incheon-checkin-desks');
  instances(tops, '#f4f1e8', 'incheon-checkin-tops');
  instances(monitors, '#26364a', 'incheon-checkin-monitors');
  instances(belts, '#505965', 'incheon-baggage-belts');
  instances(posts, '#aab6c3', 'incheon-queue-posts');
  instancedBoxes(root, pillars, white, 'incheon-checkin-pillars', owned);

  // 대기 의자: 좌판 + 등받이
  const seats = [], backs = [];
  const rows = mobile ? 2 : 3;
  for (let gI = 0; gI < 7; gI++) {
    const gx = -150 + gI * 50 + 25;
    for (let r = 0; r < rows; r++) for (let k = 0; k < 8; k++) {
      seats.push([gx - 2.8 + k * 0.8, Y + 0.45, 8 + r * 2.2, 0.62, 0.14, 0.62]);
      backs.push([gx - 2.8 + k * 0.8, Y + 0.72, 7.74 + r * 2.2, 0.62, 0.6, 0.1]);
    }
  }
  instances(seats, '#3f6fb5', 'incheon-seats');
  instances(backs, '#35649f', 'incheon-seat-backs');

  // 보안검색대(인스턴스)
  const scans = (dep ? [] : [-12, -6, 0, 6, 12]).map((x) => [x, Y + 0.8, secZ - 5, 1.6, 1.6, 5.2]);
  if (scans.length) instances(scans, '#b9c3cf', 'incheon-scanners');

  // 밝은 천장: 곡면을 따라가는 흰 보 + 조명 + 바닥의 조명 반사
  const beams = new GeoBuf({ uv: false, color: true });
  for (let x = -168; x <= 168; x += 24) {
    for (let z = -72; z < 80; z += 8) {
      const z1 = z + 8;
      const y0 = roofY(x, z) - 1.65, y1 = roofY(x, z1) - 1.65;
      beams.quad([x - 0.35, y0, z], [x + 0.35, y0, z], [x + 0.35, y1, z1], [x - 0.35, y1, z1], undefined, C('#8fa9bd'));
      for (const side of [-1, 1]) {
        const xx = x + side * 0.35;
        beams.quad([xx, y0 - 0.65, z], [xx, y1 - 0.65, z1], [xx, y1, z1], [xx, y0, z], undefined, C('#8fa9bd'));
      }
    }
  }
  for (const z of [-52, -28, -4, 18, 38, 58, 74]) {
    for (let x = -180; x < 180; x += 6) {
      const x1 = x + 6;
      beams.quad([x, roofY(x, z) - 1.7, z - 0.3], [x1, roofY(x1, z) - 1.7, z - 0.3], [x1, roofY(x1, z) - 1.7, z + 0.3], [x, roofY(x, z) - 1.7, z + 0.3], undefined, C('#9fb4c4'));
    }
  }
  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); owned.push(beamMat);
  const beamMesh = new THREE.Mesh(beams.build(), beamMat); beamMesh.name = 'incheon-ceiling-beams'; root.add(beamMesh);

  const lights = [], hangers = [], housings = [];
  const refl = new GeoBuf({ uv: true, color: false });
  for (let x = -156; x <= 156; x += mobile ? 24 : 12) {
    for (let z = -60; z <= 70; z += 13) {
      const cy = roofY(x, z) - 3.0;
      lights.push([x, cy, z, 1.25, 0.22, 6.4]);
      housings.push([x, cy + 0.16, z, 1.65, 0.2, 6.8]);
      hangers.push([x, cy + 0.75, z, 0.08, 1.5, 0.08]);
      if (z >= 0) {
        // 광택 바닥에 비치는 조명
        refl.quad([x - 2.2, Y + 0.035, z + 6], [x + 2.2, Y + 0.035, z + 6], [x + 2.2, Y + 0.035, z - 6], [x - 2.2, Y + 0.035, z - 6]);
      }
    }
  }
  instances(lights, '#fffdf2', 'incheon-ceiling-lights', true);
  instances(housings, '#75899a', 'incheon-light-housings', true);
  instancedBoxes(root, hangers, white, 'incheon-light-hangers', owned);
  const reflTex = canvasTex(64, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); g.scale(w / 2, h / 2);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, 'rgba(255,255,255,0.65)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.25)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
  });
  const reflMat = new THREE.MeshBasicMaterial({ map: reflTex, transparent: true, depthWrite: false, opacity: 1, side: THREE.DoubleSide });
  const reflections = new THREE.Mesh(refl.build(), reflMat); reflections.name = 'incheon-floor-reflections'; reflections.renderOrder = 1; root.add(reflections);
  owned.push(reflTex, reflMat);

  const blueRefl = new GeoBuf({ uv: true, color: false });
  for (const ix of islands) {
    for (const side of [-1, 1]) {
      const x0 = ix + side * 4.1, x1 = ix + side * 7.2;
      const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      blueRefl.quad([lo, Y + 0.04, 45], [hi, Y + 0.04, 45], [hi, Y + 0.04, 19.5], [lo, Y + 0.04, 19.5]);
    }
  }
  const blueTex = canvasTex(64, 128, (g, w, h) => {
    g.save(); g.translate(w / 2, h / 2); g.scale(w / 2, h / 2);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, 'rgba(47,112,181,0.32)'); gr.addColorStop(1, 'rgba(47,112,181,0)');
    g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
  });
  const blueMat = new THREE.MeshBasicMaterial({ map: blueTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const blueMesh = new THREE.Mesh(blueRefl.build(), blueMat); blueMesh.name = 'incheon-counter-reflections'; blueMesh.renderOrder = 1; root.add(blueMesh);
  owned.push(blueTex, blueMat);

  // 안내판
  const addSign = (tex, w, h, x, y, z, ry = 0) => {
    const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide });
    const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.rotation.y = ry; root.add(mesh);
    owned.push(g, m, tex); return mesh;
  };
  // FIDS: 체크인 섬 뒤, 보안검색 앞에 높이 걸어 홀 전체와 함께 보이게 한다
  const fids = fidsTexture();
  const frameMat = new THREE.MeshLambertMaterial({ color: '#1b2230' }); owned.push(frameMat);
  for (const fx of [-13, 13]) {
    const fy = Y + 13.8, fz = 14;
    addSign(fids, 12, 6, fx, fy, fz, 0);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(12.5, 6.5, 0.4), frameMat);
    frame.position.set(fx, fy, fz - 0.3); root.add(frame); owned.push(frame.geometry);
    const top = roofY(fx, fz) - 1.5, bottom = fy + 3.25;
    for (const dx of [-4, 4]) {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, Math.max(0.2, top - bottom), 0.18), white);
      pole.position.set(fx + dx, (top + bottom) / 2, fz - 0.3); root.add(pole); owned.push(pole.geometry);
    }
  }
  addSign(securitySignTexture(), 20, 3.75, 0, Y + 7.6, secZ + 0.7, 0);

  // 충돌(로컬 AABB): 카운터 섬, 보안검색 벽, 검색대 옆벽
  const blockers = [];
  for (const ix of islands) {
    blockers.push({ x0: ix - 4.1, x1: ix + 4.1, z0: 19.4, z1: 44.5 });
    blockers.push({ x0: ix - 0.65, x1: ix + 0.65, z0: 44.5, z1: 45.85 });
  }
  blockers.push({ x0: -176, x1: -16, z0: secZ - 0.6, z1: secZ + 0.6 }, { x0: 16, x1: 176, z0: secZ - 0.6, z1: secZ + 0.6 });
  if (!dep) {
    blockers.push({ x0: -17.6, x1: -16.4, z0: secZ - 18, z1: secZ }, { x0: 16.4, x1: 17.6, z0: secZ - 18, z1: secZ });
    blockers.push({ x0: -200, x1: 200, z0: secZ - 18.6, z1: secZ - 17.4 }); // 통로 끝
  } else {
    const w = DEP_LAYOUT.halfW;
    blockers.push({ x0: -200, x1: -w, z0: -74, z1: secZ }, { x0: w, x1: 200, z0: -74, z1: secZ });
  }

  return {
    root,
    blockers,
    stats: () => ({ desks: desks.length, seats: seats.length, scanners: scans.length, islands: islands.length }),
    dispose() {
      root.removeFromParent();
      root.traverse((o) => { if (o.isMesh && !owned.includes(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
      for (const o of owned) o.dispose?.();
    },
  };
}
