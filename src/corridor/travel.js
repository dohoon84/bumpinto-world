// [corridor] 이동 목적지/순간이동 (버튼·T 키는 없앰, 지구본·?at= 에서 go 사용): 정자 ↔ 코리더 역 / 롯데월드타워로 순간이동. ?at=<역 id>|lotte 로 바로 시작.
import { lotteSiteLabel } from './lotteOpening.js';
import { isEn, onLangChange } from '../i18n.js';

const CSS = `
#corridor-travel { position: absolute; right: 0; top: 40px; z-index: 30; width: 260px; max-height: min(70vh, 560px); overflow-y: auto; padding: 8px; border-radius: 12px; background: rgba(255,255,255,.94); box-shadow: 0 2px 10px rgba(0,0,0,.18); font-size: 13px; }
#corridor-travel[hidden] { display: none; }
#corridor-travel h4 { margin: 2px 4px 6px; font-size: 12px; color: #5c6b82; font-weight: 700; }
#corridor-travel button { display: flex; width: 100%; justify-content: space-between; gap: 8px; margin: 0 0 3px; padding: 6px 8px; border: 0; border-radius: 8px; background: transparent; box-shadow: none; text-align: left; cursor: pointer; font: inherit; }
#corridor-travel button:hover { background: rgba(18,32,51,.07); }
#corridor-travel .ko { color: #5c6b82; font-size: 12px; }
`;

export function mountTravel({ corridor, home, teleport }) {
  const bar = document.getElementById('buttons');
  if (!bar) return null;
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const btn = document.createElement('button'); btn.id = 'btn-travel'; btn.type = 'button';
  btn.hidden = true; // 상단 '📍 이동' 버튼과 T 단축키는 없앰(사용자 요청). 역 이동은 지구본·?at= (go) 로
  const homeEl = document.getElementById('btn-home');
  homeEl ? homeEl.after(btn) : bar.appendChild(btn);
  const panel = document.createElement('div'); panel.id = 'corridor-travel'; panel.hidden = true; bar.appendChild(panel);

  const tower = corridor.landmarks.items.find(({ l }) => l.id === 'lotte-world-tower')?.l;
  const dests = [
    { id: 'jeongja', en: 'Jeongja', ko: '정자', home: true },
    ...corridor.stations.map((s) => ({ id: s.id, en: s.nameEn, ko: s.name, x: (s.exits?.[0] || s).x, z: (s.exits?.[0] || s).z, exits: s.exits || [] })),
  ];
  if (tower) { const at = tower.fit || tower.pos; dests.push({ id: 'lotte', en: 'Lotte World Tower', ko: '롯데월드타워', x: at.x + 70, z: at.z + 70 }); }
  if (corridor.namsan) {
    const n = corridor.namsan;
    dests.push({ id: 'ntower', en: 'N Seoul Tower', ko: '남산서울타워', x: n.spawn.x, z: n.spawn.z, getY: () => n.spawnY() });
  }
  if (corridor.myeongdong) { // [myeongdong] 명동역 6번 출구 (4호선). 높이는 명동 땅(addGroundSurface)이 준다
    const m = corridor.myeongdong;
    dests.push({ id: 'myeongdong', en: 'Myeongdong', ko: '명동', x: m.spawn.x, z: m.spawn.z, face: () => m.face, line: '4호선', getYAt: (x, z) => m.surfaceY(x, z) ?? m.spawnY() });
  }
  if (corridor.seongsu) { // [seongsu] 하우스 노웨어 서울 정문 앞 (2호선 성수역에서 걸어서 10분)
    const m = corridor.seongsu;
    dests.push({ id: 'seongsu', en: 'Seongsu · Haus Nowhere', ko: '성수 · 하우스 노웨어', x: m.spawn.x, z: m.spawn.z, face: () => m.face, line: '2호선', getYAt: (x, z) => m.surfaceY(x, z, 0.05) ?? m.spawnY() });
  }
  if (corridor.incheon) { // [incheon] 제1터미널 3층 출국장 앞 (?at=incheon)
    const m = corridor.incheon;
    dests.push({ id: 'incheon', en: 'Incheon Airport T1', ko: '인천공항 제1터미널', x: m.spawn.x, z: m.spawn.z, face: () => m.face, getYAt: (x, z) => m.surfaceY(x, z, m.spawnY()) ?? m.spawnY() });
  }
  if (corridor.hangang) {
    const h = corridor.hangang;
    dests.push({ id: 'hangang', en: 'Banpo Hangang Park', ko: '반포한강공원', x: h.spawn.x, z: h.spawn.z, getY: () => h.spawnY() });
    const hap = h.spawns?.['tancheon-hap'];
    if (hap) {
      dests.push({
        id: 'tancheon-hap', en: 'Tancheon Confluence', ko: '탄천합수부',
        x: hap.x, z: hap.z,
        getY: () => (h.surfaceY(hap.x, hap.z, (h.levels?.waterY ?? -43) + 8) ?? h.heightAt(hap.x, hap.z) ?? h.spawnY()) + 0.15,
      });
    }
    const jam = h.spawns?.jamwon;
    if (jam) {
      dests.push({
        id: 'jamwon', en: 'Jamwon Hangang Park', ko: '잠원한강공원',
        x: jam.x, z: jam.z,
        getY: () => (h.surfaceY(jam.x, jam.z, (h.levels?.waterY ?? -43) + 8) ?? h.heightAt(jam.x, jam.z) ?? h.spawnY()) + 0.15,
      });
    }
  }

  const render = () => {
    const en = isEn();
    btn.textContent = en ? '📍 Travel' : '📍 이동';
    panel.innerHTML = `<h4>${en ? 'Seongnam-daero → Songpa-daero' : '성남대로 → 송파대로'}</h4>`;
    for (const d of dests) {
      const b = document.createElement('button'); b.type = 'button';
      const site = d.id === 'lotte' ? lotteSiteLabel(en) : null; // 오픈 전: 건설중 공정률
      b.innerHTML = site ? `<span>🚧 ${site.main}</span><span class="ko">${site.sub}</span>`
        : `<span>${d.id === 'lotte' || d.id === 'ntower' || d.id === 'myeongdong' || d.id === 'seongsu' ? '🏙️' : (d.id === 'hangang' || d.id === 'tancheon-hap' || d.id === 'jamwon') ? '🌉' : '🚇'} ${en ? d.en : d.ko}</span><span class="ko">${en ? d.ko : d.en}</span>`;
      b.onclick = () => go(d.id);
      panel.appendChild(b);
    }
  };
  // 역 출구들 중 도착하기 좋은 곳: 출구에서 가장 가까운 인도 지점 + 주변이 트인 정도(골목·중앙분리대·건물 틈 피하기)
  function bestSpot(d) {
    const cands = d.exits?.length ? d.exits : [d];
    if (!corridor.isFree || cands.length < 2) return corridor.freeSpot(d.x, d.z);
    let best = null, bestScore = -Infinity;
    for (const e of cands) {
      const p = corridor.freeSpot(e.x, e.z), disp = Math.hypot(p.x - e.x, p.z - e.z);
      let open = 0, n = 0;
      for (const r of [3, 6, 10]) for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; n++; if (corridor.isFree(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r)) open++; }
      const score = open / n - disp / 40;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }
  // 입장 카드 배경용 go() 가 타일을 기다리는 동안 입장이 끝나면, 늦은 순간이동이 이어하기 자리를 덮지 않게
  let epoch = 0;
  function cancel() { epoch++; }
  async function go(id) {
    const d = dests.find((x) => x.id === id || x.ko === id || x.en.toLowerCase() === String(id).toLowerCase());
    if (!d) return false;
    const mine = ++epoch;
    panel.hidden = true;
    if (d.home) { if (mine === epoch) home(); return mine === epoch; }
    await corridor.preload(d.x, d.z);
    if (mine !== epoch) return false;
    const p = bestSpot(d);
    if (mine !== epoch) return false;
    teleport(p.x, p.z, d.getYAt ? d.getYAt(p.x, p.z) : d.getY?.(), d.face?.());
    // 도착 후 한 번 더: 타일이 늦게 빌드됐으면 인도(차도·건물 밖)로 다시 맞춘다
    await corridor.preload(d.x, d.z);
    if (mine !== epoch) return false;
    const q = corridor.freeSpot(p.x, p.z);
    if (Math.hypot(q.x - p.x, q.z - p.z) > 0.01) teleport(q.x, q.z, d.getYAt ? d.getYAt(q.x, q.z) : d.getY?.());
    return true;
  }
  // [arrivefix] 그 역 주변 타일만 미리 받기 (이동은 하지 않음) — 로그인 상태 입장에서 서버 입장 요청과 동시에
  const placeOf = (id) => dests.find((x) => x.id === id || x.ko === id || x.en.toLowerCase() === String(id).toLowerCase()) || null; // go() 와 같은 규칙
  function prewarm(id) {
    const d = placeOf(id);
    if (!d || d.home || !Number.isFinite(d.x)) return Promise.resolve(false);
    return Promise.resolve(corridor.preload(d.x, d.z)).then(() => true, () => false);
  }
  const toggle = () => { panel.hidden = !panel.hidden; if (!panel.hidden) render(); }; // 열 때 다시 그림(공정률 갱신)
  btn.onclick = toggle;
  onLangChange(render);
  render();
  return { go, prewarm, placeOf, dests, toggle, panel, cancel };
}
