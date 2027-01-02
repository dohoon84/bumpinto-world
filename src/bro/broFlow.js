// [bro] BRO 도착 진행: 탑승교 → 입국심사 → 수하물 → 출구 → 셔틀 → 스타베이스.
import { BRO_ORIGIN as O, BRO_ARRIVAL } from './broZone.js';
import { createTripOverlay } from '../ride/trip.js';

const CSS = `
#bro-flow { position:fixed; inset:0; pointer-events:none; z-index:45; font-family:'Pretendard Variable',Pretendard,'Apple SD Gothic Neo',sans-serif; color:#102447; }
#bro-flow [hidden] { display:none !important; }
body.in-bro #rs-btns, body.in-bro .m-ev-launch, body.in-bro .m-ev-row { display:none !important; }
body.bro-driving #bro-flow .bro-steps { display:none !important; }
#bro-flow .bro-steps { position:absolute; top:76px; left:50%; transform:translateX(-50%); display:flex; gap:4px; padding:6px; background:#0e2450ee; border-radius:999px; color:#d5e3fa; font-size:12px; font-weight:800; white-space:nowrap; }
#bro-flow.bro-mobile .bro-steps { top:auto; bottom:168px; left:12px; transform:none; font-size:10px; padding:4px; }
#bro-flow.bro-mobile .bro-steps span { padding:3px 6px; }
#bro-flow .bro-steps span { padding:5px 9px; border-radius:999px; }
#bro-flow .bro-steps .now { background:#ffd23f; color:#172642; }
#bro-flow .bro-dock { position:absolute; left:50%; bottom:118px; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:8px; }
#bro-flow button { pointer-events:auto; font:inherit; cursor:pointer; border:0; padding:12px 20px; border-radius:16px; background:#ffd23f; color:#13264a; font-size:16px; font-weight:900; box-shadow:0 5px 0 #b58b0b; }
#bro-flow .bro-toast { position:absolute; top:128px; left:50%; transform:translateX(-50%); padding:10px 18px; border-radius:14px; background:#fff; font-weight:900; box-shadow:0 5px 18px #0004; max-width:90vw; text-align:center; }
#bro-flow .bro-panel { padding:10px 14px; border-radius:16px; background:#0e2450f2; color:#fff; font-weight:800; text-align:center; }
`;

export function createBroFlow(ctx) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.id = 'bro-flow';
  if (ctx.mobile) el.classList.add('bro-mobile');
  el.innerHTML = '<div class="bro-steps"></div><div class="bro-toast" hidden></div><div class="bro-dock"><div class="bro-panel" hidden></div><button type="button" hidden></button></div>';
  document.body.appendChild(el);
  const stepsEl = el.querySelector('.bro-steps');
  const toastEl = el.querySelector('.bro-toast');
  const panel = el.querySelector('.bro-panel');
  const button = el.querySelector('button');
  const trip = createTripOverlay(document.body);

  let stage = 'gate'; // gate, cbp, bags, exit, ride, done
  let busy = false;
  let toastUntil = 0;
  let seq = null;
  let tripDur = 6;
  let holdArrival = true;
  let shownStep = -1;
  let savedStage = '';
  function saveStage() {
    if (stage === savedStage || stage === 'done') return;
    savedStage = stage;
    try { sessionStorage.setItem('bw.incheon.broInside', stage); } catch { /* noop */ }
  }
  const local = () => {
    const p = ctx.player().position;
    return [p.x - O.x, p.z - O.z];
  };
  function toast(text, ms = 2600) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    toastUntil = performance.now() + ms;
  }
  function context() {
    if (stage === 'done' || busy) return null;
    const [x, z] = local();
    if (stage === 'gate' && z < 16 && z > 4 && Math.abs(x) < 6) return { type: 'gate', label: '입국장으로 들어가기' };
    if ((stage === 'gate' || stage === 'cbp') && z < -2 && z > -6.2 && Math.abs(x) < 3.2) return { type: 'cbp', label: '입국심사 받기' };
    if (stage === 'bags' && z < -15 && z > -19.2 && Math.abs(x) < 6) return { type: 'bags', label: '수하물 찾기' };
    if (stage === 'exit' && z < -28 && z > -32.4 && Math.abs(x) < 3.2) return { type: 'exit', label: '도착 출구로 나가기' };
    if (stage === 'ride' && z < -35 && z > -44 && Math.abs(x) < 4.5) return { type: 'ride', label: '셔틀 타기 · Starbase · 0 bum' };
    return null;
  }
  function startCbp() {
    busy = true;
    stage = 'cbp';
    seq = { t: 0, step: 0, labels: ['여권을 확인합니다', '입국 도장을 찍습니다', '입국심사 완료'] };
    toast(seq.labels[0]);
  }
  function startBags() {
    busy = true;
    seq = { t: 0, step: 0, kind: 'bags', labels: ['수하물이 나오고 있습니다', '가방을 찾았습니다'] };
    toast(seq.labels[0]);
  }
  function interact() {
    const c = context();
    if (!c) return false;
    if (c.type === 'gate') { stage = 'cbp'; toast('입국심사대로 가세요'); }
    else if (c.type === 'cbp') startCbp();
    else if (c.type === 'bags') startBags();
    else if (c.type === 'exit') { stage = 'ride'; toast('바깥 승차장에서 셔틀을 타세요'); }
    else if (c.type === 'ride') startRide();
    return true;
  }
  function startRide() {
    busy = true;
    stage = 'ride';
    seq = { kind: 'drive', t: 0 };
    toast('셔틀이 출발합니다 · 요금 0 bum');
  }
  button.addEventListener('click', (e) => { e.stopPropagation(); interact(); });

  const steps = ['탑승교 · 게이트', '입국심사', '수하물', '출구', '셔틀'];
  function stepIndex() {
    return { gate: 0, cbp: 1, bags: 2, exit: 3, ride: 4, done: 4 }[stage] || 0;
  }

  return {
    get busy() { return busy || stage === 'ride' && !!seq; },
    onKey(e) {
      if (stage === 'done') return false;
      if (e.code !== 'KeyE' || e.repeat) return false;
      if (!context()) return false;
      interact();
      e.preventDefault?.();
      return true;
    },
    update(dt, joined) {
      if (holdArrival && joined) {
        holdArrival = false;
        this.placeArrival();
      }
      if (toastUntil && performance.now() > toastUntil) { toastEl.hidden = true; toastUntil = 0; }
      if (stage === 'done') return;
      ctx.zone.update?.(dt);
      const p = ctx.player().position;
      const inside = ctx.zone.contains(p.x, p.z);
      el.hidden = !inside || stage === 'done';
      if (!inside && stage !== 'done') {
        // 다른 이동 수단으로 BRO를 벗어나도 구역을 치운다
        if (joined && !holdArrival) {
          stage = 'done';
          seq = null;
          busy = false;
          ctx.onLeave?.();
        }
        return;
      }
      if (joined && !holdArrival) saveStage();
      if (seq?.kind === 'drive') {
        seq.t += dt;
        const sh = ctx.zone.shuttle;
        sh.position.z = O.z - 39.5 - Math.min(18, seq.t * 6);
        p.x = sh.position.x;
        p.z = sh.position.z;
        p.y = 0.4;
        if (seq.t > 3.2) {
          seq = { kind: 'trip', t: 0 };
          tripDur = 6;
          trip.show({ title: 'Starbase(으)로 이동 중…', from: 'BRO', to: 'Starbase', waypoints: [{ ko: 'SH-4', en: 'SH-4' }] });
          trip.update({ p: 0, kmLeft: 26, fareWon: 0 });
        }
        return;
      }
      if (seq?.kind === 'trip') {
        seq.t += dt;
        trip.update({ p: Math.min(1, seq.t / tripDur), kmLeft: Math.max(0, 26 * (1 - seq.t / tripDur)), fareWon: 0 });
        if (seq.t >= tripDur) {
          trip.hide?.();
          const dest = ctx.starbaseArrival;
          p.x = dest.x; p.z = dest.z; p.y = dest.y ?? 0;
          stage = 'done';
          busy = false;
          ctx.onLeave?.(); // [bro] 스타베이스로 넘어가면 BRO 구역을 치운다
          seq = null;
          el.hidden = true;
          toast('스타베이스에 도착했습니다', 2800);
          toastEl.hidden = false;
        }
        return;
      }
      if (seq && (!seq.kind || seq.kind === 'bags')) {
        seq.t += dt;
        if (seq.t > 1.3) {
          seq.t = 0;
          seq.step++;
          if (seq.step < seq.labels.length) toast(seq.labels[seq.step]);
          else {
            if (seq.labels[0].startsWith('여권')) {
              ctx.zone.setCbpOpen(true);
              stage = 'bags';
              toast('수하물 찾는 곳으로 가세요');
            } else {
              stage = 'exit';
              toast('도착 출구로 가세요');
            }
            seq = null;
            busy = false;
          }
        }
      }
      // 게이트를 지나 들어왔으면 다음 단계
      const [x, z] = local();
      if (stage === 'gate' && z < 12) stage = 'cbp';
      if (stage === 'cbp' && z < -8.2) { /* 심사 전에는 막혀 있음 */ }
      el.dataset.stage = stage;
      const now = stepIndex();
      if (now !== shownStep) {
        shownStep = now;
        stepsEl.innerHTML = steps.map((s, i) => '<span class="' + (i === now ? 'now' : '') + '">' + s + '</span>').join('');
      }
      const c = context();
      button.hidden = !c;
      if (c && button.textContent !== (ctx.mobile ? '' : 'E  ') + c.label) button.textContent = (ctx.mobile ? '' : 'E  ') + c.label;
      panel.hidden = true;
      void x;
    },
    placeArrival() {
      const p = ctx.player();
      const prev = ctx.resumeStage;
      p.position.set(BRO_ARRIVAL.x, 0.12, BRO_ARRIVAL.z);
      p.rotation.y = BRO_ARRIVAL.yaw;
      stage = 'gate';
      if (prev === 'bags') {
        ctx.zone.setCbpOpen(true);
        p.position.set(O.x, 0.12, O.z - 11);
        stage = 'bags';
        toast('BRO 입국장 · 수하물 찾는 곳으로 가세요', 3600);
      } else if (prev === 'exit') {
        ctx.zone.setCbpOpen(true);
        p.position.set(O.x, 0.12, O.z - 30);
        stage = 'exit';
        toast('BRO 도착 출구 · 출구로 나가세요', 3600);
      } else if (prev === 'ride') {
        ctx.zone.setCbpOpen(true);
        p.position.set(O.x, 0.12, O.z - 35);
        stage = 'ride';
        toast('BRO 출구 승차장 · 셔틀을 타세요', 3600);
      } else {
        toast('BRO 도착 · 탑승교를 지나 입국장으로 가세요', 3600);
      }
    },
  };
}
