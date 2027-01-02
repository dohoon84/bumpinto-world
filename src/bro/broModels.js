// [bro-models] BRO 주차장 차량 절차 생성 모델. 로고 없음. 재질별로 지오메트리를 합쳐 드로우콜을 줄인다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const lambert = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
const basic = (color) => new THREE.MeshBasicMaterial({ color });

// 단면 윤곽 (반폭 비율, 높이 비율). 아래→옆→어깨→지붕 가장자리→지붕 중앙
const PROFILE = [[0.86, 0], [1, 0.18], [1, 0.62], [0.9, 0.86], [0.62, 1], [0, 1.02]];

// stations: [z, halfWidth, bottomY, topY]
function loft(stations, profile = PROFILE) {
  const ring = [];
  for (const [u, v] of profile) ring.push([u, v]);
  for (let i = profile.length - 2; i >= 1; i--) ring.push([-profile[i][0], profile[i][1]]);
  const n = ring.length;
  const pos = [], idx = [];
  for (const [z, hw, yb, yt] of stations) {
    for (const [u, v] of ring) pos.push(u * hw, yb + (yt - yb) * v, z);
  }
  for (let s = 0; s < stations.length - 1; s++) {
    for (let i = 0; i < n; i++) {
      const a = s * n + i, b = s * n + (i + 1) % n, c = (s + 1) * n + i, d = (s + 1) * n + (i + 1) % n;
      idx.push(a, c, b, b, c, d);
    }
  }
  // 앞뒤 마개
  for (const [s, flip] of [[0, false], [stations.length - 1, true]]) {
    const base = pos.length / 3;
    const [z, hw, yb, yt] = stations[s];
    pos.push(0, (yb + yt) / 2, z);
    for (const [u, v] of ring) pos.push(u * hw, yb + (yt - yb) * v, z);
    for (let i = 0; i < n; i++) {
      const a = base + 1 + i, b = base + 1 + (i + 1) % n;
      if (flip) idx.push(base, a, b); else idx.push(base, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (!geo.index) geo = geo.toNonIndexed();
  return geo;
}

function placed(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.scale(sx, sy, sz);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}

function merged(list) {
  const clean = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(k)) n.deleteAttribute(k);
    if (!n.attributes.normal) n.computeVertexNormals();
    return n;
  });
  return mergeGeometries(clean, false);
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// 바퀴 하나를 정점 색으로 합친다. style: 'spoke' | 'aero'
function wheelGeo(r, width, style, caliper) {
  const parts = [];
  const tire = new THREE.CylinderGeometry(r, r, width, 24); tire.rotateZ(Math.PI / 2);
  parts.push(paint(tire, '#141619'));
  if (style === 'spoke') {
    const rim = new THREE.CylinderGeometry(r * 0.7, r * 0.7, width * 0.9, 24); rim.rotateZ(Math.PI / 2);
    parts.push(paint(rim, '#2a2d33'));
    for (const side of [-1, 1]) {
      const lip = new THREE.TorusGeometry(r * 0.68, 0.018, 6, 24); lip.rotateY(Math.PI / 2);
      parts.push(paint(placed(lip, side * width * 0.5, 0, 0), '#dfe3e8'));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const sp = box(width * 0.25, r * 0.62, 0.07);
        sp.rotateX(a);
        sp.translate(0, Math.cos(a) * r * 0.34, -Math.sin(a) * r * 0.34);
        parts.push(paint(placed(sp, side * width * 0.42, 0, 0), '#e9ecf0'));
      }
      const hub = new THREE.CylinderGeometry(r * 0.16, r * 0.16, width * 0.3, 12); hub.rotateZ(Math.PI / 2);
      parts.push(paint(placed(hub, side * width * 0.5, 0, 0), '#aeb4bd'));
    }
  } else {
    // 에어로 휠: 밝은 원판에 어두운 슬롯
    for (const side of [-1, 1]) {
      const disc = new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.02, 24); disc.rotateZ(Math.PI / 2);
      parts.push(paint(placed(disc, side * width * 0.5, 0, 0), '#cfd5dc'));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const slot = box(0.025, r * 0.34, 0.06);
        slot.rotateX(a);
        slot.translate(0, Math.cos(a) * r * 0.42, -Math.sin(a) * r * 0.42);
        parts.push(paint(placed(slot, side * (width * 0.5 + 0.012), 0, 0), '#3a3f46'));
      }
      const hub = new THREE.CylinderGeometry(r * 0.12, r * 0.12, 0.03, 12); hub.rotateZ(Math.PI / 2);
      parts.push(paint(placed(hub, side * (width * 0.5 + 0.01), 0, 0), '#8d939c'));
    }
  }
  if (caliper) {
    const cal = box(width * 0.45, r * 0.46, 0.09);
    parts.push(paint(placed(cal, 0, r * 0.3, -r * 0.22), '#d21f1f'));
  }
  return merged(parts);
}

function addWheels(car, spots, r, width, style, caliper) {
  const geo = wheelGeo(r, width, style, caliper);
  const m = lambert('#ffffff', { vertexColors: true });
  const wheels = [];
  for (const [x, z] of spots) {
    const pivot = new THREE.Group();
    pivot.position.set(x, r, z);
    pivot.add(new THREE.Mesh(geo, m));
    car.add(pivot);
    wheels.push(pivot);
  }
  car.userData.wheels = wheels;
}

function seat(parts, x, z, color) {
  parts.push(paint(placed(box(0.46, 0.12, 0.5), x, 0.5, z), color));
  parts.push(paint(placed(box(0.46, 0.56, 0.12), x, 0.8, z - 0.26), color));
  parts.push(paint(placed(box(0.24, 0.16, 0.1), x, 1.14, z - 0.28), color));
}

export function createSportsCar(color = '#c81e2a') {
  const car = new THREE.Group();
  car.name = 'bro-sports-car';
  // 911: 낮은 앞머리, 완만하게 솟는 후드, 뒤로 길게 떨어지는 패스트백, 넓은 뒷펜더
  const body = loft([
    [2.28, 0.62, 0.2, 0.46],
    [2.15, 0.84, 0.16, 0.56],
    [1.8, 0.9, 0.15, 0.64],
    [1.35, 0.9, 0.15, 0.7],
    [0.9, 0.88, 0.15, 0.74],
    [0.3, 0.9, 0.15, 0.76],
    [-0.4, 0.95, 0.15, 0.78],
    [-1.0, 1.0, 0.15, 0.78],
    [-1.5, 1.01, 0.15, 0.74],
    [-2.0, 0.96, 0.17, 0.68],
    [-2.2, 0.84, 0.2, 0.6],
  ]);
  const cabin = loft([
    [0.62, 0.66, 0.72, 0.8],
    [0.2, 0.7, 0.74, 1.2],
    [-0.3, 0.7, 0.76, 1.3],
    [-0.8, 0.72, 0.76, 1.27],
    [-1.4, 0.78, 0.74, 1.1],
    [-1.9, 0.74, 0.68, 0.84],
    [-2.05, 0.66, 0.66, 0.74],
  ]);
  const paintParts = [paint(body, color)];
  // 사이드미러
  for (const s of [-1, 1]) {
    paintParts.push(paint(placed(box(0.2, 0.1, 0.12), s * 0.98, 0.86, 0.42), color));
    paintParts.push(paint(placed(box(0.04, 0.04, 0.16), s * 0.88, 0.8, 0.46), '#1a1c20'));
  }
  // 앞 범퍼 립, 뒤 범퍼
  const darkParts = [
    paint(placed(box(1.6, 0.08, 0.18), 0, 0.17, 2.2), '#15171a'),
    paint(placed(box(1.75, 0.14, 0.12), 0, 0.26, -2.2), '#15171a'),
    paint(placed(box(0.7, 0.12, 0.04), 0, 0.36, 2.24), '#0c0d0f'),
  ];
  car.add(new THREE.Mesh(merged(paintParts), lambert('#ffffff', { vertexColors: true })));
  car.add(new THREE.Mesh(merged(darkParts), lambert('#ffffff', { vertexColors: true })));

  // 유리: 온실 전체 + 지붕은 차체색 패널을 가운데 얹어 유리창처럼 보이게
  const glassMesh = new THREE.Mesh(cabin, new THREE.MeshPhysicalMaterial({ color: '#6f9fc4', transparent: true, opacity: 0.55, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false }));
  glassMesh.renderOrder = 2;
  car.add(glassMesh);
  const roofPanel = loft([
    [-0.15, 0.56, 1.27, 1.32],
    [-0.8, 0.56, 1.25, 1.3],
    [-1.2, 0.56, 1.16, 1.21],
  ]);
  car.add(new THREE.Mesh(roofPanel, lambert(color)));

  const lamps = [];
  for (const s of [-1, 1]) {
    const lamp = new THREE.SphereGeometry(0.17, 18, 12); lamp.scale(1, 0.85, 0.35);
    lamps.push(paint(placed(lamp, s * 0.58, 0.6, 2.0), '#fff7dc'));
    const ring = new THREE.TorusGeometry(0.18, 0.022, 6, 20);
    lamps.push(paint(placed(ring, s * 0.58, 0.6, 2.03), '#c9ced6'));
  }
  lamps.push(paint(placed(box(1.7, 0.09, 0.04), 0, 0.6, -2.2), '#ff2a2a'));
  car.add(new THREE.Mesh(merged(lamps), basic('#ffffff')));
  car.children[car.children.length - 1].material.vertexColors = true;

  const interior = [];
  seat(interior, -0.36, -0.35, '#2a211c');
  seat(interior, 0.36, -0.35, '#2a211c');
  interior.push(paint(placed(box(1.5, 0.16, 0.36), 0, 0.78, 0.5), '#1b1d22'));
  interior.push(paint(placed(box(1.5, 0.04, 1.2), 0, 0.42, -0.2), '#23201d'));
  const sw = new THREE.TorusGeometry(0.17, 0.022, 8, 20); sw.rotateX(-0.45);
  interior.push(paint(placed(sw, -0.36, 0.86, 0.22), '#111316'));
  car.add(new THREE.Mesh(merged(interior), lambert('#ffffff', { vertexColors: true })));

  addWheels(car, [[-0.86, 1.38], [0.86, 1.38], [-0.9, -1.38], [0.9, -1.38]], 0.35, 0.3, 'spoke', true);
  return car;
}

export function createMotorcycle() {
  const bike = new THREE.Group();
  bike.name = 'bro-motorcycle';
  const tank = new THREE.SphereGeometry(0.3, 18, 12); tank.scale(0.75, 0.62, 1.25);
  const tail = loft([
    [-0.25, 0.16, 0.62, 0.78],
    [-0.7, 0.15, 0.6, 0.8],
    [-1.0, 0.08, 0.62, 0.76],
  ]);
  const fender = new THREE.SphereGeometry(0.36, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); fender.scale(0.32, 0.5, 1);
  const paintParts = [
    paint(placed(tank, 0, 0.8, 0.18), '#1f4e8c'),
    paint(tail, '#1f4e8c'),
    paint(placed(fender, 0, 0.5, 0.78), '#1f4e8c'),
    paint(placed(fender, 0, 0.5, -0.78, 0, Math.PI), '#1f4e8c'),
  ];
  const dark = [
    paint(placed(box(0.3, 0.08, 0.62), 0, 0.76, -0.42), '#16181c'),
    paint(placed(box(0.34, 0.34, 0.46), 0, 0.46, 0.02), '#3a3e45'),
    paint(placed(box(0.7, 0.035, 0.035), 0, 1.08, 0.46), '#16181c'),
    paint(placed(box(0.05, 0.42, 0.05), -0.12, 0.72, 0.62, 0.35), '#b9c0c8'),
    paint(placed(box(0.05, 0.42, 0.05), 0.12, 0.72, 0.62, 0.35), '#b9c0c8'),
    paint(placed(new THREE.CylinderGeometry(0.045, 0.05, 0.9, 10), 0.2, 0.36, -0.35, Math.PI / 2), '#c5ccd4'),
    paint(placed(box(0.06, 0.3, 0.5), 0, 0.5, -0.45), '#2b2e34'),
  ];
  for (const s of [-1, 1]) dark.push(paint(placed(box(0.12, 0.05, 0.05), s * 0.38, 1.08, 0.46), '#0d0e10'));
  bike.add(new THREE.Mesh(merged(paintParts), lambert('#ffffff', { vertexColors: true })));
  bike.add(new THREE.Mesh(merged(dark), lambert('#ffffff', { vertexColors: true })));
  const lights = [
    paint(placed(new THREE.SphereGeometry(0.12, 14, 10), 0, 0.86, 0.7, 0, 0, 0, 1, 1, 0.5), '#fff4cc'),
    paint(placed(box(0.14, 0.06, 0.03), 0, 0.74, -1.0), '#ff3030'),
  ];
  const lm = new THREE.Mesh(merged(lights), basic('#ffffff'));
  lm.material.vertexColors = true;
  bike.add(lm);
  addWheels(bike, [[0, 0.78], [0, -0.78]], 0.33, 0.12, 'spoke', false);
  return bike;
}

export function createSedan() {
  const car = new THREE.Group();
  car.name = 'bro-fsd-sedan';
  const color = '#e9edf1';
  // 매끈한 패스트백, 그릴 없는 앞머리
  const body = loft([
    [2.35, 0.6, 0.2, 0.42],
    [2.2, 0.86, 0.16, 0.52],
    [1.85, 0.93, 0.15, 0.62],
    [1.3, 0.95, 0.15, 0.72],
    [0.6, 0.95, 0.15, 0.78],
    [-0.2, 0.96, 0.15, 0.8],
    [-1.0, 0.97, 0.15, 0.8],
    [-1.7, 0.95, 0.16, 0.76],
    [-2.15, 0.88, 0.18, 0.68],
    [-2.3, 0.72, 0.22, 0.6],
  ]);
  const cabin = loft([
    [1.05, 0.66, 0.72, 0.8],
    [0.45, 0.74, 0.76, 1.22],
    [-0.2, 0.76, 0.78, 1.4],
    [-0.9, 0.76, 0.78, 1.4],
    [-1.6, 0.74, 0.76, 1.2],
    [-2.1, 0.66, 0.68, 0.82],
  ]);
  const paintParts = [paint(body, color)];
  for (const s of [-1, 1]) {
    paintParts.push(paint(placed(box(0.2, 0.09, 0.12), s * 1.0, 0.9, 0.62), color));
  }
  paintParts.push(paint(placed(box(1.6, 0.1, 0.1), 0, 0.24, 2.28), color));
  car.add(new THREE.Mesh(merged(paintParts), lambert('#ffffff', { vertexColors: true })));
  // 유리 지붕: 온실 전체를 유리로
  const glassMesh = new THREE.Mesh(cabin, new THREE.MeshPhysicalMaterial({ color: '#3d5568', transparent: true, opacity: 0.5, roughness: 0.06, side: THREE.DoubleSide, depthWrite: false }));
  glassMesh.renderOrder = 2;
  car.add(glassMesh);
  const lamps = [];
  for (const s of [-1, 1]) lamps.push(paint(placed(box(0.5, 0.05, 0.04), s * 0.58, 0.56, 2.2, 0, s * 0.25), '#f4fbff'));
  lamps.push(paint(placed(box(1.6, 0.06, 0.04), 0, 0.66, -2.26), '#e12626'));
  const lm = new THREE.Mesh(merged(lamps), basic('#ffffff'));
  lm.material.vertexColors = true;
  car.add(lm);

  const interior = [];
  seat(interior, -0.38, -0.1, '#f1f1ee');
  seat(interior, 0.38, -0.1, '#f1f1ee');
  seat(interior, -0.38, -1.05, '#e6e6e2');
  seat(interior, 0.38, -1.05, '#e6e6e2');
  interior.push(paint(placed(box(1.6, 0.14, 0.34), 0, 0.8, 0.78), '#20242a'));
  const sw = new THREE.TorusGeometry(0.17, 0.022, 8, 20); sw.rotateX(-0.5);
  interior.push(paint(placed(sw, -0.38, 0.9, 0.5), '#15171a'));
  car.add(new THREE.Mesh(merged(interior), lambert('#ffffff', { vertexColors: true })));
  // 가운데 큰 터치스크린
  const screen = new THREE.Mesh(box(0.46, 0.3, 0.025), basic('#8fd0ff'));
  screen.position.set(0.02, 0.98, 0.62);
  screen.rotation.x = -0.15;
  car.add(screen);
  addWheels(car, [[-0.84, 1.42], [0.84, 1.42], [-0.84, -1.42], [0.84, -1.42]], 0.35, 0.26, 'aero', false);
  return car;
}
