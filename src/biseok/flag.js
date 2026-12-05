// [biseok] 비석치기 — 정자 광장 농구장 동쪽 작은 가게. 기본 켜짐, 끌 때만 ?biseok=0.
//   게임 원작: willy187 (비석치기 프로토타입, 도훈님이 범핀투월드 사용 허락 확인). 이 폴더는 범핀투월드용으로 다시 짠 연동본.
export function biseokEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  const s = String(search || '');
  const p = new URLSearchParams(s.startsWith('?') ? s.slice(1) : s);
  return p.get('biseok') !== '0';
}

// 농구장(createBasketballCourt(-82, 77.5)) 바닥 x −87.8~−76.2 · z 73.2~81.8
// 정자 바둑쉼터(createPagodaPavilion(-64.5, 76.5)) 충돌 x −67.2~−61.8 · z 73.8~79.2
// 가게는 두 시설 사이 남쪽 끝에 붙여, 서쪽(농구장)·동쪽(정자) 모두 2.5 m 넘는 통로를 남긴다. 문은 북쪽(광장·무대 쪽).
export const BISEOK_SHOP = Object.freeze({
  x: -71.7, z: 82.8, // 건물 중심
  w: 3.6, d: 3.2, h: 3.6, // 가로(x) · 깊이(z) · 벽 높이
  door: Object.freeze([-71.7, 80.6]), // 문 앞 (북쪽 벽 z 81.2 에서 0.6 m 바깥)
  board: Object.freeze([-69.05, 80.9]), // 전광판 앞 (문 동쪽, 가게 북동 모서리 앞 기둥형)
  boardPost: Object.freeze([-69.05, 81.7]), // 전광판 기둥 중심
});
export const BISEOK_PRELOAD_R = 70; // 이 안에 들어오면 게임 코드·Rapier 를 미리 import()
export const BISEOK_RELEASE_R = 140; // 이보다 멀어지면 미리 불러 둔 모듈 참조를 놓는다
