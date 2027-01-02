// [bro-models] BRO 차량 절차 생성 모델. 로고 없음.
// Steel Truck(truckModel.js)과 같은 구성: 측면 실루엣(휠아치) 압출 하부 + 단면 로프트 상부 + 면 위에 얹은 유리 패널,
// 공유 MeshStandard 재질(새틴/트레드 캔버스 텍스처 + 하늘 환경맵), 발광 MeshBasic 램프,
// 바퀴는 공유 지오메트리를 steer → side(좌우 미러) → spin 계층으로 배치.
// 로컬 좌표: +z 앞, +x 오른쪽, y 위. 원점 = 차체 중심 바닥.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- 텍스처 / 환경맵 ----------
function skyEnv() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 32);
  grd.addColorStop(0, '#5fa8e6'); grd.addColorStop(0.48, '#f2f6f8'); grd.addColorStop(0.55, '#cfc3a6'); grd.addColorStop(1, '#bfae8c');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 32);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function satinTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const d = x.createImageData(64, 64); let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < d.data.length; i += 4) { const v = 236 + r() * 19; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(3, 3); return t;
}
function tireTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d');
  x.fillStyle = '#1e1f21'; x.fillRect(0, 0, 256, 32); x.fillStyle = '#0f1011';
  for (let i = 0; i < 32; i++) { x.fillRect(i * 8, 4, 4, 10); x.fillRect(i * 8 + 4, 18, 4, 10); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function rimTex(spokes) { // 휠 바깥면: 은색 스포크 + 어두운 스포크 사이 + 허브 (로고 없음)
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#15171a'; x.fillRect(0, 0, 256, 256);
  x.translate(128, 128);
  x.strokeStyle = '#c9ced5'; x.lineCap = 'round';
  const n = spokes * (spokes === 5 ? 2 : 1);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    x.lineWidth = spokes === 5 ? 16 : 7;
    x.beginPath(); x.moveTo(Math.cos(a) * 22, Math.sin(a) * 22); x.lineTo(Math.cos(a) * 112, Math.sin(a) * 112); x.stroke();
  }
  x.fillStyle = '#aeb4bc'; x.beginPath(); x.arc(0, 0, 118, 0, Math.PI * 2); x.lineWidth = 10; x.strokeStyle = '#dfe3e8'; x.stroke();
  x.globalCompositeOperation = 'destination-out';
  // 스포크 사이만 남기고 다시 그림
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = '#1a1c20';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + 0.09, a1 = ((i + 1) / n) * Math.PI * 2 - 0.09;
    x.beginPath(); x.moveTo(Math.cos(a0) * 26, Math.sin(a0) * 26); x.arc(0, 0, 104, a0, a1); x.closePath(); x.fill();
  }
  x.fillStyle = '#b9bfc7'; x.beginPath(); x.arc(0, 0, 24, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#3a3d42'; x.beginPath(); x.arc(0, 0, 9, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

let shared = null;
function getShared() {
  if (shared) return shared;
  const env = skyEnv();
  shared = {
    env,
    paint: new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.5, roughness: 0.28, map: satinTex(), envMap: env, envMapIntensity: 1.0 }),
    trim: new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.1, roughness: 0.85, flatShading: true }),
    chrome: new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.9, roughness: 0.22, envMap: env, envMapIntensity: 1.2 }),
    interior: new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.0, roughness: 0.85 }),
    tire: new THREE.MeshStandardMaterial({ color: '#ffffff', map: tireTex(), roughness: 0.92, metalness: 0 }),
    rimSpoke: new THREE.MeshStandardMaterial({ color: '#ffffff', map: rimTex(5), roughness: 0.35, metalness: 0.7, envMap: env, envMapIntensity: 1.0 }),
    rimAero: new THREE.MeshStandardMaterial({ color: '#ffffff', map: rimTex(10), roughness: 0.4, metalness: 0.55, envMap: env, envMapIntensity: 0.9 }),
    rimWire: new THREE.MeshStandardMaterial({ color: '#ffffff', map: rimTex(18), roughness: 0.3, metalness: 0.8, envMap: env, envMapIntensity: 1.0 }),
    glass: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#0d1117', metalness: 0.6, roughness: 0.08, envMap: env, envMapIntensity: 1.3, transparent: true, opacity: 0.8 }),
    paintRoof: new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.5, roughness: 0.28, map: satinTex(), envMap: env, envMapIntensity: 1.0, side: THREE.DoubleSide }),
    roofGlass: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#05070a', metalness: 0.35, roughness: 0.12, envMap: env, envMapIntensity: 0.55 }),
    lamp: new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true }),
    lampGlass: new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.2, roughness: 0.1, envMap: env, envMapIntensity: 1.2, transparent: true, opacity: 0.55 }),
  };
  return shared;
}

// ---------- 지오메트리 헬퍼 (truckModel.js 방식) ----------
const pushTri = (pos, a, b, c) => { for (const v of [a, b, c]) pos.push(v[0], v[1], v[2]); };
const quad = (pos, a, b, c, d) => { pushTri(pos, a, b, c); pushTri(pos, a, c, d); };
function finish(pos) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const p = g.attributes.position, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { u[i * 2] = p.getZ(i) * 0.35; u[i * 2 + 1] = p.getY(i) * 0.35; }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  return g;
}
const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return g.toNonIndexed(); };
function placed(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.scale(sx, sy, sz); g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}
function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
function merged(list) {
  const clean = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) n.deleteAttribute(k);
    if (!n.attributes.normal) n.computeVertexNormals();
    if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
    return n;
  });
  return mergeGeometries(clean, false);
}

// 아랫 차체: 측면 실루엣(둥근 휠아치) 압출. prof: 앞→뒤 [z, 하단 y] 대신 뒤→앞 순서로 바닥선을 만들고 아치를 끼운다.
function lowerBody({ hl, hw, belt, sill, arches, archR, noseY, tailY, taper = [] }) {
  const s = new THREE.Shape();
  s.moveTo(-hl, sill + 0.08);
  const sorted = [...arches].sort((a, b) => a - b);
  for (const zc of sorted) {
    s.lineTo(zc - archR, sill);
    for (let i = 1; i < 12; i++) { const a = Math.PI - (i / 12) * Math.PI; s.lineTo(zc + Math.cos(a) * archR, sill + Math.sin(a) * archR); }
    s.lineTo(zc + archR, sill);
  }
  s.lineTo(hl, sill + 0.06);
  s.lineTo(hl, noseY);
  s.lineTo(-hl, tailY);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: hw * 2, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -hw); g.rotateY(-Math.PI / 2);
  const ng = g.toNonIndexed();
  // 앞/뒤 끝으로 갈수록 폭을 좁혀 둥근 차체 느낌
  const p = ng.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    let k = 1;
    for (const [z0, z1, k1] of taper) if ((z - z0) * (z1 - z0) > 0) { const u = Math.min(1, (z - z0) / (z1 - z0)); k = Math.min(k, 1 + (k1 - 1) * u * u); }
    p.setX(i, p.getX(i) * k);
  }
  ng.computeVertexNormals();
  void belt;
  return ng;
}

// 윗 차체: 단면(벨트라인 → 어깨 → 윗면)을 z 방향으로 로프트. stations: [z, 반폭, 벨트 y, 윗면 반폭, 윗면 y]
function upperBody(stations) {
  const sec = ([z, hw, yb, wt, yt]) => { const ys = yb + (yt - yb) * 0.55; const ws = hw + (wt - hw) * 0.35; return [[-hw, yb, z], [-ws, ys, z], [-wt, yt, z], [wt, yt, z], [ws, ys, z], [hw, yb, z]]; };
  const pos = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const A = sec(stations[i]), B = sec(stations[i + 1]);
    for (let k = 0; k < 5; k++) quad(pos, A[k], A[k + 1], B[k + 1], B[k]);
    // 아랫면(하부 차체와 만나는 면) 닫기
    quad(pos, A[0], B[0], B[5], A[5]);
  }
  const R = sec(stations[0]), F = sec(stations[stations.length - 1]);
  for (let k = 1; k < 5; k++) { pushTri(pos, R[0], R[k + 1], R[k]); pushTri(pos, F[0], F[k], F[k + 1]); }
  return finish(pos);
}

// 윗면 위의 점: 스테이션 보간
function topAt(stations, z) {
  let i = 0;
  while (i < stations.length - 2 && stations[i + 1][0] < z) i++;
  const a = stations[i], b = stations[i + 1];
  const u = THREE.MathUtils.clamp((z - a[0]) / (b[0] - a[0] || 1), 0, 1);
  return { wt: a[3] + (b[3] - a[3]) * u, yt: a[4] + (b[4] - a[4]) * u, hw: a[1] + (b[1] - a[1]) * u, yb: a[2] + (b[2] - a[2]) * u };
}
// 윗면 패널 (앞유리/뒷유리/지붕): z0..z1, 폭 비율 k
function topPanel(stations, z0, z1, k = 0.9, out = 0.012, steps = 4) {
  const pos = [];
  for (let i = 0; i < steps; i++) {
    const za = z0 + (z1 - z0) * (i / steps), zb = z0 + (z1 - z0) * ((i + 1) / steps);
    const A = topAt(stations, za), B = topAt(stations, zb);
    quad(pos, [-A.wt * k, A.yt + out, za], [A.wt * k, A.yt + out, za], [B.wt * k, B.yt + out, zb], [-B.wt * k, B.yt + out, zb]);
  }
  return finish(pos);
}
// 옆 유리: 벨트 위 어깨면에서 윗면 가장자리까지. poly: [z, s(0=벨트, 1=윗면)]
function sideGlass(stations, polys, out = 0.012) {
  const pos = [];
  const pt = (side, z, s) => {
    const T = topAt(stations, z);
    const ys = T.yb + (T.yt - T.yb) * 0.55, ws = T.hw + (T.wt - T.hw) * 0.35;
    let x, y;
    if (s < 0.55) { const u = s / 0.55; x = T.hw + (ws - T.hw) * u; y = T.yb + (ys - T.yb) * u; }
    else { const u = (s - 0.55) / 0.45; x = ws + (T.wt - ws) * u; y = ys + (T.yt - ys) * u; }
    return [side * (x + out), y, z];
  };
  for (const side of [-1, 1]) for (const P of polys) {
    const v = P.map(([z, s]) => pt(side, z, s));
    for (let i = 1; i < v.length - 1; i++) {
      if (side > 0) pushTri(pos, v[0], v[i + 1], v[i]); else pushTri(pos, v[0], v[i], v[i + 1]);
    }
  }
  return finish(pos);
}

// ---------- 바퀴: 공유 지오메트리, steer → side → spin ----------
const wheelCache = new Map();
function wheelGeo(r, w, kind) {
  const key = r + ':' + w + ':' + kind;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const tire = new THREE.CylinderGeometry(r, r, w, 32, 1, false); tire.rotateZ(Math.PI / 2);
  const tp = tire.attributes.uv; void tp;
  const rimR = kind === 'wire' ? r * 0.8 : r * 0.72;
  const rim = new THREE.CylinderGeometry(rimR, rimR, 0.02, 32); rim.rotateZ(-Math.PI / 2); rim.translate(w / 2 + 0.004, 0, 0);
  const barrel = new THREE.CylinderGeometry(rimR, rimR, w * 0.96, 32, 1, true); barrel.rotateZ(Math.PI / 2);
  const disc = new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.02, 24); disc.rotateZ(Math.PI / 2);
  const hub = kind === 'wire'
    ? mergeGeometries([barrel.toNonIndexed(), disc.toNonIndexed()].map((g) => { g.deleteAttribute('uv'); return g; }))
    : barrel.toNonIndexed();
  if (kind === 'wire') { /* 스포크 휠: 허브 + 림 안쪽 */ }
  const out = { tire: tire.toNonIndexed(), rim: rim.toNonIndexed(), inner: hub.index ? hub.toNonIndexed() : hub };
  wheelCache.set(key, out);
  return out;
}
// spots: [x, z, front]
function addWheels(car, spots, r, w, kind, caliper) {
  const S = getShared();
  const G = wheelGeo(r, w, kind);
  const rimMat = kind === 'wire' ? S.rimWire : kind === 'aero' ? S.rimAero : S.rimSpoke;
  const innerMat = S.trim;
  const wheels = [];
  for (const [x, z, front] of spots) {
    const steer = new THREE.Group(); steer.position.set(x, r, z); car.add(steer);
    const side = new THREE.Group(); side.scale.x = Math.sign(x) || 1; steer.add(side);
    const spin = new THREE.Group(); side.add(spin);
    const t = new THREE.Mesh(G.tire, S.tire); t.castShadow = true; spin.add(t);
    spin.add(new THREE.Mesh(G.rim, rimMat));
    const inner = new THREE.Mesh(G.inner, kind === 'wire' ? rimMat : innerMat); spin.add(inner);
    if (kind === 'wire') {
      // 오토바이: 반대쪽 면도 스포크 원판
      const m2 = new THREE.Mesh(G.rim, rimMat); m2.scale.x = -1; spin.add(m2);
    }
    if (caliper) { const c = new THREE.Mesh(paint(box(w * 0.5, r * 0.42, 0.1, Math.sign(x) * w * 0.05, r * 0.32, -r * 0.25), '#c8201c'), S.chrome); steer.add(c); }
    // 기존 호출부와 호환: wheels 배열 원소의 rotation.x 가 바퀴 회전
    spin.steer = steer; spin.front = !!front;
    wheels.push(spin);
  }
  car.userData.wheels = wheels;
  car.userData.wheelR = r;
}

function seat(parts, x, z, color, sport = false) {
  parts.push(paint(placed(box(0.48, 0.12, 0.5), x, 0.5, z), color));
  parts.push(paint(placed(box(0.48, 0.58, 0.12), x, 0.82, z - 0.26, -0.12), color));
  parts.push(paint(placed(box(0.26, 0.16, 0.1), x, 1.16, z - 0.31), color));
  if (sport) for (const sd of [-1, 1]) parts.push(paint(placed(box(0.08, 0.5, 0.14), x + sd * 0.22, 0.82, z - 0.24, -0.12), color));
}

// ================= 911 실루엣 스포츠카 =================
export function createSportsCar(color = '#c81e2a') {
  const S = getShared();
  const car = new THREE.Group();
  car.name = 'bro-sports-car';
  const HL = 2.26, HW = 0.9;
  const lower = lowerBody({ hl: HL, hw: HW, sill: 0.2, arches: [1.36, -1.36], archR: 0.44, noseY: 0.6, tailY: 0.7, taper: [[1.5, HL, 0.86], [-1.8, -HL, 0.92]] });
  // 911: 낮은 둥근 앞머리, 펜더 위 원형 헤드램프, 완만한 후드, 뒤로 길게 떨어지는 패스트백, 넓은 뒷엉덩이
  const up = [
    [-HL, 0.82, 0.7, 0.7, 0.8],
    [-2.05, 0.9, 0.72, 0.8, 0.86],
    [-1.7, 0.93, 0.74, 0.8, 0.93],
    [-1.25, 0.92, 0.76, 0.66, 1.2],
    [-0.75, 0.9, 0.77, 0.6, 1.31],
    [-0.2, 0.89, 0.77, 0.6, 1.32],
    [0.25, 0.88, 0.76, 0.64, 1.22],
    [0.62, 0.88, 0.74, 0.74, 0.9],
    [1.1, 0.89, 0.7, 0.8, 0.74],
    [1.7, 0.88, 0.66, 0.76, 0.66],
    [2.08, 0.82, 0.62, 0.68, 0.6],
    [HL, 0.76, 0.6, 0.6, 0.56],
  ];
  const body = new THREE.Group(); car.add(body);
  const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; body.add(m); return m; };
  add(merged([paint(lower, color), paint(upperBody(up), color)]), S.paint);

  // 유리: 앞유리, 뒷유리(패스트백), 옆 유리
  const glass = [
    topPanel(up, 0.66, 0.24, 0.9),
    topPanel(up, -1.22, -1.72, 0.86),
    sideGlass(up, [
      [[0.5, 0.08], [0.18, 0.08], [0.12, 0.86], [0.3, 0.86]],
      [[0.1, 0.08], [-0.62, 0.08], [-0.62, 0.86], [0.04, 0.86]],
      [[-0.7, 0.1], [-1.12, 0.12], [-1.0, 0.8], [-0.7, 0.84]],
    ]),
  ];
  const gm = add(merged(glass), S.glass, false); gm.renderOrder = 2;
  // 911 패스트백 지붕: A필러부터 뒤 엔진 커버까지 이어지는 차체색 곡면
  const roofM = add(paint(topPanel(up, 0.25, -1.24, 0.93, 0.016, 8), color), S.paint);
  roofM.material = S.paintRoof;

  // 검정 트림: 휠아치 립, 앞 흡기구, 뒤 디퓨저, 사이드 스커트, 미러 베이스, 실내 바닥
  const trim = [];
  for (const zc of [1.36, -1.36]) for (const sd of [-1, 1]) {
    const lip = new THREE.TorusGeometry(0.455, 0.028, 6, 18, Math.PI);
    trim.push(paint(placed(lip, sd * (HW + 0.005), 0.2, zc, 0, Math.PI / 2), '#141518'));
    trim.push(paint(placed(new THREE.CircleGeometry(0.43, 18, 0, Math.PI), sd * (HW - 0.2), 0.2, zc, 0, Math.PI / 2), '#0c0d0f'));
  }
  for (const sd of [-1, 1]) trim.push(paint(box(0.06, 0.08, 2.2, sd * (HW - 0.01), 0.2, 0), '#141518'));
  trim.push(paint(box(1.2, 0.14, 0.06, 0, 0.34, HL + 0.005), '#0c0d0f'));
  for (const sd of [-1, 1]) trim.push(paint(box(0.3, 0.1, 0.05, sd * 0.62, 0.36, HL - 0.02), '#0c0d0f'));
  trim.push(paint(box(1.5, 0.16, 0.08, 0, 0.3, -HL - 0.005), '#141518'));
  for (let i = -3; i <= 3; i++) trim.push(paint(box(0.03, 0.14, 0.2, i * 0.2, 0.3, -HL - 0.06), '#0c0d0f'));
  trim.push(paint(box(1.5, 0.02, 2.2, 0, 0.42, -0.2), '#1b1a19'));
  add(merged(trim), S.trim);

  // 차체색 디테일: 사이드미러, 리어 엔진 그릴 루버, 도어 핸들 주변 없음
  const paintD = [];
  for (const sd of [-1, 1]) {
    paintD.push(paint(placed(box(0.2, 0.1, 0.13), sd * 1.0, 0.86, 0.5, 0, 0, 0), color));
    paintD.push(paint(box(0.08, 0.04, 0.1, sd * 0.9, 0.8, 0.5), color));
  }
  // 뒤 엔진 데크 루버
  for (let i = 0; i < 7; i++) paintD.push(paint(box(0.9, 0.018, 0.035, 0, 0.875 + i * 0.002, -1.82 - i * 0.055, -0.2), '#1a1c20'));
  // 앞 보닛 패널 라인
  for (const sd of [-1, 1]) paintD.push(paint(box(0.012, 0.01, 1.1, sd * 0.36, 0.735, 1.45), '#7a1018'));
  add(merged(paintD), S.paint);

  // 크롬/금속: 도어 라인, 핸들, 배기구, 번호판, 헤드램프 링, 연료 캡
  const chr = [];
  for (const sd of [-1, 1]) {
    chr.push(paint(box(0.01, 0.012, 1.1, sd * (HW + 0.004), 0.52, -0.2), '#5a0c12'));
    chr.push(paint(box(0.01, 0.34, 0.012, sd * (HW + 0.004), 0.5, 0.36), '#5a0c12'));
    chr.push(paint(box(0.01, 0.36, 0.012, sd * (HW + 0.004), 0.5, -0.76), '#5a0c12'));
    chr.push(paint(box(0.025, 0.03, 0.14, sd * (HW + 0.012), 0.68, -0.12), '#d5d9de'));
    chr.push(paint(placed(new THREE.TorusGeometry(0.19, 0.018, 8, 24), sd * 0.58, 0.672, 1.78, Math.PI / 2 - 0.22), '#d7dbe0'));
    chr.push(paint(placed(new THREE.CylinderGeometry(0.175, 0.175, 0.03, 20), sd * 0.58, 0.66, 1.78, -0.22), '#2a2d33'));
  }
  for (const x of [-0.2, 0.2]) chr.push(paint(placed(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 14), x, 0.32, -HL - 0.04, Math.PI / 2), '#c5cad0'));
  chr.push(paint(box(0.36, 0.13, 0.02, 0, 0.46, -HL - 0.012), '#eceadb'));
  chr.push(paint(box(0.36, 0.13, 0.02, 0, 0.3, HL + 0.012), '#eceadb'));
  chr.push(paint(placed(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 16), 0.5, 0.7, 1.45), '#bfc4ca'));
  add(merged(chr), S.chrome);

  // 램프: 원형 헤드램프 + 뒤 라이트 바
  const lamps = [];
  for (const sd of [-1, 1]) lamps.push(paint(placed(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 20), sd * 0.58, 0.69, 1.78, -0.12), '#fff6d8'));
  lamps.push(paint(box(1.62, 0.07, 0.03, 0, 0.74, -HL - 0.012), '#ff2222'));
  for (const sd of [-1, 1]) lamps.push(paint(box(0.12, 0.05, 0.03, sd * 0.72, 0.5, HL + 0.004), '#ffb02a'));
  add(merged(lamps), S.lamp, false);

  // 실내: 스포츠 시트, 대시보드, 스티어링, 계기판
  const interior = [];
  seat(interior, -0.36, -0.3, '#2a211c', true);
  seat(interior, 0.36, -0.3, '#2a211c', true);
  interior.push(paint(box(1.36, 0.1, 0.28, 0, 0.66, 0.22), '#1b1d22'));
  for (const x of [-0.36, 0, 0.36]) interior.push(paint(placed(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), x, 0.9, 0.33, Math.PI / 2 - 0.3), '#dfe3e8'));
  const sw = new THREE.TorusGeometry(0.17, 0.022, 8, 20); sw.rotateX(-0.5);
  interior.push(paint(placed(sw, -0.36, 0.9, 0.2), '#111316'));
  add(merged(interior), S.interior);

  addWheels(car, [[-0.8, 1.36, true], [0.8, 1.36, true], [-0.82, -1.36, false], [0.82, -1.36, false]], 0.35, 0.28, 'spoke', true);
  car.userData.body = body;
  return car;
}

// ================= 오토바이 =================
export function createMotorcycle() {
  const S = getShared();
  const bike = new THREE.Group();
  bike.name = 'bro-motorcycle';
  const C = '#1f4e8c';
  const body = new THREE.Group(); bike.add(body);
  const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; body.add(m); return m; };

  // 연료 탱크: 단면 로프트
  const tankSt = [
    [-0.22, 0.17, 0.72, 0.12, 0.9],
    [-0.05, 0.21, 0.7, 0.15, 0.95],
    [0.2, 0.22, 0.7, 0.16, 0.96],
    [0.42, 0.17, 0.74, 0.12, 0.93],
    [0.52, 0.1, 0.78, 0.06, 0.88],
  ];
  const tailSt = [
    [-1.02, 0.07, 0.66, 0.04, 0.76],
    [-0.8, 0.14, 0.64, 0.1, 0.8],
    [-0.5, 0.16, 0.66, 0.12, 0.8],
    [-0.28, 0.15, 0.7, 0.11, 0.82],
  ];
  // 펜더: 바퀴 둘레를 따라 짧은 판을 이어 붙인 호 (phi: 0 = 뒤, PI/2 = 위, PI = 앞)
  const fenderArc = (zc, a0, a1, w, n = 7) => { const out = []; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * ((i + 0.5) / n); const len = (a1 - a0) / n * 0.4 + 0.02; out.push(placed(box(w, 0.025, len), 0, 0.33 + Math.sin(a) * 0.4, zc - Math.cos(a) * 0.4, Math.PI / 2 - a)); } return out; };
  add(merged([
    paint(upperBody(tankSt), C),
    paint(upperBody(tailSt), C),
    ...fenderArc(0.8, Math.PI * 0.25, Math.PI * 0.95, 0.15).map((g) => paint(g, C)),
    ...fenderArc(-0.8, Math.PI * 0.1, Math.PI * 0.7, 0.17).map((g) => paint(g, C)),
    paint(box(0.2, 0.06, 0.2, 0, 0.9, 0.02), C),
  ]), S.paint);

  // 시트, 프레임, 엔진, 포크, 핸들, 배기, 스윙암
  const dark = [];
  dark.push(paint(box(0.28, 0.08, 0.6, 0, 0.8, -0.42), '#141619'));
  dark.push(paint(box(0.22, 0.06, 0.2, 0, 0.84, -0.78, -0.25), '#141619'));
  for (const sd of [-1, 1]) {
    dark.push(paint(box(0.035, 0.05, 1.0, sd * 0.12, 0.66, -0.05, 0.08), '#2a2d33'));
    dark.push(paint(box(0.04, 0.62, 0.045, sd * 0.1, 0.66, 0.66, 0.42), '#c3c9d0')); // 포크
    dark.push(paint(box(0.05, 0.26, 0.06, sd * 0.11, 0.42, 0.74, 0.42), '#1c1e22'));
    dark.push(paint(box(0.03, 0.08, 0.62, sd * 0.12, 0.4, -0.48, 0.06), '#8d949c')); // 스윙암
    dark.push(paint(placed(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), sd * 0.22, 1.02, 0.46, 0, 0, Math.PI / 2), '#1c1e22')); // 미러 대
    dark.push(paint(placed(new THREE.SphereGeometry(0.06, 10, 8), sd * 0.33, 1.12, 0.45, 0, 0, 0, 1, 1.3, 0.35), '#15171a'));
    dark.push(paint(box(0.1, 0.04, 0.04, sd * 0.36, 1.06, 0.44), '#0d0e10'));
  }
  dark.push(paint(box(0.74, 0.035, 0.035, 0, 1.06, 0.44), '#1c1e22'));
  dark.push(paint(box(0.1, 0.08, 0.06, 0, 0.98, 0.5), '#2a2d33'));
  // 엔진 블록 + 실린더
  dark.push(paint(box(0.34, 0.26, 0.42, 0, 0.4, -0.02), '#4a4f57'));
  dark.push(paint(placed(box(0.3, 0.3, 0.26), 0, 0.6, 0.12, -0.35), '#5a606a'));
  for (let i = 0; i < 7; i++) dark.push(paint(placed(box(0.38, 0.014, 0.32), 0, 0.5 + i * 0.036, 0.12 - i * 0.012, -0.35), '#9aa1aa'));
  dark.push(paint(placed(new THREE.CylinderGeometry(0.11, 0.11, 0.4, 16), 0, 0.42, -0.02, 0, 0, Math.PI / 2), '#6b717a'));
  // 배기: 헤더 + 머플러
  dark.push(paint(placed(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 10), 0.12, 0.5, 0.3, 0.9), '#c9ced5'));
  dark.push(paint(placed(new THREE.CylinderGeometry(0.055, 0.065, 0.85, 14), 0.22, 0.36, -0.38, Math.PI / 2 - 0.08), '#d3d8de'));
  dark.push(paint(placed(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14), 0.22, 0.39, -0.81, Math.PI / 2), '#1a1c20'));
  // 체인, 스프로킷
  dark.push(paint(placed(new THREE.TorusGeometry(0.13, 0.012, 6, 20), -0.15, 0.34, -0.8, 0, Math.PI / 2), '#555b63'));
  dark.push(paint(box(0.015, 0.012, 0.62, -0.15, 0.46, -0.5), '#3a3e45'));
  dark.push(paint(box(0.015, 0.012, 0.62, -0.15, 0.22, -0.5), '#3a3e45'));
  // 번호판, 계기
  dark.push(paint(box(0.2, 0.14, 0.02, 0, 0.62, -1.04, 0.35), '#eceadb'));
  dark.push(paint(placed(box(0.16, 0.03, 0.1), 0, 1.0, 0.52, -0.5), '#0e1013'));
  // 스탠드
  dark.push(paint(box(0.025, 0.34, 0.025, -0.16, 0.17, -0.1, 0, 0, -0.35), '#1c1e22'));
  add(merged(dark), S.chrome);

  const lamps = [
    paint(placed(new THREE.CylinderGeometry(0.12, 0.13, 0.08, 20), 0, 0.9, 0.66, Math.PI / 2), '#fff4cc'),
    paint(box(0.16, 0.06, 0.03, 0, 0.76, -1.0, 0.3), '#ff3030'),
  ];
  for (const sd of [-1, 1]) lamps.push(paint(box(0.06, 0.03, 0.03, sd * 0.2, 0.84, 0.6), '#ffb02a'));
  add(merged(lamps), S.lamp, false);
  const hl = new THREE.Mesh(paint(placed(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 20), 0, 0.9, 0.62, Math.PI / 2), '#c9ced5'), S.chrome);
  body.add(hl);

  addWheels(bike, [[0, 0.8, true], [0, -0.8, false]], 0.33, 0.11, 'wire', false);
  bike.userData.body = body;
  return bike;
}

// ================= 자율주행 세단 =================
export function createSedan() {
  const S = getShared();
  const car = new THREE.Group();
  car.name = 'bro-fsd-sedan';
  const color = '#e9edf1';
  const HL = 2.34, HW = 0.94;
  const body = new THREE.Group(); car.add(body);
  const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; body.add(m); return m; };
  const lower = lowerBody({ hl: HL, hw: HW, sill: 0.18, arches: [1.45, -1.45], archR: 0.43, noseY: 0.56, tailY: 0.66, taper: [[1.6, HL, 0.84], [-1.9, -HL, 0.9]] });
  // 매끈한 패스트백, 그릴 없는 앞머리
  const up = [
    [-HL, 0.84, 0.66, 0.66, 0.74],
    [-2.15, 0.92, 0.7, 0.76, 0.8],
    [-1.8, 0.94, 0.74, 0.7, 0.98],
    [-1.35, 0.95, 0.78, 0.64, 1.26],
    [-0.85, 0.95, 0.8, 0.62, 1.4],
    [-0.2, 0.95, 0.8, 0.62, 1.42],
    [0.35, 0.94, 0.79, 0.64, 1.36],
    [0.8, 0.93, 0.76, 0.74, 1.02],
    [1.3, 0.93, 0.72, 0.82, 0.8],
    [1.85, 0.9, 0.66, 0.78, 0.66],
    [2.18, 0.84, 0.6, 0.7, 0.58],
    [HL, 0.76, 0.56, 0.6, 0.52],
  ];
  const shellM = add(merged([paint(lower, color), paint(upperBody(up), color)]), S.paint);
  shellM.userData.cabinHide = true; // 윗면이 막혀 있어 실내 시점에서는 숨긴다

  // 유리: 앞유리, 옆유리 (짙은 틴트)
  const glass = [
    topPanel(up, 0.86, 0.34, 0.9),
    sideGlass(up, [
      [[0.66, 0.08], [0.02, 0.06], [0.02, 0.9], [0.36, 0.9]],
      [[-0.04, 0.06], [-0.78, 0.06], [-0.78, 0.9], [-0.04, 0.9]],
      [[-0.84, 0.06], [-1.36, 0.1], [-1.2, 0.86], [-0.84, 0.9]],
    ]),
  ];
  const gm = add(merged(glass), S.glass, false); gm.renderOrder = 2;
  gm.userData.cabinGlass = true;
  // 짙은 틴트 유리 지붕 + 뒷유리까지 이어지는 글라스: 반사·불투명도를 높여 실내가 비치지 않게
  const roof = topPanel(up, 0.36, -1.86, 0.94, 0.014, 8);
  const rm = add(roof, S.roofGlass, false); rm.renderOrder = 3;
  rm.userData.cabinHide = true;
  // 차체색 지붕 테두리 프레임
  const frame = [];
  const rail = (z0, z1) => {
    for (let i = 0; i < 6; i++) {
      const za = z0 + (z1 - z0) * (i / 6), zb = z0 + (z1 - z0) * ((i + 1) / 6);
      const A = topAt(up, za), B = topAt(up, zb);
      for (const sd of [-1, 1]) frame.push(paint(placed(box(0.07, 0.035, Math.hypot(zb - za, B.yt - A.yt) + 0.01), sd * (A.wt * 0.97), (A.yt + B.yt) / 2 + 0.02, (za + zb) / 2, -Math.atan2(B.yt - A.yt, zb - za)), color));
    }
  };
  rail(0.4, -1.86);
  { const A = topAt(up, 0.36); frame.push(paint(box(A.wt * 2, 0.035, 0.07, 0, A.yt + 0.02, 0.36), color)); }
  { const A = topAt(up, -1.86); frame.push(paint(box(A.wt * 2, 0.035, 0.07, 0, A.yt + 0.02, -1.86), color)); }
  const frameM = add(merged(frame), S.paint);
  frameM.userData.cabinHide = true;

  // 트림: 휠아치, 하부, 사이드 미러(검정), 디퓨저
  const trim = [];
  for (const zc of [1.45, -1.45]) for (const sd of [-1, 1]) {
    trim.push(paint(placed(new THREE.TorusGeometry(0.445, 0.022, 6, 18, Math.PI), sd * (HW + 0.004), 0.18, zc, 0, Math.PI / 2), '#15171a'));
    trim.push(paint(placed(new THREE.CircleGeometry(0.42, 18, 0, Math.PI), sd * (HW - 0.2), 0.18, zc, 0, Math.PI / 2), '#0c0d0f'));
  }
  for (const sd of [-1, 1]) {
    trim.push(paint(box(0.05, 0.07, 2.4, sd * (HW - 0.01), 0.18, 0), '#15171a'));
    trim.push(paint(placed(box(0.18, 0.08, 0.12), sd * 1.02, 0.92, 0.66), '#15171a'));
  }
  trim.push(paint(box(1.5, 0.1, 0.06, 0, 0.24, HL + 0.004), '#15171a'));
  trim.push(paint(box(1.6, 0.14, 0.08, 0, 0.28, -HL - 0.004), '#15171a'));
  trim.push(paint(box(1.6, 0.02, 2.6, 0, 0.42, -0.2), '#1b1a19'));
  add(merged(trim), S.trim);

  // 디테일: 도어 라인, 플러시 핸들, 충전구, 번호판
  const det = [];
  for (const sd of [-1, 1]) {
    for (const z of [0.72, -0.02, -0.82]) det.push(paint(box(0.01, 0.46, 0.012, sd * (HW + 0.004), 0.5, z), '#8b9199'));
    for (const z of [0.3, -0.5]) det.push(paint(box(0.02, 0.025, 0.14, sd * (HW + 0.01), 0.72, z), '#2a2d33'));
  }
  det.push(paint(box(0.02, 0.1, 0.12, -(HW + 0.004), 0.66, -1.8), '#2a2d33'));
  det.push(paint(box(0.36, 0.13, 0.02, 0, 0.44, -HL - 0.012), '#eceadb'));
  det.push(paint(box(0.36, 0.13, 0.02, 0, 0.32, HL + 0.012), '#eceadb'));
  add(merged(det), S.chrome);

  // 램프: 얇은 헤드램프, 전폭 테일 라이트 바
  const lamps = [];
  for (const sd of [-1, 1]) lamps.push(paint(box(0.56, 0.035, 0.03, sd * 0.56, 0.58, 2.2, 0, sd * 0.22), '#f4fbff'));
  lamps.push(paint(box(1.66, 0.045, 0.03, 0, 0.76, -HL - 0.012), '#e12626'));
  add(merged(lamps), S.lamp, false);

  // 실내: 흰 시트 4개, 대시보드, 스티어링
  const interior = [];
  seat(interior, -0.38, -0.1, '#f1f1ee');
  seat(interior, 0.38, -0.1, '#f1f1ee');
  seat(interior, -0.38, -1.05, '#e6e6e2');
  seat(interior, 0.38, -1.05, '#e6e6e2');
  interior.push(paint(box(1.62, 0.16, 0.36, 0, 0.84, 0.86), '#20242a'));
  interior.push(paint(box(1.62, 0.03, 0.1, 0, 0.93, 0.74), '#3a2f28'));
  const sw = new THREE.TorusGeometry(0.17, 0.022, 8, 20); sw.rotateX(-0.5);
  interior.push(paint(placed(sw, -0.38, 0.94, 0.56), '#15171a'));
  add(merged(interior), S.interior);

  // 가운데 큰 터치스크린: 운전석 쪽(-z 면)에 화면
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 160;
  const sg = sc.getContext('2d');
  sg.fillStyle = '#0b1a2b'; sg.fillRect(0, 0, 256, 160);
  sg.fillStyle = '#1f4f7a'; sg.fillRect(8, 8, 150, 144);
  sg.strokeStyle = '#7fd4ff'; sg.lineWidth = 6; sg.beginPath(); sg.moveTo(40, 140); sg.lineTo(70, 80); sg.lineTo(60, 40); sg.lineTo(120, 20); sg.stroke();
  sg.fillStyle = '#ffd23f'; sg.beginPath(); sg.arc(40, 140, 8, 0, Math.PI * 2); sg.fill();
  sg.fillStyle = '#eaf6ff'; sg.font = 'bold 30px sans-serif'; sg.fillText('FSD', 170, 50);
  sg.font = 'bold 22px sans-serif'; sg.fillText('25 min', 166, 90);
  sg.fillStyle = '#3ecf6a'; sg.fillRect(168, 110, 76, 30);
  const sct = new THREE.CanvasTexture(sc); sct.colorSpace = THREE.SRGBColorSpace;
  const dark = new THREE.MeshStandardMaterial({ color: '#111418', roughness: 0.4 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.4, 0.03), [dark, dark, dark, dark, dark, new THREE.MeshBasicMaterial({ map: sct })]);
  screen.position.set(0.0, 1.06, 0.7);
  screen.rotation.x = -0.18;
  screen.name = 'bro-sedan-screen';
  body.add(screen);
  const stalk = new THREE.Mesh(box(0.05, 0.14, 0.05, 0, 0.84, 0.72), S.trim);
  body.add(stalk);

  addWheels(car, [[-0.84, 1.45, true], [0.84, 1.45, true], [-0.84, -1.45, false], [0.84, -1.45, false]], 0.35, 0.25, 'aero', false);
  car.userData.body = body;
  car.userData.screen = { canvas: sc, texture: sct };
  return car;
}

// 차량 위 안내 화살표 (스포츠카·오토바이·FSD 공용)
export function createBounceArrow(color = '#ffd23f', scale = 1.35) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.65, 4), m);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.2;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), m);
  stem.position.y = 0.7;
  g.add(cone, stem);
  g.scale.setScalar(scale);
  return g;
}
