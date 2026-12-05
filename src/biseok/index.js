// [biseok] 비석치기 가게 — 정자 광장 농구장 동쪽. 문 앞 E(모바일 탭)로 들어가 세로 패널에서 한 판.
//   · 외관·전광판은 정자에서 바로 그림(약 10 draw). 게임 코드·Rapier(WASM)는 가게 70 m 안에 오면 import(),
//     140 m 넘게 멀어지면 참조를 놓는다. 경기 세션(Rapier World·메시·오디오)은 나올 때 dispose.
//   · iframe·두 번째 WebGL 컨텍스트 없음: 월드 renderer 를 빌려 패널 영역(뷰포트·시저)에만 그린다.
//   · 폰은 들어가면 '세로로 돌려주세요' → 세로에서 진행, 나오면 가로 월드로. PC 는 가운데 세로 패널.
//   · 랭킹: 가게 밖 전광판. 서버(/biseok/*)가 없거나 실패하면 이 기기 기록으로 그린다.
//   · 끄기: ?biseok=0
import './ui.css';
import { biseokEnabled, BISEOK_SHOP as S, BISEOK_PRELOAD_R, BISEOK_RELEASE_R } from './flag.js';
import { mountBiseokExterior, biseokBlocks } from './exterior.js';
import { createBiseokRank } from './rank.js';

export { biseokEnabled } from './flag.js';

const FADE_SEC = 0.38;
const DOOR_R = 2.4;
const BOARD_R = 2.1;
const BOARD_REFRESH_MS = 60000;

function el(tag, id, html = '') {
  let n = document.getElementById(id);
  if (!n) { n = document.createElement(tag); n.id = id; document.body.appendChild(n); }
  if (html) n.innerHTML = html;
  return n;
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mountBiseok({
  renderer, scene, overlay, getPlayer, getBgmPlayer, getAudioLevel, getSelfName, onInterior,
  canEnter = () => true, isMobile = false,
  params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams(),
} = {}) {
  const search = typeof params?.get === 'function' ? `?${params}` : String(params || '');
  if (!biseokEnabled(search) || !renderer || !scene) return null;

  const exterior = mountBiseokExterior({ scene, overlay });
  const rank = createBiseokRank();
  const mobile = () => isMobile || document.body.classList.contains('mobile');
  const needRotate = () => mobile() && innerWidth > innerHeight;

  const hint = el('button', 'bsk-hint');
  hint.type = 'button';
  const fadeEl = el('div', 'bsk-fade', '<b></b><span></span>');
  const boardEl = el('div', 'bsk-board');
  const root = el('div', 'bsk-root');
  root.hidden = true;

  let modP = null, session = null, active = false, busy = false, boardOpen = false;
  let nearDoor = false, nearBoard = false, hintKey = '', boardAt = 0, boardBusy = false;
  let fade = { t: 0, phase: '', leaving: false, ready: false };
  let worldOstHeld = false;

  function loadModule() {
    if (!modP) {
      modP = import('./session.js').then((m) => { m.initPhysics(); return m; });
      modP.catch((e) => { console.warn('[biseok] load', e); modP = null; });
    }
    return modP;
  }

  function selfName() { try { return getSelfName?.() || '나'; } catch { return '나'; } }
  function pauseWorldOst() {
    if (worldOstHeld) return;
    try { const pl = getBgmPlayer?.(); if (pl?.hold) { pl.hold(true); worldOstHeld = true; } else if (pl?.setDuck) { pl.setDuck(true); worldOstHeld = 'duck'; } } catch { /* */ }
  }
  function resumeWorldOst() {
    if (!worldOstHeld) return;
    try { const pl = getBgmPlayer?.(); if (worldOstHeld === true) pl?.hold?.(false); else pl?.setDuck?.(false); } catch { /* */ }
    worldOstHeld = false;
  }

  function setHint(text = '', key = '') {
    const k = text + '|' + key;
    if (k === hintKey) return;
    hintKey = k;
    hint.classList.toggle('on', !!text);
    hint.innerHTML = text ? `${key ? `<kbd>${key}</kbd>` : ''}<span>${esc(text)}</span>` : '';
  }
  hint.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (nearBoard) openBoard(); else if (nearDoor) enter(); });

  function setFade(a, title = '', sub = '') {
    const v = Math.min(1, Math.max(0, a));
    fadeEl.style.opacity = String(v);
    fadeEl.style.visibility = v > 0.02 ? 'visible' : 'hidden';
    fadeEl.style.pointerEvents = v > 0.05 ? 'auto' : 'none';
    if (title !== null) { fadeEl.querySelector('b').textContent = title; fadeEl.querySelector('span').textContent = sub; }
  }

  // ---------- 전광판 ----------
  async function refreshBoard(force = false) {
    if (!exterior || boardBusy || (!force && Date.now() - boardAt < BOARD_REFRESH_MS)) return;
    boardBusy = true; boardAt = Date.now();
    try { const r = await rank.top({ period: 'today' }); exterior.paintBoard({ ...r, period: 'today' }); }
    catch { exterior.paintBoard({ rows: [], state: 'local' }); }
    finally { boardBusy = false; }
  }
  async function openBoard(period = 'today') {
    boardOpen = true;
    setHint('');
    boardEl.classList.add('on');
    boardEl.innerHTML = '<div class="bsk-card"><h3>비석치기 랭킹</h3><p class="bsk-sub">불러오는 중…</p></div>';
    let r;
    try { r = await rank.top({ period }); } catch { r = { rows: [], state: 'local' }; }
    if (!boardOpen) return;
    const rows = (r.rows || []).slice(0, 10);
    boardEl.innerHTML = `<div class="bsk-card" role="dialog" aria-label="비석치기 랭킹">
      <h3>비석치기 랭킹</h3>
      <p class="bsk-sub">${r.state === 'server' ? '정자 광장 비석치기 · 플레이어별 최고점' : '서버 연결 전 · 이 기기 기록만 표시'}</p>
      <div class="bsk-tabs"><button type="button" data-p="today" class="${period === 'today' ? 'on' : ''}">오늘</button><button type="button" data-p="week" class="${period === 'week' ? 'on' : ''}">최근 7일</button></div>
      ${rows.length ? `<ol>${rows.map((x, i) => `<li class="${x.me ? 'me' : ''}"><b>${x.rank || i + 1}</b><span>${esc(String(x.name || '익명').slice(0, 16))}</span><b>${Number(x.score || 0).toLocaleString('ko-KR')}</b></li>`).join('')}</ol>` : '<div class="bsk-empty">아직 기록이 없어요</div>'}
      <button type="button" class="bsk-close">닫기</button></div>`;
    boardEl.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => openBoard(b.dataset.p); });
    boardEl.querySelector('.bsk-close').onclick = closeBoard;
    if (period === 'today' && exterior) exterior.paintBoard({ ...r, period: 'today' });
    return true;
  }
  function closeBoard() { boardOpen = false; boardEl.classList.remove('on'); boardEl.innerHTML = ''; hintKey = '?'; }
  boardEl.addEventListener('click', (e) => { if (e.target === boardEl) closeBoard(); });

  // ---------- 경기 중 바깥 UI 숨기기 (BUMP24 와 같은 방식: 캔버스(#app)와 비석 화면만 남김) ----------
  const KEEP = new Set(['app', 'bsk-root', 'bsk-fade']);
  const hiddenEls = new Set();
  let mo = null;
  function hideEl(n) {
    if (!(n instanceof HTMLElement) || KEEP.has(n.id) || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.tagName === 'LINK') return;
    if (!n.classList.contains('bsk-outside-hidden')) { n.classList.add('bsk-outside-hidden'); hiddenEls.add(n); }
  }
  function hideOutside() {
    for (const n of document.body.children) hideEl(n);
    mo = new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.parentElement === document.body) hideEl(n); });
    mo.observe(document.body, { childList: true });
  }
  function restoreOutside() { mo?.disconnect(); mo = null; for (const n of hiddenEls) n.classList.remove('bsk-outside-hidden'); hiddenEls.clear(); }
  function closeWorldModals() {
    try {
      const board = document.getElementById('board-modal');
      if (board && !board.hidden) { board.querySelector('.board-close, [data-action="close"]')?.click(); board.hidden = true; }
    } catch { /* */ }
  }

  // ---------- 들어가기 / 나가기 ----------
  function tryOrientation(kind) {
    if (!mobile()) return;
    try { screen.orientation?.lock?.(kind)?.catch?.(() => {}); } catch { /* iOS 사파리는 지원 안 함 → 안내 화면 */ }
  }
  function enter() {
    if (active || busy || !canEnter()) return false;
    if (boardOpen) closeBoard();
    busy = true;
    fade = { t: 0, phase: 'out', leaving: false, ready: false };
    setHint('');
    loadModule().then(async (m) => {
      if (!busy || fade.leaving) return;
      closeWorldModals();
      hideOutside();
      root.hidden = false;
      session = await m.createBiseokSession({
        renderer, root,
        startMuted: !!getAudioLevel?.()?.muted,
        onExit: () => leave(),
        onRunEnd: (run) => {
          rank.submit({ name: selfName(), ...run }).then((r) => exterior?.paintBoard({ ...r, period: 'today' })).catch(() => {});
          boardAt = Date.now();
        },
      });
      fade.ready = true;
    }).catch((e) => {
      console.warn('[biseok] enter', e);
      restoreOutside();
      root.hidden = true; root.innerHTML = '';
      busy = false; fade = { t: 0, phase: '' }; setFade(0); resumeWorldOst();
    });
    pauseWorldOst();
    tryOrientation('portrait');
    return true;
  }
  function becomeActive() {
    active = true;
    onInterior?.('biseok', { scene: session.scene, camera: session.camera });
  }
  function leave() {
    if (!active || (busy && fade.phase)) return;
    try { session?.endRun(); } catch { /* */ }
    busy = true;
    fade = { t: 0, phase: 'out', leaving: true, ready: true };
  }
  function finishLeave() {
    try { session?.dispose(); } catch (e) { console.warn('[biseok] dispose', e); }
    session = null;
    root.hidden = true; root.innerHTML = '';
    restoreOutside();
    active = false;
    onInterior?.('', null);
    const p = getPlayer?.();
    if (p) { p.position.x = S.door[0]; p.position.z = S.door[1] - 0.6; p.rotation.y = Math.PI; }
    resumeWorldOst();
    tryOrientation('landscape');
    refreshBoard(true);
  }
  function tickFade(dt) {
    if (!fade.phase) return;
    fade.t += dt;
    const a = fade.phase === 'out' ? fade.t / FADE_SEC : 1 - fade.t / FADE_SEC;
    const title = fade.leaving ? '밖으로' : '비석치기';
    const sub = fade.leaving ? (mobile() && innerHeight > innerWidth ? '폰을 다시 가로로 돌려주세요' : '또 와요!') : (fade.ready ? '한 판 붙어 볼까?' : '돌 고르는 중…');
    setFade(a, title, sub);
    if (fade.phase === 'out' && fade.t >= FADE_SEC && fade.ready) {
      if (fade.leaving) finishLeave(); else becomeActive();
      fade = { t: -0.1, phase: 'in', leaving: fade.leaving, ready: true };
    } else if (fade.phase === 'in' && fade.t >= FADE_SEC) {
      fade = { t: 0, phase: '' }; setFade(0); busy = false;
    }
  }

  function outdoorTick(_dt, pos) {
    if (active || busy) { nearDoor = nearBoard = false; setHint(''); return; }
    if (!pos) { nearDoor = nearBoard = false; setHint(''); return; }
    const d = Math.hypot(pos.x - S.x, pos.z - S.z);
    if (d < BISEOK_PRELOAD_R) { loadModule(); refreshBoard(); }
    else if (d > BISEOK_RELEASE_R && modP && !session) modP = null; // 모듈 참조를 놓는다(브라우저 모듈 캐시는 남음)
    const dDoor = Math.hypot(pos.x - S.door[0], pos.z - S.door[1]);
    const dBoard = Math.hypot(pos.x - S.board[0], pos.z - S.board[1]);
    nearDoor = dDoor < DOOR_R;
    nearBoard = dBoard < BOARD_R && dBoard < dDoor;
    if (boardOpen) setHint('');
    else if (nearBoard) setHint('비석치기 랭킹 보기', 'R');
    else if (nearDoor) setHint('비석치기 들어가기', 'E');
    else setHint('');
  }

  function onKey(e) {
    if (active || busy) {
      if (!e.repeat && active && !busy && (e.code === 'Escape' || e.code === 'KeyE')) leave();
      return active || busy; // 안에서는 다른 단축키(지도·채팅 등)를 막음
    }
    if (boardOpen) {
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyE' || e.code === 'KeyR')) { closeBoard(); return true; }
      return false;
    }
    if (e.repeat) return false;
    if (e.code === 'KeyE' && nearDoor) return !!enter();
    if (e.code === 'KeyR' && nearBoard) { openBoard(); return true; }
    return false;
  }

  return {
    get active() { return active; },
    get busy() { return busy; },
    get zone() { return active ? 'biseok' : ''; },
    get nearDoor() { return nearDoor; },
    get nearBoard() { return nearBoard; },
    get boardOpen() { return boardOpen; },
    get session() { return session; },
    get loaded() { return !!modP; },
    shop: S,
    outdoorTick, onKey, openBoard, closeBoard, refreshBoard,
    actEnter: () => (nearDoor && !active && !busy ? enter() : false),
    actBoard: () => (nearBoard && !active && !busy ? (openBoard(), true) : false),
    actLeave: () => (active && !busy ? (leave(), true) : false),
    enter, leave,
    view: () => (active && session ? { scene: session.scene, camera: session.camera } : null),
    /** 월드 루프에서 매 프레임. 세션이 화면을 맡으면 true(월드 렌더 건너뜀). */
    frame(dt) {
      tickFade(dt);
      if (!active || !session) return false;
      session.rotate(needRotate());
      session.tick(dt);
      return true;
    },
    blocks: (x, z, r) => (!active && biseokBlocks(x, z, r)),
    dispose() {
      try { session?.dispose(); } catch { /* */ }
      session = null; modP = null;
      exterior?.dispose();
      restoreOutside();
      for (const n of [hint, fadeEl, boardEl, root]) n.remove();
      resumeWorldOst();
    },
  };
}
