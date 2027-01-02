// [bro-drive] Steel Truck(trucks.js)의 수동 운전 감각을 그대로 옮긴 주행 계산.
// 가속·브레이크·저항, 속도에 따라 줄어드는 조향각, 휠베이스 기반 요 레이트, 체이스 카메라 복귀.
import * as THREE from 'three';

export const TRUCK_FEEL = { MAX_V: 250 / 3.6, REV_V: 25 / 3.6, ACC: 11.8 };

// t: { v, steer, h, x, z }, f: 스로틀(-1..1), s: 조향 입력(-1..1)
export function stepVehicle(t, dt, f, s, { maxV = 38, wb = 2.6 } = {}) {
  if (f > 0) t.v += (t.v < 0 ? 14 : TRUCK_FEEL.ACC * (1 - (Math.max(0, t.v) / maxV) * 0.6)) * f * dt;
  else if (f < 0) t.v += (t.v > 0.3 ? -(14 + 0.1 * t.v) : -4) * -f * dt;
  else t.v -= Math.sign(t.v) * Math.min(Math.abs(t.v), (1.2 + 0.012 * Math.min(t.v * t.v, 784) + 0.1 * Math.max(0, Math.abs(t.v) - 28)) * dt);
  t.v = THREE.MathUtils.clamp(t.v, -TRUCK_FEEL.REV_V, maxV);
  const maxSt = 0.58 / (1 + Math.abs(t.v) / 14) / (1 + Math.max(0, Math.abs(t.v) - 28) / 14);
  t.steer = (t.steer || 0) + THREE.MathUtils.clamp(s * maxSt - (t.steer || 0), -2.5 * dt, 2.5 * dt);
  const yawRate = (t.v / wb) * Math.tan(-t.steer);
  t.h += yawRate * dt;
  t.x += Math.sin(t.h) * t.v * dt;
  t.z += Math.cos(t.h) * t.v * dt;
}

// 체이스 캠: 차 뒤로 복귀 (후진 중에는 앞쪽)
export function followCamera(cam, h, v, dt) {
  if (cam.mode !== 'follow') return;
  const want = v < -0.5 ? h : h + Math.PI;
  const d = Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw));
  cam.yaw += d * Math.min(1, dt * (Math.abs(v) > 1 ? 3 : 1));
}
