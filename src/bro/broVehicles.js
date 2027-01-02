// [bro-drive] BRO 출구 주차장의 스포츠카·오토바이. E(모바일 버튼)로 타고 내려 SH-4 도로를 직접 운전한다.
//   ?brodrive=0 이면 끈다. 로고·상표 이름은 쓰지 않는다.
import * as THREE from 'three';
import { BRO_ORIGIN as O } from './broZone.js';

export function broDriveEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  const q = new URLSearchParams(search || '');
  return q.get('brodrive') !== '0';
}

function mat(color, opts = {}) {
  return new THREE.MeshLambertMaterial({ color, ...opts });
}

function wheel(radius, width, spokes = 5) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), mat('#17191c'));
  tire.rotation.z = Math.PI / 2;
  g.add(tire);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 16), mat('#c9ced6'));
  rim.rotation.z = Math.PI / 2;
  g.add(rim);
  for (let i = 0; i < spokes; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, radius * 1.05, 0.045), mat('#e6e9ee'));
    sp.rotation.x = (i / spokes) * Math.PI;
    g.add(sp);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width + 0.06, 10), mat('#8d939c'));
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(width * 0.5, radius * 0.42, 0.08), mat('#c62828'));
  cal.position.set(0, radius * 0.28, 0);
  g.add(cal);
  return g;
}

export function createSportsCar(color = '#d62828') {
  const car = new THREE.Group();
  car.name = 'bro-sports-car';
  const body = mat(color);
  const dark = mat('#1b1d22');
  const glass = new THREE.MeshPhysicalMaterial({ color: '#9ec7e6', transparent: true, opacity: 0.45, roughness: 0.1 });
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); car.add(mesh); return mesh; };

  // 낮고 둥근 차체
  const lower = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), body);
  lower.scale.set(0.95, 0.32, 2.15);
  add(lower, 0, 0.42, 0);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), body);
  nose.scale.set(0.88, 0.22, 0.85);
  add(nose, 0, 0.46, 1.35);
  const tail = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), body);
  tail.scale.set(0.92, 0.28, 0.7);
  add(tail, 0, 0.5, -1.45);
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), glass);
  cabin.scale.set(0.72, 0.38, 0.95);
  add(cabin, 0, 0.78, -0.15);
  const roof = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), body);
  roof.scale.set(0.62, 0.12, 0.7);
  add(roof, 0, 1.02, -0.25);

  // 둥근 헤드라이트
  for (const x of [-0.52, 0.52]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff6d2' }));
    lamp.scale.set(1, 0.7, 0.45);
    add(lamp, x, 0.52, 1.95);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 16), mat('#d8dde3'));
    add(ring, x, 0.52, 1.98);
  }
  // 테일라이트 바
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.07, 0.05), new THREE.MeshBasicMaterial({ color: '#ff2a2a' }));
  add(bar, 0, 0.58, -2.05);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), dark);
  add(bumper, 0, 0.28, -2.02);
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.16), dark);
  add(frontLip, 0, 0.22, 2.0);

  // 실내
  for (const x of [-0.32, 0.32]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.46), mat('#2a211c'));
    add(seat, x, 0.48, -0.15);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.1), mat('#3a2c24'));
    add(back, x, 0.72, -0.4);
  }
  const wheelSteer = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16), dark);
  wheelSteer.rotation.x = 0.9;
  add(wheelSteer, -0.32, 0.78, 0.28);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.28), dark);
  add(dash, 0, 0.7, 0.42);

  // 사이드미러
  for (const side of [-1, 1]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.1), body);
    add(mir, side * 0.98, 0.72, 0.45);
  }

  const wheels = [];
  for (const [x, z] of [[-0.82, 1.25], [0.82, 1.25], [-0.84, -1.25], [0.84, -1.25]]) {
    const w = wheel(0.34, 0.26, 5);
    w.position.set(x, 0.34, z);
    car.add(w);
    wheels.push(w);
  }
  car.userData.wheels = wheels;
  return car;
}

export function createMotorcycle() {
  const bike = new THREE.Group();
  bike.name = 'bro-motorcycle';
  const paint = mat('#1f4e8c');
  const dark = mat('#1a1c20');
  const chrome = mat('#c5ccd4');
  const add = (m, x, y, z) => { m.position.set(x, y, z); bike.add(m); return m; };
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), paint);
  tank.scale.set(0.8, 0.7, 1.3);
  add(tank, 0, 0.72, 0.1);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.55), dark);
  add(seat, 0, 0.7, -0.42);
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.4), chrome);
  add(engine, 0, 0.42, 0.02);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.04), dark);
  add(bar, 0, 0.95, 0.42);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff4cc' }));
  add(lamp, 0, 0.72, 0.62);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: '#ff3030' }));
  add(tail, 0, 0.62, -0.78);
  const wheels = [];
  for (const z of [0.62, -0.62]) {
    const w = wheel(0.32, 0.1, 6);
    w.position.set(0, 0.32, z);
    bike.add(w);
    wheels.push(w);
  }
  bike.userData.wheels = wheels;
  return bike;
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
  g.scale.setScalar(0.55);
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
    root.add(marker);
    vehicles.push({ mesh, kind, marker, x: mesh.position.x, z: mesh.position.z, h: yaw, v: 0, steer: 0 });
  };
  // 출구 앞 도로 시작점 근처, 주차장 남쪽 가장자리
  addVehicle(createSportsCar('#c81e2a'), 'car', 6.2, -54, Math.PI);
  addVehicle(createMotorcycle(), 'bike', 10.2, -54, Math.PI);

  // 출구에서 차량까지 바닥 화살표
  const floorMat = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
  for (let i = 0; i < 5; i++) {
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 3), floorMat);
    a.rotation.x = -Math.PI / 2;
    a.rotation.z = Math.PI;
    a.position.set(O.x + 2.2 + i * 1.1, 0.08, O.z - 46 - i * 1.5);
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
        v.marker.position.set(v.x, 3.3 + Math.sin(t * 3) * 0.22, v.z);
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
