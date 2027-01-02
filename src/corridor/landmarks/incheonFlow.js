// [incheon-dep] 출국 진행 — 체크인 → 보안검색 → 출국심사 → 면세구역 → 탑승구 → 탑승교 → 스타베이스.
import { INCHEON_T1 as T, INCHEON_Y3 as Y } from './incheonFlags.js';
import { DEP_GATES, DEP_LAYOUT as L, readPass, issuePass, updatePass, gateOf, passHtml, escapeHtml } from './incheonPass.js';
import { incheonCabinEnabled, cabinAxis, seatSpot, CABIN } from './incheonCabin.js';

const LETTERS = 'ABCDEFGHIJKLM';
const COUNTDOWN = 30;

const CSS = `
#incheon-dep { position:fixed; inset:0; pointer-events:none; z-index:44; font-family:'Pretendard Variable',Pretendard,'Apple SD Gothic Neo','Noto Sans KR',sans-serif; color:#102447; }
#incheon-dep [hidden] { display:none !important; }
#incheon-dep * { box-sizing:border-box; }
#incheon-dep button { font-family:inherit; cursor:pointer; border:0; touch-action:manipulation; }
#incheon-dep .id-steps { position:absolute; top:76px; left:50%; transform:translateX(-50%); display:flex; gap:4px; padding:6px; background:#0e2450ee; border-radius:999px; box-shadow:0 4px 14px #0003; color:#b8c8e6; font-size:12px; font-weight:800; white-space:nowrap; }
#incheon-dep .id-steps span { padding:5px 10px; border-radius:999px; }
#incheon-dep .id-steps .now { background:#ffd23f; color:#172642; }
#incheon-dep .id-steps .done { color:#fff; }
#incheon-dep .id-dock { position:absolute; left:50%; bottom:116px; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:8px; width:max-content; max-width:calc(100vw - 24px); }
#incheon-dep .id-action { pointer-events:auto; padding:12px 22px; border-radius:16px; background:#ffd23f; color:#13264a; font-size:16px; font-weight:900; box-shadow:0 5px 0 #b58b0b,0 8px 20px #0004; }
#incheon-dep .id-action:active { transform:translateY(3px); box-shadow:0 2px 0 #b58b0b; }
#incheon-dep .id-action kbd { display:inline-block; margin-right:8px; padding:1px 8px; border-radius:7px; background:#13264a; color:#fff; font:800 14px inherit; }
#incheon-dep .id-toast { position:absolute; top:128px; left:50%; transform:translateX(-50%); padding:11px 20px; border-radius:14px; background:#fff; color:#102447; font-size:16px; font-weight:900; box-shadow:0 5px 18px #0004; white-space:nowrap; max-width:90vw; white-space:normal; text-align:center; }
#incheon-dep .id-toast.warn { background:#fff3cd; color:#7a3e00; }
#incheon-dep .id-panel { pointer-events:auto; min-width:310px; padding:12px 14px; border-radius:18px; background:#0e2450f2; color:#fff; box-shadow:0 6px 22px #0005; text-align:center; }
#incheon-dep .id-panel b.title { display:block; font-size:16px; margin-bottom:4px; }
#incheon-dep .id-panel .sub { font-size:13px; color:#d5e3fa; margin-bottom:9px; }
#incheon-dep .id-panel .id-action { width:100%; padding:10px 18px; }
#incheon-dep .id-bar { height:7px; background:#ffffff2e; border-radius:9px; overflow:hidden; margin-top:8px; }
#incheon-dep .id-bar i { display:block; height:100%; background:#ffd23f; }
#incheon-dep .id-flight { position:absolute; top:118px; left:50%; transform:translateX(-50%); width:min(420px, calc(100vw - 24px)); pointer-events:auto; padding:10px 14px 12px; border-radius:16px; background:#0e2450f0; color:#fff; box-shadow:0 6px 20px #0005; text-align:center; }
#incheon-dep .id-flight .route { font-weight:900; font-size:15px; letter-spacing:.04em; }
#incheon-dep .id-flight .meta { display:flex; justify-content:space-between; gap:8px; margin-top:6px; font-size:13px; font-weight:800; color:#d5e3fa; }
#incheon-dep .id-flight .belt { margin-top:4px; color:#ffd23f; font-size:13px; font-weight:900; }
#incheon-dep .id-flight button { margin-top:8px; padding:8px 16px; border-radius:12px; background:#ffd23f; color:#13264a; font-size:14px; font-weight:900; }
#incheon-dep:not(.id-mobile) .id-flight { top:auto; bottom:150px; left:auto; right:14px; transform:none; width:210px; padding:8px 10px 10px; }
#incheon-dep.id-mobile .id-flight { top:6px; width:auto; display:flex; align-items:center; gap:8px; padding:4px 8px; border-radius:12px; }
#incheon-dep.id-mobile .id-flight .route { font-size:11px; }
#incheon-dep.id-mobile .id-flight .id-bar { width:70px; margin:0; }
#incheon-dep.id-mobile .id-flight .meta { margin:0; gap:6px; font-size:10px; }
#incheon-dep.id-mobile .id-flight .belt { display:none; }
#incheon-dep.id-mobile .id-flight button { margin:0; padding:4px 8px; border-radius:8px; font-size:11px; }
#incheon-dep .id-land { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:#0a1c3ccc; color:#fff; font-size:28px; font-weight:900; letter-spacing:.02em; }
#incheon-dep .id-shade { position:absolute; inset:0; pointer-events:auto; background:#07142f88; display:flex; align-items:center; justify-content:center; padding:12px; }
#incheon-dep .id-card { width:min(460px,100%); max-height:100%; overflow:auto; background:#fff8e8; border:3px solid #fff; border-radius:24px; padding:18px; box-shadow:0 8px 0 #12306e,0 18px 40px #0006; animation:id-pop .2s ease-out; }
@keyframes id-pop { from { transform:translateY(12px) scale(.97); opacity:0 } to { transform:none; opacity:1 } }
#incheon-dep .id-card header { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px; }
#incheon-dep h2 { margin:0; font-size:23px; font-weight:900; color:#12306e; }
#incheon-dep .id-close { background:#e8e2d2; color:#30405d; padding:8px 12px; border-radius:11px; font-size:13px; font-weight:800; }
#incheon-dep .id-label { margin:12px 0 6px; font-size:12px; font-weight:900; color:#53617a; }
#incheon-dep .id-option { display:flex; width:100%; justify-content:space-between; align-items:center; gap:10px; padding:12px 14px; border-radius:14px; background:#fff; border:2px solid #e4dcc8; color:#102447; font-size:15px; font-weight:900; text-align:left; }
#incheon-dep .id-option small { font-weight:600; color:#60708a; }
#incheon-dep .id-option.on { border-color:#1d5fc0; background:#eaf2ff; }
#incheon-dep .id-seats { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
#incheon-dep .id-primary { width:100%; margin-top:14px; padding:13px; border-radius:14px; background:#174ea8; color:#fff; font-size:17px; font-weight:900; box-shadow:0 4px 0 #0d2f70; }
#incheon-dep .id-secondary { width:100%; margin-top:10px; padding:10px; border-radius:13px; background:#e6e0d0; color:#17305d; font-size:14px; font-weight:800; }
#incheon-dep .id-note { margin:0 0 10px; font-size:13px; line-height:1.45; color:#4e5b70; }
@media (max-height:480px) {
 #incheon-dep .id-steps { top:8px; left:auto; right:190px; transform:none; display:none; }
 #incheon-dep .id-toast { top:104px; font-size:14px; padding:8px 14px; }
 #incheon-dep .id-dock { bottom:14px; }
 #incheon-dep .id-card { display:grid; grid-template-columns:1fr 1fr; column-gap:14px; width:min(680px,100%); padding:12px 14px; border-radius:18px; }
 #incheon-dep .id-card header { grid-column:1 / -1; margin-bottom:4px; }
 #incheon-dep h2 { font-size:19px; }
 #incheon-dep .id-label { margin:6px 0 4px; }
 #incheon-dep .id-option { padding:9px 10px; font-size:14px; }
 #incheon-dep .id-primary { margin-top:8px; padding:10px; font-size:15px; }
 #incheon-dep .id-secondary { margin-top:7px; padding:8px; }
 #incheon-dep .id-panel { min-width:290px; padding:9px 12px; }
 #incheon-dep .id-dock.mobile { left:50%; }
}
`;

function activePass() {
  const p = readPass();
  return p && !p.used ? p : null;
}

/** game.js 와 연결: 이동 잠금, 비행 화면, 휴대폰은 ctx 로 받는다 */
export function createIncheonFlow(ctx) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = document.createElement('div'); el.id = 'incheon-dep';
  el.innerHTML = '<div class="id-steps" hidden></div><div class="id-toast" role="status" aria-live="polite" hidden></div><div class="id-flight" hidden></div><div class="id-land" hidden>착륙 중…</div><div class="id-dock"><div class="id-panel" hidden></div><button type="button" class="id-action" hidden></button></div><div class="id-shade" hidden></div>';
  document.body.appendChild(el);
  const stepsEl = el.querySelector('.id-steps'), toastEl = el.querySelector('.id-toast');
  const flightEl = el.querySelector('.id-flight'), landEl = el.querySelector('.id-land');
  const cabinOn = incheonCabinEnabled();
  const FLIGHT_SEC = 90;
  const panel = el.querySelector('.id-panel'), action = el.querySelector('.id-action'), shade = el.querySelector('.id-shade');
  if (ctx.mobile) el.querySelector('.id-dock').classList.add('mobile');
  if (ctx.mobile) el.classList.add('id-mobile');

  let modal = null, seq = null;
  let inCabin = false, seated = false, flightT = 0, landing = 0, announced = '';
  let toastUntil = 0, denyAt = 0, countdown = null, seatType = 'window';
  let lastStep = -1, lastAction = '', lastPanel = '', disposed = false;
  let savedCam = null;

  const airport = () => ctx.airport();
  const local = () => { const p = ctx.player().position; return [p.x - T.x, p.z - T.z, p.y]; };
  const on3 = () => ctx.player().position.y > Y - 3;
  const inside = () => {
    const [x, z] = local();
    return on3() && Math.abs(x) < 180 && z > -120 && z < 78;
  };
  const keyLabel = () => (ctx.mobile ? '' : '<kbd>E</kbd>');

  function setHtml(node, html, prev) {
    if (html === prev) return prev;
    node.innerHTML = html; return html;
  }
  function toast(text, warn = false, ms = 2600) {
    toastEl.textContent = text; toastEl.classList.toggle('warn', warn); toastEl.hidden = false;
    toastUntil = performance.now() + ms;
  }
  function closeModal() {
    modal = null; shade.hidden = true; shade.innerHTML = '';
  }
  function openModal(kind, html) {
    modal = kind;
    shade.innerHTML = '<section class="id-card" role="dialog" aria-modal="true" aria-label="체크인">' + html + '</section>';
    shade.hidden = false;
  }
  function renderCheckin(counter) {
    const old = activePass();
    if (old) return renderIssued(old);
    openModal('checkin', '<header><h2>체크인 ' + counter + ' 카운터</h2><button type="button" class="id-close" data-dep="close">닫기</button></header>'
      + '<div><div class="id-label">목적지</div><button type="button" class="id-option on" data-dep="destination"><span>스타베이스</span><small>Starbase, TX</small></button>'
      + '<div class="id-label">좌석 선택</div><div class="id-seats"><button type="button" class="id-option' + (seatType === 'window' ? ' on' : '') + '" data-dep="window" aria-pressed="' + (seatType === 'window') + '">창가 좌석</button>'
      + '<button type="button" class="id-option' + (seatType === 'aisle' ? ' on' : '') + '" data-dep="aisle" aria-pressed="' + (seatType === 'aisle') + '">통로 좌석</button></div></div>'
      + '<div><div class="id-label">범에어 · 인천국제공항 제1터미널</div><p class="id-note">탑승권을 받은 뒤 보안검색과 출국심사를 지나 면세구역으로 이동하세요. 발급된 탑승권은 휴대폰의 교통카드 · 지갑에 저장됩니다.</p>'
      + '<button type="button" class="id-primary" data-dep="issue" data-counter="' + escapeHtml(counter) + '">탑승권 발급</button></div>');
  }
  function renderIssued(p) {
    openModal('issued', '<header><h2>탑승권 발급 완료</h2><button type="button" class="id-close" data-dep="close">닫기</button></header>'
      + '<div>' + passHtml(p) + '</div><div><div class="id-label">다음 순서</div><p class="id-note">휴대폰 지갑에 저장했습니다. 출국장 뒤쪽 보안검색으로 가 주세요.<br>탑승구는 <b>' + escapeHtml(p.gate) + '번</b>입니다.</p>'
      + '<button type="button" class="id-primary" data-dep="close">보안검색으로 가기</button>'
      + '<button type="button" class="id-secondary" data-dep="wallet">휴대폰 지갑에서 보기</button></div>');
  }

  function begin(kind, list) {
    ctx.prepare();
    closeModal();
    const cam = ctx.cam;
    savedCam = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist };
    ctx.setFollow();
    seq = { kind, list, i: 0, t: 0, started: false, label: '', speed: 0 };
    lastP = performance.now();
  }
  function finishSeq() {
    const kind = seq?.kind;
    seq = null;
    if (savedCam && kind !== 'boarding') {
      Object.assign(ctx.cam, { pitch: savedCam.pitch, dist: savedCam.dist });
    }
    savedCam = null;
  }
  const walk = (x, z, label, speed = 4.6) => ({ type: 'walk', x, z, label, speed });
  const wait = (sec, label, fn = null) => ({ type: 'wait', sec, label, fn });

  function deny() {
    const now = performance.now();
    if (now - denyAt < 2200) return;
    denyAt = now;
    toast('먼저 체크인해 주세요', true);
  }

  function startSecurity() {
    if (seq) return;
    const p = activePass();
    if (!p) { deny(); return; }
    const a = airport();
    if (!a?.airside) {
      void a?.loadAirside?.();
      toast('보안검색대를 준비하고 있습니다');
      return;
    }
    const [x, z] = local();
    const lx = L.walkX;
    const list = [];
    if (z > L.securityZ + 1) list.push(walk(Math.max(-14, Math.min(14, x)), L.securityZ + 1.2, '탑승권 확인', 6));
    list.push(
      walk(lx, -5.8, '탑승권 확인'),
      wait(0.9, '탑승권 확인 완료 · 가방을 X-ray 벨트에 올립니다', () => a.airside?.setDetector(false)),
      walk(lx, -10.4, 'X-ray 수하물 검사 중', 2.6),
      wait(1.1, 'X-ray 수하물 검사 중'),
      walk(lx, L.detectorZ - 0.1, '보안검색 게이트', 2.8),
      wait(0.55, '보안검색 완료', () => a.airside?.setDetector(true)),
      walk(lx, -18.8, '출국심사대로 이동', 5),
      wait(1.1, '자동 출국심사 · 여권 확인 중'),
      wait(0.65, '출국심사 완료', () => a.airside?.openEmigration(true)),
      walk(lx, -25, '면세구역으로 이동', 4.2),
      { type: 'end', fn: () => {
        updatePass({ stage: 'airside' });
        airport()?.airside?.openEmigration(false);
        airport()?.airside?.setDetector(false);
        finishSeq();
        toast('면세구역입니다. 탑승구 ' + p.gate + '번으로 이동해 주세요');
      } },
    );
    begin('security', list);
  }

  function startBoarding() {
    if (seq) return;
    const p = activePass();
    if (!p) { deny(); return; }
    if (p.stage !== 'airside') { toast('먼저 보안검색과 출국심사를 통과해 주세요', true); return; }
    const g = gateOf(p);
    const [x, z] = local();
    if (Math.abs(x - g.x) > 5 || z > -60 || z < -73.5) {
      toast('탑승구 ' + g.gate + '번으로 이동해 주세요', true); return;
    }
    countdown = null;
    const list = [
      walk(g.x, -69.5, '탑승구 ' + g.gate + ' · 탑승권 확인', 4.5),
      wait(0.55, '탑승권 확인 완료'),
      walk(g.x, -75, '탑승교로 이동합니다', 3.6),
      walk(g.x, -93.5, '탑승구 ' + g.gate + ' · 탑승교 이동 중', 4.8),
    ];
    if (cabinOn) {
      void airport()?.loadCabin?.();
      const ax = cabinAxis(g.x);
      list.push(
        walk(ax, -93.5, '항공기 문으로 들어갑니다', 2.2),
        walk(ax, -95.4, '기내 · 좌석 ' + p.seat + '을 찾아가세요', 2.0),
        { type: 'end', fn: () => {
          finishSeq();
          inCabin = true;
          toast('좌석 ' + p.seat + '으로 가서 앉으세요');
        } },
      );
    } else {
      list.push({ type: 'end', fn: () => {
        seq.kind = 'flight';
        seq.speed = 0;
        el.hidden = true;
        ctx.fly(p);
      } });
    }
    begin('boarding', list);
  }

  function cabinApi() { return airport()?.cabin || null; }

  function nearSeat() {
    const p = activePass();
    if (!p || !inCabin || seated) return null;
    const g = gateOf(p);
    const sp = seatSpot(g.x, p.seat);
    const [x, z] = local();
    if (Math.hypot(x - sp.aisleX, z - sp.z) < 1.15 && Math.abs(x - sp.aisleX) < 0.55) return sp;
    return null;
  }

  function sitDown() {
    const p = activePass();
    const sp = nearSeat();
    if (!p || !sp) return;
    const pl = ctx.player();
    pl.position.set(T.x + sp.x, Y, T.z + sp.z);
    pl.rotation.y = 0;
    pl.userData.cabinSit = true;
    pl.userData.sit = 'bench';
    seated = true;
    flightT = 0;
    landing = 0;
    announced = 'belt';
    cabinApi()?.setBelt(true);
    cabinApi()?.setPhase('takeoff');
    toast('좌석벨트를 매 주세요 · 곧 이륙합니다');
    flightEl.hidden = false;
  }

  function beginLanding(short) {
    if (landing > 0 || seq?.kind === 'flight') return;
    landing = short ? 5.0 : 5.5;
    landEl.hidden = false;
    landEl.textContent = short ? '착륙 중…' : '곧 착륙합니다';
    cabinApi()?.setPhase('landing');
    toast(short ? '착륙 중입니다' : '곧 착륙합니다. 좌석벨트를 매 주세요');
  }

  function finishFlight() {
    const p = activePass();
    seq = { kind: 'flight', list: [], i: 0, t: 0, started: true, label: '', speed: 0 };
    landEl.hidden = true;
    flightEl.hidden = true;
    el.hidden = true;
    ctx.player().userData.cabinSit = false;
    ctx.fly(p);
  }

  function flightPhase(t) {
    const u = t / FLIGHT_SEC;
    if (u < 0.18) return 'takeoff';
    if (u < 0.62) return 'clouds';
    if (u < 0.88) return 'ocean';
    return 'landing';
  }

  function altitudeAt(t) {
    const u = Math.max(0, Math.min(1, t / FLIGHT_SEC));
    if (u < 0.18) return Math.round(11000 * (u / 0.18));
    if (u < 0.86) return 11000;
    return Math.round(11000 * (1 - (u - 0.86) / 0.14));
  }

  function renderFlight() {
    if (!seated || landing > 0) { if (!seated) flightEl.hidden = true; return; }
    flightEl.hidden = false;
    const left = Math.max(0, FLIGHT_SEC - flightT);
    const pct = Math.round(100 * Math.min(1, flightT / FLIGHT_SEC));
    if (!flightEl.querySelector('[data-dep=instant]')) {
      flightEl.innerHTML = '<div class="route">ICN → BRO</div><div class="id-bar"><i></i></div>'
        + '<div class="meta"><span data-left></span><span data-alt></span></div>'
        + '<div class="belt">좌석벨트 착용</div>'
        + '<button type="button" data-dep="instant">바로 도착</button>';
    }
    flightEl.querySelector('.id-bar i').style.width = pct + '%';
    flightEl.querySelector('[data-left]').textContent = '남은 비행 ' + Math.ceil(left) + '초';
    flightEl.querySelector('[data-alt]').textContent = '고도 ' + altitudeAt(flightT).toLocaleString('en-US') + ' m';
  }

  function context() {
    if (!inside()) return null;
    const [x, z] = local();
    const p = activePass();
    if (z > L.securityZ && z < 50) {
      if (Math.abs(x) < 16 && z < L.securityZ + 4.5) {
        return { type: 'security', label: '보안검색 통과' };
      }
      let best = -1, bd = Infinity;
      for (let i = 0; i < LETTERS.length; i++) {
        const ix = -156 + i * 26, dx = Math.abs(x - ix);
        if (dx <= 7.3 && z >= 16.5 && z <= 49.5 && dx < bd) { best = i; bd = dx; }
      }
      if (best >= 0) {
        const c = LETTERS[best];
        return { type: 'checkin', counter: c, label: p ? '탑승권 보기' : '체크인하기 · ' + c + ' 카운터' };
      }
      return null;
    }
    if (inCabin && !seated && nearSeat()) return { type: 'sit', label: '앉기' };
    if (z <= L.securityZ && p?.stage === 'airside') {
      const g = gateOf(p);
      if (Math.abs(x - g.x) <= 5 && z <= -60 && z >= -73.5) return { type: 'board', gate: g, label: '탑승하기' };
      const other = DEP_GATES.find((o) => Math.abs(x - o.x) <= 4 && z <= -62 && z >= -73.5);
      if (other) return { type: 'other', gate: other, label: '내 탑승구는 ' + g.gate + '번입니다' };
    }
    return null;
  }

  function interact() {
    const c = context();
    if (!c || seq || modal) return false;
    if (c.type === 'sit') sitDown();
    else if (c.type === 'checkin') renderCheckin(c.counter);
    else if (c.type === 'security') startSecurity();
    else if (c.type === 'board') startBoarding();
    else if (c.type === 'other') toast(c.label, true);
    return true;
  }

  el.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    e.stopPropagation();
    const d = btn.dataset.dep;
    if (d === 'close') closeModal();
    else if (d === 'window' || d === 'aisle') {
      seatType = d;
      const c = context();
      renderCheckin(c?.counter || 'G');
    } else if (d === 'issue') {
      const c = context();
      if (!c || c.type !== 'checkin') { closeModal(); return; }
      const p = issuePass({ counter: c.counter, name: ctx.name(), seatType });
      renderIssued(p);
    } else if (d === 'wallet') {
      closeModal();
      ctx.openWallet();
    } else if (d === 'board') startBoarding();
    else if (d === 'instant') beginLanding(true);
    else if (btn === action) interact();
  });
  for (const type of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) {
    el.addEventListener(type, (e) => { if (e.target !== el) e.stopPropagation(); });
  }

  // 뒤로 가기로 이전 페이지가 복원되면 새 상태로 다시 연다
  const onPageShow = (e) => { if (e.persisted && seq?.kind === 'flight') location.reload(); };
  window.addEventListener('pageshow', onPageShow);

  let lastP = performance.now();
  function runSeq(dt) {
    const pl = ctx.player(), p = pl.position;
    let remaining = dt;
    seq.speed = 0;
    while (seq && remaining > 0) {
      const s = seq.list[seq.i];
      if (!s) break;
      if (!seq.started) {
        seq.started = true; seq.t = 0;
        if (s.label) seq.label = s.label;
        if (s.type === 'wait' || s.type === 'end') s.fn?.();
        if (!seq) break;
      }
      if (s.type === 'end') break;
      if (s.type === 'wait') {
        const left = s.sec - seq.t;
        if (remaining < left) { seq.t += remaining; remaining = 0; }
        else { remaining -= left; seq.i++; seq.started = false; }
        continue;
      }
      const tx = T.x + s.x, tz = T.z + s.z;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      const step = s.speed * remaining;
      if (d > 0.001) pl.rotation.y = Math.atan2(dx, dz);
      if (d <= step) {
        p.x = tx; p.z = tz;
        remaining -= d / s.speed;
        seq.i++; seq.started = false;
      } else {
        p.x += dx / d * step; p.z += dz / d * step;
        remaining = 0;
      }
      p.y = Y;
      seq.speed = s.speed;
    }
    if (!seq) return;
    const cam = ctx.cam;
    const turn = Math.atan2(Math.sin(0 - cam.yaw), Math.cos(0 - cam.yaw));
    const k = Math.min(1, dt * 5);
    cam.yaw += turn * k;
    const wantDist = seq.kind === 'boarding' && p.z - T.z < -68 ? 3.0 : 4.8;
    cam.dist += (wantDist - cam.dist) * k;
    cam.pitch += ((seq.kind === 'security' ? 0.30 : 0.16) - cam.pitch) * k;
    ctx.animate(seq.speed, dt);
  }

  function hide() {
    stepsEl.hidden = true; panel.hidden = true; action.hidden = true;
    if (modal) closeModal();
  }

  return {
    get busy() { return !!seq || !!modal || seated || landing > 0; },
    get walking() { return !!seq; },
    onKey(e) {
      if (disposed) return false;
      if (modal) {
        if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat && modal === 'issued')) closeModal();
        e.preventDefault?.();
        return true;
      }
      if (seq) return e.code === 'KeyE' || e.code === 'Space' || e.code === 'Escape' || e.code === 'KeyC';
      if (e.code !== 'KeyE' || !ctx.active()) return false;
      if (!context()) return false;
      if (!e.repeat) interact();
      e.preventDefault?.();
      return true;
    },
    update() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.max(0, Math.min(1, (now - lastP) / 1000));
      lastP = now;
      if (toastUntil && now > toastUntil) { toastEl.hidden = true; toastUntil = 0; }
      if (seq?.kind === 'flight') return;
      if (landing > 0) {
        landing -= dt;
        landEl.hidden = false;
        if (landing <= 0) finishFlight();
        return;
      }
      if (seated) {
        flightT += dt;
        const ph = flightPhase(flightT);
        cabinApi()?.setPhase(ph);
        cabinApi()?.update(dt, true);
        if (announced === 'belt' && flightT > 4) { announced = 'takeoff'; toast('곧 이륙합니다. 좌석벨트를 매 주세요'); }
        if (flightT >= FLIGHT_SEC) beginLanding(false);
        renderFlight();
        const cam = ctx.cam;
        const p = activePass();
        const sp = p ? seatSpot(gateOf(p).x, p.seat) : null;
        const wantYaw = sp?.letter === 'A' ? -0.85 : sp?.letter === 'D' ? 0.85 : 0;
        cam.yaw += (wantYaw - cam.yaw) * Math.min(1, dt * 2);
        cam.dist += (2.2 - cam.dist) * Math.min(1, dt * 3);
        ctx.player().userData.cabinSit = true;
        stepsEl.hidden = true;
        panel.hidden = true;
        action.hidden = true;
        return;
      }
      const a = airport();
      if (!ctx.active() || !inside() || !a) {
        if (seq) {
          // 외부에서 위치가 바뀌었으면 자동 이동을 끝낸다
          if (!ctx.active() || !a) { hide(); return; }
          finishSeq();
        }
        hide(); countdown = null; return;
      }
      let [x, z] = local();
      let p = activePass();

      // 일반구역으로 돌아온 경우 다음 출국 때 보안검색을 다시 거친다
      if (!seq && p?.stage === 'airside' && z > L.securityZ + 1) p = updatePass({ stage: 'checked' });
      // 탑승권 없이 보안구역에 들어온 경우 되돌린다
      if (!seq && z < L.securityZ - 0.8 && p?.stage !== 'airside') {
        const pl = ctx.player();
        pl.position.set(T.x + Math.max(-14, Math.min(14, x)), Y, T.z + L.securityZ + 2.5);
        z = L.securityZ + 2.5;
        toast(p ? '보안검색 입구로 들어가 주세요' : '먼저 체크인해 주세요', true);
      }

      if (!seq && !modal && Math.abs(x) < 15.5 && z <= L.securityZ + 1.1 && z > L.securityZ - 0.8) {
        if (!p) deny();
        else if (p.stage === 'checked') startSecurity();
      }
      if (seq) runSeq(dt);

      [x, z] = local();
      p = activePass();
      const current = seq || modal ? null : context();
      const stage = seq?.kind === 'boarding' ? 3
        : seq?.kind === 'security' ? 1
        : !p ? 0 : p.stage !== 'airside' ? 1 : z > L.gateStart ? 2 : 3;
      stepsEl.hidden = false;
      if (stage !== lastStep) {
        lastStep = stage;
        stepsEl.innerHTML = ['체크인', '보안검색 · 출국심사', '면세구역', '탑승구'].map((s, i) => '<span class="' + (i === stage ? 'now' : i < stage ? 'done' : '') + '">' + s + '</span>').join('');
      }

      if (current?.type === 'board') {
        if (countdown == null) countdown = COUNTDOWN;
        else countdown -= dt;
        if (countdown <= 0) { countdown = null; startBoarding(); }
      }

      let panelHtml = '', actionHtml = '';
      if (seq) {
        const done = seq.i + (seq.list[seq.i]?.type === 'wait' ? Math.min(1, seq.t / Math.max(0.01, seq.list[seq.i].sec)) : 0);
        const pct = Math.round(100 * done / Math.max(1, seq.list.length - 1));
        panelHtml = '<b class="title">' + escapeHtml(seq.label || '이동 중') + '</b><div class="id-bar"><i style="width:' + pct + '%"></i></div>';
      } else if (!modal && current?.type === 'board') {
        panelHtml = '<b class="title">탑승구 ' + p.gate + ' · ' + p.flight + ' · Starbase, TX</b><div class="sub">좌석 ' + p.seat + ' · <span data-countdown>' + Math.ceil(countdown ?? COUNTDOWN) + '</span>초 후 자동으로 탑승합니다</div>'
          + '<button type="button" class="id-action" data-dep="board">' + keyLabel() + '탑승하기</button>';
      } else if (!modal && current) {
        if (current.type === 'other') panelHtml = '<div class="sub" style="margin:0">' + escapeHtml(current.label) + '</div>';
        else actionHtml = keyLabel() + escapeHtml(current.label);
      }
      panel.hidden = !panelHtml;
      const countEl = panel.querySelector('[data-countdown]');
      const stripCount = (html) => html.replace(/<span data-countdown>[^<]*<\/span>/, '');
      if (countEl && panelHtml.includes('data-countdown') && stripCount(lastPanel) === stripCount(panelHtml)) {
        // 카운트다운 중 탑승 버튼을 다시 만들지 않아 누른 순간 클릭이 사라지지 않게 한다
        const value = String(Math.ceil(countdown ?? COUNTDOWN));
        if (countEl.textContent !== value) countEl.textContent = value;
      } else lastPanel = setHtml(panel, panelHtml, lastPanel);
      action.hidden = !actionHtml;
      lastAction = setHtml(action, actionHtml, lastAction);
      a.airside?.setGateInfo(p, countdown);
    },
    state() {
      return { modal, sequence: seq?.kind || null, step: seq?.i ?? null, label: seq?.label || '', countdown, pass: readPass(), context: context()?.type || null };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      window.removeEventListener('pageshow', onPageShow);
      el.remove(); style.remove();
    },
  };
}
