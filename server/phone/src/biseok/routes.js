// [biseok] /biseok/* — 비석치기 가게 전광판 랭킹(일간·주간). 보상·횟수 제한 없음.
//   GET  /biseok/board?period=today|week&deviceId=…  → { ok, rows, me }
//   POST /biseok/run  { name, score, level, durationMs, deviceId } → { ok, best, rows, me }
//   끄기: BISEOK_RANK_ENABLED=0 (404 → 클라이언트는 이 기기 기록으로 폴백)
import { sessionFromRequest } from '../account/session.js';
import { kstDayKey, plausibleBiseokRun, rankRows } from './rules.js';

function json(data, status, cors) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors } });
}
const one = async (db, sql, ...bind) => (await db.prepare(sql).bind(...bind).first()) || null;
const all = async (db, sql, ...bind) => (await db.prepare(sql).bind(...bind).all())?.results || [];

export function biseokRankEnabled(env) { return String(env?.BISEOK_RANK_ENABLED ?? '1') !== '0'; }

async function playerOf(request, env, body) {
  let accountId = null;
  try { const s = await sessionFromRequest(request, env); if (s?.accountId) accountId = s.accountId; } catch { /* guest */ }
  const device = String(body?.deviceId || new URL(request.url).searchParams.get('deviceId') || '').replace(/[^\w.-]/g, '').slice(0, 80);
  if (accountId) return { playerKey: `a:${accountId}`, accountId, guest: false };
  if (!device) return null;
  return { playerKey: `g:${device}`, accountId: null, guest: true };
}

async function board(db, period, now, who) {
  const day = kstDayKey(now);
  const raw = period === 'week'
    ? await all(db, `SELECT player_key, name, guest, MAX(score) AS score, MIN(at) AS at FROM biseok_best
        WHERE day_key >= ? GROUP BY player_key ORDER BY score DESC LIMIT 20`, kstDayKey(now - 6 * 864e5))
    : await all(db, 'SELECT player_key, name, guest, score, at FROM biseok_best WHERE day_key = ? ORDER BY score DESC, at ASC LIMIT 20', day);
  const rows = rankRows(raw.map((r) => ({ playerKey: r.player_key, name: r.name, guest: !!r.guest, score: Number(r.score), at: Number(r.at) })))
    .map(({ playerKey, ...r }) => ({ ...r, me: !!who && playerKey === who.playerKey }));
  return { rows, me: rows.find((r) => r.me) || null, period: period === 'week' ? 'week' : 'today', day };
}

export async function handleBiseok(request, env, url, cors) {
  if (!biseokRankEnabled(env) || !env?.DB) return json({ ok: false, error: 'disabled' }, 404, cors);
  const path = url.pathname;
  const now = Date.now();
  try {
    if (request.method === 'GET' && path === '/biseok/board') {
      const who = await playerOf(request, env, {});
      const period = url.searchParams.get('period') === 'week' ? 'week' : 'today';
      return json({ ok: true, ...(await board(env.DB, period, now, who)) }, 200, cors);
    }
    if (request.method === 'POST' && path === '/biseok/run') {
      const body = await request.json().catch(() => ({}));
      const who = await playerOf(request, env, body);
      const score = Math.round(Number(body?.score));
      const level = Math.round(Number(body?.level) || 1);
      const durationMs = Math.max(0, Math.round(Number(body?.durationMs) || 0));
      const name = String(body?.name || '나').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16) || '나';
      if (!who) return json({ ok: false, error: 'bad_player' }, 400, cors);
      const gate = plausibleBiseokRun({ score, level, durationMs });
      if (!gate.ok) return json({ ok: false, error: 'implausible', reason: gate.reason }, 400, cors);
      const day = kstDayKey(now);
      await env.DB.prepare(
        'INSERT INTO biseok_runs (player_key, account_id, guest, name, day_key, score, level, duration_ms, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(who.playerKey, who.accountId, who.guest ? 1 : 0, name, day, score, level, durationMs, now).run();
      const prev = await one(env.DB, 'SELECT score FROM biseok_best WHERE player_key = ? AND day_key = ?', who.playerKey, day);
      if (!prev || score > Number(prev.score)) {
        await env.DB.prepare(
          `INSERT INTO biseok_best (player_key, account_id, guest, name, day_key, score, level, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(player_key, day_key) DO UPDATE SET score = excluded.score, level = excluded.level, name = excluded.name, at = excluded.at`,
        ).bind(who.playerKey, who.accountId, who.guest ? 1 : 0, name, day, score, level, now).run();
      }
      const best = Math.max(score, Number(prev?.score) || 0);
      return json({ ok: true, best, score, ...(await board(env.DB, 'today', now, who)) }, 200, cors);
    }
  } catch (error) {
    return json({ ok: false, error: 'server', detail: String(error?.message || error) }, 500, cors);
  }
  return json({ ok: false, error: 'not_found' }, 404, cors);
}
