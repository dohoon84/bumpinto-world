// [taxi-intercity] 장거리 택시(길이 안 이어진 곳) 스모크: 호출 → 탑승 → 목적지 → lead → 이동 화면(warp) → 목적지 근처 주행 → 길가 하차
//   E2E_URL=http://127.0.0.1:PORT/ SHOT_DIR=/path node scripts/corridor/smoke-taxi-intercity.mjs
//   ONLY=gangnam-jeongja,sunae-normal,...  VIEWS=desktop,mobile  EXTRA='taxitrip=0'  SHOTS=0(스크린샷 생략)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.E2E_URL, SHOT_DIR = process.env.SHOT_DIR;
if (!BASE || !SHOT_DIR) { console.error('E2E_URL, SHOT_DIR 필요'); process.exit(2); }
fs.mkdirSync(SHOT_DIR, { recursive: true });
// from: 출발(섬이면 at 으로 바로 시작) · dest: 목적지 id(destList) 또는 'near'(같은 길망 650m 지점 = 길이 이어진 일반 주행)
const CASES = [
  { id: 'gangnam-jeongja', at: 'gangnam', x: -7083.7, z: -14445.3, dest: 'jz-station', shots: true },
  { id: 'sunae-normal', x: 522, z: -1316.5, curb: true, dest: 'near', shots: true },
  { id: 'sunae-gangnam', x: 522, z: -1316.5, curb: true, dest: 'gangnam' },
  { id: 'seongsu-myeongdong', at: 'seongsu', x: -4615.0, z: -19682.8, dest: 'myeongdong' },
  { id: 'myeongdong-seongsu', at: 'myeongdong', x: -10791.6, z: -21482.7, dest: 'seongsu' },
  { id: 'jeongja-gangnam', x: 5.7, z: 31.4, curb: true, dest: 'gangnam' },
  { id: 'migeum-myeongdong', x: 106.2, z: 1803.5, dest: 'myeongdong' },
];
const VIEWS = { desktop: { viewport: { width: 1280, height: 800 } }, mobile: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } };
const only = process.env.ONLY ? process.env.ONLY.split(',') : null, views = (process.env.VIEWS || 'desktop,mobile').split(',');
const EXTRA = process.env.EXTRA || '', SHOTS = process.env.SHOTS !== '0';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const out = [];
for (const S of CASES.filter((c) => (only ? only.includes(c.id) : true))) for (const V of (S.shots ? views : ['desktop'])) {
  const tag = `${S.id}-${V}`, R = { tag, steps: {}, errors: [] };
  const ctx = await browser.newContext(VIEWS[V]), page = await ctx.newPage();
  page.on('pageerror', (e) => R.errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') R.errors.push(m.text()); });
  const shot = async (name) => { if (SHOTS && S.shots) await page.screenshot({ path: path.join(SHOT_DIR, `${S.id}-${V}-${name}.png`) }); };
  await page.goto(`${BASE}?${S.at ? 'at=' + S.at + '&' : ''}enter=1&name=e2e&ws=mock&bus=sim&rideSfx=0&rideVoice=0&noticePopup=0&npcs=0&police=0&trucks=0&bike=0&roadbike=0&superbike=0&evening=0&hour=14&controlscard=0&bgm=0&lang=ko${EXTRA ? '&' + EXTRA : ''}`);
  await page.waitForFunction(() => window.__jj?.ready, null, { timeout: 300000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => document.getElementById('lobby-go')?.click());
  await page.waitForFunction(() => !document.body.classList.contains('in-lobby') && !document.body.classList.contains('in-gate'), null, { timeout: 90000 }).catch(() => {});
  await page.waitForFunction(() => window.__jj.corridor?.life?.traffic, null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  const probe = async () => { let m; for (let k = 0; k < 3; k++) m = await page.evaluate(async () => {
    const ri = window.__jj.renderer.info; await new Promise((r) => setTimeout(r, 1200));
    return { calls: ri.render.calls, triangles: ri.render.triangles, geometries: ri.memory.geometries, textures: ri.memory.textures, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, dom: document.querySelectorAll('*').length };
  }); return m; };
  R.steps.start = await page.evaluate(async (S) => {
    const J = window.__jj; let { x, z } = S;
    if (S.curb) { const { nearestCurbEdge } = await import('/src/ride/route.js'); const c = J.corridor.life.traffic.cars; const e = nearestCurbEdge(c, x, z, { R: 300 }); if (e) { const a = c.nodes[e.from], b = c.nodes[e.to], L = Math.hypot(b.x - a.x, b.z - a.z); x = e.x - (b.z - a.z) / L * 6; z = e.z + (b.x - a.x) / L * 6; } }
    await J.corridor.preload(x, z); J.teleport(x, z); J.setMode('follow'); Object.assign(J.cam, { dist: 14, pitch: 0.4, yaw: 0.6 });
    return { x: +x.toFixed(1), z: +z.toFixed(1), region: J.corridor.life.regionTaxi.at(x, z)?.id || null, jz: !!J.corridor.life.traffic.cars.jz };
  }, S);
  if (S.at) await page.waitForFunction((id) => window.__jj.corridor.life.regionTaxi.state(id) === 'ready', S.at, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3000);
  R.steps.idle = await probe();
  R.steps.hail = await page.evaluate(async () => { let ok = false; for (let k = 0; k < 15 && !ok; k++) { ok = window.__jj.ride.hail(); if (!ok) await new Promise((r) => setTimeout(r, 2000)); } return ok; });
  if (!R.steps.hail) { await shot('0-hail-failed'); console.log(tag, 'hail failed'); out.push(R); await ctx.close(); continue; }
  await page.evaluate(() => window.__jj.ride.debug.ffTaxi(400, () => window.__jj.ride.debug.state().phase === 'wait'));
  await page.evaluate(() => { const J = window.__jj, s = J.ride.debug.state(), p = J.player.position; p.set(s.tx + 1.8, J.terrain.getGroundHeight(s.tx + 1.8, s.tz + 1.8, p.y), s.tz + 1.8); J.ride.handleE(); });
  R.steps.dests = await page.evaluate(() => { const b = [...document.querySelectorAll('#ride-taxi-panel .dest')].map((n) => n.dataset.dest); return { n: b.length, ids: b }; });
  R.steps.depart = await page.evaluate(async (S) => {
    const J = window.__jj, D = J.ride.debug, c = J.corridor.life.traffic.cars, p = J.player.position;
    const toastTxt = () => { const t = document.getElementById('ride-toast'); return t && !t.hidden ? t.textContent : null; };
    if (S.dest === 'near') {
      const reg = J.corridor.life.regionTaxi.at(p.x, p.z), set = new Set(); c.ways.forEach((w) => { if (!!w.rg === !!reg && w.k !== 'service' && !/motorway|trunk/.test(w.k)) for (const n of w.n) set.add(n); });
      const cand = []; for (const n of set) { const q = c.nodes[n], d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 400 && d < 900) cand.push({ x: q.x, z: q.z, d }); }
      cand.sort((a, b) => Math.abs(a.d - 650) - Math.abs(b.d - 650));
      for (const b of cand.slice(0, 8)) { D.pickPoint(b.x, b.z); await D.depart('drive'); if (D.state().phase === 'drive') return { ok: true, trip: D.trip(), toast: toastTxt() }; }
      return { ok: false, toast: toastTxt() };
    }
    const ids = [S.dest, S.destAlt].filter(Boolean);
    let picked = false, used = null;
    for (const id of ids) { if (D.pickDest(id)) { picked = true; used = id; break; } }
    if (!picked) return { ok: false, picked, tried: ids, dests: [...document.querySelectorAll('#ride-taxi-panel .dest')].map((n) => n.dataset.dest) };
    await D.depart('drive');
    return { ok: D.state().phase === 'drive', trip: D.trip(), toast: toastTxt(), state: D.state() };
  }, S);
  if (!R.steps.depart.ok) { await shot('0-depart-failed'); console.log(tag, 'depart failed', JSON.stringify(R.steps)); out.push(R); await ctx.close(); continue; }
  if (R.steps.depart.trip) {
    // 실시간: lead → warp. 화면 전환 중간(p≥0.5, 목적지 근처로 옮겨진 뒤) 스크린샷 + 성능
    const t0 = Date.now();
    await page.waitForFunction(() => { const t = window.__jj.ride.debug.trip(); return t && t.stage === 'warp'; }, null, { timeout: 60000, polling: 100 });
    R.steps.warpStart = await page.evaluate(() => window.__jj.ride.debug.trip());
    R.steps.leadWallMs = Date.now() - t0;
    await page.waitForFunction(() => { const t = window.__jj.ride.debug.trip(); return !t || t.stage !== 'warp' || t.p >= 0.5; }, null, { timeout: 120000, polling: 50 });
    R.steps.mid = await page.evaluate(() => ({ trip: window.__jj.ride.debug.trip(), ui: (() => { const e = document.getElementById('ride-trip'); return e && !e.hidden ? { title: e.querySelector('[data-t=title]').textContent, km: e.querySelector('[data-t=km]').textContent, fare: e.querySelector('[data-t=fare]').textContent, free: e.querySelector('[data-t=free]').textContent, wps: [...e.querySelectorAll('.wp')].map((n) => n.textContent + (n.classList.contains('past') ? '(지남)' : n.classList.contains('next') ? '(다음)' : '')), fill: e.querySelector('[data-t=fill]').style.width } : null; })() }));
    await shot('1-transition');
    R.steps.warpMetrics = await probe();
    await page.waitForFunction(() => { const t = window.__jj.ride.debug.trip(); return !t || t.stage === 'arrive'; }, null, { timeout: 120000, polling: 100 });
    R.steps.warpWallMs = Date.now() - t0;
    R.steps.arrive = await page.evaluate(() => ({ trip: window.__jj.ride.debug.trip(), state: window.__jj.ride.debug.state(), overlayHidden: document.getElementById('ride-trip')?.hidden }));
    await page.waitForTimeout(1800);
    await shot('2-arrive-driving');
  } else {
    await page.waitForTimeout(6000);
    await shot('1-normal-riding');
    R.steps.rideMetrics = await probe();
    R.steps.overlay = await page.evaluate(() => { const e = document.getElementById('ride-trip'); return e ? (e.hidden ? 'hidden' : 'shown') : 'none'; });
  }
  R.steps.end = await page.evaluate(() => { const D = window.__jj.ride.debug; D.ffTaxi(600, () => D.state().mode !== 'taxi' || D.state().phase !== 'drive'); const p = window.__jj.player.position, t = document.getElementById('ride-toast'); return { state: D.state(), px: +p.x.toFixed(1), pz: +p.z.toFixed(1), region: window.__jj.corridor.life.regionTaxi.at(p.x, p.z)?.id || null, toast: t && !t.hidden ? t.textContent : null }; });
  R.steps.endDest = await page.evaluate((S) => { const p = window.__jj.player.position; const d = [...(window.__jj.corridor.life.regionTaxi.dests() || [])].find((q) => q.id === S.dest) || (S.dest === 'jz-station' ? { x: 5.7, z: 31.4 } : null); return d ? +Math.hypot(d.x - p.x, d.z - p.z).toFixed(1) : null; }, S);
  await page.evaluate(() => { const J = window.__jj; J.setMode('follow'); Object.assign(J.cam, { dist: 11, pitch: 0.35 }); });
  await page.waitForTimeout(5000); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // 무거운 장면(정자)에서 새 프레임이 그려진 뒤
  await shot(R.steps.depart.trip ? '3-dropoff' : '2-dropoff');
  R.steps.after = await probe();
  console.log(tag, JSON.stringify(R.steps), R.errors.length ? 'ERR ' + R.errors.slice(0, 3).join(' | ') : 'no-errors');
  out.push(R); await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(SHOT_DIR, process.env.SMOKE_OUT || 'smoke-intercity.json'), JSON.stringify(out, null, 1));
console.log('errors', out.reduce((a, r) => a + r.errors.length, 0));
