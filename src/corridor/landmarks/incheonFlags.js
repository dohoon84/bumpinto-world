// [incheon] 인천국제공항 제1터미널 — 켜짐 플래그·섬 경계·도착 자리·버스 자리 좌표만 (메시 빌더 incheon.js 는 불러오지 않는다).
//   정자동 월드 안의 섬(강남·성수·명동 방식, 별도 ?region= 아님). 실제 위치: 정자(37.3665, 127.10835) 원점 투영으로
//   제1터미널 중심 ≈ (-58202.5, -9119.5) (hangangCoords.projectLatLon(37.449, 126.4505)).
//   ?incheon=0 이면 공항 섬을 통째로 끈다.
//   로컬 좌표: 원점 = 제1터미널 중심, +x = 동쪽(터미널 길이 방향), +z = 남쪽(육지 쪽·도로 쪽). 월드 = 중심 + 로컬.

export function incheonEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  const s = search instanceof URLSearchParams ? search : new URLSearchParams(search || '');
  return s.get('incheon') !== '0';
}

/** 제1터미널 중심 (월드) */
export const INCHEON_T1 = { x: -58202.5, z: -9119.5 };

/** 걸을 수 있는 섬: 대표 구간 360 m + 앞뒤 도로·주기장 여유 */
export const INCHEON_BOUNDS = { x0: INCHEON_T1.x - 260, z0: INCHEON_T1.z - 230, x1: INCHEON_T1.x + 260, z1: INCHEON_T1.z + 210 };

/** 층 높이: 1층 도착층 바닥, 3층 출발층 바닥 */
export const INCHEON_Y1 = 0.05;
export const INCHEON_Y3 = 8.6;

/** 로컬 → 월드 */
export function incheonWorld(lx, lz, c = INCHEON_T1) {
  return { x: +(c.x + lx).toFixed(2), z: +(c.z + lz).toFixed(2) };
}
/** 월드 → 로컬 */
export function incheonLocal(x, z, c = INCHEON_T1) {
  return [x - c.x, z - c.z];
}

/**
 * 3층 출발층 도로 버스 하차 자리 (공항버스가 도착해 내리는 곳). 3층 도로 바깥 차선, 가운데 출입문(3번 문) 앞.
 * 공항버스 쪽에서 이 좌표를 쓴다. y = INCHEON_Y3.
 */
export const INCHEON_DROP_3F = { ...incheonWorld(0, 95), y: INCHEON_Y3, local: [0, 95], floor: '3F', name: '제1터미널 3층 출국장 하차' };

/**
 * 1층 공항버스 승차장 9A 자리 (돌아올 때 5400번을 타는 곳). 자리만 잡아 둔다 — 정류소·버스는 공항버스 작업에서 붙인다.
 * y = INCHEON_Y1.
 */
export const INCHEON_BUS_9A = { ...incheonWorld(-36, 95), y: INCHEON_Y1, local: [-36, 95], floor: '1F', name: '제1터미널 1층 9A 승차장' };

/** 도착 자리(?at=incheon): 3층 하차 자리 옆 인도(터미널 쪽), 터미널 정면을 보게 (cam.yaw: 카메라가 +z 뒤에 서서 -z 를 봄 → yaw = PI) */
export const INCHEON_SPAWN = { ...incheonWorld(0, 80), y: INCHEON_Y3, face: Math.PI, name: '인천공항 제1터미널 3층 출국장' };

export function inIncheon(x, z, pad = 0, b = INCHEON_BOUNDS) {
  return x >= b.x0 - pad && x <= b.x1 + pad && z >= b.z0 - pad && z <= b.z1 + pad;
}
