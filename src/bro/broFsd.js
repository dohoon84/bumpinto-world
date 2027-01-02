// [bro-fsd] BRO 출구 주차장의 전기 세단. 타면 SH-4를 따라 Starbase까지 자율주행한다.
//   ?brofsd=0 이면 끈다. 로고와 브랜드 이름은 쓰지 않는다.
import * as THREE from 'three';
import { BRO_ORIGIN as O } from './broZone.js';
import { BRO_SPEED_LIMITS } from './broRoute.js';
import { createSedan, createBounceArrow } from './broModels.js';
import { createDrivePedals } from './broPedals.js';
import { stepVehicle, followCamera } from './broDrivePhysics.js';
export { createSedan };

export function broFsdEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  return new URLSearchParams(search || '').get('brofsd') !== '0';
}

const MPH = 0.44704;

function splitEta(seconds) {
  const total = Math.max(0, Math.round(seconds));
  return [Math.floor(total / 60), total % 60];
}

function limitAt(s) {
  for (const [, b, mph] of BRO_SPEED_LIMITS) if (s <= b) return mph;
  return BRO_SPEED_LIMITS[BRO_SPEED_LIMITS.length - 1][2];
}

export function createBroFsd({ scene, road, player, cam, mobile }) {
  const car = createSedan();
  car.userData.perfNoInstance = true;
  car.userData.perfNoCull = true;
  const lx = 12.69, lz = -38.77; // 연결 도로 우측 차선
  car.position.set(O.x + lx, 0.036, O.z + lz);
  car.rotation.y = 0.4928;
  scene.add(car);
  const mark = createBounceArrow('#5ad0ff');
  mark.position.set(0, 2.2, 0);
  car.add(mark);

  const prompt = document.createElement('button');
  prompt.id = 'bro-fsd-prompt';
  prompt.style.cssText = 'position:fixed;left:50%;bottom:196px;transform:translateX(-50%);display:none;z-index:47;border:0;border-radius:14px;padding:10px 16px;font:800 15px system-ui;background:#5ad0ff;color:#082033;';
  if (mobile) Object.assign(prompt.style, { bottom: '64px', padding: '7px 14px', font: '800 14px system-ui', whiteSpace: 'nowrap' });
  document.body.appendChild(prompt);

  const hud = document.createElement('div');
  hud.id = 'bro-fsd-hud';
  hud.style.cssText = mobile
    ? 'position:fixed;left:10px;top:106px;bottom:auto;display:none;z-index:47;background:#081624e6;color:#eaf6ff;padding:6px 8px;border-radius:12px;font:700 11px/1.25 system-ui;box-sizing:border-box;width:300px;'
    : 'position:fixed;left:12px;bottom:150px;display:none;z-index:47;background:#081624e6;color:#eaf6ff;padding:10px 12px;border-radius:14px;font:700 13px system-ui;min-width:168px;';
  hud.innerHTML = '<div style="font-weight:900;margin-bottom:4px">FSD 자율주행 (Self-Driving)</div><canvas width="150" height="90" style="display:block;background:#102033;border-radius:8px"></canvas><div class="spd" style="font-size:26px;font-weight:900;margin-top:4px">0 km/h</div><div class="lim" style="display:inline-block;background:#fff;color:#111;border:3px solid #c00;border-radius:6px;padding:2px 8px;font-weight:900"></div><div class="rem"></div><div class="eta"></div><div style="margin-top:6px;display:flex;gap:6px;pointer-events:auto"><button type="button" data-fsd="view">시점</button><button type="button" data-fsd="mode">직접 운전</button><button type="button" data-fsd="exit">내리기</button></div>';
  document.body.appendChild(hud);
  const canvas = hud.querySelector('canvas');
  if (mobile) {
    const style = document.createElement('style');
    style.textContent = '#bro-fsd-hud{grid-template-columns:76px 1fr auto;gap:3px 6px;align-items:center;white-space:nowrap}'
      + '#bro-fsd-hud>.fsd-title{grid-column:1 / -1;margin-bottom:0!important}'
      + '#bro-fsd-hud>canvas{grid-column:1;grid-row:2 / 4}'
      + '#bro-fsd-hud>.spd{grid-column:2;grid-row:2;margin-top:0!important}'
      + '#bro-fsd-hud>.lim{grid-column:3;grid-row:2;border-width:2px!important;padding:0 5px!important}'
      + '#bro-fsd-hud>.rem{grid-column:2 / 4;grid-row:3}'
      + '#bro-fsd-hud>.eta,#bro-fsd-hud>.fsd-actions{grid-column:1 / -1}'
      + '#bro-fsd-hud>.fsd-actions{margin-top:1px!important}';
    document.head.appendChild(style);
    hud.firstElementChild.classList.add('fsd-title');
    hud.lastElementChild.classList.add('fsd-actions');
    canvas.style.cssText = 'display:block;background:#102033;border-radius:6px;width:76px;height:42px;';
    hud.querySelector('.spd').style.fontSize = '17px';
  }
  let chip = null;
  if (mobile) {
    const collapse = document.createElement('button');
    collapse.type = 'button';
    collapse.dataset.fsd = 'collapse';
    collapse.textContent = '접기';
    collapse.setAttribute('aria-expanded', 'true');
    hud.querySelector('.fsd-actions').appendChild(collapse);
    chip = document.createElement('button');
    chip.type = 'button';
    chip.dataset.fsd = 'expand';
    chip.className = 'fsd-chip';
    chip.setAttribute('aria-expanded', 'false');
    chip.style.cssText = 'border:0;border-radius:12px;padding:8px 12px;background:#081624e6;color:#eaf6ff;font:800 12px system-ui;pointer-events:auto;';
    chip.textContent = 'FSD ▾';
    hud.appendChild(chip);
    const style = document.createElement('style');
    style.textContent = '#bro-fsd-hud:not(.collapsed)>.fsd-chip{display:none!important}'
      + '#bro-fsd-hud.collapsed{width:auto!important;padding:0!important;background:transparent!important;grid-template-columns:auto!important}'
      + '#bro-fsd-hud.collapsed>*{display:none!important}'
      + '#bro-fsd-hud.collapsed>.fsd-chip{display:block!important;grid-column:1;grid-row:1}';
    document.head.appendChild(style);
    const setCollapsed = (on) => {
      hud.classList.toggle('collapsed', on);
      collapse.setAttribute('aria-expanded', String(!on));
    };
    collapse.onclick = (e) => { e.stopPropagation(); setCollapsed(true); };
    chip.onclick = (e) => { e.stopPropagation(); setCollapsed(false); };
    setCollapsed(true);
  }
  const ctx2 = canvas.getContext('2d');

  let active = false;
  let s = 0;
  let v = 0;
  let interior = false;
  let t = 0;
  let done = false;
  let etaCache = -1, etaClock = 0;
  let manual = false;
  let recovering = false;
  let screenClock = 0;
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
    if (on) { mh = state.h; recovering = false; }
    else { s = projectS(state.x, state.z); recovering = true; } // 도로로 부드럽게 복귀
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
    hud.style.display = mobile ? 'grid' : 'block';
    document.body.classList.add('bro-driving');
    cam.dist = 11;
    cam.pitch = 0.24;
  }
  function exit() {
    if (!active) return;
    active = false;
    v = 0;
    interior = false;
    interiorOn = false;
    applyCabin(false);
    player.visible = true;
    player.position.set(state.x + Math.cos(state.h) * 2.4, 0.12, state.z - Math.sin(state.h) * 2.4);
    hud.style.display = 'none';
    document.body.classList.remove('bro-driving');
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
    if (chip) chip.textContent = (manual ? '직접 운전' : 'FSD') + ' · ' + Math.round(v * 3.6) + ' km/h ▾';
    hud.querySelector('.lim').textContent = limitMph + ' mph';
    hud.querySelector('.rem').textContent = '남은 거리 ' + (remain / 1000).toFixed(1) + ' km';
    const [mm, ss] = splitEta(eta);
    hud.querySelector('.eta').textContent = '도착 예상 ' + mm + '분 ' + String(ss).padStart(2, '0') + '초';
  }

  // 실내 카메라: 운전석 눈높이에서 앞유리를 통해 도로를 본다. 렌더 직전에 카메라를 옮긴다.
  let interiorOn = false;
  const eyeLocal = new THREE.Vector3(-0.38, 1.2, -0.02);
  const lookLocal = new THREE.Vector3(-0.3, 0.95, 14);
  const tmpEye = new THREE.Vector3(), tmpLook = new THREE.Vector3();
  const prevBeforeRender = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, camera, ...rest) {
    prevBeforeRender.call(this, renderer, sc, camera, ...rest);
    if (!interiorOn) return;
    car.updateMatrixWorld();
    tmpEye.copy(eyeLocal); car.localToWorld(tmpEye);
    tmpLook.copy(lookLocal); car.localToWorld(tmpLook);
    camera.position.copy(tmpEye);
    camera.up.set(0, 1, 0);
    camera.lookAt(tmpLook);
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  };
  // 실내 시점: 막힌 차체 윗면·유리 지붕·지붕 프레임을 숨기고 앞유리는 옅게 해서 도로가 보이게 한다.
  let cabinApplied = false;
  const cabinSaved = [];
  function applyCabin(on) {
    if (on === cabinApplied) return;
    cabinApplied = on;
    if (on) {
      cabinSaved.length = 0;
      car.traverse((m) => {
        if (!m.isMesh) return;
        if (m.userData.cabinHide || m.userData.cabinGlass) { cabinSaved.push([m, 'visible', m.visible]); m.visible = false; }
      });
      cabinSaved.push([player, 'visible', player.visible]);
      player.visible = false;
    } else {
      for (const [obj, key, val] of cabinSaved) obj[key] = val;
      cabinSaved.length = 0;
    }
  }
  function drawScreen(limitMph, remain, eta) {
    const scr = car.userData.screen;
    if (!scr) return;
    const g = scr.canvas.getContext('2d');
    g.fillStyle = '#0b1a2b'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#1f4f7a'; g.fillRect(8, 8, 150, 144);
    // 지도: 경로 일부
    g.strokeStyle = '#7fd4ff'; g.lineWidth = 5; g.beginPath();
    const pts = road.pts; const n = pts.length;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    const k = Math.min(130 / (maxX - minX || 1), 124 / (maxZ - minZ || 1));
    for (let i = 0; i < n; i += 4) {
      const x = 18 + (pts[i][0] - minX) * k, y = 150 - (pts[i][1] - minZ) * k;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(18 + (state.x - minX) * k, 150 - (state.z - minZ) * k, 6, 0, Math.PI * 2); g.fill();
    // 자율주행 차선 시각화
    g.fillStyle = '#16324a'; g.beginPath(); g.moveTo(176, 150); g.lineTo(196, 70); g.lineTo(226, 70); g.lineTo(246, 150); g.fill();
    g.strokeStyle = '#dfe7ee'; g.lineWidth = 2; g.beginPath(); g.moveTo(178, 148); g.lineTo(197, 72); g.moveTo(244, 148); g.lineTo(225, 72); g.stroke();
    g.fillStyle = '#9fe7ff'; g.fillRect(204, 118, 14, 22);
    g.fillStyle = '#eaf6ff'; g.font = 'bold 26px sans-serif'; g.fillText(Math.round(v * 3.6) + '', 168, 36);
    g.font = 'bold 14px sans-serif'; g.fillText('km/h', 214, 36);
    g.fillText(splitEta(eta)[0] + ' min', 170, 60);
    scr.texture.needsUpdate = true;
  }

  return {
    get active() { return active; },
    get interior() { return interior && active; },
    distanceToPlayer() { return active || done ? Infinity : Math.hypot(player.position.x - state.x, player.position.z - state.z); },
    car,
    update(dt, { otherBusy = false, otherDist = Infinity } = {}) {
      t += dt;
      mark.position.set(0, 2.2 + Math.sin(t * 3.2) * 0.3, 0);
      mark.visible = !active && !otherBusy;
      if (!active) {
        const d = done ? Infinity : Math.hypot(player.position.x - state.x, player.position.z - state.z);
        const n = !otherBusy && d < 4.8 && d <= otherDist;
        prompt.style.display = n ? 'block' : 'none';
        if (n) prompt.textContent = (mobile ? '' : 'E  ') + 'FSD 자율주행 (Self-Driving)';
        return false;
      }
      prompt.style.display = (mobile && !interior) ? 'block' : 'none';
      if (mobile && !interior) prompt.textContent = '내리기';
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
      if (!manual && recovering) {
        // 가장 가까운 도로의 우측 차선 앞쪽 점을 향해 저속으로 조향
        s = projectS(state.x, state.z);
        const lane = (ss) => { const p = road.sample(ss); return { x: p.x + (-p.tz) * 1.7, z: p.z + p.tx * 1.7, yaw: p.yaw }; };
        const here = lane(s);
        const distLane = Math.hypot(here.x - state.x, here.z - state.z);
        // 멀리 벗어나 있으면 가장 가까운 우측 차선 점을 향하고, 가까워지면 그 앞쪽을 향해 진행 방향에 맞춘다.
        const tgt = distLane > 8 ? here : lane(s + 8);
        const want = Math.atan2(tgt.x - state.x, tgt.z - state.z);
        const err = Math.atan2(Math.sin(want - state.h), Math.cos(want - state.h));
        manualState.v = v; manualState.steer = manualState.steer || 0; manualState.h = state.h; manualState.x = state.x; manualState.z = state.z;
        const slow = v > 6 ? -0.6 : v < 4.5 ? 0.6 : 0;
        stepVehicle(manualState, dt, slow, THREE.MathUtils.clamp(-err * 1.6, -1, 1), { maxV: 38, wb: 2.84 });
        v = Math.max(0, manualState.v); state.x = manualState.x; state.z = manualState.z; state.h = manualState.h;
        const dh = Math.atan2(Math.sin(here.yaw - state.h), Math.cos(here.yaw - state.h));
        if (distLane < 0.6 && Math.abs(dh) < 0.12) { recovering = false; s = projectS(state.x, state.z); }
      } else if (!manual) {
        s = Math.min(road.total, s + v * dt);
        const p = road.sample(s);
        // 우측 차선
        state.x = p.x + (-p.tz) * 1.7;
        state.z = p.z + p.tx * 1.7;
        state.h = p.yaw;
      }
      car.position.set(state.x, 0.036, state.z);
      car.rotation.y = state.h;
      for (const w of car.userData.wheels) w.rotation.x += v * dt / 0.34;
      player.position.set(state.x, 0.45, state.z);
      player.rotation.y = state.h;
      interiorOn = interior && active;
      applyCabin(interiorOn);
      etaClock -= dt;
      if (etaClock <= 0 || etaCache < 0) { etaCache = simulateEta(s, v); etaClock = 1; }
      const eta = etaCache;
      screenClock -= dt;
      if (screenClock <= 0) { screenClock = 0.25; drawScreen(limitMph, remain, eta); }
      if (!interior) {
        cam.dist = 11;
        followCamera(cam, state.h, v, dt);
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
