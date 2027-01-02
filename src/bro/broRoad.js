// [bro-road] BRO 출구 → SH-4(Boca Chica Blvd) → Starbase 두 차선 도로. 구간(청크) 단위로 만들고 멀리 있는 구간은 숨긴다.
import * as THREE from 'three';
import { BRO_ROUTE, BRO_ROUTE_LENGTH } from './broRoute.js';

const CHUNK = 700;
const ROAD_W = 7.4;

function cumOf(pts) {
  const c = [0];
  for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return c;
}

export function sampleRoute(pts, cum, s) {
  const total = cum[cum.length - 1];
  s = Math.max(0, Math.min(total, s));
  let lo = 0, hi = cum.length - 1;
  while (lo < hi - 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi];
  const seg = cum[hi] - cum[lo] || 1;
  const t = (s - cum[lo]) / seg;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  return { x: a[0] + dx * t, z: a[1] + dz * t, tx: dx / len, tz: dz / len, yaw: Math.atan2(dx, dz) };
}

function ribbon(samples, half, y, color, owned) {
  const pos = [], idx = [];
  samples.forEach((p, i) => {
    const nx = -p.tz, nz = p.tx;
    pos.push(p.x + nx * half, y, p.z + nz * half, p.x - nx * half, y, p.z - nz * half);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  owned.push(g, m);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = true;
  return mesh;
}

function dashes(samples, y, owned) {
  const pos = [], idx = [];
  let run = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const on = Math.floor(run / 6) % 2 === 0;
    run += len;
    if (!on) continue;
    const nx = -a.tz, nz = a.tx;
    const base = pos.length / 3;
    pos.push(a.x + nx * 0.08, y, a.z + nz * 0.08, a.x - nx * 0.08, y, a.z - nz * 0.08);
    const mx = -b.tz, mz = b.tx;
    pos.push(b.x + mx * 0.08, y, b.z + mz * 0.08, b.x - mx * 0.08, y, b.z - mz * 0.08);
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ color: '#f2d24a', side: THREE.DoubleSide });
  owned.push(g, m);
  return new THREE.Mesh(g, m);
}

function labelTex(text, sub) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#0b6b3a'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(8, 8, 496, 240);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 78px sans-serif'; g.fillText(text, 256, sub ? 92 : 128, 460);
  if (sub) { g.font = 'bold 52px sans-serif'; g.fillText(sub, 256, 176, 460); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createBroRoad({ scene }) {
  const pts = BRO_ROUTE;
  const cum = cumOf(pts);
  const total = cum[cum.length - 1];
  const root = new THREE.Group();
  root.name = 'bro-road';
  scene.add(root);
  const owned = [];
  const chunks = [];
  const nChunks = Math.ceil(total / CHUNK);
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 7.5, 6);
  const poleMat = new THREE.MeshLambertMaterial({ color: '#6d5a45' });
  const shrubGeo = new THREE.IcosahedronGeometry(0.9, 0);
  const shrubMat = new THREE.MeshLambertMaterial({ color: '#7d8448' });
  owned.push(poleGeo, poleMat, shrubGeo, shrubMat);
  const signTex = [labelTex('SH-4', 'Boca Chica Blvd'), labelTex('STARBASE', ''), labelTex('STARBASE', '')];
  owned.push(...signTex);

  for (let ci = 0; ci < nChunks; ci++) {
    const s0 = ci * CHUNK, s1 = Math.min(total, s0 + CHUNK);
    const samples = [];
    for (let s = s0; s < s1; s += 12) samples.push({ ...sampleRoute(pts, cum, s), s });
    samples.push({ ...sampleRoute(pts, cum, s1), s: s1 });
    const g = new THREE.Group();
    g.name = 'bro-road-chunk-' + ci;
    const ground = ribbon(samples, 46, -0.04, ci % 3 === 1 ? '#b7b48a' : '#c3be93', owned);
    const shoulder = ribbon(samples, ROAD_W / 2 + 1.3, 0.01, '#b9a77a', owned);
    const road = ribbon(samples, ROAD_W / 2, 0.03, '#4d5258', owned);
    // 중앙 이중 황색선
    const line = new THREE.Group();
    for (const off of [-0.11, 0.11]) {
      const shifted = samples.map((p) => ({ ...p, x: p.x + (-p.tz) * off, z: p.z + p.tx * off }));
      line.add(ribbon(shifted, 0.055, 0.048, '#f2c230', owned));
    }
    // 가장자리 흰 선
    const edges = [];
    for (const side of [-1, 1]) {
      const shifted = samples.map((p) => ({ ...p, x: p.x + (-p.tz) * side * (ROAD_W / 2 - 0.25), z: p.z + p.tx * side * (ROAD_W / 2 - 0.25) }));
      edges.push(ribbon(shifted, 0.07, 0.046, '#f4f1e6', owned));
    }
    g.add(ground, shoulder, road, line, ...edges);
    const east = samples.map((p) => ({ ...p, x: p.x + 150 }));
    g.add(ribbon(east, 90, -0.02, '#3d7f9c', owned));
    const detail = new THREE.Group();
    const poles = [], shrubs = [];
    let seed = 31 + ci * 17;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let s = s0 + 30; s < s1; s += 55) {
      const p = sampleRoute(pts, cum, s);
      const side = Math.floor(s / 55) % 2 ? 1 : -1;
      poles.push([p.x + (-p.tz) * side * 8.5, p.z + p.tx * side * 8.5]);
    }
    for (let s = s0; s < s1; s += 28) {
      const p = sampleRoute(pts, cum, s);
      for (const side of [-1, 1]) {
        const off = 12 + rnd() * 26;
        shrubs.push([p.x + (-p.tz) * side * off, p.z + p.tx * side * off, 0.6 + rnd() * 0.9]);
      }
    }
    const pm = new THREE.InstancedMesh(poleGeo, poleMat, Math.max(1, poles.length));
    const mtx = new THREE.Matrix4();
    poles.forEach((p, i) => { mtx.makeTranslation(p[0], 3.75, p[1]); pm.setMatrixAt(i, mtx); });
    pm.count = poles.length;
    const sm = new THREE.InstancedMesh(shrubGeo, shrubMat, Math.max(1, shrubs.length));
    shrubs.forEach((p, i) => { mtx.compose(new THREE.Vector3(p[0], 0.35 * p[2], p[1]), new THREE.Quaternion(), new THREE.Vector3(p[2] * 1.3, p[2] * 0.7, p[2])); sm.setMatrixAt(i, mtx); });
    sm.count = shrubs.length;
    detail.add(pm, sm);
    g.add(detail);
    root.add(g);
    const mid = sampleRoute(pts, cum, (s0 + s1) / 2);
    chunks.push({ g, detail, line, edges, x: mid.x, z: mid.z, s0, s1 });
  }

  // 도로 표지: SH-4, Starbase 남은 거리
  const signGeo = new THREE.PlaneGeometry(4.2, 2.0);
  const postGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.2, 6);
  const postMat = new THREE.MeshLambertMaterial({ color: '#8a8f96' });
  owned.push(signGeo, postGeo, postMat);
  const signs = [];
  const marks = [Math.min(total - 100, 2400), total * 0.45, total * 0.75, total - 900];
  marks.forEach((s, i) => {
    const p = sampleRoute(pts, cum, s);
    const side = -1;
    const x = p.x + (-p.tz) * side * 7.2, z = p.z + p.tx * side * 7.2;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, 1.6, z);
    const tex = i === 0 ? signTex[0] : signTex[1];
    if (i > 0) {
      const mi = Math.max(1, Math.round((total - s) / 1609));
      const c = document.createElement('canvas'); c.width = 512; c.height = 256;
      const gg = c.getContext('2d');
      gg.fillStyle = '#0b6b3a'; gg.fillRect(0, 0, 512, 256);
      gg.strokeStyle = '#fff'; gg.lineWidth = 10; gg.strokeRect(8, 8, 496, 240);
      gg.fillStyle = '#fff'; gg.textAlign = 'center'; gg.textBaseline = 'middle';
      gg.font = 'bold 72px sans-serif'; gg.fillText('STARBASE', 256, 90, 460);
      gg.font = 'bold 56px sans-serif'; gg.fillText(mi + ' MI', 256, 176);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; owned.push(t);
      const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }); owned.push(m);
      const face = new THREE.Mesh(signGeo, m);
      face.position.set(x, 3.1, z);
      face.rotation.y = p.yaw + Math.PI;
      root.add(post, face);
      signs.push(face);
      return;
    }
    const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }); owned.push(m);
    const face = new THREE.Mesh(signGeo, m);
    face.position.set(x, 3.1, z);
    face.rotation.y = p.yaw + Math.PI;
    root.add(post, face);
    signs.push(face);
  });


  // 도로 장식: 반사 기둥, 주기적 표지, 맞은편 차량, 습지 웅덩이. 청크에 넣어 LOD를 따른다.
  const reflGeo = new THREE.BoxGeometry(0.08, 1.0, 0.08);
  const reflMat = new THREE.MeshLambertMaterial({ color: '#f4f4f0' });
  const reflTopGeo = new THREE.BoxGeometry(0.1, 0.12, 0.1);
  const reflTopMat = new THREE.MeshBasicMaterial({ color: '#ffefb0' });
  const poolGeo = new THREE.CircleGeometry(1, 14);
  const poolMat = new THREE.MeshLambertMaterial({ color: '#3f7f8c' });
  const carBodyGeo = new THREE.BoxGeometry(1.8, 0.7, 4.2);
  const carCabGeo = new THREE.BoxGeometry(1.6, 0.55, 2.0);
  owned.push(reflGeo, reflMat, reflTopGeo, reflTopMat, poolGeo, poolMat, carBodyGeo, carCabGeo);
  const carMats = ['#d9dde2', '#2d4f7c', '#8a2f2f', '#3d3f44', '#c9c2b2'].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  owned.push(...carMats);
  const shieldTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#111'; g.beginPath();
    g.moveTo(28, 36); g.lineTo(228, 36); g.lineTo(236, 120); g.lineTo(128, 236); g.lineTo(20, 120); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('TEXAS', 128, 92);
    g.font = 'bold 92px sans-serif'; g.fillText('4', 128, 180);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  owned.push(shieldTex);
  const shieldGeo = new THREE.PlaneGeometry(1.1, 1.1);
  const shieldMat = new THREE.MeshBasicMaterial({ map: shieldTex });
  owned.push(shieldGeo, shieldMat);
  const mtx2 = new THREE.Matrix4();
  for (const c of chunks) {
    const refl = [];
    for (let s = c.s0 + 20; s < c.s1; s += 40) {
      const p = sampleRoute(pts, cum, s);
      for (const side of [-1, 1]) refl.push([p.x + (-p.tz) * side * 5.2, p.z + p.tx * side * 5.2]);
    }
    const rm = new THREE.InstancedMesh(reflGeo, reflMat, Math.max(1, refl.length));
    const rt = new THREE.InstancedMesh(reflTopGeo, reflTopMat, Math.max(1, refl.length));
    refl.forEach((q, i) => { mtx2.makeTranslation(q[0], 0.5, q[1]); rm.setMatrixAt(i, mtx2); mtx2.makeTranslation(q[0], 1.02, q[1]); rt.setMatrixAt(i, mtx2); });
    rm.count = refl.length; rt.count = refl.length;
    const pools = [];
    let seed = 91 + Math.round(c.s0);
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let s = c.s0; s < c.s1; s += 90) {
      const p = sampleRoute(pts, cum, s);
      for (const side of [-1, 1]) {
        if (rnd() < 0.45) continue;
        const off = 22 + rnd() * 20;
        pools.push([p.x + (-p.tz) * side * off, p.z + p.tx * side * off, 8 + rnd() * 12, 5 + rnd() * 7]);
      }
    }
    const pm = new THREE.InstancedMesh(poolGeo, poolMat, Math.max(1, pools.length));
    pools.forEach((q, i) => {
      mtx2.compose(new THREE.Vector3(q[0], 0.0, q[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(q[2], q[3], 1));
      pm.setMatrixAt(i, mtx2);
    });
    pm.count = pools.length;
    c.detail.add(rm, rt, pm);
    // 맞은편 차량: 약 900m마다 반대 차선
    if (Math.round(c.s0 / CHUNK) % 1 === 0) {
      const s = c.s0 + 320;
      if (s < total - 400 && s > 600) {
        const p = sampleRoute(pts, cum, s);
        const x = p.x - (-p.tz) * 1.7, z = p.z - p.tx * 1.7;
        const m = carMats[Math.round(c.s0 / CHUNK) % carMats.length];
        const body = new THREE.Mesh(carBodyGeo, m);
        body.position.set(x, 0.55, z); body.rotation.y = p.yaw;
        const cab = new THREE.Mesh(carCabGeo, m);
        cab.position.set(x, 1.1, z); cab.rotation.y = p.yaw;
        c.detail.add(body, cab);
      }
    }
    // SH-4 표지와 거리 표지
    for (const [frac, kind] of [[0.25, 'shield'], [0.7, 'dist']]) {
      const s = c.s0 + (c.s1 - c.s0) * frac;
      if (s < 500 || s > total - 300) continue;
      const p = sampleRoute(pts, cum, s);
      const x = p.x - (-p.tz) * 6.4, z = p.z - p.tx * 6.4;
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(x, 1.6, z);
      if (kind === 'shield') {
        const face = new THREE.Mesh(shieldGeo, shieldMat);
        face.position.set(x, 2.6, z);
        face.rotation.y = p.yaw + Math.PI;
        c.g.add(post, face);
      } else {
        const mi = Math.max(1, Math.round((total - s) / 1609));
        const tex = labelTex('STARBASE', mi + ' MI');
        owned.push(tex);
        const face = new THREE.Mesh(signGeo, new THREE.MeshBasicMaterial({ map: tex }));
        face.position.set(x, 3.1, z);
        face.rotation.y = p.yaw + Math.PI;
        c.g.add(post, face);
      }
    }
  }

  // 동쪽 바다 수평선
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(9000, 42000), new THREE.MeshLambertMaterial({ color: '#3d7f9c' }));
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(8600, -0.15, 4000);
  root.add(ocean);

  return {
    root, pts, cum, total: total || BRO_ROUTE_LENGTH, chunks,
    sample(s) { return sampleRoute(pts, cum, s); },
    update(px, pz) {
      for (const c of chunks) {
        const d = Math.hypot(px - c.x, pz - c.z);
        c.g.visible = d < 2200;
        c.detail.visible = d < 1100;
        c.line.visible = d < 1400;
        for (const e of c.edges) e.visible = d < 1400;
      }
    },
    corridor() {
      return { pts: pts.map((p) => [p[0], p[1]]), halfWidth: 28 };
    },
    dispose() {
      root.removeFromParent();
      root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      for (const o of owned) o.dispose?.();
    },
  };
}
