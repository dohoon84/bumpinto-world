// [incheon] 인천공항 제1터미널 3층 출발층 실내 — 체크인 카운터 섬, 출발 안내판(FIDS), 대기 의자, 보안검색 입구까지.
//   incheon.js 가 터미널 가까이(420 m) 오면 import() 로 불러 짓고, 멀어지면(620 m) 해제한다.
//   체크인 카운터·의자·검색대는 InstancedMesh. 안내판 글자는 캔버스 텍스처, 항공편은 가상 항공사만(실제 항공사 이름·로고 없음).
import * as THREE from 'three';
import { GeoBuf, hex3 } from './myeongdongGeo.js';
import { INCHEON_T1, INCHEON_Y3 } from './incheonFlags.js';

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

function counterSignTexture(letter) {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#16306b'; rr(g, 0, 0, w, h, 18); g.fill();
    g.fillStyle = '#ffd23f'; g.fillRect(0, h - 12, w, 12);
    g.fillStyle = '#ffffff'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(letter, 70, h / 2 - 4);
    g.font = 'bold 30px sans-serif'; g.fillText('체크인', 172, h / 2 - 4);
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
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); owned.push(mat);
  const b = new GeoBuf({ uv: false, color: true });
  const C = (h) => hex3(h);

  // 바닥(밝은 석재) + 동선 띠
  b.box(0, Y - 0.04, (HALL.zFront + HALL.zSec) / 2, HALL.x1 - HALL.x0, 0.06, HALL.zFront - HALL.zSec, 0, undefined, C('#e9e4d8'), 16);
  b.box(0, Y + 0.0, 50, 340, 0.02, 3.2, 0, undefined, C('#c9d8ee'), 16);

  // 보안검색 벽(뒤쪽): 가운데 입구만 열림
  const secZ = HALL.zSec, wallH = 7.2;
  b.box((-176 - 16) / 2, Y + wallH / 2, secZ, 176 - 16, wallH, 1.2, 0, undefined, C('#d7dde6'));
  b.box((176 + 16) / 2, Y + wallH / 2, secZ, 176 - 16, wallH, 1.2, 0, undefined, C('#d7dde6'));
  b.box(0, Y + wallH - 1.0, secZ, 32, 2.0, 1.2, 0, undefined, C('#d7dde6'));
  // 검색대 너머 통로(짧게) — 다음 단계(출국심사) 자리
  b.box(0, Y - 0.04, secZ - 9, 34, 0.06, 17, 0, undefined, C('#dfe6ee'), 16);
  b.box(-17, Y + 3, secZ - 9, 0.6, 6, 17, 0, undefined, C('#c5cfdb'));
  b.box(17, Y + 3, secZ - 9, 0.6, 6, 17, 0, undefined, C('#c5cfdb'));

  // 체크인 카운터 섬: 뒤판 + 벨트
  const islands = [];
  for (let i = 0; i < 8; i++) islands.push(-140 + i * 40);
  for (const ix of islands) {
    b.box(ix, Y + 1.6, 27, 26, 3.2, 1.0, 0, undefined, C('#f4f1ea'));
    b.box(ix, Y + 3.3, 27, 26.4, 0.25, 1.3, 0, undefined, C('#2d4f8f'));
    b.box(ix, Y + 0.25, 22.6, 24, 0.5, 1.4, 0, undefined, C('#3b3f47'));
  }
  // 기둥(실내)
  for (const px of [-150, -90, -30, 30, 90, 150]) for (const pz of [58, 12]) b.box(px, Y + 6, pz, 1.4, 12, 1.4, 0, undefined, C('#eef1f5'));

  const solid = new THREE.Mesh(b.build(), mat); solid.name = 'incheon-interior-solid'; solid.receiveShadow = true; root.add(solid);

  // 체크인 카운터 데스크(인스턴스)
  const deskGeo = new THREE.BoxGeometry(2.2, 1.15, 1.0);
  const deskMat = new THREE.MeshLambertMaterial({ color: '#3d6aa8' }); owned.push(deskGeo, deskMat);
  const desks = [];
  for (const ix of islands) for (let k = -4; k <= 4; k++) desks.push([ix + k * 2.7, 30.2]);
  const deskIM = new THREE.InstancedMesh(deskGeo, deskMat, desks.length); deskIM.name = 'incheon-checkin-desks';
  const m4 = new THREE.Matrix4();
  desks.forEach(([x, z], i) => deskIM.setMatrixAt(i, m4.makeTranslation(x, Y + 0.575, z)));
  root.add(deskIM);
  // 데스크 앞 벨트 칸막이 기둥
  const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), postMat = new THREE.MeshLambertMaterial({ color: '#8d99aa' }); owned.push(postGeo, postMat);
  const posts = [];
  for (const ix of islands) for (let k = -3; k <= 3; k++) posts.push([ix + k * 3.6, 36.5]);
  const postIM = new THREE.InstancedMesh(postGeo, postMat, posts.length); postIM.name = 'incheon-queue-posts';
  posts.forEach(([x, z], i) => postIM.setMatrixAt(i, m4.makeTranslation(x, Y + 0.5, z)));
  root.add(postIM);

  // 대기 의자(인스턴스): 좌판 + 등받이 한 덩어리
  const seatGeo = new THREE.BoxGeometry(0.62, 0.9, 0.62);
  const seatMat = new THREE.MeshLambertMaterial({ color: '#3f6fb5' }); owned.push(seatGeo, seatMat);
  const seats = [];
  const rows = mobile ? 2 : 3;
  for (let gI = 0; gI < 7; gI++) {
    const gx = -150 + gI * 50 + 25;
    for (let r = 0; r < rows; r++) for (let k = 0; k < 8; k++) seats.push([gx - 2.8 + k * 0.8, 8 + r * 2.2]);
  }
  const seatIM = new THREE.InstancedMesh(seatGeo, seatMat, seats.length); seatIM.name = 'incheon-seats';
  seats.forEach(([x, z], i) => seatIM.setMatrixAt(i, m4.makeTranslation(x, Y + 0.45, z)));
  root.add(seatIM);

  // 보안검색대(인스턴스): X-ray 벨트 통
  const scanGeo = new THREE.BoxGeometry(1.6, 1.6, 5.2), scanMat = new THREE.MeshLambertMaterial({ color: '#b9c3cf' }); owned.push(scanGeo, scanMat);
  const scans = [-12, -6, 0, 6, 12];
  const scanIM = new THREE.InstancedMesh(scanGeo, scanMat, scans.length); scanIM.name = 'incheon-scanners';
  scans.forEach((x, i) => scanIM.setMatrixAt(i, m4.makeTranslation(x, Y + 0.8, secZ - 5)));
  root.add(scanIM);

  // 안내판
  const signs = [];
  const addSign = (tex, w, h, x, y, z, ry = 0) => {
    const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.rotation.y = ry; root.add(mesh);
    owned.push(g, m, tex); signs.push(mesh); return mesh;
  };
  // FIDS: 입구 쪽 두 곳, 들어오는 사람(남쪽)을 보게
  const fids = fidsTexture();
  for (const fx of [-11, 11]) {
    addSign(fids, 14, 7, fx, Y + 4.4, 50, 0);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(14.6, 7.6, 0.4), new THREE.MeshLambertMaterial({ color: '#1b2230' }));
    frame.position.set(fx, Y + 4.4, 49.7); root.add(frame); owned.push(frame.geometry, frame.material);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 0.5), mat); pole.position.set(fx, Y + 8.6, 49.7); root.add(pole); owned.push(pole.geometry);
  }
  // 카운터 섬 글자
  const letters = 'ABCDEFGH';
  islands.forEach((ix, i) => addSign(counterSignTexture(letters[i]), 5.2, 2.6, ix, Y + 5.0, 28.4, 0));
  addSign(securitySignTexture(), 20, 3.75, 0, Y + 7.6, secZ + 0.7, 0);

  // 충돌(로컬 AABB): 카운터 섬, 보안검색 벽, 검색대 옆벽, 실내 기둥
  const blockers = [];
  for (const ix of islands) blockers.push({ x0: ix - 13.2, x1: ix + 13.2, z0: 21.6, z1: 31.0 });
  blockers.push({ x0: -176, x1: -16, z0: secZ - 0.6, z1: secZ + 0.6 }, { x0: 16, x1: 176, z0: secZ - 0.6, z1: secZ + 0.6 });
  blockers.push({ x0: -17.6, x1: -16.4, z0: secZ - 18, z1: secZ }, { x0: 16.4, x1: 17.6, z0: secZ - 18, z1: secZ });
  blockers.push({ x0: -200, x1: 200, z0: secZ - 18.6, z1: secZ - 17.4 }); // 통로 끝(다음 단계 전)
  for (const px of [-150, -90, -30, 30, 90, 150]) for (const pz of [58, 12]) blockers.push({ x0: px - 0.7, x1: px + 0.7, z0: pz - 0.7, z1: pz + 0.7 });

  return {
    root,
    blockers,
    stats: () => ({ desks: desks.length, seats: seats.length, scanners: scans.length, islands: islands.length }),
    dispose() {
      root.removeFromParent();
      root.traverse((o) => { if (o.isMesh && !owned.includes(o.geometry)) o.geometry.dispose(); });
      for (const o of owned) o.dispose?.();
    },
  };
}
