// [taxi-regions] 강남·성수·명동 택시 호출 → 탑승 → 이동 → 하차 스모크 + draw/삼각형/메모리 (헤드리스 Chrome 1개, 순서대로)
//   E2E_URL=http://localhost:PORT/ SHOT_DIR=/path node scripts/corridor/smoke-taxi-regions.mjs
//   ONLY=gangnam,seongsu,myeongdong  VIEWS=desktop,mobile  EXTRA='taxiregions=0'
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.E2E_URL, SHOT_DIR = process.env.SHOT_DIR;
if (!BASE || !SHOT_DIR) { console.error('E2E_URL, SHOT_DIR 필요'); process.exit(2); }
fs.mkdirSync(SHOT_DIR, { recursive: true });
const SPOTS = [
  { id: 'gangnam', at: 'gangnam', x: -7097.7 + 14, z: -14453.3 + 8, yaw: 0.6 },
  { id: 'seongsu', at: 'seongsu', x: -4615.0, z: -19688.8 + 6, yaw: 0.6 },
  { id: 'myeongdong', at: 'myeongdong', x: -10797.6 + 6, z: -21484.7 + 2, yaw: 0.6 },
  // 회귀: 수내–잠실 코리더 · 정자(라이브) · 미금(2번 출구 돌마로). curb: 근처 길가를 코드로 찾음. 섬이 아니라 reg 없음
  { id: 'sunae', reg: false, x: 522, z: -1316.5, curb: true, yaw: 0.6 },
  { id: 'jeongja', reg: false, x: 5.7, z: 31.4, curb: true, yaw: 0.6 },
  { id: 'migeum', reg: false, x: 106.2, z: 1803.5, yaw: 0.6 },
];
const VIEWS = { desktop: { viewport: { width: 1280, height: 800 } }, mobile: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } };
const REG = process.env.REGRESSION === '1';
const only = process.env.ONLY ? process.env.ONLY.split(',') : null, views = (process.env.VIEWS || 'desktop,mobile').split(',');
const EXTRA = process.env.EXTRA || '';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const out = [];
for (const S of SPOTS.filter((s) => (only ? only.includes(s.id) : (s.reg === false) === REG))) for (const V of views) {
  const tag = `${S.id}-${V}`, R = { tag, steps: {}, errors: [] };
  const ctx = await browser.newContext(VIEWS[V]), page = await ctx.newPage();
  page.on('pageerror', (e) => R.errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') R.errors.push(m.text()); });
  await page.goto(`${BASE}?${S.at ? 'at=' + S.at + '&' : ''}enter=1&name=e2e&ws=mock&bus=sim&rideSfx=0&rideVoice=0&noticePopup=0&npcs=0${S.id === 'jeongja' ? '' : '&taxis=0'}&police=0&trucks=0&bike=0&roadbike=0&superbike=0&evening=0&hour=14&controlscard=0&bgm=0&lang=ko${EXTRA ? '&' + EXTRA : ''}`);
  await page.waitForFunction(() => window.__jj?.ready, null, { timeout: 300000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => document.getElementById('lobby-go')?.click());
  await page.waitForFunction(() => !document.body.classList.contains('in-lobby') && !document.body.classList.contains('in-gate'), null, { timeout: 90000 }).catch(() => {});
  await page.waitForFunction(() => window.__jj.corridor?.life?.traffic, null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  const probe = async () => { let m; for (let k = 0; k < 3; k++) m = await page.evaluate(async () => { // 3번 재서 마지막(타일·스트리밍이 가라앉은 뒤) 값
    const ri = window.__jj.renderer.info; await new Promise((r) => setTimeout(r, 1500));
    return { calls: ri.render.calls, triangles: ri.render.triangles, geometries: ri.memory.geometries, textures: ri.memory.textures, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null };
  }); return m; };
  R.steps.idle = await page.evaluate(async (S) => {
    const J = window.__jj; let { x, z } = S;
    if (S.curb) { // 근처 길가(오른쪽 6m)로
      const { nearestCurbEdge } = await import('/src/ride/route.js'); const c = J.corridor.life.traffic.cars;
      const e = nearestCurbEdge(c, x, z, { R: 300 }); if (e) { const a = c.nodes[e.from], b = c.nodes[e.to], L = Math.hypot(b.x - a.x, b.z - a.z); x = e.x - (b.z - a.z) / L * 6; z = e.z + (b.x - a.x) / L * 6; }
    }
    await J.corridor.preload(x, z); J.teleport(x, z); J.setMode('follow'); Object.assign(J.cam, { dist: 14, pitch: 0.4, yaw: S.yaw });
    return { x: +x.toFixed(1), z: +z.toFixed(1), region: J.corridor.life.regionTaxi.at(x, z)?.id || null, graphNodes: J.corridor.life.traffic.cars.nodes.length };
  }, S);
  if (S.reg !== false) await page.waitForFunction((id) => window.__jj.corridor.life.regionTaxi.state(id) === 'ready' || window.__jj.corridor.life.regionTaxi.state(id) === 'failed' || !window.__jj.corridor.life.regionTaxi.on, S.id, { timeout: 60000 }).catch(() => {});
  R.steps.regionState = S.reg === false ? undefined : await page.evaluate((id) => window.__jj.corridor.life.regionTaxi.state(id), S.id);
  await page.waitForTimeout(4000);
  R.steps.idleMetrics = await probe();
  R.steps.hail = await page.evaluate(async (retry) => { let ok = false; for (let k = 0; k < (retry ? 20 : 1) && !ok; k++) { ok = window.__jj.ride.hail(); if (!ok && retry) await new Promise((r) => setTimeout(r, 2000)); } const t = document.getElementById('ride-toast'); return { ok, toast: t && !t.hidden ? t.textContent : null, state: window.__jj.ride.debug.state() }; }, S.reg === false);
  if (R.steps.hail.ok) {
    R.steps.arrive = await page.evaluate(() => window.__jj.ride.debug.ffTaxi(400, () => window.__jj.ride.debug.state().phase === 'wait'));
    R.steps.wait = await page.evaluate(() => window.__jj.ride.debug.state());
    await page.evaluate((S) => { const J = window.__jj, s = J.ride.debug.state(), p = J.player.position; p.set(s.tx + 1.8, J.terrain.getGroundHeight(s.tx + 1.8, s.tz + 1.8, p.y), s.tz + 1.8); J.setMode('follow'); Object.assign(J.cam, { dist: 9, pitch: 0.35, yaw: Math.atan2(1.8, 1.8) }); }, S);
    await page.waitForTimeout(2500); await page.screenshot({ path: path.join(SHOT_DIR, `${tag}-1-taxi-arrived.png`) });
    R.steps.arrivedMetrics = await probe(); // 같은 자리 · 택시가 서 있는 상태(idleMetrics 와 비교)
    R.steps.board = await page.evaluate(() => window.__jj.ride.handleE());
    R.steps.choose = await page.evaluate(() => window.__jj.ride.debug.state());
    // 목적지: 같은 길망(섬이면 섬 길, 아니면 코리더·정자·미금 길) 위에서 400~900m 떨어진 노드(지도 선택과 같은 pickPoint). 경로가 잡히는 첫 후보로 출발
    R.steps.dest = await page.evaluate(async (S) => {
      const J = window.__jj, c = J.corridor.life.traffic.cars, p = J.player.position, D = J.ride.debug, want = S.reg !== false;
      const set = new Set(); c.ways.forEach((w) => { if (!!w.rg === want && w.k !== 'service' && !/motorway|trunk/.test(w.k)) for (const n of w.n) set.add(n); });
      const cand = []; for (const n of set) { const q = c.nodes[n], d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 400 && d < 900) cand.push({ x: q.x, z: q.z, d }); }
      cand.sort((a, b) => Math.abs(a.d - 650) - Math.abs(b.d - 650));
      const listed = want ? J.corridor.life.regionTaxi.dests().filter((d) => d.region === S.id).map((d) => d.id + ':' + D.pickDest(d.id)) : [];
      let tried = 0, toast = null;
      for (const b of cand.slice(0, 8)) {
        tried++; D.pickPoint(b.x, b.z); await D.depart('drive');
        const t = document.getElementById('ride-toast'); toast = t && !t.hidden ? t.textContent : null;
        if (D.state().phase === 'drive') return { dest: b, tried, listed, toast, state: D.state(), trip: D.trip?.() || null }; // [taxi-intercity] 같은 길망이면 trip=null(예전처럼 그냥 달림)
      }
      return { dest: null, tried, listed, toast };
    }, S);
    await page.waitForTimeout(1500);
    if (S.id === 'gangnam') R.steps.gap = await page.evaluate(async () => { // 실시간 주행 25초: 호출 택시와 강남 NPC 차량 사이 최소 거리(중심 간, 차 길이 ≈4.5m → 2.5m 미만이면 겹침)
      const J = window.__jj, D = J.ride.debug; let min = 1e9, n = 0, near = 0; const t0 = performance.now();
      while (performance.now() - t0 < 25000 && D.state().phase === 'drive') { await new Promise((r) => setTimeout(r, 250)); const s = D.state(), o = J.gangnamNpc?.obstacles(s.tx, s.tz, 40) || []; near = Math.max(near, o.length); for (const q of o) min = Math.min(min, Math.hypot(q.x - s.tx, q.z - s.tz)); n++; }
      return { minGap: +min.toFixed(1), samples: n, maxNearCars: near, dist: D.state().dist };
    });
    R.steps.ff1 = await page.evaluate(() => { const D = window.__jj.ride.debug; D.ffTaxi(14, () => D.state().phase !== 'drive'); const s = D.state(), t = window.__jj.ride.debug.state(); const p = window.__jj.player.position; return { ...s, gy: +window.__jj.terrain.getGroundHeight(s.tx, s.tz, p.y).toFixed(2), py: +p.y.toFixed(2) }; });
    await page.waitForTimeout(2500); await page.screenshot({ path: path.join(SHOT_DIR, `${tag}-2-riding.png`) });
    R.steps.rideMetrics = await probe();
    R.steps.ff2 = await page.evaluate(() => { const D = window.__jj.ride.debug; D.ffTaxi(600, () => D.state().mode !== 'taxi' || D.state().phase !== 'drive'); const p = window.__jj.player.position; return { ...D.state(), px: +p.x.toFixed(1), pz: +p.z.toFixed(1) }; });
    await page.waitForTimeout(2500); await page.screenshot({ path: path.join(SHOT_DIR, `${tag}-3-dropoff.png`) });
    R.steps.afterRide = await page.evaluate(() => { const c = window.__jj.corridor.life.traffic.cars; return { roamers: c.list.filter((t) => t && t.keep && !t.parked).length, hired: c.list.filter((t) => t && t.hired).length }; });
    await page.evaluate(() => window.__jj.ride.forceAlight?.('teleport'));
  } else await page.screenshot({ path: path.join(SHOT_DIR, `${tag}-0-hail-failed.png`) });
  console.log(tag, JSON.stringify(R.steps), R.errors.length ? 'ERR ' + R.errors.slice(0, 3).join(' | ') : 'no-errors');
  out.push(R); await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(SHOT_DIR, process.env.SMOKE_OUT || 'smoke.json'), JSON.stringify(out, null, 1));
console.log('errors', out.reduce((a, r) => a + r.errors.length, 0));
