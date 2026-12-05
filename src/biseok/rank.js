// [biseok] 랭킹 — 서버(/biseok/*) 우선, 서버가 없거나 실패하면 이 기기 localStorage 로 폴백(전광판이 깨지지 않게)
import { deviceId } from '../sms.js';
import { accountBase } from '../account/api.js';
import { kstDayKey } from '../../server/phone/src/biseok/rules.js';

const KEY = 'bw.biseok.board';
const TIMEOUT_MS = 3500;

function readLocal() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } }
function writeLocal(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* */ } }

export function localBoard(period = 'today') {
  const day = kstDayKey(Date.now());
  const since = kstDayKey(Date.now() - 6 * 864e5);
  return Object.values(readLocal())
    .filter((r) => (period === 'week' ? r.day >= since : r.day === day))
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, 10)
    .map((r, i) => ({ ...r, rank: i + 1, me: true }));
}

function saveLocal({ name, score, level }) {
  const day = kstDayKey(Date.now());
  const all = readLocal();
  const id = `${day}:${name || '나'}`;
  const prev = all[id];
  if (!prev || score > prev.score) all[id] = { name: name || '나', score, level, day, at: Date.now() };
  // 오래된 날 정리(14일)
  const old = kstDayKey(Date.now() - 14 * 864e5);
  for (const k of Object.keys(all)) if (!(all[k]?.day >= old)) delete all[k];
  writeLocal(all);
}

async function timed(url, opts = {}) {
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = ac ? setTimeout(() => ac.abort(), TIMEOUT_MS) : null;
  try { return await fetch(url, { ...opts, credentials: 'include', signal: ac?.signal }); }
  finally { if (t) clearTimeout(t); }
}

export function createBiseokRank({ base } = {}) {
  const root = () => String(base || accountBase() || '').replace(/\/$/, '');
  const dev = () => { try { return deviceId(); } catch { return 'guest'; } };
  return {
    /** → { rows, state: 'server' | 'local' } */
    async top({ period = 'today' } = {}) {
      const b = root();
      if (!b) return { rows: localBoard(period), state: 'local' };
      try {
        const r = await timed(`${b}/biseok/board?period=${period}&deviceId=${encodeURIComponent(dev())}&_=${Date.now()}`);
        const j = r.ok ? await r.json() : null;
        if (!j?.ok || !Array.isArray(j.rows)) return { rows: localBoard(period), state: 'local' };
        return { rows: j.rows, state: 'server' };
      } catch { return { rows: localBoard(period), state: 'local' }; }
    },
    async submit({ name, score, level, durationMs }) {
      saveLocal({ name, score, level });
      const b = root();
      if (!b) return { rows: localBoard('today'), state: 'local' };
      try {
        const r = await timed(`${b}/biseok/run`, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify({ name, score, level, durationMs, deviceId: dev() }),
        });
        const j = r.ok ? await r.json() : null;
        if (!j?.ok || !Array.isArray(j.rows)) return { rows: localBoard('today'), state: 'local' };
        return { rows: j.rows, state: 'server', best: j.best };
      } catch { return { rows: localBoard('today'), state: 'local' }; }
    },
  };
}
