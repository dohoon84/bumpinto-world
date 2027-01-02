// [bro-drive] BRO 출구 주차장의 스포츠카·오토바이. E(모바일 버튼)로 타고 내려 SH-4 도로를 직접 운전한다.
//   ?brodrive=0 이면 끈다. 로고·상표 이름은 쓰지 않는다.
import * as THREE from 'three';
import { BRO_ORIGIN as O } from './broZone.js';
import { createSportsCar, createMotorcycle } from './broModels.js';
import { createDrivePedals } from './broPedals.js';
import { stepVehicle, followCamera } from './broDrivePhysics.js';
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
  root.userData.perfNoInstance = true; // 주차 위치에 잡힌 인스턴서 경계구 때문에 주행 중 차가 컬링되지 않게
  root.userData.perfNoCull = true; // propCull 이 BRO 초기 경계구로 주행 후 차량을 숨기지 않게
  scene.add(root);
  const vehicles = [];
  const addVehicle = (mesh, kind, lx, lz, yaw) => {
    mesh.position.set(O.x + lx, 0.036, O.z + lz);
    mesh.rotation.y = yaw;
    root.add(mesh);
    const marker = arrowMesh();
    marker.position.set(0, 2.1, 0);
    mesh.add(marker);
    vehicles.push({ mesh, kind, marker, x: mesh.position.x, z: mesh.position.z, h: yaw, v: 0, steer: 0 });
  };
  // 출구 앞 도로 시작점 근처, 주차장 남쪽 가장자리
  addVehicle(createSportsCar('#c81e2a'), 'car', 5.13, -52.86, 0.4928); // 연결 도로 우측 차선
  addVehicle(createMotorcycle(), 'bike', 8.91, -45.81, 0.4928); // 연결 도로 우측 차선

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
  const pedals = createDrivePedals('bro-drive-pedals');
  const pedal = pedals.state;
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
    pedals.show(false);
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
    nearestDist() {
      if (driving) return Infinity;
      const p = player.position;
      let bd = Infinity;
      for (const v of vehicles) bd = Math.min(bd, Math.hypot(p.x - v.x, p.z - v.z));
      return bd;
    },
    vehicles,
    update(dt, f, s, { otherBusy = false, otherDist = Infinity } = {}) {
      t += dt;
      for (const v of vehicles) {
        v.marker.position.set(0, 2.1 + Math.sin(t * 3.2) * 0.3, 0);
        v.marker.visible = !otherBusy && v !== driving;
      }
      if (!driving) {
        near = otherBusy ? null : nearest();
        const nd = near ? Math.hypot(player.position.x - near.x, player.position.z - near.z) : Infinity;
        const showPrompt = !!near && nd < otherDist;
        prompt.style.display = showPrompt ? 'block' : 'none';
        if (showPrompt) prompt.textContent = (mobile ? '' : 'E  ') + (near.kind === 'bike' ? '오토바이 타기' : '스포츠카 타기');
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
      pedals.show(mobile);
      stepVehicle(driving, dt, throttle, steerIn, { maxV: driving.kind === 'bike' ? 32 : 38, wb: driving.kind === 'bike' ? 1.56 : 2.76 });
      driving.mesh.position.set(driving.x, 0.036, driving.z);
      driving.mesh.rotation.y = driving.h;
      for (const w of driving.mesh.userData.wheels || []) w.rotation.x += driving.v * dt / 0.34;
      player.position.set(driving.x, 0.4, driving.z);
      player.rotation.y = driving.h;
      followCamera(cam, driving.h, driving.v, dt);
      hud.textContent = Math.round(Math.abs(driving.v) * 3.6) + ' km/h';
      if (!arrived && Math.hypot(driving.x - end.x, driving.z - end.z) < 18) {
        arrived = true;
        exit();
      }
      return true;
    },
  };
}
