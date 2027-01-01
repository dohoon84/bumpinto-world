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
  // 번호판 UV를 줄마다 다르게 하려면 개별 메시가 필요해서, 줄 번호는 머리 위 짐칸 아래 작은 표로 따로 둔다
  const rowSigns = [];
  for (let row = 1; row <= CABIN.rows; row++) {
    const tex = canvasTexture(128, 64, (c, w, h) => {
      c.fillStyle = '#17386c'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(row), w / 2, h / 2 + 1);
    });
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const geo = new THREE.PlaneGeometry(0.32, 0.16);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(ax + (row % 2 ? -0.42 : 0.42), Y + 1.02, rowZ(row) - 0.29);
    mesh.rotation.y = Math.PI;
    root.add(mesh);
    owned.push(tex, mat, geo);
    rowSigns.push(mesh);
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
  frameShape.absellipse(0, 0, 0.27, 0.32, 0, Math.PI * 2, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, 0.215, 0.265, 0, Math.PI * 2, false, 0);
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
  const exitMat = new THREE.MeshBasicMaterial({ map: exitTex });
  const exitGeo = new THREE.PlaneGeometry(0.62, 0.23);
  owned.push(exitTex, exitMat, exitGeo);
  for (const [z, ry] of [[CABIN.doorZ - 1.3, Math.PI], [CABIN.rearZ + 0.1, 0]]) {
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
