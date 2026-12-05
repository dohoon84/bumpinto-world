// [taxi-regions] 강남 택시용 차도 → public/corridor/gangnam/taxi.json
//   data/osm_gangnam_raw.json 의 차도(highway primary·secondary·tertiary·residential·unclassified·*_link, 터널·다리·layer 제외)를
//   섬 박스(gangnam/index.json meta.box)로 자른 폴리라인. 일방통행은 oneway=yes → ow 1 / -1 → ow -1 (소스 방향 그대로, 성수·명동 json 과 같은 모양).
//   OSM 노드 id 가 같은 점은 같은 좌표라 교차로가 그대로 이어진다(런타임이 0.5m 격자로 합침). npc.json 의 drive 는 대로 차로 4줄(교차로 없음)이라 택시 왕복이 안 돼서 따로 만든다.
//   사용: node scripts/corridor/build-gangnam-taxi.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const OSM = J('data/osm_gangnam_raw.json'), index = J('public/corridor/gangnam/index.json'), npc = J('public/corridor/gangnam/npc.json');
const box = index.meta.box;
const CENTER = { lat: 37.3665, lon: 127.10835 };
const KX = Math.cos((CENTER.lat * Math.PI) / 180) * 111320, KZ = 110540;
const r1 = (v) => Math.round(v * 10) / 10;
const proj = (g) => [r1((g.lon - CENTER.lon) * KX), r1(-(g.lat - CENTER.lat) * KZ)];
const KINDS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'primary_link', 'secondary_link', 'tertiary_link']);
const WIDTH = { primary: 16, secondary: 12, tertiary: 10, residential: 7, unclassified: 7, primary_link: 8, secondary_link: 8, tertiary_link: 7 };
const inBox = (p) => p[0] >= box.x0 && p[0] <= box.x1 && p[1] >= box.z0 && p[1] <= box.z1;
const ways = [];
for (const e of OSM.elements) {
  const t = e.tags || {};
  if (e.type !== 'way' || !KINDS.has(t.highway) || t.tunnel || t.bridge || t.layer || t.area === 'yes' || !e.geometry) continue;
  let pts = e.geometry.map(proj), ow = t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout' ? 1 : t.oneway === '-1' ? -1 : 0;
  let run = [];
  const flush = () => {
    if (run.length >= 2) { const w = { id: e.id, k: t.highway, w: WIDTH[t.highway], pts: run }; if (ow) w.ow = ow; const nm = t['name:ko'] || t.name; if (nm) w.n = nm; ways.push(w); }
    run = [];
  };
  for (const p of pts) { if (!inBox(p)) { flush(); continue; } run.push(p); }
  flush();
}
const out = { meta: { note: '강남 택시용 차도(OSM). 노드 좌표가 같으면 교차로.', source: 'data/osm_gangnam_raw.json © OpenStreetMap contributors (ODbL)', box, generated: new Date().toISOString() }, station: npc.meta.station, ways };
const file = path.join(ROOT, 'public/corridor/gangnam/taxi.json');
fs.writeFileSync(file, JSON.stringify(out));
console.log('gangnam taxi.json ways', ways.length, (fs.statSync(file).size / 1024).toFixed(0) + 'KB');
