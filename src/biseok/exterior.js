// [biseok] 비석치기 가게 외관 + 바깥 랭킹 전광판. 재질별로 지오메트리를 합쳐 드로우를 줄인다(약 10 draw).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BISEOK_SHOP as S } from './flag.js';

const FONT = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { tex: t, cv };
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function drawSign(c, w, h) {
  c.fillStyle = '#0c1d42'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#ffd230'; c.lineWidth = 10; roundRect(c, 10, 10, w - 20, h - 20, 26); c.stroke();
  c.strokeStyle = '#1484e6'; c.lineWidth = 4; roundRect(c, 24, 24, w - 48, h - 48, 18); c.stroke();
  // 양옆 비석 그림 (세워 둔 돌 + 날아가는 돌)
  const stone = (x, y, sw, sh, rot, col) => { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col; roundRect(c, -sw / 2, -sh / 2, sw, sh, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-sw / 2 + 4, -sh / 2 + 4, sw - 8, 6); c.restore(); };
  stone(78, h / 2 + 8, 34, 70, -0.12, '#8a99a6');
  stone(w - 78, h / 2 + 8, 34, 70, 0.18, '#8a99a6');
  stone(w - 132, h / 2 - 34, 30, 12, 0.5, '#657582');
  c.fillStyle = '#ffd230';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 ${Math.round(h * 0.46)}px ${FONT}`;
  c.shadowColor = '#ff9f1c'; c.shadowBlur = 18;
  c.fillText('비석치기', w / 2, h * 0.44);
  c.shadowBlur = 0;
  c.fillStyle = '#cde6fc';
  c.font = `800 ${Math.round(h * 0.15)}px ${FONT}`;
  c.fillText('BISEOK · 돌 차서 넘어뜨리기 · LV.1~5', w / 2, h * 0.8);
}

function drawAwning(c, w, h) {
  const n = 8;
  for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff3b3d'; c.fillRect((i * w) / n, 0, w / n + 1, h); }
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, h - 10, w, 10);
}

function drawPoster(c, w, h) {
  c.fillStyle = '#ffd230'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#0c1d42'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 ${Math.round(h * 0.2)}px ${FONT}`;
  c.fillText('동네 고수', w / 2, h * 0.27);
  c.fillText('도전!', w / 2, h * 0.5);
  c.fillStyle = '#0072dd'; c.font = `800 ${Math.round(h * 0.12)}px ${FONT}`;
  c.fillText('2·4·6 m', w / 2, h * 0.78);
}

/** 전광판 그리기. state: 'loading' | 'server' | 'local' | 'empty-local' */
export function drawBoard(c, w, h, { rows = [], state = 'loading', period = 'today' } = {}) {
  c.fillStyle = '#05102a'; c.fillRect(0, 0, w, h);
  // LED 도트 느낌의 격자
  c.fillStyle = 'rgba(20,132,230,.08)';
  for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2);
  c.strokeStyle = '#ffd230'; c.lineWidth = 8; roundRect(c, 6, 6, w - 12, h - 12, 18); c.stroke();
  c.textBaseline = 'middle';
  c.fillStyle = '#ffd230'; c.textAlign = 'center';
  c.font = `900 40px ${FONT}`;
  c.fillText(period === 'week' ? '이번 주 비석왕' : '오늘의 비석왕', w / 2, 46);
  const list = rows.slice(0, 5);
  c.font = `800 30px ${FONT}`;
  if (!list.length) {
    c.fillStyle = '#cde6fc';
    c.fillText(state === 'loading' ? '기록 불러오는 중…' : '아직 기록이 없어요', w / 2, h / 2 + 6);
    c.font = `700 22px ${FONT}`; c.fillStyle = '#7f9cc0';
    c.fillText('첫 번째 비석왕이 되어 보세요!', w / 2, h / 2 + 46);
  } else {
    const top = 92, lh = (h - top - 46) / 5;
    list.forEach((r, i) => {
      const y = top + lh * i + lh / 2;
      if (r.me) { c.fillStyle = 'rgba(255,210,48,.18)'; c.fillRect(20, y - lh / 2 + 2, w - 40, lh - 4); }
      c.textAlign = 'left';
      c.fillStyle = i === 0 ? '#ffd230' : i === 1 ? '#e6edf5' : i === 2 ? '#f0a35c' : '#9fb6d3';
      c.fillText(`${r.rank || i + 1}`, 36, y);
      c.fillStyle = '#ffffff';
      const name = String(r.name || '익명').slice(0, 10);
      c.fillText(name, 84, y);
      c.textAlign = 'right'; c.fillStyle = '#ffd230';
      c.fillText(Number(r.score || 0).toLocaleString('ko-KR'), w - 36, y);
    });
  }
  c.textAlign = 'center'; c.font = `700 20px ${FONT}`; c.fillStyle = '#7f9cc0';
  c.fillText(state === 'server' ? 'R · 랭킹 자세히 보기' : '서버 연결 전 · 이 기기 기록만 표시', w / 2, h - 24);
}

export function mountBiseokExterior({ scene, overlay } = {}) {
  if (!scene) return null;
  const root = new THREE.Group();
  root.name = 'biseok-shop';
  root.position.set(S.x, 0, S.z);
  scene.add(root);

  const geos = new Map(); // material key → geometries
  const mats = {
    base: new THREE.MeshLambertMaterial({ color: '#c9c3b6' }),
    wall: new THREE.MeshLambertMaterial({ color: '#f3e3c3' }),
    trim: new THREE.MeshLambertMaterial({ color: '#0c1d42' }),
    stone: new THREE.MeshLambertMaterial({ color: '#c6cfd8' }),
    dark: new THREE.MeshLambertMaterial({ color: '#56636f' }),
    gold: new THREE.MeshLambertMaterial({ color: '#ffd230' }),
    blue: new THREE.MeshLambertMaterial({ color: '#1484e6' }),
    glow: new THREE.MeshBasicMaterial({ color: '#ffe8a3' }),
  };
  const box = (key, w, h, d, x, y, z, ry = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    if (!geos.has(key)) geos.set(key, []);
    geos.get(key).push(g);
  };
  const hw = S.w / 2, hd = S.d / 2;
  // 기단 · 벽 · 지붕
  box('base', S.w + 0.5, 0.14, S.d + 0.5, 0, 0.07, 0);
  box('wall', S.w, S.h, S.d, 0, 0.14 + S.h / 2, 0);
  box('trim', S.w + 0.3, 0.22, S.d + 0.3, 0, 0.14 + S.h + 0.11, 0);
  box('blue', S.w + 0.1, 0.12, S.d + 0.1, 0, 0.14 + S.h + 0.28, 0);
  // 모서리 기둥
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box('trim', 0.16, S.h, 0.16, sx * (hw - 0.02), 0.14 + S.h / 2, sz * (hd - 0.02));
  // 문틀 (북쪽 면 = -z)
  const fz = -hd - 0.03;
  box('trim', 1.34, 0.12, 0.08, 0, 2.3, fz);
  box('trim', 0.1, 2.16, 0.08, -0.62, 1.22, fz);
  box('trim', 0.1, 2.16, 0.08, 0.62, 1.22, fz);
  // 문 안쪽(밝은 실내가 보이는 열린 문)
  box('glow', 1.14, 2.08, 0.02, 0, 1.2, -hd - 0.005);
  // 옥상 소품: 큰 비석(세워 둔 돌) + 차서 날아가는 작은 돌 + 받침
  const top = 0.14 + S.h + 0.34;
  box('gold', 1.5, 0.18, 0.8, 0.5, top + 0.09, 0.25);
  box('stone', 0.95, 1.45, 0.22, 0.5, top + 0.18 + 0.72, 0.25, 0, -0.1);
  box('gold', 0.99, 0.08, 0.24, 0.5 + 0.07, top + 0.18 + 1.42, 0.25, 0, -0.1);
  box('dark', 0.55, 0.13, 0.7, -0.85, top + 1.25, -0.05, 0.4, 0.55);
  box('dark', 0.34, 0.1, 0.4, -0.95, top + 0.05, 0.1, 0.2, 0);
  // 전광판 기둥 + 테두리
  const bx = S.boardPost[0] - S.x, bz = S.boardPost[1] - S.z;
  box('trim', 0.14, 1.5, 0.14, bx - 0.68, 0.75, bz);
  box('trim', 0.14, 1.5, 0.14, bx + 0.68, 0.75, bz);
  box('trim', 1.72, 1.12, 0.14, bx, 2.02, bz);
  box('base', 1.9, 0.1, 0.5, bx, 0.05, bz);

  const meshes = [];
  for (const [key, list] of geos) {
    const merged = mergeGeometries(list, false);
    for (const g of list) g.dispose();
    const m = new THREE.Mesh(merged, mats[key]);
    m.castShadow = key !== 'glow';
    m.receiveShadow = key === 'base' || key === 'wall';
    m.matrixAutoUpdate = false; m.updateMatrix();
    root.add(m); meshes.push(m);
  }

  // 텍스처 면(간판 · 차양 · 포스터 · 전광판). 앞면만 그린다(뒤에서 거울 글씨 방지).
  const sign = canvasTex(1024, 320, drawSign);
  const awning = canvasTex(256, 64, drawAwning);
  const poster = canvasTex(256, 320, drawPoster);
  const board = canvasTex(512, 384, (c, w, h) => drawBoard(c, w, h, {}));
  const planes = [];
  const plane = (tex, w, h, x, y, z, basic = true, tiltX = 0) => {
    const mat = basic ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshLambertMaterial({ map: tex });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.rotation.set(tiltX, Math.PI, 0); // 북쪽(-z)을 바라봄
    m.position.set(x, y, z);
    m.matrixAutoUpdate = false; m.updateMatrix();
    root.add(m); planes.push(m);
    return m;
  };
  plane(sign.tex, S.w - 0.1, 0.92, 0, 0.14 + S.h - 0.56, fz - 0.02);
  // 차양: 문 위로 기울어진 줄무늬 천
  const aw = plane(awning.tex, 1.8, 0.7, 0, 2.5, fz - 0.33, false, 0.95);
  aw.material.side = THREE.DoubleSide; // 밑에서 올려다봐도 보이게 (글씨 없음)
  plane(poster.tex, 0.82, 1.02, -1.18, 1.35, fz - 0.02, false);
  const boardMesh = plane(board.tex, 1.56, 0.98, bx, 2.02, bz - 0.08);

  let label = null;
  if (overlay) {
    label = overlay.add({
      cls: 'label public',
      text: '비석치기',
      getPos: () => new THREE.Vector3(S.x, 4.9, S.z),
      maxDist: 70,
      minDist: 0,
    });
  }

  return {
    root,
    paintBoard(data) {
      drawBoard(board.cv.getContext('2d'), board.cv.width, board.cv.height, data);
      board.tex.needsUpdate = true;
    },
    boardMesh,
    dispose() {
      scene.remove(root);
      for (const m of meshes) m.geometry.dispose();
      for (const m of planes) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }
      for (const m of Object.values(mats)) m.dispose();
      try { if (label) overlay.remove?.(label); } catch { /* */ }
    },
  };
}

/** 가게 몸통·전광판 기둥 충돌 (월드 좌표) */
export function biseokBlocks(x, z, r = 0.35) {
  const hw = S.w / 2 + 0.25 + r, hd = S.d / 2 + 0.25 + r;
  if (Math.abs(x - S.x) < hw && Math.abs(z - S.z) < hd) return true;
  const [px, pz] = S.boardPost;
  if (Math.abs(x - px) < 0.95 + r * 0.5 && Math.abs(z - pz) < 0.25 + r * 0.5) return true;
  return false;
}
