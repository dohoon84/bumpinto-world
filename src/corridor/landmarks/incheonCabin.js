// [incheon-cabin] 탑승교 끝에서 들어가는 기내 — 좁은 통로, 좌석 줄, 머리 위 짐칸, 창.
//   탑승교 근처에 왔을 때만 불러오고 멀어지면 해제한다. ?incheoncabin=0 이면 예전처럼 탑승교 끝에서 비행 화면으로 간다.
import * as THREE from 'three';
import { INCHEON_T1, INCHEON_Y3 } from './incheonFlags.js';
import { instancedBoxes, canvasTexture } from './incheonDetails.js';

const Y = INCHEON_Y3;

export const CABIN = {
  axisShift: -4.78, // 계류 항공기 동체 중심 = 탑승구 x + 이 값
  doorZ: -93.5,
  halfW: 2.02,
  frontZ: -90.8,
  rearZ: -117.0,
  row0: -96.3,
  pitch: 0.70,
  rows: 28,
};

export function incheonCabinEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  const q = search instanceof URLSearchParams ? search : new URLSearchParams(search || '');
  return q.get('incheon') !== '0' && q.get('incheondep') !== '0' && q.get('incheoncabin') !== '0';
}

export const cabinAxis = (gx) => gx + CABIN.axisShift;

export function parseSeat(seat) {
  const m = /^(\d+)([ABCD])$/.exec(String(seat || ''));
  if (!m) return { row: 14, letter: 'A' };
  return { row: Math.max(1, Math.min(CABIN.rows, Number(m[1]))), letter: m[2] };
}

export function rowZ(row) {
  return CABIN.row0 - (row - 1) * CABIN.pitch;
}

/** 좌석 로컬 좌표. A 왼쪽 창가, B 왼쪽 통로, C 오른쪽 통로, D 오른쪽 창가. 기수는 +z(터미널 쪽). */
export function seatSpot(gx, seat) {
  const { row, letter } = parseSeat(seat);
  const ax = cabinAxis(gx);
  const off = { A: -1.38, B: -0.68, C: 0.68, D: 1.38 }[letter];
  return { x: ax + off, z: rowZ(row), row, letter, aisleX: ax, window: letter === 'A' || letter === 'D' };
}

function person(color, seated) {
  const g = new THREE.Group();
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, seated ? 0.42 : 0.62, 0.24), mat(color));
  body.position.y = seated ? 0.62 : 0.95;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat('#f1c9a5'));
  head.position.y = seated ? 1.02 : 1.48;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, seated ? 0.16 : 0.62, 0.22), mat('#2c3548'));
  legs.position.set(0, seated ? 0.38 : 0.32, seated ? 0.12 : 0);
  g.add(body, head, legs);
  g.userData.owned = [body, head, legs];
  return g;
}

export function createIncheonCabin({ parent, gate, seat }) {
  const root = new THREE.Group();
  root.name = 'incheon-cabin';
  root.position.set(INCHEON_T1.x, 0, INCHEON_T1.z);
  parent.add(root);
  const owned = [];
  const gx = gate.x;
  const ax = cabinAxis(gx);
  const mine = seatSpot(gx, seat);
  const blockers = [];
  const block = (x0, x1, z0, z1) => blockers.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });

  const solidMat = new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: false });
  owned.push(solidMat);

  const addBox = (x, y, z, sx, sy, sz, col, bright = false) => {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const mat = bright ? new THREE.MeshBasicMaterial({ color: col }) : new THREE.MeshLambertMaterial({ color: col });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    root.add(m);
    owned.push(geo, mat);
    return m;
  };

  const len = CABIN.frontZ - CABIN.rearZ;
  const midZ = (CABIN.frontZ + CABIN.rearZ) / 2;
  // 바닥·천장
  addBox(ax, Y - 0.06, midZ, CABIN.halfW * 2 + 0.2, 0.12, len, '#3e4a5c');
  addBox(ax, Y + 2.18, midZ, CABIN.halfW * 2 + 0.1, 0.1, len, '#fbf6ea', true);
  // 통로 카펫
  addBox(ax, Y + 0.012, midZ, 0.62, 0.02, len - 0.4, '#6d3b4a');

  // 옆벽: 창 사이 기둥. 창은 움직이는 풍경 판
  const winTex = canvasTexture(512, 256, (c, w, h) => {
    c.fillStyle = '#7eb6e6'; c.fillRect(0, 0, w, h);
  });
  owned.push(winTex);
  const winMat = new THREE.MeshBasicMaterial({ map: winTex });
  owned.push(winMat);
  const winGeo = new THREE.PlaneGeometry(0.42, 0.52);
  owned.push(winGeo);

  for (const side of [-1, 1]) {
    const wx = ax + side * CABIN.halfW;
    addBox(wx, Y + 0.42, midZ, 0.1, 0.84, len, '#f4ecdc', true);
    addBox(wx, Y + 1.78, midZ, 0.1, 0.72, len, '#f8f2e6', true);
    // 창 아래·위 사이 벽은 창 사이 기둥으로
    for (let z = CABIN.frontZ - 0.4; z > CABIN.rearZ + 0.3; z -= 0.72) {
      addBox(wx, Y + 1.12, z + 0.30, 0.1, 0.62, 0.16, '#f6efe2', true);
      const pane = new THREE.Mesh(winGeo, winMat);
      pane.position.set(wx - side * 0.06, Y + 1.12, z);
      pane.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      root.add(pane);
    }
    // 머리 위 짐칸
    addBox(ax + side * 1.42, Y + 1.78, midZ, 0.95, 0.42, len - 1.2, '#f8f3e8', true);
    addBox(ax + side * 0.98, Y + 1.62, midZ, 0.08, 0.16, len - 1.2, '#efe6d6', true);
  }
  // 앞·뒤 벽
  addBox(ax, Y + 1.1, CABIN.frontZ, CABIN.halfW * 2, 2.2, 0.12, '#f6efe2', true);
  addBox(ax, Y + 1.1, CABIN.rearZ, CABIN.halfW * 2, 2.2, 0.12, '#f6efe2', true);
  // 출입문 쪽 연결 바닥 (탑승교 → 기내)
  const doorX0 = ax + CABIN.halfW - 0.05;
  const doorX1 = gx + 0.2;
  addBox((doorX0 + doorX1) / 2, Y - 0.06, CABIN.doorZ, doorX1 - doorX0, 0.12, 2.2, '#6d7b8a');
  addBox((doorX0 + doorX1) / 2, Y + 2.15, CABIN.doorZ, doorX1 - doorX0, 0.1, 2.2, '#eef2f5');
  for (const dz of [-1.15, 1.15]) addBox((doorX0 + doorX1) / 2, Y + 1.05, CABIN.doorZ + dz, doorX1 - doorX0, 2.1, 0.1, '#e6edf3');

  // 탑승교 끝벽은 그대로 두고, 문 구간만 옆으로 들어간다
  block(gx - 2.3, gx + 2.3, -96.0, -95.3); // 탑승교 끝
  block(gx - 2.45, gx - 1.9, -95.4, -73.4);
  block(gx + 1.9, gx + 2.45, -95.4, -73.4);
  // 연결통로 옆
  block(doorX0, doorX1, CABIN.doorZ - 1.35, CABIN.doorZ - 0.95);
  block(doorX0, doorX1, CABIN.doorZ + 0.95, CABIN.doorZ + 1.35);
  // 기내 벽. 동쪽 벽은 문 구간을 비운다
  block(ax - CABIN.halfW - 0.15, ax - CABIN.halfW + 0.12, CABIN.rearZ, CABIN.frontZ);
  block(ax + CABIN.halfW - 0.12, ax + CABIN.halfW + 0.15, CABIN.rearZ, CABIN.doorZ - 1.05);
  block(ax + CABIN.halfW - 0.12, ax + CABIN.halfW + 0.15, CABIN.doorZ + 1.05, CABIN.frontZ);
  block(ax - CABIN.halfW, ax + CABIN.halfW, CABIN.frontZ - 0.15, CABIN.frontZ + 0.15);
  block(ax - CABIN.halfW, ax + CABIN.halfW, CABIN.rearZ - 0.15, CABIN.rearZ + 0.15);

  // 좌석: 쿠션·등받이 인스턴스
  const cushions = [], backs = [];
  const letters = [['A', -1.38], ['B', -0.68], ['C', 0.68], ['D', 1.38]];
  for (let row = 1; row <= CABIN.rows; row++) {
    const z = rowZ(row);
    for (const [, off] of letters) {
      cushions.push([ax + off, Y + 0.38, z, 0.52, 0.16, 0.48]);
      backs.push([ax + off, Y + 0.72, z - 0.22, 0.52, 0.62, 0.1]);
    }
    // 좌석 블록: 통로만 지나갈 수 있게
    block(ax - 1.7, ax - 0.36, z - 0.28, z + 0.28);
    block(ax + 0.36, ax + 1.7, z - 0.28, z + 0.28);
  }
  const seatMat = new THREE.MeshLambertMaterial({ color: '#2d5ea8' });
  const backMat = new THREE.MeshLambertMaterial({ color: '#244e8e' });
  owned.push(seatMat, backMat);
  instancedBoxes(root, cushions, seatMat, 'incheon-cabin-seats', owned);
  instancedBoxes(root, backs, backMat, 'incheon-cabin-backs', owned);

  // 좌석 번호: 한 장의 그림에 줄 번호를 모아 등받이 위에 붙인다
  const labelTex = canvasTexture(1024, 512, (c, w, h) => {
    c.fillStyle = '#1c3f78'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 42px sans-serif';
    const cols = 8;
    for (let row = 1; row <= CABIN.rows; row++) {
      const col = (row - 1) % cols, rr = Math.floor((row - 1) / cols);
      const x = (col + 0.5) * (w / cols), y = (rr + 0.5) * (h / 4);
      c.fillText(String(row), x, y);
    }
  });
  owned.push(labelTex);
  const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true });
  owned.push(labelMat);
  const labels = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.28, 0.16), labelMat, CABIN.rows * 2);
  owned.push(labels.geometry);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let i = 0;
    for (let row = 1; row <= CABIN.rows; row++) {
      const z = rowZ(row) - 0.28;
      for (const off of [-1.03, 1.03]) {
        m.compose(new THREE.Vector3(ax + off, Y + 1.12, z), q, new THREE.Vector3(1, 1, 1));
        labels.setMatrixAt(i++, m);
      }
    }
    labels.instanceMatrix.needsUpdate = true;
    labels.name = 'incheon-cabin-seat-numbers';
    root.add(labels);
  }
  // 줄 번호판: 한 장의 아틀라스에 줄 번호를 모으고 인스턴스마다 UV 를 달리한다 (머리 위 짐칸 아래)
  const rowAtlas = canvasTexture(1024, 256, (c, w, h) => {
    const cols = 8, cw = w / cols, ch = h / 4;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 44px sans-serif';
    for (let row = 1; row <= CABIN.rows; row++) {
      const x = ((row - 1) % cols) * cw, y = Math.floor((row - 1) / cols) * ch;
      c.fillStyle = '#17386c'; c.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      c.fillStyle = '#fff'; c.fillText(String(row), x + cw / 2, y + ch / 2 + 1);
    }
  });
  owned.push(rowAtlas);
  const rowMat = new THREE.MeshBasicMaterial({ map: rowAtlas });
  owned.push(rowMat);
  const rowGeo = new THREE.PlaneGeometry(0.3, 0.15);
  {
    const base = Array.from(rowGeo.attributes.uv.array);
    const all = new Float32Array(base.length * CABIN.rows * 2);
    let k = 0;
    for (let row = 1; row <= CABIN.rows; row++) for (let side = 0; side < 2; side++) {
      const col = (row - 1) % 8, rr = Math.floor((row - 1) / 8);
      for (let v = 0; v < base.length; v += 2) {
        all[k++] = (col + base[v]) / 8;
        all[k++] = 1 - (rr + 1 - base[v + 1]) / 4;
      }
    }
    rowGeo.setAttribute('aUv', new THREE.InstancedBufferAttribute(all, 2));
    rowMat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec2 aUv;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = aUv;\n#endif');
    };
    rowMat.customProgramCacheKey = () => 'cabin-row-atlas';
  }
  owned.push(rowGeo);
  const rowMesh = new THREE.InstancedMesh(rowGeo, rowMat, CABIN.rows * 2);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    let i = 0;
    for (let row = 1; row <= CABIN.rows; row++) for (const off of [-0.42, 0.42]) {
      m.compose(new THREE.Vector3(ax + off, Y + 1.5, rowZ(row) - 0.3), q, new THREE.Vector3(1, 1, 1));
      rowMesh.setMatrixAt(i++, m);
    }
    rowMesh.instanceMatrix.needsUpdate = true;
    rowMesh.name = 'incheon-cabin-row-plates';
    root.add(rowMesh);
  }
  labels.visible = false; // 같은 번호가 반복되는 공용 판은 쓰지 않는다

  // 내 좌석 표시
  const mark = addBox(mine.x, Y + 1.08, mine.z - 0.28, 0.54, 0.08, 0.04, '#ffd23f');
  mark.name = 'incheon-cabin-my-seat';

  // 승무원 + 앉은 승객
  const crew = person('#1d4e89', false);
  crew.position.set(ax + 0.85, Y, CABIN.doorZ - 1.6);
  crew.rotation.y = Math.PI;
  root.add(crew);
  // 통로 위에 떠 있던 승무원 안내판은 플레이어 머리에 가려 글자가 잘려서 없앴다. 좌석 안내는 화면 토스트가 맡는다.

  const paxColors = ['#c45c4a', '#3d7a62', '#c9a24a', '#6a5aa8', '#3d6f9a'];
  const paxSeats = [[3, 'B'], [6, 'D'], [9, 'A'], [12, 'C'], [16, 'B'], [19, 'D'], [22, 'A'], [25, 'C']];
  for (let i = 0; i < paxSeats.length; i++) {
    const [row, letter] = paxSeats[i];
    if (row === mine.row && letter === mine.letter) continue;
    const sp = seatSpot(gx, row + letter);
    const p = person(paxColors[i % paxColors.length], true);
    p.position.set(sp.x, Y, sp.z);
    root.add(p);
  }

  // 기내 꾸밈: 천장 조명 띠, 둥근 창틀, 머리받침 커버, 비상구 표시 (반복은 인스턴스)
  const glow = (x, y, z, sx, sy, sz, col) => {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const mat = new THREE.MeshBasicMaterial({ color: col });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    root.add(m);
    owned.push(geo, mat);
    return m;
  };
  glow(ax, Y + 2.12, midZ, 0.34, 0.03, len - 0.6, '#fffdf4');
  for (const side of [-1, 1]) glow(ax + side * 0.92, Y + 1.56, midZ, 0.06, 0.03, len - 1.4, '#fff4d6');

  const frameShape = new THREE.Shape();
  frameShape.absellipse(0, 0, 0.236, 0.286, 0, Math.PI * 2, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, 0.212, 0.262, 0, Math.PI * 2, false, 0);
  frameShape.holes.push(hole);
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.025, bevelEnabled: false, curveSegments: 14 });
  const frameMat = new THREE.MeshBasicMaterial({ color: '#fffaf0' });
  owned.push(frameGeo, frameMat);
  const perSide = [];
  for (let z = CABIN.frontZ - 0.4; z > CABIN.rearZ + 0.3; z -= 0.72) perSide.push(z);
  const frames = new THREE.InstancedMesh(frameGeo, frameMat, perSide.length * 2);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    let i = 0;
    for (const side of [-1, 1]) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), side < 0 ? Math.PI / 2 : -Math.PI / 2);
      for (const z of perSide) {
        m.compose(new THREE.Vector3(ax + side * (CABIN.halfW - 0.075), Y + 1.12, z), q, one);
        frames.setMatrixAt(i++, m);
      }
    }
    frames.instanceMatrix.needsUpdate = true;
    frames.name = 'incheon-cabin-window-frames';
    root.add(frames);
  }

  const covers = [];
  for (let row = 1; row <= CABIN.rows; row++) {
    const z = rowZ(row) - 0.215;
    for (const [, off] of letters) covers.push([ax + off, Y + 0.965, z, 0.40, 0.15, 0.025]);
  }
  const coverMat = new THREE.MeshLambertMaterial({ color: '#fbf8f1' });
  owned.push(coverMat);
  instancedBoxes(root, covers, coverMat, 'incheon-cabin-headrests', owned);

  const exitTex = canvasTexture(256, 96, (c, w, h) => {
    c.fillStyle = '#0f7a3a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.font = 'bold 58px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('EXIT', w / 2, h / 2 + 2);
  });
  const exitMat = new THREE.MeshBasicMaterial({ map: exitTex, side: THREE.DoubleSide });
  const exitGeo = new THREE.PlaneGeometry(0.62, 0.23);
  owned.push(exitTex, exitMat, exitGeo);
  for (const [z, ry] of [[CABIN.doorZ - 1.3, 0], [CABIN.rearZ + 0.1, Math.PI]]) {
    const s = new THREE.Mesh(exitGeo, exitMat);
    s.position.set(ax, Y + 1.95, z);
    s.rotation.y = ry;
    root.add(s);
  }

  // 좌석벨트 표시
  const beltTex = canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffcf3a'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('벨트', w / 2, h / 2);
  });
  const beltMat = new THREE.MeshBasicMaterial({ map: beltTex });
  const belt = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.32), beltMat);
  belt.position.set(ax, Y + 1.85, CABIN.frontZ + 0.08);
  belt.visible = false;
  root.add(belt);
  owned.push(beltTex, beltMat, belt.geometry);

  // ---- 기내 디테일 (반복 요소는 모두 인스턴스) ----
  const detailRoot = new THREE.Group();
  detailRoot.name = 'incheon-cabin-details';
  root.add(detailRoot);
  const dmat = (col, bright = false) => { const m = bright ? new THREE.MeshBasicMaterial({ color: col }) : new THREE.MeshLambertMaterial({ color: col }); owned.push(m); return m; };
  const batch = (geo, mat, list, name) => {
    owned.push(geo);
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach((it, i) => {
      e.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ'); q.setFromEuler(e);
      m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1));
      im.setMatrixAt(i, m);
    });
    im.count = list.length;
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.name = name;
    detailRoot.add(im);
    return im;
  };
  const boxGeo = () => new THREE.BoxGeometry(1, 1, 1);
  const seatOffs = letters.map(([, off]) => off);
  const armX = [];
  for (const side of [-1, 1]) armX.push(side * 1.68, side * 1.03, side * 0.38);

  // 팔걸이
  const arms = [];
  for (let row = 1; row <= CABIN.rows; row++) for (const x of armX) arms.push({ x: ax + x, y: Y + 0.56, z: rowZ(row) - 0.02, sx: 0.06, sy: 0.07, sz: 0.42 });
  batch(boxGeo(), dmat('#1b2c4a'), arms, 'cabin-armrests');

  // 등받이 뒤: 좌석 등판, IFE 화면, 시트 포켓, 안전벨트
  const shells = [], screens = [], pockets = [], belts = [], buckles = [];
  for (let row = 1; row <= CABIN.rows; row++) {
    const z = rowZ(row);
    for (const off of seatOffs) {
      const x = ax + off;
      shells.push({ x, y: Y + 0.72, z: z - 0.165, sx: 0.5, sy: 0.6, sz: 0.012 });
      screens.push({ x, y: Y + 0.84, z: z - 0.156, sx: 0.3, sy: 0.18, sz: 0.008 });
      pockets.push({ x, y: Y + 0.56, z: z - 0.15, sx: 0.4, sy: 0.17, sz: 0.014 });
      for (const dx of [-0.1, 0.1]) belts.push({ x: x + dx, y: Y + 0.465, z: z + 0.02, sx: 0.2, sy: 0.012, sz: 0.05, rz: dx < 0 ? -0.08 : 0.08 });
      buckles.push({ x, y: Y + 0.47, z: z + 0.02, sx: 0.05, sy: 0.02, sz: 0.055 });
    }
  }
  batch(boxGeo(), dmat('#2a4f8c'), shells, 'cabin-seatback-shells');
  const screenTex = canvasTexture(128, 80, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b2a55'); g.addColorStop(1, '#1d5a9a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#9fd3ff'; c.fillRect(10, 12, 50, 6); c.fillRect(10, 26, 80, 4);
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(98, 52, 12, 0, Math.PI * 2); c.fill();
  });
  owned.push(screenTex);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex }); owned.push(screenMat);
  batch(boxGeo(), screenMat, screens, 'cabin-ife-screens');
  batch(boxGeo(), dmat('#1d3d70'), pockets, 'cabin-seat-pockets');
  batch(boxGeo(), dmat('#2b2f36'), belts, 'cabin-seatbelts');
  batch(boxGeo(), dmat('#b8bcc4'), buckles, 'cabin-belt-buckles');

  // 머리 위 짐칸 손잡이, 독서등·승무원 호출 패널
  const handles = [], psu = [], readLights = [], callBtns = [];
  for (const side of [-1, 1]) {
    for (let z = CABIN.frontZ - 0.9; z > CABIN.rearZ + 0.8; z -= 0.72) handles.push({ x: ax + side * 0.965, y: Y + 1.6, z, sx: 0.025, sy: 0.035, sz: 0.2 });
    for (let row = 1; row <= CABIN.rows; row++) {
      const z = rowZ(row) + 0.1;
      psu.push({ x: ax + side * 1.0, y: Y + 1.555, z, sx: 0.1, sy: 0.02, sz: 0.5 });
      for (const dz of [-0.15, 0, 0.15]) readLights.push({ x: ax + side * 1.0, y: Y + 1.542, z: z + dz, rx: Math.PI / 2 });
      callBtns.push({ x: ax + side * 1.0, y: Y + 1.542, z: z + 0.22 });
    }
  }
  batch(boxGeo(), dmat('#c9ced6'), handles, 'cabin-bin-handles');
  batch(boxGeo(), dmat('#e6e0d2'), psu, 'cabin-psu-panels');
  batch(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 10), dmat('#fff6d0', true), readLights, 'cabin-reading-lights');
  batch(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 8), dmat('#f2c230', true), callBtns, 'cabin-call-buttons');

  // 바닥 비상 유도등 띠 (통로 양쪽)
  const strips = [];
  for (const side of [-1, 1]) for (let z = CABIN.frontZ - 0.5; z > CABIN.rearZ + 0.4; z -= 0.5) strips.push({ x: ax + side * 0.33, y: Y + 0.026, z, sx: 0.035, sy: 0.006, sz: 0.3 });
  batch(boxGeo(), dmat('#b9ffcf', true), strips, 'cabin-floor-emergency-strips');

  // 창 차양: 일부는 내려져 있음
  const shades = [], shadeLips = [];
  perSide.forEach((z, i) => {
    for (const side of [-1, 1]) {
      const down = (i + (side > 0 ? 1 : 0)) % 4 === 1;
      const hgt = down ? 0.15 : 0.06;
      const top = Y + 1.12 + 0.25;
      shades.push({ x: ax + side * (CABIN.halfW - 0.058), y: top - hgt / 2, z, sx: 0.012, sy: hgt, sz: 0.36 });
      shadeLips.push({ x: ax + side * (CABIN.halfW - 0.052), y: top - hgt, z, sx: 0.02, sy: 0.018, sz: 0.38 });
    }
  });
  batch(boxGeo(), dmat('#d9d2c2'), shades, 'cabin-window-shades');
  batch(boxGeo(), dmat('#b9b1a0'), shadeLips, 'cabin-window-shade-lips');

  // 천장 조명: 가운데 밝은 띠를 넓히고 양옆 짐칸 위 간접 조명 띠
  glow(ax, Y + 2.1, midZ, 0.62, 0.035, len - 0.6, '#ffffff');
  for (const side of [-1, 1]) glow(ax + side * 1.5, Y + 2.0, midZ, 0.12, 0.03, len - 1.2, '#fff1cf');

  // 비상구 표시: 입구에서 잘 보이도록 통로 위 천장에 매단 양면 표시
  for (const z of [CABIN.doorZ - 2.6, CABIN.doorZ - 9.5, CABIN.rearZ + 3.2]) {
    addBox(ax, Y + 2.0, z, 0.03, 0.16, 0.03, '#cfd3d8');
    for (const ry of [0]) {
      const sg = new THREE.Mesh(exitGeo, exitMat);
      sg.position.set(ax, Y + 1.8, z);
      sg.rotation.y = ry;
      sg.scale.set(1.15, 1.15, 1);
      detailRoot.add(sg);
    }
  }

  // 짐칸 안쪽 면에 붙인 비상구 표시 (입구에서 통로 양옆으로 보임)
  const binExitGeo = new THREE.PlaneGeometry(0.5, 0.19); owned.push(binExitGeo);
  // 양면: 앞면은 통로 쪽, 뒷면은 텍스처를 좌우 반전해 뒤에서 봐도 글자가 바로 보이게
  const exitBackTex = exitTex.clone(); exitBackTex.repeat.x = -1; exitBackTex.offset.x = 1; exitBackTex.needsUpdate = true;
  const exitBackMat = new THREE.MeshBasicMaterial({ map: exitBackTex, side: THREE.FrontSide });
  const exitFrontMat = new THREE.MeshBasicMaterial({ map: exitTex, side: THREE.FrontSide });
  owned.push(exitBackTex, exitBackMat, exitFrontMat);
  for (const z of [CABIN.doorZ - 3.4, CABIN.doorZ - 8.0, CABIN.rearZ + 4.0]) for (const side of [-1, 1]) {
    const ry = side < 0 ? Math.PI / 2 : -Math.PI / 2; // 통로(가운데)를 향함
    const front = new THREE.Mesh(binExitGeo, exitFrontMat);
    front.position.set(ax + side * 0.935, Y + 1.78, z);
    front.rotation.y = ry;
    const back = new THREE.Mesh(binExitGeo, exitBackMat);
    back.position.set(ax + side * 0.945, Y + 1.78, z);
    back.rotation.y = ry + Math.PI;
    detailRoot.add(front, back);
  }
  // 천장 조명 띠 양옆에 어두운 홈을 둬서 조명 띠가 드러나게
  for (const side of [-1, 1]) glow(ax + side * 0.36, Y + 2.105, midZ, 0.06, 0.02, len - 0.6, '#cfc6b4');

  // 뒤쪽: 커튼 칸막이, 갤리, 화장실 문
  const rearFace = CABIN.rearZ + 0.07;
  const curtainTex = canvasTexture(128, 256, (c, w, h) => {
    c.fillStyle = '#27406e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d3258'; for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 6, h);
    c.fillStyle = '#c9a24a'; c.fillRect(0, 0, w, 8);
  });
  owned.push(curtainTex);
  const curtainMat = new THREE.MeshLambertMaterial({ map: curtainTex, side: THREE.DoubleSide }); owned.push(curtainMat);
  for (const side of [-1, 1]) {
    const cg = new THREE.PlaneGeometry(1.25, 2.0);
    const cm = new THREE.Mesh(cg, curtainMat);
    cm.position.set(ax + side * 1.36, Y + 1.02, CABIN.rearZ + 1.25);
    detailRoot.add(cm); owned.push(cg);
    addBox(ax + side * 1.36, Y + 2.04, CABIN.rearZ + 1.25, 1.3, 0.04, 0.04, '#9aa0a8');
  }
  // 갤리 (왼쪽 뒤)
  addBox(ax - 1.25, Y + 1.0, rearFace + 0.3, 1.45, 2.0, 0.6, '#e9e4d8', true);
  for (const x of [-1.72, -1.25, -0.78]) addBox(ax + x, Y + 0.55, rearFace + 0.61, 0.4, 0.85, 0.02, '#bfc5cc');
  for (const y of [1.2, 1.55]) addBox(ax - 1.25, Y + y, rearFace + 0.61, 1.3, 0.28, 0.02, '#cfd4da');
  addBox(ax - 1.25, Y + 1.86, rearFace + 0.61, 1.3, 0.06, 0.03, '#8d949c');
  addBox(ax - 0.95, Y + 1.56, rearFace + 0.63, 0.18, 0.18, 0.02, '#2b2f36');
  // 화장실 문 (오른쪽 뒤)
  addBox(ax + 1.25, Y + 1.0, rearFace + 0.02, 1.45, 2.0, 0.04, '#e3ddd0', true);
  addBox(ax + 1.2, Y + 1.0, rearFace + 0.05, 0.86, 1.92, 0.03, '#f4f0e6', true);
  addBox(ax + 0.86, Y + 1.0, rearFace + 0.08, 0.04, 0.2, 0.03, '#8d949c');
  const lavTex = canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#1d4e89'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, 34, 12, 0, Math.PI * 2); c.fill();
    c.fillRect(w / 2 - 14, 50, 28, 44);
  });
  owned.push(lavTex);
  const lavMat = new THREE.MeshBasicMaterial({ map: lavTex }); owned.push(lavMat);
  const lavGeo = new THREE.PlaneGeometry(0.2, 0.2); owned.push(lavGeo);
  const lav = new THREE.Mesh(lavGeo, lavMat);
  lav.position.set(ax + 1.2, Y + 1.55, rearFace + 0.07);
  detailRoot.add(lav);
  addBox(ax, Y + 1.0, rearFace + 0.01, 1.0, 2.0, 0.03, '#efe9dc', true);

  let scroll = 0;
  let phase = 'ground';
  function paintWindow() {
    const c = winTex.image.getContext('2d');
    const w = winTex.image.width, h = winTex.image.height;
    const shift = (scroll * 80) % w;
    if (phase === 'ground' || phase === 'takeoff') {
      c.fillStyle = '#8ec4ea'; c.fillRect(0, 0, w, h * 0.55);
      c.fillStyle = '#8d8f86'; c.fillRect(0, h * 0.55, w, h * 0.45);
      c.fillStyle = '#d9d3c4';
      for (let i = -1; i < 8; i++) {
        const x = ((i * 90 - shift) % (w + 90) + (w + 90)) % (w + 90) - 40;
        c.fillRect(x, h * 0.72, 46, 8);
      }
      c.fillStyle = '#6f8f55'; c.fillRect(0, h * 0.55, w, 10);
    } else if (phase === 'clouds') {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#4f97d8'); g.addColorStop(1, '#cfe6f7');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) {
        const x = ((i * 110 - shift) % (w + 120) + (w + 120)) % (w + 120) - 50;
        const y = 40 + (i % 3) * 50;
        c.beginPath(); c.ellipse(x, y, 48, 18, 0, 0, Math.PI * 2); c.fill();
      }
    } else if (phase === 'ocean' || phase === 'landing') {
      c.fillStyle = phase === 'landing' ? '#9ec7e8' : '#6eb0e0'; c.fillRect(0, 0, w, h * 0.42);
      c.fillStyle = '#1d6f9a'; c.fillRect(0, h * 0.42, w, h * 0.58);
      c.strokeStyle = '#d7f1ff'; c.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        const x = ((i * 80 - shift * 1.4) % (w + 80) + (w + 80)) % (w + 80) - 30;
        c.beginPath(); c.moveTo(x, h * 0.62 + (i % 2) * 16); c.lineTo(x + 36, h * 0.62 + (i % 2) * 16); c.stroke();
      }
      if (phase === 'landing') {
        c.fillStyle = '#cbb98a'; c.fillRect(0, h * 0.78, w, h * 0.22);
      }
    }
    winTex.needsUpdate = true;
  }
  paintWindow();

  return {
    root, blockers, gate, seat: mine,
    setBelt(on) { belt.visible = !!on; },
    setPhase(next) { if (next !== phase) { phase = next; paintWindow(); } },
    update(dt, moving) {
      if (!moving && phase === 'ground') return;
      scroll += dt * (phase === 'ground' ? 0.15 : 1.1);
      paintWindow();
    },
    dispose() {
      root.removeFromParent();
      root.traverse((o) => {
        if (o.geometry) owned.push(o.geometry);
        if (o.material && o.material !== solidMat) owned.push(o.material);
        if (o.isInstancedMesh) o.dispose();
      });
      for (const o of new Set(owned)) o.dispose?.();
    },
  };
}

/** 기수 구가 기내 앞쪽을 가로막아서, 기내가 열려 있는 동안 그 기체 삼각형을 접어 둔다. */
export function hideAircraftInsideCabin(airsideRoot, gate) {
  if (!airsideRoot || !gate) return () => {};
  const ax = cabinAxis(gate.x);
  const saved = [];
  airsideRoot.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    if (o.name !== 'incheon-airside-solid' && o.name !== 'incheon-airside-bright') return;
    const pos = o.geometry.attributes.position;
    const idx = o.geometry.index;
    const count = idx ? idx.count : pos.count;
    const m = o.matrixWorld;
    const e = m.elements;
    const world = (i) => {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      return [
        e[0] * x + e[4] * y + e[8] * z + e[12] - INCHEON_T1.x,
        e[1] * x + e[5] * y + e[9] * z + e[13],
        e[2] * x + e[6] * y + e[10] * z + e[14] - INCHEON_T1.z,
      ];
    };
    const inside = (p) => p[0] > ax - 2.7 && p[0] < ax + 2.7 && p[2] < CABIN.frontZ + 2.2 && p[2] > CABIN.rearZ - 0.6 && p[1] > Y - 0.4 && p[1] < Y + 3.2;
    for (let t = 0; t < count; t += 3) {
      const ids = [0, 1, 2].map((k) => (idx ? idx.getX(t + k) : t + k));
      const pts = ids.map(world);
      const c = [0, 1, 2].map((k) => (pts[0][k] + pts[1][k] + pts[2][k]) / 3);
      if (!inside(c) && !pts.some(inside)) continue;
      if (idx) {
        saved.push({ idx, t, before: ids.slice() });
        idx.setX(t + 1, ids[0]);
        idx.setX(t + 2, ids[0]);
      } else {
        const before = ids.map((i) => [pos.getX(i), pos.getY(i), pos.getZ(i)]);
        saved.push({ pos, ids, before });
        for (const i of ids) pos.setXYZ(i, before[0][0], before[0][1], before[0][2]);
      }
    }
    pos.needsUpdate = true;
    if (idx) idx.needsUpdate = true;
  });
  return () => {
    for (const s of saved) {
      if (s.idx) {
        s.before.forEach((v, k) => s.idx.setX(s.t + k, v));
        s.idx.needsUpdate = true;
      } else {
        s.ids.forEach((i, k) => s.pos.setXYZ(i, s.before[k][0], s.before[k][1], s.before[k][2]));
        s.pos.needsUpdate = true;
      }
    }
    saved.length = 0;
  };
}
