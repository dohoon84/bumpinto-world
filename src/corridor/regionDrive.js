// [taxi-regions] 강남·성수·명동 택시용 차도 그래프.
//   코리더 차도 그래프(drive.json: 수내~잠실)에는 이 세 섬의 길이 없다 → 호출 택시가 '차도 가까이' 토스트만 띄웠다.
//   각 섬의 지역 데이터(길 폴리라인)를 '지역 길(way.rg)'로 코리더 그래프에 덧붙인다.
//     - 섬끼리·코리더와는 길로 이어져 있지 않다(실제로 떨어져 있음). 호출은 그 섬 길에서. 다른 섬·코리더로 갈 때는 ride 의 장거리 이동(화면 전환)이 이어 준다([taxi-intercity])
//     - 호출된 택시(hired)·내려 준 택시(keep)만 달린다: 스폰·무작위 주행 후보에서 빠져 코리더 NPC 차량 동작은 그대로
//     - 데이터는 섬에 가까이 갔을 때 한 번만 받는다(landmark 가 이미 받은 파일 → 브라우저 캐시). 새 메시·draw 0
//   ?taxiregions=0 이면 전부 끔(예전 동작).
const CAR = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'primary_link', 'secondary_link', 'tertiary_link']);
const KEY = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);
export const WAKE_R = 420; // 섬 박스에서 이만큼 안이면 데이터를 받는다

// stops: 택시 목적지(정적 좌표 — 섬 데이터를 받기 전에도 어디서나 목록에 보인다. [taxi-intercity])
export const TAXI_REGIONS = [
  { id: 'gangnam', file: 'gangnam/taxi.json', kind: 'osm', box: { x0: -7500, z0: -15500, x1: -6000, z1: -14000 }, ko: '강남', en: 'Gangnam', stops: [{ id: 'rg-gangnam-stn', ko: '강남역', en: 'Gangnam Stn.', x: -7097.7, z: -14453.3 }] },
  { id: 'seongsu', file: 'seongsu/seongsu.json', kind: 'osm', ko: '성수', en: 'Seongsu', box: { x0: -6710.7, z0: -19952.5, x1: -3481.4, z1: -18620 }, stops: [{ id: 'rg-seongsu-stn', ko: '성수역', en: 'Seongsu Stn.', x: -4622.6, z: -19683.7 }, { id: 'rg-seongsu-hq', ko: '하우스 노웨어 서울', en: 'Haus Nowhere Seoul', x: -4371.7, z: -18970.1 }] },
  { id: 'myeongdong', file: 'myeongdong/myeongdong.json', kind: 'osm', ko: '명동', en: 'Myeongdong', box: { x0: -11420, z0: -22080, x1: -10530, z1: -20990 }, stops: [{ id: 'rg-myeongdong-stn', ko: '명동역', en: 'Myeongdong Stn.', x: -10791.5, z: -21488.7 }] },
];
export const regionStops = () => TAXI_REGIONS.flatMap((R) => R.stops.map((d) => ({ ...d, region: R.id })));

export function taxiRegionsOn(q = typeof location !== 'undefined' ? location.search : '') {
  const s = q instanceof URLSearchParams ? q : new URLSearchParams(q || '');
  return s.get('taxiregions') !== '0';
}

const inBox = (b, x, z, pad = 0) => !!b && x >= b.x0 - pad && x <= b.x1 + pad && z >= b.z0 - pad && z <= b.z1 + pad;
export const regionBox = (R) => R.box || null;
export function regionAt(x, z, pad = 0) { for (const R of TAXI_REGIONS) if (inBox(R.box, x, z, pad)) return R; return null; }

// 지역 데이터 → { nodes:[[x,z]], ways:[{k,w,ow,lanes,name,n:[...]}] } (코리더 drive.json 과 같은 모양)
//   osm : 길 폴리라인(pts). 다리·터널·고가(br/tun/ly)와 보행·서비스 길은 뺀다. 좌표가 0.5m 격자에서 같으면 한 노드(교차로)
export function buildRegionGraph(R, json, box = R.box) {
  const nodes = [], ways = [];
  const idx = new Map();
  const nid = (p) => { const k = KEY(p[0], p[1]); let j = idx.get(k); if (j == null) { j = nodes.length; nodes.push([p[0], p[1]]); idx.set(k, j); } return j; };
  for (const w of json?.ways || []) {
    if (!CAR.has(w.k) || w.br || w.tun || w.ly || !w.pts?.length) continue;
    let run = [];
    const flush = () => { if (run.length >= 2) { const o = { k: w.k, w: w.w || 7, ow: w.ow || 0, n: run }; if (w.n) o.name = w.n; if (w.ln) o.lanes = w.ln; ways.push(o); } run = []; };
    for (const p of w.pts) {
      if (!inBox(box, p[0], p[1])) { flush(); continue; }
      const j = nid(p); if (run[run.length - 1] !== j) run.push(j);
    }
    flush();
  }
  return prune({ nodes, ways });
}

// 일방통행까지 따져 '서로 오갈 수 있는' 가장 큰 덩어리(강연결 요소)만 남긴다.
//   떨어진 조각·막다른 일방통행에 택시를 세우면 갇히거나 경로가 없다 → 그런 길은 빼서 '차도 가까이' 판정이 실제로 태울 수 있는 길만 보게 한다.
//   길(way)은 덩어리 안 노드가 이어진 구간별로 자르고, 노드 번호는 다시 매긴다.
export function prune(g) {
  const { nodes, ways } = g, N = nodes.length;
  const out = nodes.map(() => []), inn = nodes.map(() => []);
  for (const w of ways) for (let i = 1; i < w.n.length; i++) {
    const a = w.n[i - 1], b = w.n[i]; if (a === b) continue;
    if ((w.ow || 0) >= 0) { out[a].push(b); inn[b].push(a); }
    if ((w.ow || 0) <= 0) { out[b].push(a); inn[a].push(b); }
  }
  const seen = new Uint8Array(N), order = [];
  for (let s = 0; s < N; s++) {
    if (seen[s]) continue; seen[s] = 1;
    const st = [[s, 0]];
    while (st.length) { const top = st[st.length - 1], u = top[0]; if (top[1] < out[u].length) { const v = out[u][top[1]++]; if (!seen[v]) { seen[v] = 1; st.push([v, 0]); } } else { order.push(u); st.pop(); } }
  }
  const comp = new Int32Array(N).fill(-1), sizes = [];
  for (let k = N - 1; k >= 0; k--) {
    const s = order[k]; if (comp[s] >= 0) continue;
    const c = sizes.length, st = [s]; comp[s] = c; let n = 0;
    while (st.length) { const u = st.pop(); n++; for (const v of inn[u]) if (comp[v] < 0) { comp[v] = c; st.push(v); } }
    sizes.push(n);
  }
  if (!sizes.length) return { nodes: [], ways: [] };
  let main = 0; for (let c = 1; c < sizes.length; c++) if (sizes[c] > sizes[main]) main = c;
  const map = new Map(), nn = [], nw = [];
  const re = (i) => { if (!map.has(i)) { map.set(i, nn.length); nn.push(nodes[i]); } return map.get(i); };
  for (const w of ways) {
    let run = [];
    const flush = () => { if (run.length >= 2) nw.push({ ...w, n: run.map(re) }); run = []; };
    for (const i of w.n) { if (comp[i] === main) run.push(i); else flush(); }
    flush();
  }
  return { nodes: nn, ways: nw };
}
