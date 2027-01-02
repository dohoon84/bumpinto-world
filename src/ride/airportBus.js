// [incheon-bus] 인천공항 공항버스 5400번 + 정자역 정류소 (1차: 정자역만)
//   정자역 2번 출구 앞 '정자역'(07051) 공항버스 정류소 → 5400 → 인천공항 T1 3층 출국장.
//   돌아오는 편: T1 1층 9A 승차장 → 정자역 3번 출구 쪽(07049) 하차.
//   운행: 실제 시간표 대신 HEADWAY 초마다 버스가 온다. 정류소 전광판에 다음 버스까지 남은 시간.
//   이동: 길이 있는 정자 성남대로는 실제로 달리고, 길이 없는 구간(고속도로·공항 사이)은 택시와 같은 '이동 중…' 화면(trip.js 오버레이)을 거쳐
//         목적지 근처 길에서 다시 달려 길가에 선다. 순간이동 없음.
//   요금: 화면에는 실제 11,200원, charge('bus.airport') 는 0원.
//   기본 켜짐, ?incheonbus=0 이면 아무것도 만들지 않는다(예전 그대로). 기존 정자역 정류소·데이터는 읽기만 한다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRideBus } from './cabin.js';
import { createRideSound } from './sound.js';
import { charge } from './fare.js';
import { createTripOverlay, tripDuration } from './trip.js';
import { isEn } from '../i18n.js';
import { OUT_CENTER, RET_CENTER, OUT_STOP_I, RET_STOP_I } from './airportBusPaths.js';

export function incheonBusOn(q = typeof location !== 'undefined' ? location.search : '') {
  const s = q instanceof URLSearchParams ? q : new URLSearchParams(q || '');
  return s.get('incheonbus') !== '0';
}

// 정자역 정류소: public/transit.json 의 07051(2번 출구 앞, 인천공항 방면 승차) · 07049(3번 출구 쪽, 돌아올 때 하차). 데이터는 읽기만.
export const JEONGJA_STOPS = Object.freeze({
  board: { ref: '07051', name: '정자역', x: -0.9, z: 69.1 },
  alight: { ref: '07049', name: '정자역', x: -37, z: 75.2 },
});

// T1 버스 자리 좌표. 출처: B수석개발자, feat/incheon-airport-terminal 커밋 d03db4c 의 src/corridor/landmarks/incheonFlags.js
//   (INCHEON_DROP_3F · INCHEON_BUS_9A · INCHEON_BOUNDS). 그 브랜치는 아직 develop 에 없고 좌표가 바뀔 수 있어 import 하지 않고 여기에만 둔다.
//   로컬 +x = 동쪽(터미널 길이 방향), +z = 남쪽(도로 쪽). 도로(3층 상판 z 74~106, 1층 도로)는 동서로 뻗고, 터미널은 북쪽(작은 z)이다.
//   dir = 버스가 달리는 방향: 서쪽(-x). 그래야 오른쪽 문(진행 방향 오른쪽 = 북쪽)이 터미널 쪽 인도를 향한다.
export const T1_STOPS = Object.freeze({
  source: 'feat/incheon-airport-terminal@d03db4c',
  INCHEON_DROP_3F: { x: -58202.5, z: -9024.5, y: 8.6, dir: [-1, 0], ko: '인천공항 T1 3층 출국장', en: 'Incheon Airport T1 3F Departures' },
  INCHEON_BUS_9A: { x: -58238.5, z: -9024.5, y: 0.05, dir: [-1, 0], ko: '인천공항 T1 1층 9A 승차장', en: 'Incheon Airport T1 1F Platform 9A' },
  // 사람이 내리는 자리: 터미널 쪽 인도, 돛대 기둥(로컬 [0, 80])을 피한 자리. 출처: feat/incheon-airport-terminal@a48de92 INCHEON_SPAWN 로컬 [7, 87]
  walkOff3F: { x: -58195.5, z: -9032.5, y: 8.6 },
  island: { x0: -58462.5, x1: -57942.5, z0: -9349.5, z1: -8909.5 }, // INCHEON_BOUNDS. 터미널이 이동 범위를 주면 이미 들어 있어 더하지 않는다.
});

export const AIRPORT_FARE_WON = 11200; // 5400번 정자역 성인 요금(표시용)
export const HEADWAY = 180; // 배차 간격(초)
const DWELL = 14; // 정류소 정차(초)
const LANE = 4.2; // 차도 중심에서 오른쪽(정차 차로)으로
const V_CITY = 15, V_AIR = 11; // 주행 속도(m/s)
const AIR_APPROACH = 170; // 공항 도착 전 다시 달리는 거리(m)
const AIR_LEAVE = 150; // 공항에서 출발해 달리는 거리(m)
const BOARD_R = 16;

const L = (ko, en) => (isEn() ? en : ko);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const won = (v) => v.toLocaleString('en-US') + L('원', ' KRW');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- 경로 ----------
function mkPath(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  const at = (s) => {
    s = clamp(s, 0, len);
    let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i], t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    const dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1;
    return { x: a[0] + dx * t, z: a[1] + dz * t, dx: dx / d, dz: dz / d };
  };
  return { pts, cum, len, at };
}
const pairs = (flat) => { const o = []; for (let i = 0; i < flat.length; i += 2) o.push([flat[i], flat[i + 1]]); return o; };
// 중심선을 정류장(stop) 쪽 차로로 off 만큼 옮긴다
function offsetToward(flat, i, stop, off) {
  const p = pairs(flat), a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
  const dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1;
  const rx = dz / d, rz = -dx / d; // 진행 방향 오른쪽
  const side = (stop.x - p[i][0]) * rx + (stop.z - p[i][1]) * rz >= 0 ? 1 : -1;
  return offsetRight(flat, off * side);
}
// 중심선을 진행 방향 오른쪽(dz, -dx)으로 off 만큼 옮긴다
function offsetRight(flat, off) {
  const p = pairs(flat), out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1;
    out.push([p[i][0] + (dz / d) * off, p[i][1] - (dx / d) * off]);
  }
  return out;
}
function linePath(from, dir, length) {
  const pts = [], n = Math.max(2, Math.ceil(length / 10));
  for (let i = 0; i <= n; i++) pts.push([from.x + dir[0] * length * i / n, from.z + dir[1] * length * i / n]);
  return pts;
}

// ---------- 정류소 표지·시간표·전광판 (캔버스 텍스처 하나 + 기둥 → draw 2) ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function drawSign(kind) {
  // kind: 'board' 정자역 2번 출구(승차) · 'alight' 정자역 3번 출구 쪽(하차) · 't1' 공항 9A
  return canvasTex(1024, 512, (x, W, H) => {
    x.fillStyle = '#0d1b3d'; x.fillRect(0, 0, W, H);
    // 왼쪽: 표지
    x.fillStyle = '#111418'; x.fillRect(16, 16, 470, 480);
    x.fillStyle = '#f4c430'; x.fillRect(16, 16, 470, 70);
    x.fillStyle = '#111'; x.font = 'bold 40px sans-serif'; x.textAlign = 'center';
    x.fillText('✈ 공항버스 AIRPORT', 251, 66);
    x.fillStyle = '#ffffff'; x.font = 'bold 150px sans-serif'; x.fillText('5400', 251, 230);
    x.font = 'bold 44px sans-serif'; x.fillStyle = '#f4c430'; x.fillText('인천공항 Incheon Int\'l Airport', 251, 290);
    x.fillStyle = '#fff'; x.font = 'bold 40px sans-serif';
    const nm = kind === 't1' ? 'T1 1층 9A 승차장' : kind === 'alight' ? '정자역 (3번 출구 쪽)' : '정자역 (2번 출구 앞)';
    x.fillText(nm, 251, 360);
    x.font = '30px sans-serif'; x.fillStyle = '#bcd';
    x.fillText(kind === 't1' ? '9A' : kind === 'alight' ? '07049' : '07051', 251, 405);
    x.font = '26px sans-serif'; x.fillText(kind === 't1' ? '정자역 방면' : '수내역 · 서현역 경유', 251, 455);
    // 오른쪽: 시간표
    x.fillStyle = '#f7f4ea'; x.fillRect(506, 16, 502, 480);
    x.fillStyle = '#0d1b3d'; x.fillRect(506, 16, 502, 56);
    x.fillStyle = '#fff'; x.font = 'bold 32px sans-serif'; x.fillText(kind === 't1' ? '5400 정자역 방면' : '5400 인천공항 방면 시간표', 757, 55);
    x.fillStyle = '#222'; x.font = 'bold 25px monospace';
    x.fillStyle = '#222'; x.font = 'bold 34px sans-serif';
    const route = kind === 't1' ? ['T1 1층 9A', '↓', '정자역 (3번 출구 쪽)'] : ['정자역 (2번 출구)', '↓ 수내역 · 서현역 · 고속도로', '인천공항 T1 3층'];
    route.forEach((t, i) => x.fillText(t, 757, 125 + i * 50, 460));
    x.fillStyle = '#0d1b3d'; x.fillRect(560, 270, 394, 3);
    x.fillStyle = '#b12a22'; x.font = 'bold 46px sans-serif'; x.fillText('약 ' + Math.round(HEADWAY / 60) + '분마다 운행', 757, 330, 460);
    x.fillStyle = '#222'; x.font = 'bold 38px sans-serif'; x.fillText('성인 ' + AIRPORT_FARE_WON.toLocaleString('en-US') + '원', 757, 390, 460);
    x.fillStyle = '#666'; x.font = '24px sans-serif'; x.fillText('게임에서는 오늘은 무료', 757, 450, 460);
  });
}

function mergeByMaterial(group) {
  const byMat = new Map();
  for (const o of [...group.children]) {
    if (!o.isMesh || Array.isArray(o.material)) continue;
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(o);
  }
  const made = [];
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const geos = list.map((o) => { o.updateMatrix(); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrix); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); return g; });
    const merged = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const m = new THREE.Mesh(merged, mat); group.add(m); made.push(m);
    for (const o of list) group.remove(o);
  }
  return made;
}

function buildStop(kind, x, z, faceYaw, gy) {
  const g = new THREE.Group(); g.name = 'airportBusStop-' + kind;
  const y = gy(x, z);
  const poleMat = new THREE.MeshLambertMaterial({ color: '#3a3f47' });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.4, 8), poleMat); pole.position.y = 2.2;
  const signMat = new THREE.MeshLambertMaterial({ map: drawSign(kind) });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), signMat); sign.position.set(0, 3.0, 0.08);
  // 뒷면도 같은 표지를 보여 준다(양면)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), signMat); back.position.set(0, 3.0, -0.08); back.rotation.y = Math.PI;
  const ledCv = document.createElement('canvas'); ledCv.width = 512; ledCv.height = 128;
  const ledTex = new THREE.CanvasTexture(ledCv); ledTex.colorSpace = THREE.SRGBColorSpace;
  const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });
  const led = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48), ledMat); led.position.set(0, 4.15, 0.08);
  const ledRear = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48), ledMat); ledRear.position.set(0, 4.15, -0.04); ledRear.rotation.y = Math.PI;
  const ledBack = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.56, 0.08), poleMat); ledBack.position.set(0, 4.15, 0.02);
  g.add(pole, back, sign, ledBack, led, ledRear);
  mergeByMaterial(g); // 정류소당 draw 3 (기둥·표지·전광판)
  g.position.set(x, y, z); g.rotation.y = faceYaw;
  let lastKey = '';
  return {
    group: g,
    setLed(text, sub) {
      const k = text + '|' + sub; if (k === lastKey) return; lastKey = k;
      const x2 = ledCv.getContext('2d');
      x2.fillStyle = '#050505'; x2.fillRect(0, 0, 512, 128);
      x2.textAlign = 'center';
      x2.fillStyle = '#ffb020'; x2.font = 'bold 52px sans-serif'; x2.fillText(text, 256, 60, 490);
      x2.fillStyle = '#ffe6a0'; x2.font = 'bold 36px sans-serif'; x2.fillText(sub, 256, 110, 490);
      ledTex.needsUpdate = true;
    },
  };
}

// ---------- 본체 ----------
export function mountAirportBus({ scene, corridor, terrain, getPlayer, cam, ride = null, prepare = null, canBoard = () => true, params = null, obstacles = null }) {
  if (!incheonBusOn(params || location.search) || !corridor) return null;
  const pl = getPlayer;
  const gy = (x, z, ref = 0) => (terrain ? terrain.getGroundHeight(x, z, ref) : 0);
  // 버스는 차량용 높이(다리 상판·하부 도로를 끊김 없이 따라감)
  const vy = (x, z, ref = 0) => (terrain ? (terrain.getVehicleHeight?.(x, z, ref) ?? terrain.getGroundHeight(x, z, ref)) : 0);
  const sound = ride?.sound || createRideSound({ params });

  // 임시 공항 섬: 터미널 쪽이 이동 범위를 주기 전까지 도착해서 걸을 수 있게. 이미 들어 있으면 더하지 않는다.
  const B = corridor.bounds;
  if (B) {
    if (!B.islands?.length) B.islands = [{ x0: B.x0, x1: B.x1, z0: B.z0, z1: B.z1 }];
    const t = T1_STOPS.island;
    if (!B.islands.some((b) => t.x0 >= b.x0 && t.x1 <= b.x1 && t.z0 >= b.z0 && t.z1 <= b.z1)) B.islands.push({ ...t });
  }

  // 경로
  const outPath = mkPath(offsetToward(OUT_CENTER, OUT_STOP_I, JEONGJA_STOPS.board, LANE));
  const retPath = mkPath(offsetToward(RET_CENTER, RET_STOP_I, JEONGJA_STOPS.alight, LANE));
  const curbOf = (path, i, stop) => { const c = path.pts[i], dx = stop.x - c[0], dz = stop.z - c[1], d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d]; };
  outPath.curb = curbOf(outPath, OUT_STOP_I, JEONGJA_STOPS.board);
  retPath.curb = curbOf(retPath, RET_STOP_I, JEONGJA_STOPS.alight);
  // 달릴 때는 다른 버스와 같은 차선(차도 중심에서 오른쪽 1.7m, busSource LANE_OFF). 정류소에서는 지금처럼 길가 쪽(LANE + 1.2)에 선다.
  const LANE_DRIVE = 1.7;
  outPath.drive = mkPath(offsetToward(OUT_CENTER, OUT_STOP_I, JEONGJA_STOPS.board, LANE_DRIVE));
  retPath.drive = mkPath(offsetToward(RET_CENTER, RET_STOP_I, JEONGJA_STOPS.alight, LANE_DRIVE));
  outPath.city = true; retPath.city = true;
  const outStopS = outPath.cum[OUT_STOP_I], retStopS = retPath.cum[RET_STOP_I];
  const D3 = T1_STOPS.INCHEON_DROP_3F, A9 = T1_STOPS.INCHEON_BUS_9A;
  const airIn = mkPath(linePath({ x: D3.x - D3.dir[0] * AIR_APPROACH, z: D3.z - D3.dir[1] * AIR_APPROACH }, D3.dir, AIR_APPROACH));
  const airOut = mkPath(linePath(A9, A9.dir, AIR_LEAVE));
  // 공항 자리 좌표는 이미 바깥 차선이라 더 붙이지 않는다. 높이는 층 바닥(3층 8.6 · 1층 0.05).
  airIn.curb = [0, 0]; airOut.curb = [0, 0];
  airIn.floorY = D3.y; airOut.floorY = A9.y;

  const root = new THREE.Group(); root.name = 'airportBus'; scene.add(root);

  // 정류소 표지: 기존 쉘터 옆 인도 쪽. 양면이라 앞뒤에서 읽힌다.
  const bs = JEONGJA_STOPS.board, as = JEONGJA_STOPS.alight;
  const stopBoard = buildStop('board', bs.x + 1.6, bs.z + 3.0, Math.PI, gy);
  const stopAlight = buildStop('alight', as.x - 1.6, as.z + 3.0, Math.PI, gy);
  // 공항 9A 표지·시간표: 터미널 쪽(북쪽) 인도, 도로를 보게(+z 방향)
  const stop9A = buildStop('t1', A9.x + 12, A9.z - 9, 0, () => A9.y);
  root.add(stopBoard.group, stopAlight.group, stop9A.group);
  // 터미널의 노란 '9A 공항버스 승차장' 표지(로컬 [-36, 101], 높이 3.0, 5×2.5)에 붙이는 5400 노선·시간표 보조판.
  //   터미널 파일은 읽지 않고 좌표만 쓴다. 터미널이 있을 때만 보이고, 그때는 따로 선 5400 기둥(stop9A)을 숨긴다.
  const aux9A = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.92), new THREE.MeshLambertMaterial({ map: drawSign('t1'), side: THREE.DoubleSide }));
  aux9A.name = 'airportBus9AAux';
  // 노란 9A 표지(y 1.80~4.30, z -9018.5) 바로 아래 사람 눈높이(중심 y 1.32, 바닥에서 0.86m 위)에 붙인다.
  aux9A.position.set(A9.x, A9.y + 1.27, -9119.5 + 101 + 0.06);
  aux9A.visible = false;
  root.add(aux9A);

  // 임시 공항 바닥·도로: 터미널(feat/incheon-airport-terminal)이 develop 에 들어오기 전까지만 보인다.
  //   터미널이 붙으면(corridor.incheon) 임시 모양은 숨긴다. 1층 도로 y≈0.05, 3층 출발층 도로 상판 y 8.6 (로컬 z 74~106).
  const tempAirport = new THREE.Group(); tempAirport.name = 'airportTemp';
  {
    const t = T1_STOPS.island, y1 = A9.y, y3 = D3.y;
    const plane = (w, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ color })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m; };
    tempAirport.add(plane(t.x1 - t.x0, t.z1 - t.z0, '#9aa08f', (t.x0 + t.x1) / 2, y1 - 0.04, (t.z0 + t.z1) / 2));
    tempAirport.add(plane(520, 32, '#4a4d53', D3.x, y1, A9.z + 6)); // 1층 도착층 도로
    tempAirport.add(plane(520, 12, '#cfc8ba', D3.x, y1 + 0.01, A9.z - 16)); // 1층 터미널 쪽 인도
    const deck = new THREE.Mesh(new THREE.BoxGeometry(400, 0.9, 32), new THREE.MeshLambertMaterial({ color: '#4a4d53' }));
    deck.position.set(D3.x, y3 - 0.45, D3.z - 5); deck.castShadow = true; tempAirport.add(deck); // 3층 상판 (윗면 y3)
    tempAirport.add(plane(400, 7, '#cfc8ba', D3.x, y3 + 0.01, D3.z - 17.5)); // 3층 터미널 쪽 인도
    // 임시 공항: 차선과 3층 하차 자리 표시 (한 메시)
    {
      const markMat = new THREE.MeshBasicMaterial({ color: '#e8e8df' });
      const marks = new THREE.Group();
      const mark = (w, d, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), markMat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); marks.add(m); };
      for (let dx = -196; dx <= 196; dx += 12) {
        mark(5, 0.25, D3.x + dx, y3 + 0.025, D3.z + 4.5);
        mark(5, 0.25, D3.x + dx, y1 + 0.025, A9.z + 5);
      }
      const before = [...marks.children];
      mergeByMaterial(marks);
      before.forEach((m) => m.geometry.dispose());
      tempAirport.add(marks);
    }
    root.add(tempAirport);
    // 임시 3층 상판 위를 걸어도 떨어지지 않게. 실제 터미널이 지어지면 그쪽 바닥을 쓴다.
    terrain?.addGroundExtra?.((x, z, refY) => {
      if (corridor.incheon) return null;
      if (Math.abs(x - D3.x) <= 200 && Math.abs(z - (D3.z - 5)) <= 16 && refY >= y3 - 1) return y3;
      return null;
    });
  }

  // 버스 메시: 대기 버스(정류소에 오는 차)와 타는 버스는 같은 메시 하나를 쓴다
  let bus = null;
  const ensureBus = () => {
    if (bus) return bus;
    bus = createRideBus('5400', 'airport', '인천공항');
    bus.name = 'airportBus5400';
    // 실내 좌석·손잡이를 재질별로 합쳐 draw call 을 줄인다(이 공항버스만)
    const cabin = bus.getObjectByName('rideCabin');
    if (cabin) {
      const before = cabin.children.filter((o) => o.isMesh).map((o) => o.geometry);
      const made = mergeByMaterial(cabin);
      const own = bus.userData.own;
      if (own && made.length) {
        const used = new Set(); bus.traverse((o) => { if (o.isMesh) used.add(o.geometry); });
        for (const g of new Set(before)) if (!used.has(g)) g.dispose();
        own.geos = own.geos.filter((g) => used.has(g));
        for (const m of made) own.geos.push(m.geometry);
      }
    }
    root.add(bus);
    return bus;
  };
  // 하차 뒤에는 숨겨 두고 다음 운행에 다시 쓴다(버스 메시는 하나만)
  const dropBus = () => { if (bus) bus.visible = false; };

  // ---------- 운행 시계 ----------
  let clock = 0;
  // 주기: [0, approach) 오는 중, [approach, approach+DWELL) 정차, 나머지 떠남
  const APPROACH_T = 22;
  const phaseOf = (t) => { const u = ((t % HEADWAY) + HEADWAY) % HEADWAY; return u < APPROACH_T ? { ph: 'approach', u } : u < APPROACH_T + DWELL ? { ph: 'dwell', u } : { ph: 'gone', u }; };
  const nextIn = (t) => { const u = ((t % HEADWAY) + HEADWAY) % HEADWAY; return u < APPROACH_T + DWELL && u >= APPROACH_T ? 0 : u < APPROACH_T ? APPROACH_T - u : HEADWAY - u + APPROACH_T; };

  // ---------- 상태 ----------
  // rideS: null | { dir:'out'|'ret', stage, s, v, t, fare, bell, announced:Set }
  let rs = null;
  let overlay = null;
  const stats = { boards: 0, alights: 0, bells: 0, charges: [] };

  // HUD
  const card = document.createElement('div'); card.id = 'airport-bus-card'; card.classList.add('airport-bus-card'); card.hidden = true; document.body.appendChild(card);
  const prompt = document.createElement('div'); prompt.id = 'airport-bus-prompt'; prompt.hidden = true; document.body.appendChild(prompt);
  const toastEl = document.createElement('div'); toastEl.id = 'airport-bus-toast'; toastEl.classList.add('airport-bus-toast'); toastEl.hidden = true; document.body.appendChild(toastEl);
  const capEl = document.createElement('div'); capEl.id = 'airport-bus-caption'; capEl.classList.add('airport-bus-caption'); capEl.hidden = true; document.body.appendChild(capEl);
  const mapEl = document.createElement('div'); mapEl.id = 'airport-bus-map'; mapEl.classList.add('airport-bus-map'); mapEl.hidden = true; document.body.appendChild(mapEl);
  let toastT = 0, capT = 0;
  // 도착 안내(3층 출국장 도착 토스트·'이번 정류장은 … 3층 출국장입니다')는 층을 옮기거나 실제 시간 8초가 지나면 지운다.
  let arrivalToast = false, arrivalCap = false, arrivalUntil = 0, lastFloor = null;
  const toast = (m, sec = 3.5) => { toastEl.textContent = m; toastEl.hidden = false; toastT = sec; arrivalToast = false; };
  const caption = (m, sec = 7) => { capEl.innerHTML = '<span class="ic">📢</span>' + esc(m); capEl.hidden = false; capT = sec; arrivalCap = false; };
  const markArrival = () => { arrivalUntil = performance.now() + 8000; };
  const clearArrivalNotices = () => {
    if (arrivalToast) { toastEl.hidden = true; toastT = 0; arrivalToast = false; }
    if (arrivalCap) { capEl.hidden = true; capT = 0; arrivalCap = false; }
  };
  const style = document.createElement('style');
  style.textContent = '#airport-bus-prompt{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:30;background:rgba(13,27,61,.9);color:#fff;border:2px solid #f4c430;border-radius:12px;padding:8px 14px;font-size:14px;font-weight:700;pointer-events:none;white-space:nowrap}#airport-bus-prompt b{color:#f4c430}.airport-bus-card .num{background:#111418 !important;color:#f4c430 !important}#airport-bus-card{width:350px;max-width:calc(100vw - 24px)}#airport-bus-toast{width:max-content;max-width:min(720px,90vw);box-sizing:border-box;text-align:center}#airport-bus-down{position:fixed;left:50%;bottom:180px;transform:translateX(-50%);z-index:30;background:rgba(13,27,61,.92);color:#fff;border:2px solid #f4c430;border-radius:12px;padding:8px 14px;font-size:14px;font-weight:700;white-space:nowrap;cursor:pointer}#airport-bus-down[hidden]{display:none}@media(max-height:480px){#airport-bus-down{bottom:98px}#airport-bus-card{width:390px}#airport-bus-prompt{bottom:64px;padding:5px 10px;font-size:12px}#airport-bus-card{left:50%;bottom:12px;transform:translateX(-50%);width:320px;gap:6px;padding:5px 8px}#airport-bus-card .num{min-width:42px;padding:4px 6px;font-size:14px}#airport-bus-toast{top:58px;font-size:12px;padding:4px 10px}#airport-bus-caption{top:auto;bottom:64px;font-size:12px;padding:4px 12px;max-width:60vw}#airport-bus-map .box{max-height:calc(100vh - 16px)}}';
  document.head.appendChild(style);

  const STOPS_OUT = [
    { ko: '정자역', en: 'Jeongja Stn.' }, { ko: '수내역', en: 'Sunae Stn.' }, { ko: '서현역', en: 'Seohyeon Stn.' },
    { ko: '고속도로', en: 'Expressway' }, { ko: '인천공항 T1 3층 출국장', en: 'Incheon Airport T1 3F' },
  ];
  const STOPS_RET = [
    { ko: '인천공항 T1 1층 9A', en: 'Incheon Airport T1 9A' }, { ko: '고속도로', en: 'Expressway' }, { ko: '정자역 (3번 출구 쪽)', en: 'Jeongja Stn. (Exit 3)' },
  ];
  const stopsOf = (dir) => (dir === 'out' ? STOPS_OUT : STOPS_RET);
  // 진행 단계 → 다음 정류장 인덱스
  function nextStopIdx(r) {
    const n = stopsOf(r.dir).length;
    if (r.stage === 'lead') return 1;
    if (r.stage === 'warp') { const p = warpP(r); if (r.dir === 'out') return p < 0.3 ? 1 : p < 0.55 ? 2 : p < 0.8 ? 3 : 4; return p < 0.5 ? 1 : 2; }
    return n - 1;
  }
  const warpP = (r) => (r.stage === 'warp' ? clamp(r.wt / r.T, 0, 1) : r.stage === 'arrive' || r.stage === 'dwellEnd' ? 1 : 0);

  let mapOpen = false, mapKey = '';
  function renderMap() {
    if (!rs) { mapEl.hidden = true; mapOpen = false; return; }
    const en = isEn(), list = stopsOf(rs.dir), nx = nextStopIdx(rs);
    const key = rs.dir + '|' + nx + '|' + en;
    if (key === mapKey && !mapEl.hidden) return;
    mapKey = key;
    const rows = list.map((s, i) => {
      const cls = [i < nx ? 'past' : '', i === nx ? 'next' : '', i === 0 ? 'first' : '', i === list.length - 1 ? 'last' : ''].filter(Boolean).join(' ');
      const tag = i === nx ? '<em>' + (en ? 'Next' : '다음') + '</em>' : i === list.length - 1 ? '<em class="t">' + (en ? 'Terminus' : '종점') + '</em>' : '';
      return '<li class="' + cls + '"><span class="dot"></span><span class="nm">' + esc(en ? s.en : s.ko) + '</span>' + tag + '</li>';
    }).join('');
    mapEl.innerHTML = '<div class="box" role="dialog" aria-label="' + (en ? 'Route map' : '노선도') + '"><div class="hd"><span class="chip" style="background:#111418;color:#f4c430">5400</span><div class="tt"><b>' + (en ? 'Airport bus 5400 route' : '공항버스 5400번 노선도') + '</b><small>' + (rs.dir === 'out' ? (en ? 'Jeongja → Incheon Airport T1' : '정자역 → 인천공항 T1') : (en ? 'Incheon Airport T1 → Jeongja' : '인천공항 T1 → 정자역')) + '</small></div><button type="button" class="x" data-abmap="close" aria-label="close">✕</button></div><ol class="line" style="--c:#2b2f36">' + rows + '</ol><div class="ft">' + (en ? 'Fare ₩11,200 · free today' : '요금 11,200원 · 오늘은 무료') + '</div></div>';
    mapEl.hidden = false;
  }
  mapEl.addEventListener('click', (e) => { if (e.target.closest('[data-abmap=close]') || e.target === mapEl) { mapOpen = false; mapEl.hidden = true; } });
  // 터미널이 아직 없는 동안: 임시 3층에서 1층 9A로 내려갈 수 있는 버튼
  const downBtn = document.createElement('button'); downBtn.type = 'button'; downBtn.id = 'airport-bus-down'; downBtn.hidden = true; document.body.appendChild(downBtn);
  downBtn.addEventListener('click', () => {
    if (rs || corridor.incheon) return;
    const p = pl().position;
    if (Math.abs(p.x - D3.x) > 200 || Math.abs(p.z - D3.z) > 40 || p.y < 4) return;
    p.set(A9.x + 8, A9.y, A9.z - 6);
    downBtn.hidden = true;
  });

  card.addEventListener('click', (e) => {
    const a = e.target.closest('[data-ab]')?.getAttribute('data-ab');
    if (a === 'bell') { onKey({ code: 'KeyE', repeat: false }); return; }
    if (a === 'cam') { onKey({ code: 'KeyV', repeat: false }); return; }
    if (a) { mapOpen = !mapOpen; if (mapOpen) renderMap(); else mapEl.hidden = true; } });

  let cardHtml = '';
  function renderCard() {
    let html = '';
    if (rs) {
      const en = isEn(), list = stopsOf(rs.dir), nx = Math.min(nextStopIdx(rs), list.length - 1);
      const dir = rs.dir === 'out' ? (en ? 'toward Incheon Airport T1' : '인천공항 T1 방면') : (en ? 'toward Jeongja Stn.' : '정자역 방면');
      html = '<button type="button" class="num" data-ab="map" title="' + (en ? 'Route map' : '노선도') + '">5400</button>'
        + '<div class="tx"><b>' + esc(dir) + '</b><small>' + (en ? 'Next' : '다음') + ' · ' + esc(en ? list[nx].en : list[nx].ko) + (rs.bell ? ' · 🔔' : '') + '</small></div>'
        + '<button type="button" class="mp" data-ab="map">🗺️ ' + (en ? 'Route map' : '노선도') + '</button>'
        + (document.body.classList.contains('mobile') ? '<button type="button" class="mp" data-ab="bell" aria-label="' + (en ? 'Stop bell' : '하차 벨') + '">🔔</button><button type="button" class="mp" data-ab="cam" aria-label="' + (en ? 'View' : '시점') + '">🎥</button>' : '');
    }
    if (html !== cardHtml) { cardHtml = html; card.innerHTML = html; card.hidden = !html; }
  }

  // ---------- 버스 위치 ----------
  const tmpV = new THREE.Vector3();
  // curb: 0 = 주행 차선, 1 = 길가 정차 자리 (공항 길은 예전처럼 curb 벡터로 민다)
  function placeBus(path, s, dt, curb = 0) {
    const m = ensureBus();
    let q = path.at(s), x, z;
    if (path.city) {
      const l = path.drive.at(s), e = path.at(s);
      x = l.x + (e.x - l.x) * curb + (path.curb?.[0] || 0) * 1.2 * curb;
      z = l.z + (e.z - l.z) * curb + (path.curb?.[1] || 0) * 1.2 * curb;
      q = l;
    } else {
      q = path.at(s);
      const cb = path.curb || [0, 0];
      x = q.x + cb[0] * curb; z = q.z + cb[1] * curb;
    }
    const y = (path.floorY ?? vy(x, z, m.position.y || 0)) + 0.08;
    const hd = Math.atan2(q.dx, q.dz);
    m.position.set(x, y, z);
    m.rotation.x = 0; m.rotation.z = 0;
    m.rotation.y += Math.atan2(Math.sin(hd - m.rotation.y), Math.cos(hd - m.rotation.y)) * Math.min(1, dt * 8 || 1);
    m.visible = true;
    m.updateMatrixWorld(true);
    return m;
  }
  function seatPlayer() {
    if (!bus || !rs) return;
    const seats = bus.userData.ride.seats, seat = seats[bus.userData.ride.order[0]];
    pl().position.copy(bus.localToWorld(tmpV.copy(seat.local)));
    pl().rotation.y = bus.rotation.y;
  }

  // ---------- 다른 차와 거리 두기 (택시 _step 의 앞차 판정과 같은 방식) ----------
  const BUS_HALF = 6, GAP = 3, LOOK = 45, LAT = 2.6;
  const idleLeave = { ok: false };
  const others = (x, z) => { try { return obstacles?.(x, z, 90) || []; } catch { return []; } };
  function curbPose(path, s, curb) {
    const l = path.drive.at(s), e = path.at(s);
    return { x: l.x + (e.x - l.x) * curb + (path.curb?.[0] || 0) * 1.2 * curb, z: l.z + (e.z - l.z) * curb + (path.curb?.[1] || 0) * 1.2 * curb, dx: l.dx, dz: l.dz };
  }
  // 경로 위 s 구간의 주행 차선이 비었는지 (같은 방향 차만)
  function laneClear(path, s0, s1, ref) {
    const a = path.drive.at(s0), b = path.drive.at(s1);
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    for (const o of others(mx, mz)) {
      const dx = o.dx ?? 0, dz = o.dz ?? 0;
      if (dx * ref.dx + dz * ref.dz < 0.3) continue;
      for (let s = s0; s <= s1; s += 3) {
        const q = path.drive.at(s);
        const rx = o.x - q.x, rz = o.z - q.z;
        const lat = Math.abs(rx * -q.dz + rz * q.dx);
        const along = rx * q.dx + rz * q.dz;
        if (lat < LAT + 0.6 && Math.abs(along) < BUS_HALF + (o.bus ? 6 : 2.6)) return false;
      }
    }
    return true;
  }
  // 앞차까지 간격으로 이번 프레임에 갈 수 있는 거리
  function followLimit(path, s, curb, v, dt) {
    if (!path.city || !obstacles) return Infinity;
    const me = curbPose(path, s, curb);
    const lane = path.drive.at(s);
    let gap = Infinity;
    for (const o of others(me.x, me.z)) {
      const dx = o.dx ?? 0, dz = o.dz ?? 0;
      if (dx * me.dx + dz * me.dz < 0.3) continue;
      const rx = o.x - me.x, rz = o.z - me.z;
      const ahead = rx * me.dx + rz * me.dz;
      if (ahead <= 0 || ahead > LOOK + 12) continue;
      // 내 자리와 주행 차선 둘 다 기준으로 옆으로 가까운 차 = 같은 차선이거나 합류하는 옆 차
      const latMe = Math.abs(rx * -me.dz + rz * me.dx);
      const lx = o.x - lane.x, lz = o.z - lane.z;
      const latLane = Math.abs(lx * -lane.dz + lz * lane.dx);
      if (Math.min(latMe, latLane) > LAT) continue;
      const half = o.bus ? 6 : 2.4;
      gap = Math.min(gap, ahead - half - BUS_HALF - GAP);
    }
    if (gap === Infinity) return Infinity;
    if (gap <= 0.2) return 0;
    const vAllow = Math.sqrt(2 * 3.0 * gap);
    return Math.max(0, Math.min(vAllow, gap / Math.max(dt, 1e-3)));
  }
  function dwellBusAhead(path, s, curb) {
    if (!path.city || !obstacles) return false;
    const me = curbPose(path, s, curb), lane = path.drive.at(s);
    for (const o of others(me.x, me.z)) {
      if (!o.bus || !o.dwell) continue;
      if ((o.dx ?? 0) * me.dx + (o.dz ?? 0) * me.dz < 0.3) continue;
      const rx = o.x - me.x, rz = o.z - me.z;
      const ahead = rx * me.dx + rz * me.dz;
      if (ahead <= 0 || ahead > LOOK) continue;
      const latMe = Math.abs(rx * -me.dz + rz * me.dx);
      const latLane = Math.abs((o.x - lane.x) * -lane.dz + (o.z - lane.z) * lane.dx);
      if (Math.min(latMe, latLane) <= LAT) return true;
    }
    return false;
  }

  // ---------- 대기 버스 (플레이어가 타기 전) ----------
  // 정자 07051: 주기마다 다가와 서고 떠난다. 공항 9A: 같은 주기로 서 있다가 떠난다.
  function updateIdleBus() {
    if (rs) return;
    const p = pl().position;
    const nearJz = Math.hypot(p.x - bs.x, p.z - bs.z) < 420;
    const nearAir = Math.hypot(p.x - A9.x, p.z - A9.z) < 420;
    const { ph, u } = phaseOf(clock);
    if (!nearJz && !nearAir) { if (bus) bus.visible = false; return; }
    if (ph === 'gone') { if (bus) bus.visible = false; return; }
    if (nearJz) {
      let s, pull = 0;
      if (ph === 'approach') { const k = u / APPROACH_T; s = outStopS - 170 * (1 - k) * (1 - k); pull = k * k; }
      else {
        const k = (u - APPROACH_T) / DWELL;
        if (k > 0.8 && !idleLeave.ok) {
          // 떠날 때 주행 차선 옆·앞이 비어야 합류한다. 막혀 있으면 정차 자리에서 기다린다.
          const probe = curbPose(outPath, outStopS, 0);
          idleLeave.ok = laneClear(outPath, outStopS - 4, outStopS + 34, probe);
        }
        if (k > 0.8 && idleLeave.ok) { const kk = (k - 0.8) / 0.2; s = outStopS + kk * 30; pull = 1 - kk; }
        else { s = outStopS; pull = 1; }
      }
      if (ph === 'approach') idleLeave.ok = false;
      const m = placeBus(outPath, s, 1, pull); m.rotation.y = Math.atan2(outPath.at(s).dx, outPath.at(s).dz);
    } else {
      // 9A: 도착해 서 있음
      const k = ph === 'approach' ? u / APPROACH_T : 1;
      const s = ph === 'dwell' && (u - APPROACH_T) / DWELL > 0.8 ? ((u - APPROACH_T) / DWELL - 0.8) / 0.2 * 30 : 0;
      const back = (1 - k) * (1 - k) * 120;
      const m = placeBus(airOut, s, 1, 1.0);
      m.position.x -= A9.dir[0] * back; m.position.z -= A9.dir[1] * back;
      m.rotation.y = Math.atan2(A9.dir[0], A9.dir[1]);
    }
  }

  const idleDwellAt = (which) => { if (rs) return false; const { ph } = phaseOf(clock); if (ph !== 'dwell') return false; const p = pl().position; return which === 'jz' ? Math.hypot(p.x - bs.x, p.z - bs.z) < 420 : Math.hypot(p.x - A9.x, p.z - A9.z) < 420; };
  function boardableHere() {
    if (rs || ride?.active || !bus?.visible) return null;
    const { ph, u } = phaseOf(clock);
    if (ph !== 'dwell' || (u - APPROACH_T) / DWELL > 0.8) return null; // 떠나는 중인 버스는 못 탄다
    const p = pl().position, q = bus.position;
    if (Math.abs(p.y - q.y) > 4) return null; // 공항 1층 ↔ 3층
    if (Math.hypot(q.x - p.x, q.z - p.z) > BOARD_R) return null;
    if (idleDwellAt('jz')) return 'out';
    if (idleDwellAt('t1')) return 'ret';
    return null;
  }

  // ---------- 탑승 ----------
  let busy = false;
  async function board(dir) {
    if (busy || rs || !canBoard() || ride?.active) return false;
    busy = true;
    sound.prepareBus?.();
    const res = await charge({ code: 'bus.airport', mode: 'bus', meta: { route: '5400', dir, shownWon: AIRPORT_FARE_WON } });
    busy = false; stats.charges.push(res); if (stats.charges.length > 20) stats.charges.shift();
    if (!res.ok) { toast(L('결제하지 못해 타지 못했어요', 'Payment failed')); return false; }
    if (ride?.active) return false;
    prepare?.();
    const m = ensureBus();
    yaw0 = null; camState.init = false;
    const s0 = dir === 'out' ? outStopS : 0;
    rs = { dir, stage: 'lead', s: s0, v: 0, t: 0, fare: res, bell: false, wt: 0, T: 0, ann: new Set(), dwellT: 0, km: 0, holdMerge: dir === 'out' };
    m.rotation.y = dir === 'out' ? Math.atan2(outPath.at(s0).dx, outPath.at(s0).dz) : Math.atan2(A9.dir[0], A9.dir[1]);
    stats.boards++;
    if (dir === 'out') { try { Promise.resolve(corridor.ensureNear?.(D3.x, D3.z, { urgent: true })).catch(() => {}); } catch { /* 터미널이 아직 없어도 임시 도로로 도착 */ } }
    sound.sfx?.('card-tap-v2');
    toast(dir === 'out'
      ? L('🚌 공항버스 5400 탑승 · 인천공항 T1 방면 — 요금 ' + won(AIRPORT_FARE_WON) + ' (오늘은 무료)', '🚌 Boarded airport bus 5400 to Incheon Airport T1 — fare ' + won(AIRPORT_FARE_WON) + ' (free today)')
      : L('🚌 공항버스 5400 탑승 · 정자역 방면 — 요금 ' + won(AIRPORT_FARE_WON) + ' (오늘은 무료)', '🚌 Boarded airport bus 5400 to Jeongja — fare ' + won(AIRPORT_FARE_WON) + ' (free today)'), 4.5);
    const txt = dir === 'out' ? L('인천공항으로 가는 공항버스 5400번입니다. 다음 정류장은 수내역입니다.', 'This is airport bus 5400 to Incheon Airport. Next stop, Sunae Station.') : L('정자역으로 가는 공항버스 5400번입니다.', 'This is airport bus 5400 to Jeongja Station.');
    sound.announce?.(txt, isEn()); caption(txt);
    return true;
  }

  function startWarp(r) {
    const from = r.dir === 'out' ? outPath.at(outPath.len) : airOut.at(airOut.len);
    const to = r.dir === 'out' ? { x: D3.x, z: D3.z } : retPath.at(0);
    const gap = Math.hypot(to.x - from.x, to.z - from.z);
    r.stage = 'warp'; r.wt = 0; r.gapM = gap; r.T = Math.min(12, tripDuration(gap) + 2); // 버스는 택시보다 조금 길게
    overlay = overlay || createTripOverlay(document.body, { id: 'airport-bus-trip', cls: 'ride-trip', vehicle: '<svg class="airport-bus-svg" viewBox="0 0 120 150" width="104" height="130" aria-hidden="true"><rect x="14" y="6" width="92" height="132" rx="12" fill="#222222" stroke="#0d0d0d" stroke-width="2"/><rect x="22" y="14" width="76" height="34" rx="5" fill="#1d2733"/><rect x="26" y="17" width="68" height="8" rx="3" fill="#9fc4de" opacity=".35"/><rect x="30" y="58" width="60" height="22" rx="3" fill="#111111"/><text x="60" y="75" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="18" fill="#ffb21c">5400</text><rect x="18" y="92" width="16" height="22" rx="3" fill="#c0262d"/><rect x="86" y="92" width="16" height="22" rx="3" fill="#c0262d"/><rect x="20" y="122" width="80" height="10" rx="2" fill="#f4f4f4"/><rect x="8" y="118" width="8" height="18" rx="2" fill="#111"/><rect x="104" y="118" width="8" height="18" rx="2" fill="#111"/></svg>', chipIcon: '<svg viewBox="0 0 24 16" width="22" height="15" aria-hidden="true" style="vertical-align:-2px"><rect x="1" y="1" width="22" height="13" rx="3" fill="#222222" stroke="#f4c430" stroke-width="1.2"/><rect x="3" y="3" width="18" height="5" rx="1" fill="#9fc4de" opacity=".6"/><circle cx="6" cy="14" r="1.8" fill="#111"/><circle cx="18" cy="14" r="1.8" fill="#111"/></svg>', chip: { ko: '공항버스 5400', en: 'AIRPORT BUS 5400' } });
    const en = isEn();
    const wps = r.dir === 'out'
      ? [{ ko: '수내역', en: 'Sunae', u: 0.22 }, { ko: '서현역', en: 'Seohyeon', u: 0.42 }, { ko: '고속도로', en: 'Expressway', u: 0.7 }]
      : [{ ko: '고속도로', en: 'Expressway', u: 0.45 }, { ko: '서현역 · 수내역', en: 'Seohyeon · Sunae', u: 0.8 }];
    overlay.show({
      en, title: r.dir === 'out' ? (en ? 'Heading to Incheon Airport T1…' : '인천공항 T1로 이동 중…') : (en ? 'Heading to Jeongja Stn.…' : '정자역으로 이동 중…'),
      from: r.dir === 'out' ? (en ? 'Jeongja Stn.' : '정자역') : (en ? 'Incheon Airport T1' : '인천공항 T1'),
      to: r.dir === 'out' ? (en ? 'Incheon Airport T1 3F' : '인천공항 T1 3층 출국장') : (en ? 'Jeongja Stn. (Exit 3)' : '정자역 (3번 출구 쪽)'),
      waypoints: wps, fareL: en ? 'Fare' : '요금', free: en ? 'Free today · 0 bum' : '오늘은 무료 · 0 bum',
    });
    if (bus) bus.visible = false;
  }

  function announceOnce(r, key, ko, en) { if (r.ann.has(key)) return; r.ann.add(key); const t = L(ko, en); sound.announce?.(t, isEn()); caption(t); if (key === 't1b') { arrivalCap = true; markArrival(); } }

  function endRide(r) {
    // 하차: 터미널 쪽 인도(나갈 때) · 정자역 3번 출구 쪽 정류소(돌아올 때)
    const sp = r.dir === 'out' ? { x: T1_STOPS.walkOff3F.x, z: T1_STOPS.walkOff3F.z } : corridor.freeSpot ? corridor.freeSpot(as.x, as.z) : { x: as.x, z: as.z };
    rs = null;
    overlay?.hide();
    sound.stopBus?.();
    stats.alights++;
    pl().visible = true;
    pl().position.set(sp.x, r.dir === 'out' ? D3.y : gy(sp.x, sp.z, pl().position.y), sp.z);
    dropBus();
    mapOpen = false; mapEl.hidden = true;
    toast(r.dir === 'out'
      ? L('✈ 인천공항 T1 3층 출국장에 도착했어요 · 요금 ' + won(AIRPORT_FARE_WON) + ' → 오늘은 무료 (0 bum)', '✈ Arrived at Incheon Airport T1 3F Departures · fare ' + won(AIRPORT_FARE_WON) + ' → free today')
      : L('🔔 정자역 (3번 출구 쪽)에 도착했어요 · 요금 ' + won(AIRPORT_FARE_WON) + ' → 오늘은 무료 (0 bum)', '🔔 Arrived at Jeongja Stn. (Exit 3) · fare ' + won(AIRPORT_FARE_WON) + ' → free today'), 5.5);
    if (r.dir === 'out') { arrivalToast = true; markArrival(); }
  }

  // 속도: 목표까지 부드럽게
  function drive(r, dt, targetS, vmax, path = null, curb = 0) {
    const remain = targetS - r.s;
    let want = remain < 45 ? Math.max(2.5, vmax * remain / 45) : vmax;
    if (path?.city) {
      const cap = followLimit(path, r.s, curb, r.v, dt);
      if (cap < want) want = cap;
      // 정류소에서 막 출발할 때: 주행 차선으로 합류할 자리가 비어야 움직인다
      if (r.holdMerge) {
        if (laneClear(path, r.s - 2, r.s + 36, curbPose(path, r.s, 0)) && cap > 0.5) r.holdMerge = false;
        else want = 0;
      }
    }
    r.v += clamp(want - r.v, (want === 0 ? -16 : -8) * dt, 4 * dt);
    if (want === 0 && r.v < 0.4) r.v = 0;
    const step = Math.max(0, r.v) * dt;
    r.s = Math.min(targetS, r.s + step);
    return r.s >= targetS - 0.05;
  }

  function updateRide(dt) {
    const r = rs;
    r.t += dt;
    if (r.stage === 'lead') {
      const path = r.dir === 'out' ? outPath : airOut;
      const pull = r.dir === 'out' ? 1 - clamp((r.s - outStopS) / 28, 0, 1) : 1.0;
      const done = drive(r, dt, path.len, r.dir === 'out' ? V_CITY : V_AIR, path, pull);
      placeBus(path, r.s, dt, pull);
      sound.busEngine?.(r.v, false);
      seatPlayer();
      if (done) startWarp(r);
      return;
    }
    if (r.stage === 'warp') {
      r.wt += dt;
      const p = warpP(r);
      overlay?.update({ p, kmLeft: (r.gapM * (1 - p)) / 1000, fareWon: AIRPORT_FARE_WON });
      if (r.dir === 'out') {
        if (p > 0.25) announceOnce(r, 'sunae', '다음 정류장은 수내역입니다.', 'Next stop, Sunae Station.');
        if (p > 0.5) announceOnce(r, 'seo', '다음 정류장은 서현역입니다.', 'Next stop, Seohyeon Station.');
        if (p > 0.78) announceOnce(r, 't1', '다음 정류장은 인천공항 제1여객터미널입니다.', 'Next stop, Incheon International Airport Terminal 1.');
      } else if (p > 0.6) announceOnce(r, 'jz', '다음 정류장은 정자역입니다.', 'Next stop, Jeongja Station.');
      if (p >= 1) {
        overlay?.hide();
        r.stage = 'arrive'; r.s = 0; r.v = r.dir === 'out' ? V_AIR : V_CITY;
        const path = r.dir === 'out' ? airIn : retPath;
        const m = placeBus(path, 0, 1, 0); m.rotation.y = Math.atan2(path.at(0).dx, path.at(0).dz);
        seatPlayer();
      }
      return;
    }
    if (r.stage === 'arrive') {
      const path = r.dir === 'out' ? airIn : retPath;
      const target = r.dir === 'out' ? path.len : retStopS;
      if (r.dir === 'ret' && target - r.s < 160) announceOnce(r, 'jz2', '이번 정류장은 정자역입니다. 내리실 문은 오른쪽입니다.', 'This stop is Jeongja Station.');
      if (r.dir === 'out' && target - r.s < 120) announceOnce(r, 't1b', '이번 정류장은 인천공항 제1여객터미널 3층 출국장입니다.', 'This stop is Incheon Airport Terminal 1, 3F Departures.');
      const pull = r.dir === 'ret' ? clamp(1 - (target - r.s) / 40, 0, 1) : 0;
      let done = drive(r, dt, target, r.dir === 'out' ? V_AIR : V_CITY, path, pull);
      // 정자역 07049 정류장 25m 안에서 앞차(정차 중인 버스 등) 때문에 멈춰 있으면 줄 서서 하차한다.
      if (!done && r.dir === 'ret' && target - r.s <= 25 && r.v < 0.25) {
        r.stopWait = (r.stopWait || 0) + dt;
        if (r.stopWait >= (dwellBusAhead(path, r.s, pull) ? 3 : 8)) done = true;
      } else if (r.v >= 0.5) r.stopWait = 0;
      placeBus(path, r.s, dt, pull);
      sound.busEngine?.(r.v, false);
      seatPlayer();
      if (done) { r.stage = 'dwellEnd'; r.dwellT = 0; sound.sfx?.('door-open-v2'); }
      return;
    }
    if (r.stage === 'dwellEnd') {
      r.dwellT += dt;
      seatPlayer();
      if (r.dwellT > 2.2) endRide(r);
    }
  }

  // ---------- 카메라 ----------
  const camState = { init: false, pos: new THREE.Vector3() };
  let yaw0 = null, camMode = '3p';
  function updateCamera(cameraObj, dt) {
    if (!rs || cam.mode !== 'follow') { camState.init = false; return false; }
    if (!bus || rs.stage === 'warp') {
      camState.init = false;
      if (bus) { cameraObj.position.set(bus.position.x, bus.position.y + 6, bus.position.z + 12); cameraObj.lookAt(bus.position); }
      return true;
    }
    const m = bus, hd = m.rotation.y;
    if (yaw0 == null) yaw0 = cam.yaw;
    const off = cam.yaw - yaw0;
    pl().visible = camMode === '3p';
    if (camMode === '1p') {
      const R = m.userData.ride, seat = R.seats[R.order[0]];
      const ey = Math.max(seat.local.y + 1.2, (R.winY0 ?? 0) + 0.5);
      const eye = m.localToWorld(tmpV.set(seat.local.x * 0.92, ey, seat.local.z + 0.05));
      const a = (seat.local.x > 0 ? 0.8 : -0.8) - off;
      cameraObj.position.copy(eye);
      cameraObj.lookAt(eye.x + Math.sin(hd + a), eye.y - 0.05, eye.z + Math.cos(hd + a));
      camState.init = false;
    } else {
      const dist = 17 * THREE.MathUtils.clamp(cam.dist / 14, 0.6, 2.5), h = 6.2;
      const ang = hd + Math.PI - off;
      const want = tmpV.set(m.position.x + Math.sin(ang) * dist, m.position.y + h, m.position.z + Math.cos(ang) * dist);
      if (!camState.init) { camState.pos.copy(want); camState.init = true; } else camState.pos.lerp(want, Math.min(1, dt * 6));
      cameraObj.position.copy(camState.pos);
      cameraObj.lookAt(m.position.x + Math.sin(hd) * 4, m.position.y + 2.2, m.position.z + Math.cos(hd) * 4);
    }
    return true;
  }

  // ---------- 입력 ----------
  function onKey(e) {
    if (e.code === 'Escape' && mapOpen) { mapOpen = false; mapEl.hidden = true; return true; }
    if (e.code === 'KeyV' && rs) { camMode = camMode === '1p' ? '3p' : '1p'; toast(camMode === '1p' ? L('🎥 창가 1인칭', '🎥 Window seat view') : L('🎥 뒤쪽 3인칭', '🎥 Behind-the-bus view'), 1.6); return true; }
    if (e.code !== 'KeyE' || e.repeat) return false;
    if (rs) {
      if (rs.stage === 'dwellEnd') { endRide(rs); return true; }
      rs.bell = !rs.bell; if (rs.bell) { sound.bell?.(); stats.bells++; }
      toast(rs.bell ? L('🔔 하차 벨 — 종점에서 내려요', '🔔 Stop requested — getting off at the last stop') : L('하차 벨 취소', 'Stop request cancelled'));
      return true;
    }
    const b = boardableHere();
    if (b && canBoard()) { board(b); return true; }
    // 정류소 근처인데 버스가 아직이면 안내만(키는 다른 기능에 양보)
    return false;
  }

  // ---------- 매 프레임 ----------
  let ledAcc = 1, promptHtml = '';
  function update(dt) {
    clock += dt;
    // 멀리 있는 공항·정류소는 그리지 않는다. 터미널이 실제로 지어지면 임시 공항 모양은 숨긴다.
    {
      const p = pl().position;
      const air = Math.hypot(p.x - D3.x, p.z - D3.z) < 1200;
      tempAirport.visible = air && !corridor.incheon;
      stop9A.group.visible = air && !corridor.incheon;
      aux9A.visible = air && !!corridor.incheon;
      stopBoard.group.visible = Math.hypot(p.x - bs.x, p.z - bs.z) < 500;
      stopAlight.group.visible = Math.hypot(p.x - as.x, p.z - as.z) < 500;
    }
    if (toastT > 0 && (toastT -= dt) <= 0) { toastEl.hidden = true; arrivalToast = false; }
    if (capT > 0 && (capT -= dt) <= 0) { capEl.hidden = true; arrivalCap = false; }
    {
      const p = pl().position;
      const nearAir = Math.hypot(p.x - D3.x, p.z - D3.z) < 400;
      const floor = nearAir ? (p.y > 4 ? 3 : 1) : null;
      if (floor != null && lastFloor != null && floor !== lastFloor) clearArrivalNotices();
      if (floor != null) lastFloor = floor; else lastFloor = null;
      // 1층 9A 쪽에서는 남아 있는 이동 안내(토스트·자막)를 모두 지우고, 9A 탑승 안내만 남긴다.
      if (!rs && floor === 1) {
        if (!toastEl.hidden) { toastEl.hidden = true; toastT = 0; arrivalToast = false; }
        if (!capEl.hidden) { capEl.hidden = true; capT = 0; arrivalCap = false; }
      }
      if ((arrivalToast || arrivalCap) && performance.now() > arrivalUntil) clearArrivalNotices();
    }
    if (rs) updateRide(dt); else updateIdleBus();
    // 전광판
    ledAcc += dt;
    if (ledAcc > 0.5) {
      ledAcc = 0;
      const n = nextIn(clock), { ph } = phaseOf(clock);
      const txt = ph === 'dwell' ? L('곧 출발', 'Leaving') : n < 60 ? L('곧 도착', 'Arriving') : L(Math.ceil(n / 60) + '분 후', Math.ceil(n / 60) + ' min');
      stopBoard.setLed('5400 인천공항', txt);
      stop9A.setLed('5400 정자역', txt);
      stopAlight.setLed('5400 하차', L('정자역', 'Jeongja'));
    }
    // 탑승 안내
    let html = '';
    if (!rs && canBoard()) {
      const b = boardableHere();
      const p = pl().position, mob = document.body.classList.contains('mobile');
      if (b) html = '🚌 <b>5400</b> ' + (b === 'out' ? L('인천공항행', 'to Incheon Airport') : L('정자역행', 'to Jeongja')) + ' — ' + (mob ? L('<b>버스 타기</b>', 'tap <b>Board</b>') : L('<b>E</b> 탑승', 'press <b>E</b> to board'));
      else if (!ride?.active && Math.hypot(p.x - bs.x, p.z - bs.z) < 14) { const n = nextIn(clock); html = '✈ ' + L('공항버스 5400 인천공항', 'Airport bus 5400') + ' · ' + (phaseOf(clock).ph === 'dwell' ? L('정차 중', 'stopped') : n < 60 ? L('곧 도착', 'arriving soon') : L(Math.ceil(n / 60) + '분 후 도착', 'in ' + Math.ceil(n / 60) + ' min')); }
      else if (!ride?.active && Math.abs(p.y - A9.y) < 4 && Math.hypot(p.x - A9.x, p.z - A9.z) < 16) { const n = nextIn(clock); html = '✈ ' + L('공항버스 5400 정자역 방면', 'Airport bus 5400 to Jeongja') + ' · ' + (n < 60 ? L('곧 도착', 'arriving soon') : L(Math.ceil(n / 60) + '분 후 도착', 'in ' + Math.ceil(n / 60) + ' min')); }
    }
    if (html !== promptHtml) { promptHtml = html; prompt.innerHTML = html; prompt.hidden = !html; }
    renderCard();
    {
      const p = pl().position;
      const showDown = !rs && !corridor.incheon && Math.abs(p.x - D3.x) <= 200 && Math.abs(p.z - (D3.z - 5)) <= 16 && p.y > 4;
      if (showDown) { const t = L('↓ 1층 9A 승차장으로 내려가기', '↓ Go down to 1F platform 9A'); if (downBtn.textContent !== t) downBtn.textContent = t; }
      if (downBtn.hidden === showDown) downBtn.hidden = !showDown;
    }
    if (mapOpen && rs) renderMap();
  }

  function forceAlight() {
    if (!rs) return;
    rs = null; overlay?.hide(true); sound.stopBus?.(); dropBus(); pl().visible = true; mapOpen = false; mapEl.hidden = true;
  }

  if (ride?.hail) {
    const hail = ride.hail;
    ride.hail = (...a) => { if (rs) { toast(L('버스에서 내린 뒤 택시를 불러 주세요', 'Get off the bus first')); return false; } return hail.apply(ride, a); };
  }

  // 정자 교통(jzTraffic·택시)이 공항버스를 장애물로 볼 수 있게 현재 자리·방향을 돌려준다(읽기만, draw 추가 없음).
  function obstacle() {
    if (!bus?.visible) return null;
    const p = bus.position;
    if (Math.abs(p.x) > 2000 || Math.abs(p.z) > 2000) return null;
    const h = bus.rotation.y;
    return { x: p.x, z: p.z, hx: Math.sin(h), hz: Math.cos(h), hl: 6.0, hw: 1.25, v: rs ? rs.v : 0, bus: true, ext: true };
  }

  return {
    update, onKey, camera: updateCamera, forceAlight, obstacle,
    get active() { return !!rs; },
    get canBoard() { return !!boardableHere(); },
    debug: {
      state: () => ({ clock: +clock.toFixed(1), phase: phaseOf(clock).ph, nextIn: +nextIn(clock).toFixed(1), ride: rs ? { dir: rs.dir, stage: rs.stage, s: +rs.s.toFixed(1), wt: +rs.wt.toFixed(2), T: rs.T, bell: rs.bell, fare: rs.fare } : null, bus: bus ? { x: +bus.position.x.toFixed(1), y: +bus.position.y.toFixed(2), z: +bus.position.z.toFixed(1), visible: bus.visible } : null, player: [pl().position.x, pl().position.y, pl().position.z].map((v) => +v.toFixed(1)), stats, canBoard: canBoard() }),
      setClock(t) { clock = t; },
      board, ff(sec) { for (let t = 0; t < sec && rs; t += 0.05) updateRide(0.05); },
      // 테스트용: 돌아오는 길의 정자 도착 구간을 실제 교통 그대로 이어서 본다.
      startReturnArrive(s = 0) {
        if (rs) return false;
        prepare?.();
        const m = ensureBus();
        yaw0 = null; camState.init = false;
        rs = { dir: 'ret', stage: 'arrive', s: Math.max(0, s), v: 0, t: 0, fare: null, bell: false, wt: 0, T: 0, ann: new Set(), dwellT: 0, km: 0, holdMerge: false };
        placeBus(retPath, rs.s, 1, 0);
        m.rotation.y = Math.atan2(retPath.at(rs.s).dx, retPath.at(rs.s).dz);
        seatPlayer();
        return true;
      },
      stops: { outStopS, retStopS, outLen: outPath.len, retLen: retPath.len },
      T1: T1_STOPS,
    },
  };
}
