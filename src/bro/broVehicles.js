// [bro-drive] BRO 출구 주차장의 스포츠카·오토바이. E(모바일 버튼)로 타고 내려 SH-4 도로를 직접 운전한다.
//   ?brodrive=0 이면 끈다. 로고·상표 이름은 쓰지 않는다.
import * as THREE from 'three';
import { BRO_ORIGIN as O } from './broZone.js';
import { createSportsCar, createMotorcycle } from './broModels.js';
export { createSportsCar, createMotorcycle };

export function broDriveEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  const q = new URLSearchParams(search || '');
  return q.get('brodrive') !== '0';
}

function arrowMesh() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.7, 4), m);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.2;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.22), m);
  stem.position.y = 0.75;
  g.add(cone, stem);
  g.scale.setScalar(1.35);
  return g;
}

export function createBroDrive({ scene, road, player, cam, mobile }) {
  const root = new THREE.Group();
  root.name = 'bro-drive';
  scene.add(root);
  const vehicles = [];
  const addVehicle = (mesh, kind, lx, lz, yaw) => {
    mesh.position.set(O.x + lx, 0.02, O.z + lz);
    mesh.rotation.y = yaw;
    root.add(mesh);
    const marker = arrowMesh();
    marker.position.set(0, 2.1, 0);
    mesh.add(marker);
    vehicles.push({ mesh, kind, marker, x: mesh.position.x, z: mesh.position.z, h: yaw, v: 0, steer: 0 });
  };
  // 출구 앞 도로 시작점 근처, 주차장 남쪽 가장자리
  addVehicle(createSportsCar('#c81e2a'), 'car', 6.2, -54, 0.5);
  addVehicle(createMotorcycle(), 'bike', 10.2, -54, 0.5);

  // 출구(로컬 z 약 -33)에서 차량까지 이어지는 바닥 화살표
  const floorMat = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
  const floorGeo = new THREE.ConeGeometry(0.38, 0.9, 3);
  const from = [1.0, -33.5], to = [4.6, -51.5];
  const dir = Math.atan2(to[0] - from[0], to[1] - from[1]);
  for (let i = 0; i < 12; i++) {
    const u = i / 11;
    const a = new THREE.Mesh(floorGeo, floorMat);
    a.rotation.order = 'YXZ';
    a.rotation.y = dir;
    a.rotation.x = Math.PI / 2;
    a.position.set(O.x + from[0] + (to[0] - from[0]) * u, 0.08, O.z + from[1] + (to[1] - from[1]) * u);
    root.add(a);
  }

  const prompt = document.createElement('button');
  prompt.id = 'bro-drive-prompt';
  prompt.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);display:none;z-index:46;border:0;border-radius:14px;padding:10px 16px;font:800 15px system-ui;background:#ffd23f;color:#13264a;';
  document.body.appendChild(prompt);
  const hud = document.createElement('div');
  hud.id = 'bro-drive-hud';
  hud.style.cssText = 'position:fixed;right:12px;bottom:160px;display:none;z-index:46;background:#0e2450ee;color:#fff;padding:8px 14px;border-radius:12px;font:800 22px system-ui;';
  document.body.appendChild(hud);

  const keys = new Set();
  const pedal = { gas: false, brake: false };
  const pedals = document.createElement('div');
  pedals.id = 'bro-drive-pedals';
  pedals.style.cssText = 'position:fixed;right:14px;bottom:150px;display:none;z-index:48;gap:10px;flex-direction:column;';
  for (const [k, label, bg] of [['gas', '가속', '#3ecf6a'], ['brake', '브레이크', '#ff6b5a']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.pedal = k;
    b.textContent = label;
    b.style.cssText = 'width:86px;height:64px;border:0;border-radius:16px;font:900 16px system-ui;color:#fff;background:' + bg + ';touch-action:none;';
    const on = (e) => { e.preventDefault(); e.stopPropagation(); pedal[k] = true; };
    const off = (e) => { e.preventDefault(); pedal[k] = false; };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('pointerleave', off);
    pedals.appendChild(b);
  }
  document.body.appendChild(pedals);
  let driving = null;
  let near = null;
  let t = 0;
  let arrived = false;

  function nearest() {
    const p = player.position;
    let best = null, bd = 4.5;
    for (const v of vehicles) {
      const d = Math.hypot(p.x - v.x, p.z - v.z);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  function enter(v) {
    driving = v;
    player.visible = false;
    cam.dist = 10;
    cam.pitch = 0.22;
    cam.yaw = v.h + Math.PI;
    hud.style.display = 'block';
  }
  function exit() {
    if (!driving) return;
    const v = driving;
    driving = null;
    v.v = 0;
    player.visible = true;
    const s = Math.sin(v.h), c = Math.cos(v.h);
    player.position.set(v.x + c * 2.2, 0.12, v.z - s * 2.2);
    hud.style.display = 'none';
    pedals.style.display = 'none';
    pedal.gas = pedal.brake = false;
  }
  function toggle() {
    if (driving) { exit(); return true; }
    near = nearest();
    if (!near) return false;
    enter(near);
    return true;
  }
  prompt.onclick = (e) => { e.stopPropagation(); toggle(); };
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (driving || nearest()) {
      toggle();
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));

  const end = road.sample(road.total);

  return {
    get driving() { return !!driving; },
    vehicles,
    update(dt, f, s) {
      t += dt;
      for (const v of vehicles) {
        v.marker.position.set(0, 2.1 + Math.sin(t * 3.2) * 0.3, 0);
        v.marker.visible = v !== driving;
      }
      if (!driving) {
        near = nearest();
        prompt.style.display = near ? 'block' : 'none';
        if (near) prompt.textContent = (mobile ? '' : 'E  ') + (near.kind === 'bike' ? '오토바이 타기' : '스포츠카 타기');
        return false;
      }
      prompt.style.display = mobile ? 'block' : 'none';
      if (mobile) prompt.textContent = '내리기';
      let throttle = f;
      let steerIn = -s;
      if (keys.has('KeyW') || keys.has('ArrowUp')) throttle = 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) throttle = -1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) steerIn = 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) steerIn = -1;
      if (pedal.gas) throttle = 1;
      if (pedal.brake) throttle = -1;
      pedals.style.display = mobile ? 'flex' : 'none';
      const maxV = driving.kind === 'bike' ? 32 : 38;
      if (throttle > 0) driving.v += 8 * dt;
      else if (throttle < 0) driving.v -= 12 * dt;
      else driving.v *= Math.max(0, 1 - 0.6 * dt);
      driving.v = Math.max(-6, Math.min(maxV, driving.v));
      const steer = steerIn * 0.55;
      driving.h += steer * dt * Math.max(-1.6, Math.min(1.6, driving.v * 0.12));
      driving.x += Math.sin(driving.h) * driving.v * dt;
      driving.z += Math.cos(driving.h) * driving.v * dt;
      driving.mesh.position.set(driving.x, 0.02, driving.z);
      driving.mesh.rotation.y = driving.h;
      for (const w of driving.mesh.userData.wheels || []) w.rotation.x += driving.v * dt / 0.34;
      player.position.set(driving.x, 0.4, driving.z);
      player.rotation.y = driving.h;
      if (cam.mode === 'follow') {
        const want = driving.h + Math.PI;
        cam.yaw += Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw)) * Math.min(1, dt * 2.5);
      }
      hud.textContent = Math.round(Math.abs(driving.v) * 3.6) + ' km/h';
      if (!arrived && Math.hypot(driving.x - end.x, driving.z - end.z) < 18) {
        arrived = true;
        exit();
      }
      return true;
    },
  };
}
