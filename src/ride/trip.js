// [taxi-intercity] 택시 '장거리 이동': 길이 아직 이어지지 않은 곳(코리더 ↔ 강남·성수·명동 섬 등)도 택시로 간다.
//   순서: ① 실제 길을 잠깐 달림(lead) → ② '이동 중' 화면 전환(warp: 창밖 풍경이 지나가는 연출 + 남은 km·진행바·미터 요금·경유지)
//         → ③ 목적지 근처 실제 길에서 다시 달려 길가에 내려 줌(arrive). 길이 이어진 곳은 예전처럼 그냥 달린다.
//   요금: 실제 거리로 미터 요금을 계산해 보여 주고, 지금은 0원(오늘은 무료). 결제는 setTripPayer 로 나중에 꽂는다(지금은 아무것도 청구·기록 안 함).
//   새 메시·텍스처 없음(DOM/CSS 오버레이만) → draw call 0. ?taxitrip=0 이면 전부 끔(예전: 같은 섬 목적지만).

export function taxiTripOn(q = typeof location !== 'undefined' ? location.search : '') {
  const s = q instanceof URLSearchParams ? q : new URLSearchParams(q || '');
  return s.get('taxitrip') !== '0';
}

// 화면 전환 시간(초): 순간이동 느낌이 안 나게 거리에 비례, 4~10초로 자름
//   T = clamp(4 + 0.2 × km, 4, 10)  (km = 화면 전환으로 건너뛰는 직선 거리)
export const TRIP_T = { base: 4, perKm: 0.2, min: 4, max: 10 };
export const tripDuration = (gapM) => Math.min(TRIP_T.max, Math.max(TRIP_T.min, TRIP_T.base + TRIP_T.perKm * (gapM / 1000)));

// 도로 우회 계수: 화면 전환 구간은 길 그래프가 없어서 직선 거리 × 1.3 을 '실제 주행 거리'로 본다
export const ROAD_K = 1.3;
// 미터 요금(서울 중형택시 기준): 기본 4,800원(1.6km까지) + 이후 131m마다 100원. 시간 요금·할증은 없음
export const METER = { base: 4800, baseM: 1600, step: 100, stepM: 131 };
export const meterFare = (m) => METER.base + METER.step * Math.ceil(Math.max(0, m - METER.baseM) / METER.stepM);

// 결제 훅: 지금은 무료(아무것도 청구·서버 기록하지 않음). 나중에 bum 결제를 붙일 때 setTripPayer(async (q) => ({ ok, amount, receiptId }))
let payer = null;
export function setTripPayer(fn) { payer = typeof fn === 'function' ? fn : null; }
export async function payTrip(quote) {
  const base = { code: 'taxi.trip', mode: 'taxi', currency: 'bum', meterWon: quote.meterWon, meters: quote.meters, at: Date.now() };
  if (!payer) return { ...base, ok: true, amount: 0, free: true, receiptId: null };
  try { const r = (await payer(quote)) || {}; return { ...base, ok: !!r.ok, amount: Number.isFinite(r.amount) ? r.amount : 0, receiptId: r.receiptId || null, error: r.ok ? undefined : String(r.error || 'declined') }; }
  catch (e) { return { ...base, ok: false, amount: 0, receiptId: null, error: String(e?.message || e) }; }
}

// 경유지: 출발→도착 직선 근처(옆으로 max(0.9km, 거리의 12%) 이내)의 역·명소를 진행 순서대로 최대 n개
export function tripWaypoints(from, to, cands, n = 5) {
  const dx = to.x - from.x, dz = to.z - from.z, L2 = dx * dx + dz * dz, L = Math.sqrt(L2);
  if (L < 1) return [];
  const side = Math.max(900, L * 0.12), seen = new Set(), out = [];
  for (const c of cands) {
    if (c?.x == null || !c.ko) continue;
    const u = ((c.x - from.x) * dx + (c.z - from.z) * dz) / L2;
    if (u < 0.06 || u > 0.94) continue;
    const off = Math.abs((c.x - from.x) * dz - (c.z - from.z) * dx) / L;
    if (off > side) continue;
    const key = c.ko.replace(/역$/, '');
    if (seen.has(key)) continue; seen.add(key);
    out.push({ ko: c.ko, en: c.en || c.ko, u, off });
  }
  out.sort((a, b) => a.u - b.u);
  if (out.length <= n) return out;
  const pick = []; // 고르게 n개
  for (let i = 0; i < n; i++) pick.push(out[Math.round(i * (out.length - 1) / (n - 1))]);
  return [...new Set(pick)];
}

const won = (v) => '₩' + Math.round(v).toLocaleString('en-US');

// 오버레이(DOM). 한 번 만들고 숨겨 둔다. update(p) 는 바뀐 글자만 고친다
//   [incheon-bus] opts 로 다른 탈것(공항버스)도 같은 화면을 쓴다: { id, cls, icon, chip:{ko,en} }. 기본값은 택시 그대로.
export function createTripOverlay(parent = document.body, opts = {}) {
  // [incheon-bus] opts.vehicle: 도로 위 탈것 그림(인라인 SVG). 없으면 예전처럼 이모지. opts.chipIcon: 카드 머리 칩 그림.
  const icon = opts.icon || '🚕', chip = opts.chip || { ko: '택시', en: 'TAXI' };
  const vehicle = opts.vehicle || icon, chipIcon = opts.chipIcon || icon;
  const el = document.createElement('div');
  el.id = opts.id || 'ride-trip'; if (opts.cls) el.className = opts.cls; el.hidden = true;
  el.innerHTML = `<div class="scene" aria-hidden="true"><div class="sky"></div><div class="sun"></div><div class="far lay"></div><div class="near lay"></div><div class="lamps lay"></div><div class="road"><div class="dash lay"></div></div><div class="cab"><span class="wind"></span>${vehicle}</div></div>
    <div class="card"><div class="hd"><span class="chip">${chipIcon} <i data-t="chip"></i></span><b data-t="title"></b></div>
      <div class="route"><span data-t="from"></span><span class="arr">→</span><span data-t="to"></span></div>
      <div class="bar"><i data-t="fill"></i><em data-t="pin">${opts.vehicle ? chipIcon : icon}</em></div>
      <div class="stats"><div><small data-t="kmL"></small><b data-t="km"></b> km</div><div><small data-t="fareL"></small><b class="meter" data-t="fare"></b></div><div class="free" data-t="free"></div></div>
      <div class="wps" data-t="wps"></div></div>`;
  parent.appendChild(el);
  const q = {}; for (const n of el.querySelectorAll('[data-t]')) q[n.dataset.t] = n;
  const last = {};
  const set = (k, v, html = false) => { if (last[k] === v) return; last[k] = v; if (html) q[k].innerHTML = v; else q[k].textContent = v; };
  let wps = [], hideT = 0;
  return {
    el,
    show({ title, from, to, waypoints, en, fareL = '', free = '' }) {
      const o = { fareL, free };
      clearTimeout(hideT);
      wps = waypoints || [];
      set('chip', en ? chip.en : chip.ko); set('title', title); set('from', from); set('to', to);
      set('kmL', en ? 'Left' : '남은 거리'); set('fareL', o.fareL || (en ? 'Meter' : '미터 요금')); set('free', o.free || (en ? 'Free today · 0 bum' : '오늘은 무료 · 0 bum'));
      const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      set('wps', wps.map((w, i) => `<span class="wp" data-i="${i}">${esc(en ? w.en : w.ko)}</span>`).join(''), true);
      for (const k of ['fill', 'pin']) last[k] = null;
      el.hidden = false; el.classList.remove('off'); void el.offsetWidth; el.classList.add('on');
    },
    update({ p, kmLeft, fareWon }) {
      const pc = Math.round(Math.min(1, Math.max(0, p)) * 1000) / 10;
      if (last.fill !== pc) { last.fill = pc; q.fill.style.width = pc + '%'; q.pin.style.left = pc + '%'; }
      set('km', kmLeft.toFixed(1)); set('fare', won(fareWon));
      const at = wps.findIndex((w) => w.u > p);
      if (last.wpAt !== at) { last.wpAt = at; q.wps.querySelectorAll('.wp').forEach((n, i) => { n.classList.toggle('past', at < 0 || i < at); n.classList.toggle('next', i === at); }); }
    },
    hide(now = false) {
      el.classList.remove('on'); el.classList.add('off');
      clearTimeout(hideT);
      if (now) { el.hidden = true; return; }
      hideT = setTimeout(() => { el.hidden = true; }, 450);
    },
    get visible() { return !el.hidden; },
  };
}
