// [incheon-dep] 출국 탑승권 저장 — 휴대폰 지갑(교통카드)도 이 파일을 읽는다. ?incheondep=0 이면 출국 흐름을 끈다.
const KEY = 'bw.incheon.boardingPass.v1';

export const DEP_GATES = [
  { gate: '11', x: -48, flight: 'BW001' },
  { gate: '12', x: -16, flight: 'BW207' },
  { gate: '13', x: 16, flight: 'BW042' },
  { gate: '14', x: 48, flight: 'BW515' },
];
export const DEP_LAYOUT = { securityZ: -4, walkX: -1.5, detectorZ: -12, emigrationZ: -21, dutyStart: -22, gateStart: -47, halfW: 68 };

export function incheonDepEnabled(search = typeof location !== 'undefined' ? location.search : '') {
  const q = search instanceof URLSearchParams ? search : new URLSearchParams(search || '');
  return q.get('incheon') !== '0' && q.get('incheondep') !== '0';
}

let cache = null, loaded = false;
export function readPass() {
  if (loaded) return cache;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.destination === 'starbase' && DEP_GATES.some((g) => g.gate === p.gate)) cache = p;
    }
  } catch { /* 저장소를 못 쓰면 메모리에 둔다 */ }
  return cache;
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) { cache = null; loaded = false; }
  });
}

export function savePass(p) {
  cache = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 메모리 유지 */ }
  try { if (typeof window !== 'undefined') window.__bwHandset?.refreshApp('wallet'); } catch { /* noop */ }
  return p;
}

export function updatePass(patch) {
  const p = readPass();
  return p ? savePass({ ...p, ...patch }) : null;
}

const clock = (ms) => {
  const d = new Date(ms);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};

export function issuePass({ counter, name, seatType = 'window' }) {
  const i = Math.max(0, 'ABCDEFGHIJKLM'.indexOf(counter));
  const g = DEP_GATES[3 - Math.min(3, Math.floor(i / 3.25))];
  const now = Date.now();
  const row = 5 + Math.floor(Math.random() * 24);
  return savePass({
    id: String(now) + '-' + Math.floor(Math.random() * 10000),
    destination: 'starbase', airline: '범에어', flight: g.flight, gate: g.gate,
    boardingTime: clock(now + 3 * 60000), departureTime: clock(now + 15 * 60000),
    seat: row + (seatType === 'aisle' ? 'C' : 'A'),
    seatType, counter, name: String(name || 'Explorer').slice(0, 16),
    issuedAt: now, stage: 'checked', used: false,
  });
}

export const gateOf = (p) => DEP_GATES.find((g) => g.gate === p?.gate) || DEP_GATES[0];

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** 체크인 화면과 휴대폰 지갑이 함께 쓰는 탑승권 */
export function passHtml(p, en = false) {
  if (!p) return '';
  const e = escapeHtml;
  const cell = (k, v) => '<div style="flex:1 1 auto;min-width:0"><small style="display:block;font-size:10px;opacity:.68;font-weight:600;white-space:nowrap">' + e(k) + '</small><b style="display:block;font-size:14px;line-height:1.35;white-space:nowrap">' + e(v) + '</b></div>';
  return '<div class="incheon-pass" data-incheon-pass="1" style="margin:0 0 10px;border-radius:14px;overflow:hidden;background:#fff;color:#102447;text-align:left;box-shadow:0 4px 0 #0b234c;border:1px solid #d5deec;font-family:inherit">'
    + '<div style="display:flex;justify-content:space-between;gap:8px;padding:8px 13px;background:#123a80;color:#fff;font-size:12px;font-weight:800"><span>' + (en ? 'BOARDING PASS' : '탑승권 · BOARDING PASS') + '</span><span>' + e(p.used ? (en ? 'Used' : '이용 완료') : p.airline) + '</span></div>'
    + '<div style="padding:10px 13px 8px"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><div><b style="font-size:27px;line-height:1">ICN</b><small style="display:block">' + (en ? 'Incheon T1' : '인천 제1터미널') + '</small></div><div style="flex:1;border-top:2px dashed #9fb2d2"></div><div style="text-align:right"><b style="font-size:27px;line-height:1">BRO</b><small style="display:block">Starbase, TX</small></div></div>'
    + '<div style="margin-top:7px;font-size:12px;overflow-wrap:anywhere">' + (en ? 'Passenger' : '승객') + ' <b>' + e(p.name) + '</b></div></div>'
    + '<div style="display:flex;gap:6px;padding:9px 13px;border-top:2px dashed #c8d2e3">'
    + cell(en ? 'Flight' : '편명', p.flight) + cell(en ? 'Gate' : '탑승구', p.gate) + cell(en ? 'Boarding' : '탑승 시각', p.boardingTime) + cell(en ? 'Seat' : '좌석', p.seat)
    + '</div></div>';
}

export function walletPassHtml(en = false) {
  if (!incheonDepEnabled()) return '';
  const p = readPass();
  return p ? passHtml(p, en) : '';
}

/** 공항에서 출발한 비행만 기존 비행 화면의 출발지를 인천공항으로 표시한다 */
export function airportFlight(from, to) {
  const p = readPass();
  if (!p || !incheonDepEnabled()) return { from, to };
  return {
    from: { ...from, airportCode: 'ICN', airportName: '인천국제공항 제1터미널', enAirportName: 'Incheon Airport T1' },
    to,
    details: [p.flight, 'GATE ' + p.gate, p.seat].join('  ·  '),
  };
}
export function pendingAirportFlight() {
  try { return incheonDepEnabled() && sessionStorage.getItem('bw.incheon.flight') === '1'; } catch { return false; }
}

/** 게임 연결부: 인천공항 실내가 있을 때만 출국 컨트롤러를 불러오고, 멀어지면 해제한다 */
export function createDepartureHost(ctx) {
  let flow = null, loading = false, retry = 0;
  const enabled = incheonDepEnabled();
  // 스타베이스 도착: 사용한 탑승권을 지갑에 이용 완료로 남긴다
  try {
    if (enabled && ctx.regionId === 'starbase' && sessionStorage.getItem('bw.incheon.flight')) {
      sessionStorage.removeItem('bw.incheon.flight');
      try { sessionStorage.setItem('bw.incheon.bro', '1'); } catch { /* noop */ }
      const p = readPass();
      if (p) savePass({ ...p, used: true, stage: 'arrived' });
    }
  } catch { /* noop */ }
  return {
    get busy() { return !!flow?.busy; },
    get walking() { return !!flow?.walking; },
    onKey(e) { return flow ? flow.onKey(e) : false; },
    update(dt) {
      if (!enabled) return;
      const a = ctx.airport();
      if (a?.interior) {
        if (!flow && !loading && performance.now() >= retry) {
          loading = true;
          import('./incheonFlow.js').then((m) => {
            loading = false;
            if (ctx.airport()?.interior) flow = m.createIncheonFlow(ctx);
          }).catch((e) => { loading = false; retry = performance.now() + 5000; console.warn('[incheon] departure', e); });
        }
      } else if (flow && !flow.walking) {
        flow.dispose(); flow = null;
      }
      flow?.update(dt);
    },
    debug: () => flow?.state() || null,
  };
}
