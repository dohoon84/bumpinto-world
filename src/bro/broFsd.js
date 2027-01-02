// [bro-fsd] BRO 출구 주차장의 전기 세단. 타면 SH-4를 따라 Starbase까지 자율주행한다.
//   ?brofsd=0 이면 끈다. 로고와 브랜드 이름은 쓰지 않는다.
import * as THREE from 'three';
import { BRO_ORIGIN as O } from './broZone.js';
import { BRO_SPEED_LIMITS } from './broRoute.js';
import { createSedan } from './broModels.js';
export { createSedan };

export function broFsdEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  return new URLSearchParams(search || '').get('brofsd') !== '0';
}

const MPH = 0.44704;

function limitAt(s) {
  for (const [a, b, mph] of BRO_SPEED_LIMITS) if (s <= b) return mph;
  return BRO_SPEED_LIMITS[BRO_SPEED_LIMITS.length - 1][2];
}

function marker() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#5ad0ff' });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 4), m);
  cone.rotation.x = Math.PI;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 0.16), m);
  stem.position.y = 0.48;
  g.add(cone, stem);
  g.scale.setScalar(1.35);
  return g;
}

export function createBroFsd({ scene, road, player, cam, mobile }) {
  const car = createSedan();
  const lx = -1.6, lz = -54;
  car.position.set(O.x + lx, 0.02, O.z + lz);
  car.rotation.y = 0.5;
  scene.add(car);
  const mark = marker();
  mark.position.set(0, 2.2, 0);
  car.add(mark);

  const prompt = document.createElement('button');
  prompt.id = 'bro-fsd-prompt';
  prompt.style.cssText = 'position:fixed;left:50%;bottom:196px;transform:translateX(-50%);display:none;z-index:47;border:0;border-radius:14px;padding:10px 16px;font:800 15px system-ui;background:#5ad0ff;color:#082033;';
  document.body.appendChild(prompt);

  const hud = document.createElement('div');
  hud.id = 'bro-fsd-hud';
  hud.style.cssText = 'position:fixed;left:12px;bottom:150px;display:none;z-index:47;background:#081624e6;color:#eaf6ff;padding:10px 12px;border-radius:14px;font:700 13px system-ui;min-width:168px;';
  hud.innerHTML = '<div style="font-weight:900;margin-bottom:4px">FSD 자율주행 (Self-Driving)</div><canvas width="150" height="90" style="display:block;background:#102033;border-radius:8px"></canvas><div class="spd" style="font-size:26px;font-weight:900;margin-top:4px">0 km/h</div><div class="lim" style="display:inline-block;background:#fff;color:#111;border:3px solid #c00;border-radius:6px;padding:2px 8px;font-weight:900"></div><div class="rem"></div><div class="eta"></div><div style="margin-top:6px;display:flex;gap:6px;pointer-events:auto"><button type="button" data-fsd="view">시점</button><button type="button" data-fsd="mode">직접 운전</button><button type="button" data-fsd="exit">내리기</button></div>';
  document.body.appendChild(hud);
  const canvas = hud.querySelector('canvas');
  const ctx2 = canvas.getContext('2d');

  let active = false;
  let s = 0;
  let v = 0;
  let interior = false;
  let t = 0;
  let done = false;
  let etaCache = -1, etaClock = 0;
  let manual = false;
  let mh = 0.5;
  const keys = new Set();
  const pedal = { gas: false, brake: false };
  const pedals = document.createElement('div');
  pedals.id = 'bro-fsd-pedals';
  pedals.style.cssText = 'position:fixed;right:14px;bottom:150px;display:none;z-index:48;gap:10px;flex-direction:column;';
  if (mobile) {
    for (const [k, label, bg] of [['gas', '가속', '#3ecf6a'], ['brake', '브레이크', '#ff6b5a']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'width:86px;height:64px;border:0;border-radius:16px;font:900 16px system-ui;color:#fff;background:' + bg + ';touch-action:none;';
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); pedal[k] = true; });
      const off = (e) => { e.preventDefault(); pedal[k] = false; };
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('pointerleave', off);
      pedals.appendChild(b);
    }
    document.body.appendChild(pedals);
  }
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  const modeBtn = hud.querySelector('[data-fsd=mode]');
  function setManual(on) {
    manual = on;
    if (on) mh = state.h;
    else s = projectS(state.x, state.z);
    modeBtn.textContent = on ? 'FSD 켜기' : '직접 운전';
    hud.querySelector('div').textContent = on ? '직접 운전 (Manual)' : 'FSD 자율주행 (Self-Driving)';
  }
  modeBtn.onclick = (e) => { e.stopPropagation(); if (active) setManual(!manual); };
  const state = { x: car.position.x, z: car.position.z, h: 0.5 };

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
    setManual(false);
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
    pedals.style.display = 'none';
    pedal.gas = pedal.brake = false;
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

  function simulateEta(from, v0) {
    let ss = from, vv = Math.max(0, v0), time = 0;
    const step = 0.5;
    for (let i = 0; i < 20000 && ss < road.total - 0.4; i++) {
      const remain = road.total - ss;
      let target = Math.min(limitAt(ss) * MPH, curveSpeed(ss));
      const stopD = (vv * vv) / (2 * 2.4);
      if (remain < stopD + 1.5) target = Math.min(target, Math.sqrt(Math.max(0, 2 * 2.0 * remain)));
      if (vv < target) vv = Math.min(target, vv + 1.8 * step);
      else vv = Math.max(target, vv - 2.6 * step);
      ss += Math.max(vv, 0.5) * step;
      time += step;
    }
    return time;
  }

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
      mark.position.set(0, 2.2 + Math.sin(t * 3.2) * 0.3, 0);
      mark.visible = !active;
      if (!active) {
        const n = near() && !done;
        prompt.style.display = n ? 'block' : 'none';
        if (n) prompt.textContent = (mobile ? '' : 'E  ') + 'FSD 자율주행 (Self-Driving)';
        return false;
      }
      prompt.style.display = mobile ? 'block' : 'none';
      if (mobile) prompt.textContent = '내리기';
      if (manual) {
        let throttle = 0, steerIn = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp') || pedal.gas) throttle = 1;
        if (keys.has('KeyS') || keys.has('ArrowDown') || pedal.brake) throttle = -1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) steerIn = 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) steerIn = -1;
        if (throttle > 0) v += 8 * dt;
        else if (throttle < 0) v -= 12 * dt;
        else v *= Math.max(0, 1 - 0.6 * dt);
        v = Math.max(-6, Math.min(38, v));
        mh += steerIn * 0.55 * dt * Math.max(-1.6, Math.min(1.6, v * 0.12));
        state.x += Math.sin(mh) * v * dt;
        state.z += Math.cos(mh) * v * dt;
        state.h = mh;
        s = projectS(state.x, state.z);
        pedals.style.display = mobile ? 'flex' : 'none';
      } else {
        pedals.style.display = 'none';
      }
      const limitMph = limitAt(s);
      const remain = Math.max(0, road.total - s);
      if (!manual) {
        let target = Math.min(limitMph * MPH, curveSpeed(s));
        const stopD = (v * v) / (2 * 2.4);
        if (remain < stopD + 1.5) target = Math.min(target, Math.sqrt(Math.max(0, 2 * 2.0 * remain)));
        if (v < target) v = Math.min(target, v + 1.8 * dt);
        else v = Math.max(target, v - 2.6 * dt);
      }
      if (!manual) {
        s = Math.min(road.total, s + v * dt);
        const p = road.sample(s);
        // 우측 차선
        state.x = p.x + (-p.tz) * 1.7;
        state.z = p.z + p.tx * 1.7;
        state.h = p.yaw;
      }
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
      etaClock -= dt;
      if (etaClock <= 0 || etaCache < 0) { etaCache = simulateEta(s, v); etaClock = 1; }
      const eta = etaCache;
      drawHud(limitMph, remain, eta);
      if (s >= road.total - 0.4) {
        done = true;
        exit();
      }
      return true;
    },
  };
}
