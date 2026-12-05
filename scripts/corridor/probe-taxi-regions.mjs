// [taxi-regions] 강남·성수·명동 길가에서 택시 호출 재현/검증 (헤드리스 Chromium 1개)
//   E2E_URL=http://localhost:PORT/ node scripts/corridor/probe-taxi-regions.mjs [extraQuery]
import { chromium } from 'playwright';
const BASE = process.env.E2E_URL, EXTRA = process.argv[2] || '';
const SPOTS = [
  { id: 'gangnam', at: 'gangnam', x: -7097.7 + 14, z: -14453.3 + 8 },
  { id: 'seongsu', at: 'seongsu', x: -4615.0, z: -19688.8 + 6 },
  { id: 'myeongdong', at: 'myeongdong', x: -10797.6 + 6, z: -21484.7 + 2 },
];
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const out = [];
for (const S of SPOTS.filter((s) => !only || only.includes(s.id))) {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(`${BASE}?at=${S.at}&enter=1&name=e2e&ws=mock&bus=sim&rideSfx=0&rideVoice=0&noticePopup=0&npcs=0&taxis=0&police=0&trucks=0&bike=0&roadbike=0&superbike=0&evening=0&hour=14&controlscard=0&bgm=0${EXTRA ? '&' + EXTRA : ''}`);
  await page.waitForFunction(() => window.__jj?.ready, null, { timeout: 300000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => document.getElementById('lobby-go')?.click());
  await page.waitForFunction(() => !document.body.classList.contains('in-lobby') && !document.body.classList.contains('in-gate'), null, { timeout: 90000 }).catch(() => {});
  await page.waitForFunction(() => window.__jj.corridor?.life?.traffic, null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  const r = await page.evaluate(async (S) => {
    const J = window.__jj; await J.corridor.preload(S.x, S.z); J.teleport(S.x, S.z);
    await new Promise((r) => setTimeout(r, 4000));
    const { nearestCurbEdge } = await import('/src/ride/route.js');
    const cars = J.corridor.life.traffic.cars, p = J.player.position;
    const pick = nearestCurbEdge(cars, p.x, p.z, { R: 60 });
    const near = (R) => cars.nodes.filter((n) => Math.abs(n.x - p.x) < R && Math.abs(n.z - p.z) < R).length;
    const ok = J.ride.hail();
    const toast = document.getElementById('ride-toast');
    return { pos: [+p.x.toFixed(1), +p.z.toFixed(1)], graphNodes: cars.nodes.length, nodesWithin300: near(300), pickD: pick ? +pick.d.toFixed(1) : null, hail: ok, toast: toast && !toast.hidden ? toast.textContent : null, rg: !!cars.rg };
  }, S);
  console.log(S.id, JSON.stringify(r)); out.push({ id: S.id, ...r, errs });
  if (errs.length) console.log('  errors:', errs.slice(0, 5));
  await page.close();
}
await browser.close();
