// [bro-fsd] BRO 출구 주차장의 전기 세단. 타면 SH-4를 따라 Starbase까지 자율주행한다.
//   ?brofsd=0 이면 끈다. 로고와 브랜드 이름은 쓰지 않는다.
import * as THREE from 'three';
import { BRO_ORIGIN as O } from './broZone.js';
import { BRO_SPEED_LIMITS } from './broRoute.js';
import { createSedan } from './broModels.js';
import { createDrivePedals } from './broPedals.js';
import { stepVehicle, followCamera } from './broDrivePhysics.js';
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
  const lx = 12.69, lz = -38.77; // 연결 도로 우측 차선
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
  const cabinView = document.createElement('div');
  cabinView.id = 'bro-fsd-cabin';
  cabinView.style.cssText = 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);display:none;z-index:47;background:#0c0e12ee;border:6px solid #1b1e24;border-radius:18px;padding:8px;pointer-events:none;';
  cabinView.innerHTML = '<div style="color:#9fb3c8;font:700 11px system-ui;margin-bottom:4px;text-align:center">실내 시점 · 센터 터치스크린</div>';
  const cabinCanvas = document.createElement('canvas'); cabinCanvas.width = 256; cabinCanvas.height = 160;
  cabinCanvas.style.cssText = 'display:block;width:320px;height:200px;border-radius:8px;';
  cabinView.appendChild(cabinCanvas);
  document.body.appendChild(cabinView);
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
  const manualState = { v: 0, steer: 0, h: 0.5, x: 0, z: 0 };
  const keys = new Set();
  const pedals = createDrivePedals('bro-fsd-pedals');
  const pedal = pedals.state;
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
  const state = { x: car.position.x, z: car.position.z, h: 0.4928 };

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
    cabinView.style.display = 'none';
    pedals.show(false);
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
        manualState.v = v; manualState.steer = manualState.steer || 0; manualState.h = mh; manualState.x = state.x; manualState.z = state.z;
        stepVehicle(manualState, dt, throttle, steerIn, { maxV: 38, wb: 2.84 });
        v = manualState.v; mh = manualState.h; state.x = manualState.x; state.z = manualState.z;
        state.h = mh;
        s = projectS(state.x, state.z);
        pedals.show(mobile);
      } else {
        pedals.show(false);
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
      cabinView.style.display = interior ? 'block' : 'none';
      if (interior) {
        const src = document.getElementById('bro-sedan-screen-src');
        if (src) cabinCanvas.getContext('2d').drawImage(src, 0, 0);
        cam.mode = 'follow';
        // 실내 시점: 뒤에서 내려다보는 대신 실내 화면을 HUD 옆에 크게 보여 준다
        cam.dist = 11;
        cam.pitch = 0.24;
        followCamera(cam, state.h, v, dt);
      } else {
        cam.dist = 11;
        followCamera(cam, state.h, v, dt);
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
