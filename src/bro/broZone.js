// [bro] 브라운즈빌/사우스 패드레 아일랜드 국제공항(BRO) 도착 구역.
//   스타베이스 지도 bbox(서쪽 끝 x≈-1701) 밖의 실제 좌표(약 x=-24300, z=9400)에는 들어가지 않아
//   스타베이스 지역의 별도 구역으로 둔다. 인천 출발 항공편으로 왔을 때만 여기에 내린다.
import * as THREE from 'three';

export const BRO_ORIGIN = { x: -2700, z: 40 };
export const BRO_BOUNDS = { x0: BRO_ORIGIN.x - 70, x1: BRO_ORIGIN.x + 70, z0: BRO_ORIGIN.z - 80, z1: BRO_ORIGIN.z + 55 };
export const BRO_ARRIVAL = { x: BRO_ORIGIN.x, z: BRO_ORIGIN.z + 28, yaw: Math.PI };

export function broEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  const q = new URLSearchParams(search || '');
  return q.get('incheon') !== '0' && q.get('incheondep') !== '0' && q.get('bro') !== '0';
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function label(text, sub, w, h) {
  return canvasTexture(1024, 256, (g, W, H) => {
    g.fillStyle = '#0d2c5c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 92px sans-serif'; g.fillText(text, W / 2, sub ? H * 0.38 : H / 2);
    if (sub) { g.font = 'bold 42px sans-serif'; g.fillStyle = '#ffd23f'; g.fillText(sub, W / 2, H * 0.74, W - 48); }
  });
}

export function createBroZone({ scene }) {
  const root = new THREE.Group();
  root.name = 'bro-zone';
  scene.add(root);
  const owned = [];
  const O = BRO_ORIGIN;
  const blockers = [];
  const block = (x0, x1, z0, z1) => blockers.push({ x0: O.x + Math.min(x0, x1), x1: O.x + Math.max(x0, x1), z0: O.z + Math.min(z0, z1), z1: O.z + Math.max(z0, z1) });
  const mat = (color) => { const m = new THREE.MeshLambertMaterial({ color }); owned.push(m); return m; };
  const box = (x, y, z, sx, sy, sz, color, solid = false) => {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const mesh = new THREE.Mesh(geo, mat(color));
    mesh.position.set(O.x + x, y, O.z + z);
    root.add(mesh);
    owned.push(geo);
    if (solid) block(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2);
    return mesh;
  };
  const sign = (tex, w, h, x, y, z, ry = 0) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const m = new THREE.MeshBasicMaterial({ map: tex });
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(O.x + x, y, O.z + z);
    mesh.rotation.y = ry;
    root.add(mesh);
    owned.push(geo, m, tex);
    return mesh;
  };

  // 주기장·활주로 느낌의 바닥
  box(0, 0.02, 0, 120, 0.04, 120, '#c8c2b4');
  box(0, 0.04, 36, 18, 0.03, 36, '#6d737a');
  // 탑승교
  box(0, 0.08, 26, 4.2, 0.12, 22, '#7d8792');
  box(-2.2, 1.6, 26, 0.16, 3.1, 22, '#e6edf2', true);
  box(2.2, 1.6, 26, 0.16, 3.1, 22, '#e6edf2', true);
  // 계류 항공기 (글자·로고 없음)
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 22, 14), mat('#f3f5f7'));
  fuse.rotation.x = Math.PI / 2;
  fuse.position.set(O.x - 8, 3.2, O.z + 34);
  root.add(fuse); owned.push(fuse.geometry);

  // 터미널: z 14 게이트 → z -8 CBP → z -22 수하물 → z -32 출구
  box(0, 0.06, -9, 28, 0.08, 48, '#e7e1d4');
  box(-14.2, 2.4, -9, 0.4, 4.8, 48, '#d5dee8', true);
  box(14.2, 2.4, -9, 0.4, 4.8, 48, '#d5dee8', true);
  // 천장은 두지 않는다. 따라가기 카메라가 위에서 실내를 볼 수 있게.
  // 게이트 쪽 벽, 탑승교 입구만 연다
  box(-8.2, 2.4, 14.2, 12, 4.8, 0.4, '#d5dee8', true);
  box(8.2, 2.4, 14.2, 12, 4.8, 0.4, '#d5dee8', true);
  box(0, 4.2, 14.2, 4.6, 1.2, 0.4, '#d5dee8');

  const broSign = label('BRO', 'Brownsville / South Padre Island International Airport', 14, 3.2);
  sign(broSign, 16, 3.0, 0, 4.3, 14.6, 0); // 탑승교 쪽에서 보이게 게이트 바깥·상인방 위
  sign(label('GATE 3', 'Arrivals · 도착', 4.2, 1.4), 4.2, 1.4, 6.5, 2.8, 12.6, 0);

  // CBP 부스
  box(-4.5, 1.1, -6, 3.2, 2.2, 1.6, '#1e4d8c', true);
  box(4.5, 1.1, -6, 3.2, 2.2, 1.6, '#1e4d8c', true);
  box(-1.7, 1.1, -6, 0.3, 2.2, 1.4, '#245aa0', true);
  box(1.7, 1.1, -6, 0.3, 2.2, 1.4, '#245aa0', true);
  sign(label('U.S. ENTRY', '여권 심사 · CBP', 6.4, 1.5), 6.4, 1.5, 0, 2.9, -5.1, 0);
  // 심사 전에는 가운데 통로를 막는다
  const cbpGate = box(0, 1.1, -7.4, 3.4, 2.2, 0.25, '#d7b23a');

  // 수하물
  box(0, 0.45, -20, 10, 0.7, 3.2, '#4d5966', true);
  box(0, 0.86, -20, 8.6, 0.12, 2.2, '#2c333b');
  sign(label('BAGGAGE CLAIM', '수하물 찾는 곳', 7.2, 1.5), 7.2, 1.5, 0, 2.8, -17.6, 0);

  // 출구 벽, 가운데 문
  box(-8.4, 2.4, -32.2, 11.2, 4.8, 0.4, '#d5dee8', true);
  box(8.4, 2.4, -32.2, 11.2, 4.8, 0.4, '#d5dee8', true);
  sign(label('ARRIVALS EXIT', '도착 출구', 6.2, 1.4), 5.4, 1.2, 0, 5.5, -31.9, 0);

  // 바깥 승차장과 짧은 도로
  box(0, 0.05, -40, 36, 0.06, 16, '#b7b1a4');
  box(0, 0.07, -46, 8, 0.04, 28, '#5c6168');
  box(0, 0.5, -38, 4.5, 1.0, 1.6, '#f0c23a', true);
  sign(label('SHUTTLE · TAXI', 'Starbase · 요금 0 bum', 6.4, 1.5), 6.4, 1.5, 0, 2.2, -37.1, 0);
  const shuttle = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 5.2), mat('#f2f4f6'));
  body.position.y = 1.1;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.28, 5.0), mat('#1e5aa8'));
  stripe.position.y = 1.15;
  shuttle.add(body, stripe);
  shuttle.position.set(O.x + 3.4, 0, O.z - 41.5);
  root.add(shuttle);
  owned.push(body.geometry, stripe.geometry);

  let cbpOpen = false;
  return {
    root, blockers, shuttle,
    setCbpOpen(open) {
      cbpOpen = !!open;
      cbpGate.visible = !cbpOpen;
    },
    blocks(x, z, r = 0.35) {
      if (!cbpOpen && Math.abs(x - O.x) < 1.8 + r && Math.abs(z - (O.z - 7.4)) < 0.4 + r) return true;
      return blockers.some((b) => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r);
    },
    contains(x, z) {
      return x >= BRO_BOUNDS.x0 && x <= BRO_BOUNDS.x1 && z >= BRO_BOUNDS.z0 && z <= BRO_BOUNDS.z1;
    },
    dispose() {
      root.removeFromParent();
      for (const o of owned) o.dispose?.();
    },
  };
}
