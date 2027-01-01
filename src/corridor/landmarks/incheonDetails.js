// [incheon] 제1터미널 공용 도우미 — 글자 표지 아틀라스, 인스턴스 상자, 하늘 반사 유리 질감. 글자만 쓰고 로고는 쓰지 않는다.
import * as THREE from 'three';
import { GeoBuf } from './myeongdongGeo.js';

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function fitFont(g, text, size, maxW, weight = 'bold') {
  let s = size;
  g.font = weight + ' ' + s + 'px "Gothic A1", sans-serif';
  while (s > 8 && g.measureText(text).width > maxW) {
    s -= 2;
    g.font = weight + ' ' + s + 'px "Gothic A1", sans-serif';
  }
  return s;
}

/** 서로 다른 글자판을 캔버스 하나에 모아 메시 하나로 만든다 */
export class SignAtlas {
  constructor({ cols = 8, rows = 16, cw = 256, ch = 128 } = {}) {
    Object.assign(this, { cols, rows, cw, ch });
    this.entries = new Map(); this.places = [];
  }
  /** ry = 0 이면 +z(남쪽), ry = PI 이면 -z, ry = PI/2 이면 +x, ry = -PI/2 이면 -x 를 본다 */
  add(lines, w, h, x, y, z, { ry = 0, bg = '#12306e', fg = '#ffffff', back = false, floor = false, accent = '' } = {}) {
    const key = JSON.stringify([lines, bg, fg, accent]);
    if (!this.entries.has(key)) {
      if (this.entries.size >= this.cols * this.rows) throw new Error('incheon sign atlas full');
      this.entries.set(key, { lines, bg, fg, accent, i: this.entries.size });
    }
    const i = this.entries.get(key).i;
    this.places.push({ i, w, h, x, y, z, ry, floor });
    if (back && !floor) this.places.push({ i, w, h, x: x - Math.sin(ry) * 0.06, y, z: z - Math.cos(ry) * 0.06, ry: ry + Math.PI, floor: false });
  }
  build(parent, owned, name = 'incheon-atlas') {
    if (!this.places.length) return null;
    const { cols, rows, cw, ch } = this;
    const W = cols * cw, H = rows * ch;
    const tex = canvasTexture(W, H, (g) => {
      for (const e of this.entries.values()) {
        const x = (e.i % cols) * cw, y = Math.floor(e.i / cols) * ch;
        g.fillStyle = e.bg; g.fillRect(x, y, cw, ch);
        g.strokeStyle = e.fg; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, cw - 10, ch - 10);
        if (e.accent) { g.fillStyle = e.accent; g.fillRect(x + 3, y + ch - 12, cw - 6, 9); }
        g.fillStyle = e.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        const n = e.lines.length;
        e.lines.forEach((line, k) => {
          const base = n === 1 ? ch * 0.62 : (k === 0 ? ch * (line.length === 1 ? 0.60 : 0.42) : ch * (ch > cw * 0.9 ? 0.18 : 0.28));
          fitFont(g, line, Math.round(base), cw - 28);
          const letterSign = e.lines.length === 2 && e.lines[0].length === 1;
          const cy = n === 1 ? y + ch / 2 : y + ch * (letterSign ? (k === 0 ? 0.40 : 0.80) : (k === 0 ? 0.36 : 0.72));
          g.fillText(line, x + cw / 2, cy);
        });
      }
    });
    const b = new GeoBuf({ uv: true, color: false });
    for (const p of this.places) {
      const x = (p.i % cols) * cw, y = Math.floor(p.i / cols) * ch;
      const uv = [(x + 1) / W, 1 - (y + ch - 1) / H, (x + cw - 1) / W, 1 - (y + 1) / H];
      if (p.floor) {
        const hw = p.w / 2, hh = p.h / 2;
        b.quad([p.x - hw, p.y, p.z + hh], [p.x + hw, p.y, p.z + hh], [p.x + hw, p.y, p.z - hh], [p.x - hw, p.y, p.z - hh], uv);
      } else {
        const c = Math.cos(p.ry), s = Math.sin(p.ry);
        const P = (a, v) => [p.x + a * c, p.y + v, p.z - a * s];
        const hw = p.w / 2, hh = p.h / 2;
        b.quad(P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), uv);
      }
    }
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const geo = b.build();
    const mesh = new THREE.Mesh(geo, mat); mesh.name = name; parent.add(mesh);
    owned.push(tex, mat);
    return mesh;
  }
}

/** 단위 상자 인스턴스. each = [cx, cy, cz, sx, sy, sz] */
export function instancedBoxes(parent, list, mat, name, owned) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const m = new THREE.Matrix4();
  list.forEach(([x, y, z, sx, sy, sz], i) => {
    m.makeScale(sx, sy, sz); m.setPosition(x, y, z); im.setMatrixAt(i, m);
  });
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  im.name = name; parent.add(im); owned.push(geo);
  return im;
}

/** 하늘과 구름이 비치는 푸른 유리 — 세로 그라데이션 + 비스듬한 반사 줄 */
export function skyGlassTexture() {
  const t = canvasTexture(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2c6fae');
    gr.addColorStop(0.28, '#4f9bd0');
    gr.addColorStop(0.55, '#9bd3ef');
    gr.addColorStop(0.72, '#6fb4dc');
    gr.addColorStop(1, '#2f6e9f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 46; i++) {
      const x = rnd() * w, y = 60 + rnd() * h * 0.7, rx = 50 + rnd() * 150, ry = 10 + rnd() * 28;
      for (const ox of [-w, 0, w]) {
        g.save(); g.translate(x + ox, y); g.scale(rx, ry);
        const c = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        c.addColorStop(0, 'rgba(255,255,255,0.42)'); c.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = c; g.fillRect(-1, -1, 2, 2); g.restore();
      }
    }
    for (const [x0, width, a] of [[80, 90, 0.22], [210, 26, 0.2], [560, 130, 0.18], [730, 34, 0.16]]) {
      g.fillStyle = 'rgba(255,255,255,' + a + ')';
      g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + width, 0); g.lineTo(x0 + width - 180, h); g.lineTo(x0 - 180, h); g.closePath(); g.fill();
    }
    // 유리 한 장마다 살짝 다른 밝기
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const a = rnd() * 0.07;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(10,50,100,' + a + ')';
      g.fillRect(i * w / 8, j * h / 8, w / 8, h / 8);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
