// [incheon] 제1터미널 3층 출발층 도로와 1층 도착층 앞 도로 — 차선, 연석, 횡단보도, 표지, 기둥 번호, 화단.
import * as THREE from 'three';
import { GeoBuf, hex3 } from './myeongdongGeo.js';
import { SignAtlas } from './incheonDetails.js';
import { INCHEON_T1 as T, INCHEON_Y3 as Y3 } from './incheonFlags.js';

const C = hex3;

export function addIncheonRoads(root, solidMat, owned) {
  const b = new GeoBuf({ uv: false, color: true });
  const atlas = new SignAtlas();
  const plates = new SignAtlas({ cols: 8, rows: 10, cw: 256, ch: 200 });
  const W = C('#f5f5ef'), YEL = C('#f2c94c');
  const flat = (x0, z0, x1, z1, y, col) => b.quad([T.x + x0, y, T.z + z1], [T.x + x1, y, T.z + z1], [T.x + x1, y, T.z + z0], [T.x + x0, y, T.z + z0], undefined, col);
  const box = (x, y, z, sx, sy, sz, col) => b.box(T.x + x, y, T.z + z, sx, sy, sz, 0, undefined, col);
  const L3 = Y3 + 0.045, L1 = 0.085;

  const crosswalk = (cx, z0, z1, y, width = 4.5) => {
    for (let z = z0; z + 0.6 <= z1; z += 1.3) flat(cx - width / 2, z, cx + width / 2, z + 0.7, y, W);
  };
  const dashed = (x0, x1, z, y, col = W) => {
    for (let x = x0; x < x1; x += 8) flat(x, z - 0.12, Math.min(x + 4.2, x1), z + 0.12, y, col);
  };
  const arrow = (x, z, dir, y) => {
    // 진행 방향(±x) 바닥 화살표
    const s = dir;
    flat(Math.min(x - 1.6 * s, x + 0.8 * s), z - 0.16, Math.max(x - 1.6 * s, x + 0.8 * s), z + 0.16, y, W);
    const base = x + 0.8 * s, tip = x + 2.2 * s;
    const pts = [[base, z - 0.65], [tip, z], [base, z + 0.65]];
    // 위에서 볼 때 반시계
    const pos = [];
    for (const [px, pz] of pts) pos.push(T.x + px, y, T.z + pz);
    b.raw(pos, s > 0 ? [0, 2, 1] : [0, 1, 2], [0, 1, 0, 0, 1, 0, 0, 1, 0], null, W);
  };

  // ---------- 3층 출발층 ----------
  flat(-200, 74, 200, 81.6, Y3 + 0.035, C('#e3ded2'));
  for (let x = -200; x <= 200; x += 4) flat(x, 74.2, x + 0.06, 81.6, Y3 + 0.04, C('#c7c0b1'));
  for (const z of [76.5, 79]) flat(-200, z, 200, z + 0.06, Y3 + 0.04, C('#c7c0b1'));
  flat(-200, 80.7, 200, 81.1, L3, YEL);                 // 점자 안내 띠
  box(0, Y3 + 0.06, 81.8, 400, 0.12, 0.4, C('#f2f2ee')); // 터미널 쪽 연석
  flat(-200, 82.15, 200, 82.35, L3, YEL);

  flat(-200, 89.65, 200, 89.9, L3, W);
  dashed(-196, 196, 101.0, L3);
  flat(-200, 103.0, 200, 103.2, L3, W);
  box(0, Y3 + 0.06, 103.4, 400, 0.12, 0.4, C('#f2f2ee'));
  flat(-200, 103.6, 200, 105.5, Y3 + 0.035, C('#ddd8cc')); // 바깥쪽 섬 인도

  // 하차 칸: 안쪽 차선(터미널 쪽)에 정류 구역, 가운데는 기존 3층 버스 하차 자리
  const bay = (cx, cz, len, wid, edge) => {
    const x0 = cx - len / 2, x1 = cx + len / 2, z0 = cz - wid / 2, z1 = cz + wid / 2;
    flat(x0, z0, x1, z0 + 0.16, L3 + 0.006, edge); flat(x0, z1 - 0.16, x1, z1, L3 + 0.006, edge);
    flat(x0, z0, x0 + 0.16, z1, L3 + 0.006, edge); flat(x1 - 0.16, z0, x1, z1, L3 + 0.006, edge);
  };
  bay(0, 95, 22, 3.4, C('#ffffff'));
  atlas.add(['버스 하차', 'BUS DROP-OFF'], 6, 3, T.x, Y3 + 0.07, T.z + 95, { floor: true, bg: '#2f68b5' });

  const stops = [
    { x: -150, type: 'bus' }, { x: -120, type: 'car' }, { x: -90, type: 'taxi' }, { x: -60, type: 'car' },
    { x: -30, type: 'bus' }, { x: 30, type: 'taxi' }, { x: 60, type: 'car' }, { x: 90, type: 'bus' },
    { x: 120, type: 'taxi' }, { x: 150, type: 'car' }
  ];

  const style = {
    bus: { lines: ['버스', 'BUS'], bg: '#1268a8', fg: '#ffffff' },
    taxi: { lines: ['택시', 'TAXI'], bg: '#d98216', fg: '#ffffff' },
    car: { lines: ['승용차', 'DEPARTURES'], bg: '#167a62', fg: '#ffffff' },
  };
  const poleMat = C('#eef2f5');
  stops.forEach((st, i) => {
    const q = style[st.type];
    bay(st.x, 86, 16, 4.2, st.type === 'bus' ? C('#7cc4ff') : st.type === 'taxi' ? YEL : W);
    // 터미널 쪽 인도의 안내판
    const px = st.x + 9;
    box(px - 1.2, Y3 + 1.5, 80.4, 0.12, 3.0, 0.12, poleMat);
    box(px + 1.2, Y3 + 1.5, 80.4, 0.12, 3.0, 0.12, poleMat);
    atlas.add(q.lines, 3.4, 1.7, T.x + px, Y3 + 3.1, T.z + 80.48, { bg: q.bg, fg: q.fg, back: true });
    if (i % 3 === 0) {
      // 바깥 섬 인도 쪽 표지
      const ox = st.x - 4;
      box(ox, Y3 + 1.6, 104.3, 0.16, 3.2, 0.16, poleMat);
      atlas.add(q.lines, 3.2, 1.6, T.x + ox, Y3 + 3.4, T.z + 104.4, { bg: q.bg, fg: q.fg, back: true });
    }
  });

  // 횡단보도: 가운데 하차 칸(-11~11)을 비껴서
  for (const cx of [-136, -105, -75, -45, -16, 16, 45, 75, 105, 136]) {
    crosswalk(cx, 82.6, 102.8, L3 + 0.012);
    flat(cx - 3.0, 82.3, cx - 2.8, 102.8, L3 + 0.006, W);
    flat(cx + 2.8, 82.3, cx + 3.0, 102.8, L3 + 0.006, W);
  }
  for (let x = -180; x <= 180; x += 30) {
    const ax = x + 6;
    if (Math.abs(ax) < 16) continue;
    arrow(ax, 91.4, -1, L3);
    arrow(-ax, 99.3, -1, L3);
  }

  // 상판 바깥 옆면: 흰 띠 + 푸른 띠
  box(0, Y3 - 0.45, 106.04, 400, 0.9, 0.12, C('#f1f4f6'));
  box(0, Y3 - 0.45, 106.12, 400, 0.22, 0.06, C('#3d83b8'));

  // ---------- 1층 ----------
  flat(-180, 74, 180, 80.5, 0.07, C('#ded9cd'));
  box(0, 0.08, 80.65, 360, 0.1, 0.3, C('#f4f3ec'));
  // 9A 자리(-48~-24, 90~100)는 비워 둔다
  for (const [x0, x1] of [[-236, -52], [-20, 236]]) {
    dashed(x0, x1, 87, L1);
    flat(x0, 102.8, x1, 103.0, L1, YEL);
  }
  for (const cx of [-132, -84, -54, -12, 24, 72, 132]) {
    crosswalk(cx, 81.2, 105.5, L1, 4);
    crosswalk(cx, 116.5, 127.5, L1, 4);
  }

  // 앞쪽 도로 두 줄과 가운데 화단
  flat(-250, 112, 250, 116, 0.07, C('#d8d3c7'));
  flat(-250, 116, 250, 128, 0.065, C('#555b63'));
  flat(-250, 116.3, 250, 116.5, L1, W);
  dashed(-246, 246, 122, L1);
  flat(-250, 127.5, 250, 127.7, L1, W);

  flat(-250, 128, 250, 136, 0.075, C('#e2dfd5'));
  flat(-250, 136, 250, 148, 0.065, C('#555b63'));
  flat(-250, 136.3, 250, 136.5, L1, W);
  dashed(-246, 246, 142, L1);
  flat(-250, 147.5, 250, 147.7, L1, W);
  flat(-250, 148, 250, 153, 0.075, C('#e2dfd5'));
  for (const cx of [-132, -84, -54, -12, 24, 72, 132]) {
    crosswalk(cx, 136.6, 147.4, L1, 4);
    flat(cx - 2.3, 128, cx + 2.3, 136, 0.085, C('#cfc8b9'));
  }

  const trees = [];
  for (let x = -238; x <= 238; x += 22) {
    const cx = x;
    // 횡단보도를 피해 화단 배치
    if ([-132, -84, -54, -12, 24, 72, 132].some((c) => Math.abs(c - cx) < 9)) continue;
    box(cx, 0.2, 132, 10, 0.3, 5.5, C('#f0eee6'));
    box(cx, 0.37, 132, 9.4, 0.08, 4.9, C('#6f9e5c'));
    if (Math.abs(cx) > 65) trees.push([cx, 132]);
  }
  // 바깥쪽: 잔디, 산책로, 단기 주차장
  flat(-250, 153, 250, 158, 0.06, C('#d8d3c7'));
  for (const [x0, x1] of [[-240, -70], [70, 240]]) {
    flat(x0, 160, x1, 184, 0.06, C('#5d636b'));
    for (let x = x0; x <= x1; x += 3) {
      flat(x, 160.5, x + 0.12, 166, L1, W);
      flat(x, 177.5, x + 0.12, 183.5, L1, W);
    }
  }
  flat(-70, 153, 70, 210, 0.04, C('#cfcbbf'));
  for (let x = -70; x <= 70; x += 5) flat(x, 153, x + 0.08, 210, 0.045, C('#b9b4a7'));
  for (let z = 155; z <= 210; z += 5) flat(-70, z, 70, z + 0.08, 0.045, C('#b9b4a7'));
  for (const x of [-48, -24, 24, 48]) for (const z of [170, 192]) {
    box(x, 0.2, z, 12, 0.3, 8, C('#f0eee6'));
    box(x, 0.37, z, 11.4, 0.08, 7.4, C('#6f9e5c'));
    trees.push([x - 2.5, z], [x + 2.5, z]);
  }
  for (let x = -240; x <= 240; x += 20) trees.push([x, 200]);

  // 1층 기둥 번호판 (남쪽 면과 북쪽 면)
  let n = 0;
  for (let lx = -190; lx <= 190; lx += 20) {
    n++;
    for (const [lz, prefix] of [[102, 'A'], [84, 'B']]) {
      const label = prefix + String(n).padStart(2, '0');
      // 아틀라스 크기 때문에 같은 번호는 한 장을 공유하고 두 열은 색으로 구분한다
      const o = { bg: prefix === 'A' ? '#123c78' : '#145f63', fg: '#ffffff', accent: '#ffd23f' };
      const lines = [label, '1층 도착'];
      plates.add(lines, 1.56, 1.22, T.x + lx, 3.3, T.z + lz + 0.84, o);
      plates.add(lines, 1.56, 1.22, T.x + lx, 3.3, T.z + lz - 0.84, { ...o, ry: Math.PI });
      if (prefix === 'A') {
        plates.add(lines, 1.56, 1.22, T.x + lx + 0.84, 3.3, T.z + lz, { ...o, ry: Math.PI / 2 });
        plates.add(lines, 1.56, 1.22, T.x + lx - 0.84, 3.3, T.z + lz, { ...o, ry: -Math.PI / 2 });
      }
    }
  }
  // 3층 돛대 기둥 번호
  let m = 0;
  for (const lx of [-160, -120, -80, -34, 34, 80, 120, 160]) {
    m++;
    const label = 'D' + String(m).padStart(2, '0');
    box(lx, Y3 + 2.2, 80.72, 0.9, 0.9, 0.3, C('#e8eef2'));
    plates.add([label, '3층 출발'], 1.1, 0.86, T.x + lx, Y3 + 2.2, T.z + 80.89, { bg: '#123c78', accent: '#ffd23f' });
  }

  // 1층 안내판
  const lower = [
    [-150, 'bus'], [-114, 'taxi'], [-78, 'car'], [-10, 'taxi'], [30, 'bus'], [78, 'taxi'], [114, 'bus'], [150, 'car'],
  ];
  for (const [x, type] of lower) {
    const q = style[type];
    const lines = type === 'car' ? ['1층 도착', 'ARRIVALS'] : q.lines;
    for (const z of [80.8, 112.8]) {
      box(x - 1.2, 1.5, z, 0.12, 3, 0.12, poleMat);
      box(x + 1.2, 1.5, z, 0.12, 3, 0.12, poleMat);
      atlas.add(lines, 3.4, 1.7, T.x + x, 3.15, T.z + z + 0.08, { bg: q.bg, fg: q.fg, back: true });
    }
  }
  for (const x of [-106, -36, 36, 106]) {
    box(x, 2.0, 154.5, 0.18, 4, 0.18, poleMat);
    atlas.add(x < -50 || x > 50 ? ['단기 주차장', 'PARKING'] : ['제1터미널', 'TERMINAL 1'], 4.2, 2.1, T.x + x, 4.1, T.z + 154.6, { bg: '#123c78', back: true });
  }

  // 중앙 광장: 낮은 잔디 화단과 보행로. 터미널 정면을 가리지 않게 낮게 만든다
  flat(-3, 153, 3, 210, 0.055, C('#f0ece1'));
  for (const side of [-1, 1]) {
    for (const [z0, z1] of [[154.5, 165.5], [176, 187]]) {
      for (const [a, c] of [[5, 18], [19.5, 34]]) {
        if (z0 === 176 && a === 19.5) continue;
        const x0 = side < 0 ? -c : a, x1 = side < 0 ? -a : c;
        flat(x0, z0, x1, z1, 0.06, C('#f4f1e8'));
        flat(x0 + 0.35, z0 + 0.35, x1 - 0.35, z1 - 0.35, 0.07, C('#78a765'));
        flat(x0 + 1.3, z0 + 4.6, x1 - 1.3, z1 - 4.6, 0.075, C('#659958'));
        for (let x = x0 + 1.6; x < x1 - 1; x += 1.8) {
          for (const z of [z0 + 1.5, z1 - 1.5]) {
            const col = (Math.floor(x * 3) % 2) ? '#e7c85d' : '#e9e4d2';
            flat(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 0.08, C(col));
          }
        }
      }
    }
  }

  const underMat = new THREE.MeshBasicMaterial({ color: '#c5ced6', side: THREE.DoubleSide });
  const underGeo = new THREE.PlaneGeometry(400, 32);
  const under = new THREE.Mesh(underGeo, underMat);
  under.rotation.x = Math.PI / 2; under.position.set(T.x, Y3 - 0.92, T.z + 90);
  under.name = 'incheon-deck-underside'; root.add(under); owned.push(underMat, underGeo);
  for (let x = -180; x <= 180; x += 20) for (const z of [78, 93]) box(x, Y3 - 1.0, z, 6, 0.12, 0.5, C('#ffffff'));

  const mesh = new THREE.Mesh(b.build(), solidMat); mesh.name = 'incheon-roads'; mesh.receiveShadow = true; root.add(mesh);

  // 나무
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 3, 6);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#8a7560' });
  const crownMat = new THREE.MeshLambertMaterial({ color: '#5e9552', flatShading: true });
  owned.push(trunkGeo, crownGeo, trunkMat, crownMat);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, trees.length);
  const mm = new THREE.Matrix4();
  trees.forEach(([x, z], i) => {
    const k = 0.85 + ((i * 7) % 5) * 0.08;
    mm.makeScale(1, k, 1); mm.setPosition(T.x + x, 1.5 * k + 0.3, T.z + z); trunks.setMatrixAt(i, mm);
    mm.makeScale(2.0 * k, 2.5 * k, 2.0 * k); mm.setPosition(T.x + x, 4.3 * k, T.z + z); crowns.setMatrixAt(i, mm);
  });
  trunks.name = 'incheon-tree-trunks'; crowns.name = 'incheon-tree-crowns';
  for (const im of [trunks, crowns]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); root.add(im); }

  atlas.build(root, owned, 'incheon-road-signs');
  plates.build(root, owned, 'incheon-pillar-plates');
  return mesh;
}
