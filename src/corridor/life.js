// [corridor] 코리더 '생활' 레이어: 버스(+실시간 어댑터) · 택시/일반 차량 · 보행 NPC
//   corridor.attachLife({ proxy, mode }) 로 켠다. 데이터(transit.json, drive.json)는 시작 후 비동기로 받아 첫 화면을 늦추지 않는다.
//   시점(플레이어/오버뷰 중심)이 정자 bbox 안이면 차량·보행 NPC 는 멈추고 숨긴다(라이브 NPC/택시/버스 영역, 비용 0 에 가깝게).
//   버스 시뮬은 배차 연속성을 위해 계속 돌리되 0.25초 단위로 묶어서 갱신.
//   ?cbusgg=1 : 경기 노선도 실시간 조회(기본 끔 — 정자 라이브와 같은 경기 API 일일 한도를 나눠 쓰므로)
//   ?clife=0 끔, ?cbus=0 / ?ccars=0 / ?cwalkers=0 / ?ctrucks=0 개별 끔
import { createCorridorBuses } from './buses.js';
import { createCorridorTraffic } from './traffic.js';
import { MIGEUM_ROADS_FILE, migeumCorridorRoadsOn, withMigeumCorridorRoads } from './migeumRoads.js'; // [migeum-roads] 미금 연장 차도(x)는 코리더 차량 몫
import { mergeLinkTransit, PANGYO_LINK_FILE } from './pangyo.js'; // [pangyo-link]
import { extendLinkWithExpress, withExpressTerrain } from './pangyoExpress.js'; // [pangyo-express]
import { mergeMigeumBus, MIGEUM_BUS_FILE } from './migeumBus.js'; // [migeum-bus]
import { migeumTaxiExits } from './migeum.js'; // [migeum-taxibike]
import { parseTrafficFix } from '../trafficFix.js'; // [traffic-fix]
import { TAXI_REGIONS, WAKE_R, buildRegionGraph, taxiRegionsOn, regionAt, regionStops } from './regionDrive.js'; // [taxi-regions]

export function createCorridorLife({ root, baseUrl, crossings, terrain, terrainT, world, overlay, stations, liveBox, params, proxy, mode, liveDrive = null, liveCrossings = null, renderer = null, hints = null, pangyoLink = false, migeumBus = false, express = null, extraCrowd = null, migeumTaxi = null }) {
  let buses = null, traffic = null, ready = false, error = null;
  const inLive = (x, z) => x >= liveBox.x0 && x <= liveBox.x1 && z >= liveBox.z0 && z <= liveBox.z1;
  const get = (f) => fetch(baseUrl + f).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const wantBus = params.get('cbus') !== '0', wantCars = params.get('ccars') !== '0' || params.get('cwalkers') !== '0' || params.get('ctrucks') !== '0';
  const loading = Promise.all([wantBus ? get('transit.json') : null, wantCars ? get('drive.json') : null, wantBus && pangyoLink ? get(PANGYO_LINK_FILE) : null, wantBus && migeumBus ? get(MIGEUM_BUS_FILE) : null, wantCars && migeumCorridorRoadsOn(params) ? get(MIGEUM_ROADS_FILE) : null]).then(([T, drive, link, mgBus, mgRoads]) => {
    if (drive && mgRoads) drive = withMigeumCorridorRoads(drive, mgRoads); // [migeum-roads] 돌마로·성남대로 남쪽(미금역 320m, 7 way). ?migeumtaxi=0 / ?migeum=0 이면 요청 없음 → 미금 차량 NPC 몫
    if (link && express) link = extendLinkWithExpress(link, express); // [pangyo-express] G8110 을 경부 합류 뒤까지 연장(끝에서 정차 후 사라짐)
    if (T && link) T = mergeLinkTransit(T, link); // [pangyo-link] 정자역→판교역 8110 (경로·정류장은 뒤에 덧붙임)
    if (T && mgBus) T = mergeMigeumBus(T, mgBus.corridor); // [migeum-bus] 미금 일대 G8110·7007-1·380·9407·마을 7-1·2·14 (시뮬 전용)
    if (T) buses = createCorridorBuses(root, T, { crossings, terrain: link && express ? withExpressTerrain(terrain, express) : terrain, overlay, liveBox, proxy, mode, gg: params.get('cbusgg') === '1', fix: parseTrafficFix(params) });
    if (drive) traffic = createCorridorTraffic(root, { drive, crossings, terrain, terrainT, world, stations, liveBox, params, overlay, getBuses: () => nearBuses, liveDrive, liveCrossings, renderer, hints, extraCrowd, extraExits: migeumTaxi ? migeumTaxiExits(migeumTaxi) : null }); // [pangyo-npc] extraCrowd · [migeum-taxibike] 미금 승차 지점
    ready = true;
  }).catch((e) => { error = String(e); ready = true; console.warn('[corridor] life', e); });
  let nearBuses = [], busAcc = 0;
  // [taxi-regions] 강남·성수·명동 길: 섬 근처(WAKE_R)에 처음 오면 지역 데이터를 받아 호출 택시용으로 덧붙임(?taxiregions=0 이면 요청 없음)
  const rgState = {}, rgWait = {}; // id -> 'loading' | 'ready' | 'failed' · id -> Promise
  const rgOn = wantCars && taxiRegionsOn(params);
  const rgDests = rgOn ? regionStops() : []; // [taxi-intercity] 정적 목적지(어디서나 고를 수 있음)
  const loadRegion = (R) => {
    if (rgWait[R.id]) return rgWait[R.id];
    rgState[R.id] = 'loading';
    return (rgWait[R.id] = get(R.file).then((j) => {
      const g = j ? buildRegionGraph(R, j) : null;
      if (!g?.ways.length || !traffic?.cars?.addRegionRoads(R.id, g, R.box)) { rgState[R.id] = 'failed'; return false; }
      rgState[R.id] = 'ready'; return true;
    }).catch(() => { rgState[R.id] = 'failed'; return false; }));
  };
  const wakeRegions = (x, z) => {
    if (!rgOn || !traffic?.cars) return;
    for (const R of TAXI_REGIONS) {
      if (rgState[R.id] || x < R.box.x0 - WAKE_R || x > R.box.x1 + WAKE_R || z < R.box.z0 - WAKE_R || z > R.box.z1 + WAKE_R) continue;
      loadRegion(R);
    }
  };
  // [taxi-intercity] 목적지 섬 길을 미리 받기(택시가 다른 섬으로 갈 때). 끝나면 true/false
  const ensureRegion = (id) => { const R = TAXI_REGIONS.find((q) => q.id === id); return R && rgOn && traffic?.cars ? loadRegion(R) : Promise.resolve(false); };
  return {
    regionTaxi: { on: rgOn, state: (id) => rgState[id] || null, at: (x, z) => regionAt(x, z), dests: () => rgDests, ensure: ensureRegion },
    loading,
    get buses() { return buses; }, get traffic() { return traffic; },
    update(dt, x, z) {
      if (!ready) return;
      const live = inLive(x, z);
      if (buses) {
        if (live) {
          busAcc += dt; if (busAcc >= 0.25) { buses.source.update(busAcc, { pedLight: crossings.pedLight }, { x, z }); busAcc = 0; }
          if (buses.group.visible) { buses.group.visible = false; buses.closePanel(); }
        } else { buses.group.visible = true; buses.update(dt, x, z, false); }
        nearBuses = live ? [] : buses.near;
      }
      if (traffic) { wakeRegions(x, z); if (!live) { traffic.group.visible = true; traffic.update(dt, x, z); } else traffic.group.visible = traffic.updateLive(dt, x, z); } // [ride] 정자 안: 호출 택시만
    },
    stats: () => ({ ready, error, buses: buses?.stats() || null, traffic: traffic?.stats() || null }),
  };
}
