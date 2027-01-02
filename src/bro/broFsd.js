// [bro-fsd] BRO 출구 주차장의 전기 세단. 타면 SH-4를 따라 Starbase까지 자율주행한다.
//   ?brofsd=0 이면 끈다. 로고와 브랜드 이름은 쓰지 않는다.
import * as THREE from 'three';
import { BRO_ORIGIN as O } from './broZone.js';
import { BRO_SPEED_LIMITS } from './broRoute.js';

export function broFsdEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  return new URLSearchParams(search || '').get('brofsd') !== '0';
}

const MPH = 0.44704;

function limitAt(s) {
  for (const [a, b, mph] of BRO_SPEED_LIMITS) if (s <= b) return mph;
  return BRO_SPEED_LIMITS[BRO_SPEED_LIMITS.length - 1][2];
}

function mat(color, opts = {}) { return new THREE.MeshLambertMaterial({ color, ...opts }); }

function wheel(r = 0.34) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.24, 18), mat('#15171a'));
  tire.rotation.z = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.26, 16), mat('#d5dbe2'));
  rim.rotation.z = Math.PI / 2;
  g.add(tire, rim);
  return g;
}

export function createSedan() {
  const car = new THREE.Group();
  car.name = 'bro-fsd-sedan';
  const paint = mat('#e8edf2');
  const dark = mat('#1c1f24');
  const glass = new THREE.MeshPhysicalMaterial({ color: '#8fb7d4', transparent: true, opacity: 0.42, roughness: 0.08 });
  const add = (m, x, y, z) => { m.position.set(x, y, z); car.add(m); return m; };
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14), paint);
  body.scale.set(0.95, 0.38, 2.25);
  add(body, 0, 0.48, 0);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), paint);
  nose.scale.set(0.9, 0.26, 0.7);
  add(nose, 0, 0.46, 1.55);
  const roof = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), glass);
  roof.scale.set(0.78, 0.34, 1.15);
  add(roof, 0, 0.86, -0.1);
  // 전면 그릴 없이 매끈한 범퍼, 얇은 헤드라이트
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.12), paint);
  add(bumper, 0, 0.32, 2.12);
  for (const x of [-0.55, 0.55]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: '#f4fbff' }));
    add(lamp, x, 0.52, 2.05);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: '#e12626' }));
  add(tail, 0, 0.58, -2.15);
  for (const x of [-0.34, 0.34]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.46), mat('#2b2f36'));
    add(seat, x, 0.52, -0.05);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.1), mat('#343a44'));
    add(back, x, 0.76, -0.32);
  }
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.03), new THREE.MeshBasicMaterial({ color: '#7ec8ff' }));
  screen.rotation.x = -0.2;
  add(screen, 0, 0.78, 0.42);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.1, 0.28), dark);
  add(dash, 0, 0.66, 0.55);
  const wheels = [];
  for (const [x, z] of [[-0.82, 1.3], [0.82, 1.3], [-0.82, -1.3], [0.82, -1.3]]) {
    const w = wheel();
    w.position.set(x, 0.34, z);
    car.add(w);
    wheels.push(w);
  }
  car.userData.wheels = wheels;
  return car;
}

function marker() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#5ad0ff' });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 4), m);
  cone.rotation.x = Math.PI;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 0.16), m);
  stem.position.y = 0.48;
  g.add(cone, stem);
  g.scale.setScalar(0.7);
  return g;
}

export function createBroFsd({ scene, road, player, cam, mobile }) {
  const car = createSedan();
  const lx = -1.6, lz = -54;
  car.position.set(O.x + lx, 0.02, O.z + lz);
  car.rotation.y = Math.PI;
  scene.add(car);
  const mark = marker();
  scene.add(mark);

  const prompt = document.createElement('button');
  prompt.id = 'bro-fsd-prompt';
  prompt.style.cssText = 'position:fixed;left:50%;bottom:196px;transform:translateX(-50%);display:none;z-index:47;border:0;border-radius:14px;padding:10px 16px;font:800 15px system-ui;background:#5ad0ff;color:#082033;';
  document.body.appendChild(prompt);

  const hud = document.createElement('div');
  hud.id = 'bro-fsd-hud';
  hud.style.cssText = 'position:fixed;left:12px;bottom:150px;display:none;z-index:47;background:#081624e6;color:#eaf6ff;padding:10px 12px;border-radius:14px;font:700 13px system-ui;min-width:168px;';
  hud.innerHTML = '<div style="font-weight:900;margin-bottom:4px">FSD 자율주행 (Self-Driving)</div><canvas width="150" height="90" style="display:block;background:#102033;border-radius:8px"></canvas><div class="spd" style="font-size:26px;font-weight:900;margin-top:4px">0 km/h</div><div class="lim" style="display:inline-block;background:#fff;color:#111;border:3px solid #c00;border-radius:6px;padding:2px 8px;font-weight:900"></div><div class="rem"></div><div class="eta"></div><div style="margin-top:6px;display:flex;gap:6px;pointer-events:auto"><button type="button" data-fsd="view">시점</button><button type="button" data-fsd="exit">내리기</button></div>';
  document.body.appendChild(hud);
  const canvas = hud.querySelector('canvas');
  const ctx2 = canvas.getContext('2d');

  let active = false;
  let s = 0;
  let v = 0;
  let interior = false;
  let t = 0;
  let done = false;
  const state = { x: car.position.x, z: car.position.z, h: Math.PI };

  function near() {
    return Math.hypot(player.position.x - state.x, player.position.z - state.z) < 4.6;
  }
  function projectS(x, z) {
    let best = 0, bd = Infinity, acc = 0;
    const pts = road.pts;
    for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const qx = ax + dx * u, qz = az + dz * u;
      const d = Math.hypot(x - qx, z - qz);
      const seg = Math.hypot(dx, dz);
      if (d < bd) { bd = d; best = acc + seg * u; }
      acc += seg;
    }
    return best;
  }
  function enter() {
    active = true;
    done = false;
    s = projectS(state.x, state.z);
    v = 0;
    interior = false;
    player.visible = false;
    hud.style.display = 'block';
    cam.dist = 11;
    cam.pitch = 0.24;
  }
  function exit() {
    if (!active) return;
    active = false;
    v = 0;
    player.visible = true;
    player.position.set(state.x + Math.cos(state.h) * 2.4, 0.12, state.z - Math.sin(state.h) * 2.4);
    hud.style.display = 'none';
    cam.dist = 7;
    cam.pitch = 0.18;
  }
  prompt.onclick = (e) => { e.stopPropagation(); if (active) exit(); else if (near()) enter(); };
  hud.querySelector('[data-fsd=exit]').onclick = (e) => { e.stopPropagation(); exit(); };
  hud.querySelector('[data-fsd=view]').onclick = (e) => { e.stopPropagation(); interior = !interior; };
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyE' && (active || near())) {
      if (active) exit(); else enter();
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (active && e.code === 'KeyC') interior = !interior;
  }, true);

  function curveSpeed(at) {
    let k = 0;
    for (let d = -8; d <= 70; d += 8) {
      const a = road.sample(at + d), b = road.sample(at + d + 10);
      const dh = Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)));
      k = Math.max(k, dh / 10);
    }
    if (k < 0.002) return 99;
    return Math.sqrt(3.0 / k);
  }

  function drawHud(limitMph, remain, eta) {
    ctx2.clearRect(0, 0, 150, 90);
    ctx2.fillStyle = '#16324a';
    ctx2.beginPath();
    ctx2.moveTo(48, 90); ctx2.lineTo(66, 8); ctx2.lineTo(84, 8); ctx2.lineTo(102, 90);
    ctx2.fill();
    ctx2.strokeStyle = '#f2d24a';
    ctx2.setLineDash([6, 6]);
    ctx2.beginPath(); ctx2.moveTo(75, 86); ctx2.lineTo(75, 12); ctx2.stroke();
    ctx2.setLineDash([]);
    ctx2.strokeStyle = '#dfe7ee';
    ctx2.beginPath(); ctx2.moveTo(52, 88); ctx2.lineTo(67, 10); ctx2.moveTo(98, 88); ctx2.lineTo(83, 10); ctx2.stroke();
    ctx2.fillStyle = '#9fe7ff';
    ctx2.fillRect(70, 62, 10, 16);
    hud.querySelector('.spd').textContent = Math.round(v * 3.6) + ' km/h';
    hud.querySelector('.lim').textContent = limitMph + ' mph';
    hud.querySelector('.rem').textContent = '남은 거리 ' + (remain / 1000).toFixed(1) + ' km';
    const mm = Math.floor(eta / 60), ss = Math.round(eta % 60);
    hud.querySelector('.eta').textContent = '도착 예상 ' + mm + '분 ' + ss + '초';
  }

  return {
    get active() { return active; },
    car,
    update(dt) {
      t += dt;
      mark.position.set(state.x, 3.2 + Math.sin(t * 3) * 0.22, state.z);
      mark.visible = !active;
      if (!active) {
        const n = near() && !done;
        prompt.style.display = n ? 'block' : 'none';
        if (n) prompt.textContent = (mobile ? '' : 'E  ') + 'FSD 자율주행 (Self-Driving)';
        return false;
      }
      prompt.style.display = mobile ? 'block' : 'none';
      if (mobile) prompt.textContent = '내리기';
      const limitMph = limitAt(s);
      let target = Math.min(limitMph * MPH, curveSpeed(s));
      const remain = Math.max(0, road.total - s);
      const stopD = (v * v) / (2 * 2.4);
      if (remain < stopD + 1.5) target = Math.min(target, Math.sqrt(Math.max(0, 2 * 2.0 * remain)));
      if (v < target) v = Math.min(target, v + 1.8 * dt);
      else v = Math.max(target, v - 2.6 * dt);
      s = Math.min(road.total, s + v * dt);
      const p = road.sample(s);
      // 우측 차선
      state.x = p.x + (-p.tz) * 1.7;
      state.z = p.z + p.tx * 1.7;
      state.h = p.yaw;
      car.position.set(state.x, 0.02, state.z);
      car.rotation.y = state.h;
      for (const w of car.userData.wheels) w.rotation.x += v * dt / 0.34;
      player.position.set(state.x, 0.45, state.z);
      player.rotation.y = state.h;
      if (interior) {
        cam.mode = 'follow';
        cam.dist = 0.6;
        cam.pitch = 0.02;
        cam.yaw = state.h;
      } else if (cam.mode === 'follow') {
        cam.dist = 11;
        const want = state.h + Math.PI;
        cam.yaw += Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw)) * Math.min(1, dt * 3);
      }
      let eta = 0;
      for (const [a, b, mph] of BRO_SPEED_LIMITS) {
        const lo = Math.max(a, s), hi = Math.min(b, road.total);
        if (hi > lo) eta += (hi - lo) / (mph * MPH);
      }
      drawHud(limitMph, remain, eta);
      if (s >= road.total - 0.4) {
        done = true;
        exit();
      }
      return true;
    },
  };
}
