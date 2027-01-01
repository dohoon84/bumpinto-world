// [corridor] 정자 → 롯데월드타워 코리더 (성남대로 · 송파대로 따라 수내·서현·이매·야탑·모란·태평·가천대·복정·장지·문정·가락시장·송파·석촌·잠실).
// 라이브 정자(jeongja.json) 바깥을 500m 타일로 스트리밍한다. 데이터는 scripts/corridor/build-corridor.mjs 가 미리 구워 public/corridor 에 둔다(빌드에 API 키 불필요).
//   index.json  : 타일 목록·역·랜드마크·경계     base.json : 탄천 구간 도로(ch)·공원(chParks)·횡단보도(전역)
//   tiles/X_Z   : 상세(건물·도로·공원·물·바닥)   lod/X_Z   : 원경용 단순화 데이터
// 라이브 정자 영역(liveBox + 탄천 띠) 안에는 아무것도 그리지 않으므로 기존 정자 화면/동작은 그대로다.
import * as THREE from 'three';
import { mergeTancheon, coveredFn, holeyGround, channelWaterMesh } from './tancheon.js';
import { buildDetailTile, buildLodTile, roadMesh, CAR_KINDS, ingestTileRoads, setFlatClip, clipFlatGeometry, clipOutsideRect } from './tileMesh.js';
import { propShadowsEnabled, silenceSmallPropShadows } from '../perf/propShadows.js';
import { applyTextureBudget } from '../render/textureBudget.js';
import { applyTileCuts } from '../world/streams.js';
import { makeForeignFn } from './islands.js'; // [hangang-isolation]
import { buildCorridorCrossings } from './crossings.js';
import { mountYatapSchoolZone } from './yatapSchoolZone.js'; // [schoolzone]
import { createLandmarks } from './landmarks/index.js';
import { createLotteEvent } from './landmarks/lotteEvent.js';
import { stationSign, Grid } from '../world.js';
import { drawBaseMap } from '../phone.js';
import { isHudV3 } from '../ui-v2/flag.js'; // [hud-v3-minimap] PC HUD v3 일 때만 타일 도로 데이터를 미니맵용으로 남긴다
import { addInstancedTrees } from '../world/trees.js';
import { createCorridorLife } from './life.js';
import { extractLifeHints, gatherLifeHints } from './lifeHints.js'; // [life] 동네별 보행자·주차 위치 힌트
import { setNightCut, updateNight } from './nightLights.js';
import { pangyoEnabled, pangyoLinkEnabled, mergePangyoIndex, fetchCorridorTile, PANGYO_DIR } from './pangyo.js'; // [pangyo]
import { pangyoExpressEnabled, PANGYO_EXPRESS_FILE, filterExpressHidden, buildPangyoExpress, expressHeightFn, pangyoVisibleChunks } from './pangyoExpress.js'; // [pangyo-express]
import { createPangyoLandmarks } from './landmarks/pangyo.js'; // [pangyo]
import { migeumEnabled, mergeMigeumIndex, MIGEUM_DIR, migeumSubwayDrawsEntrances, migeumTaxiEnabled, migeumBikeEnabled, MIGEUM_TAXIBIKE_FILE, pickMigeumTaxiBike } from './migeum.js'; // [migeum] [migeum-sub] [migeum-taxibike]
import { gangnamEnabled, mergeGangnamIndex, GANGNAM_DIR, gangnamSubwayDrawsEntrances } from './gangnam.js'; // [gangnam]
import { EXTRA_STATIONS } from '../subway/extraStations.js'; // [gyeongbu] 청계산입구 — 지하철 게임 역을 ?at= / travel.go 목적지에 넣는다
import { gangnamBusEnabled, GANGNAM_BUS_FILE, mountGangnamTransit } from './gangnamBus.js'; // [gangnam-bus]
import { GYEONGBU_EXPRESS_FILE, gyeongbuExpressEnabled, keepDeckPoint, expressLayout } from './gyeongbuExpress.js'; // [gyeongbu-bus]
import { mergeGyeongbuWorld, expressRoadHeight, setExpressHeightExtra, buildExpressHeightProfile, distToPts } from './gyeongbuWorld.js'; // [gyeongbu-bus]
import { setExpressSurface, expressSurfaceHeight, onExpressPavement } from './expressSurface.js'; // [gyeongbu-bus]
import { binGyeongbuMiniTiles, CHEONGGYE_STREETS_FILE, CHEONGGYE_BUILDINGS_FILE } from './gyeongbuMinimap.js'; // [gyeongbu-bus] 미니맵
import { isMobileMode } from '../mobile/flag.js'; // [gangnam] 강남 박스 안에서만 모바일 품질 하향
import { migeumBusEnabled } from './migeumBus.js'; // [migeum-bus]
import { isEn, onLangChange } from '../i18n.js'; // [pangyo-link] 판교역 라벨 KO/EN
import { createPangyoNpc, pangyoNpcEnabled } from './pangyoNpc.js'; // [pangyo-npc]
import { migeumNpcEnabled, migeumNpcLoader, createMigeumPeds, combineCrowds, mountMigeumNpc } from './migeumNpc.js'; import { migeumCorridorRoadsOn } from './migeumRoads.js'; // [migeum-npc] [migeum-roads]
import { perfFlags } from '../perf/flags.js'; // [perf-memory]
import { createRegionRegistry, distToBoxes } from '../perf/regions.js'; // [perf-memory]
import { lazyExtraCrowd } from '../perf/lazyCrowd.js'; // [perf-memory]
import { pangyoWaterEnabled, PANGYO_WATER_FILE, attachMainDrop, mergePangyoStreams, dropWaterGeometry } from './pangyoWater.js'; // [pangyo-water]
import { bp24Mode, createBp24 } from './bp24.js'; import { bp24LocationsFor, corridorPlacements } from './bp24Locations.js'; // [bp24] 체인 매장
import { hollowSeohyeonArcade } from '../arcade/locations.js'; // [arcade] 서현점 1층 비우기
import { migeumWaterEnabled, MIGEUM_WATER_FILE, migeumChRoads, mergeMigeumWater, applyMigeumBank } from './migeumWater.js'; // [migeum-water]
import { cityhallEnabled, CITYHALL_FILE, filterCityHallHidden, createCityHall } from './cityhall.js'; // [cityhall]
import { namsanEnabled, namsanCableEnabled, NAMSAN_DEM_FILE, NAMSAN_OSM_FILE, NAMSAN_CITY_FILE } from './landmarks/namsanFlags.js'; // [namsan]
import { landmarkLazyEnabled, LANDMARK_NEAR_M, landmarkPrefetchM, makeNamsanMeta, makeHangangMeta, makeMyeongdongMeta, wrapLandmark, yieldPaint, makeBuildYield, makeSlicer, beginLandmarkBuild, landmarkBuildGate, LANDMARK_URGENT_SLICE_MS } from './landmarks/lazyLandmarks.js'; // [namsan] [hangang] 메시 지연 생성
import { createNamsanNpc, namsanNpcEnabled } from './landmarks/namsanNpc.js'; // [namsan-npc]
import { myeongdongEnabled, MYEONGDONG_FILE } from './landmarks/myeongdongFlags.js'; // [myeongdong]
import { seongsuEnabled, SEONGSU_FILE, SEONGSU_BOUNDS, SEONGSU_SPAWN, SEONGSU_LINK } from './landmarks/seongsuFlags.js'; // [seongsu]
import { incheonEnabled, INCHEON_BOUNDS, INCHEON_SPAWN } from './landmarks/incheonFlags.js'; // [incheon]
import { hangangEnabled, HANGANG_DEM_FILE, HANGANG_OSM_FILE, HAP_DEM_FILE, HAP_OSM_FILE, HANGANG_TERRAIN_BAKE_FILE, HAP_TERRAIN_BAKE_FILE } from './landmarks/hangangFlags.js'; // [hangang]

// streams: 탄천 지류 하도(streams.json). ?streams=0 이면 false → 예전과 같은 데이터만
// [pangyo] pangyo: 판교역 일대(pangyo/index.json). ?pangyo=0 이면 false → 요청 없음
// [migeum] migeum: 미금역 일대(migeum/index.json). ?migeum=0 이면 false → 요청 없음
export async function loadCorridorData(baseUrl, { streams = true, pangyo = pangyoEnabled(), pangyoExpress = pangyo && pangyoExpressEnabled(), migeum = migeumEnabled(), migeumWater = migeum && migeumWaterEnabled(), migeumTaxi = migeum && migeumTaxiEnabled(), migeumBike = migeum && migeumBikeEnabled(), cityhall = cityhallEnabled(), gangnam = gangnamEnabled(), gangnamBus = gangnam && gangnamBusEnabled(), namsan = namsanEnabled(), hangang = hangangEnabled(), deferLandmarks = false, fetchFn = fetch } = {}) {
  const get = (f) => fetchFn(baseUrl + f).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const pw = pangyo && pangyoWaterEnabled(); // [pangyo-water] ?pangyowater=0 이면 요청 없음
  const loadLm = !deferLandmarks;
  const [index, base, tancheon, streamsData, pg, pgx, water, mg, mgw, mgtb, ch, gn, gnBus, gnEx, gnCgSt, gnCgBd, nDem, nOsm, nCity, hDem, hOsm, hapDem, hapOsm] = await Promise.all([get('index.json'), get('base.json'), get('tancheon.json'), streams ? get('streams.json') : null, pangyo ? get(PANGYO_DIR + 'index.json') : null, pangyo && pangyoExpress ? get(PANGYO_EXPRESS_FILE) : null, pw ? get(PANGYO_WATER_FILE) : null, migeum ? get(MIGEUM_DIR + 'index.json') : null, migeum && migeumWater ? get(MIGEUM_WATER_FILE) : null, migeum && (migeumTaxi || migeumBike) ? get(MIGEUM_TAXIBIKE_FILE) : null, cityhall ? get(CITYHALL_FILE) : null, gangnam ? get(GANGNAM_DIR + 'index.json') : null, gangnamBus ? get(GANGNAM_BUS_FILE) : null, gangnam && gyeongbuExpressEnabled() ? get(GYEONGBU_EXPRESS_FILE) : null, gangnam ? get(CHEONGGYE_STREETS_FILE) : null, gangnam ? get(CHEONGGYE_BUILDINGS_FILE) : null, loadLm && namsan ? get(NAMSAN_DEM_FILE) : null, loadLm && namsan ? get(NAMSAN_OSM_FILE) : null, loadLm && namsan ? get(NAMSAN_CITY_FILE) : null, loadLm && hangang ? get(HANGANG_DEM_FILE) : null, loadLm && hangang ? get(HANGANG_OSM_FILE) : null, loadLm && hangang ? get(HAP_DEM_FILE) : null, loadLm && hangang ? get(HAP_OSM_FILE) : null]); // [migeum-water] [migeum-taxibike] [cityhall] [gangnam] [gangnam-bus] [gyeongbu-bus] [namsan] [boot-fast]
  const pgWater = pg ? water : null; // 판교 타일 없이 판교 지류 컷만 쓰지 않음
  return index && base ? { index: gangnam ? mergeGyeongbuWorld(mergeGangnamIndex(mergeMigeumIndex(mergePangyoIndex(index, pg), mg), gn), gnEx?.pts) : mergeGangnamIndex(mergeMigeumIndex(mergePangyoIndex(index, pg), mg), gn), migeum: mg, gangnam: gn, gangnamTransit: gangnamBus ? gnBus : null, gangnamExpress: gnEx || null, migeumTaxiBike: mg ? pickMigeumTaxiBike(mgtb, { taxi: migeumTaxi, bike: migeumBike }) : null, base, baseUrl, tancheon, streams: mergePangyoStreams(streamsData, pgWater), pangyo: pg, pangyoExpress: pg ? pgx : null, pangyoWater: pgWater, migeumWater: mg ? mgw : null, cityhall: ch || null, cheonggyeStreets: gnCgSt || null, cheonggyeBuildings: gnCgBd || null, namsan: namsan ? (loadLm ? { dem: nDem, osm: nOsm, city: nCity } : { deferred: true }) : null, hangang: hangang ? (loadLm && hDem && hOsm ? { dem: hDem, osm: hOsm, hap: (hapDem && hapOsm) ? { dem: hapDem, osm: hapOsm } : null } : { deferred: true }) : null } : null; // [pangyo-express] [pangyo-water] [migeum-water] [migeum-taxibike] [cityhall] [gangnam] [gangnam-bus] [gyeongbu-bus] [namsan] [boot-fast]

}
// [corridor] 탄천 지형: 코리더가 켜졌을 때만 라이브 terrain.json 뒤에 수내→잠실 축/단면을 이어 붙인다(라이브 구간 값은 그대로)
export function corridorTerrainData(terrainData, corridorData) {
  if (!terrainData || !corridorData?.tancheon) return terrainData;
  const T0 = mergeTancheon(terrainData, corridorData.tancheon);
  if (T0 === terrainData) return T0;
  const T = attachMainDrop(applyMigeumBank(T0, corridorData.migeumWater, terrainData), corridorData.pangyoWater); // [migeum-water] 미금 둑 위치 (없으면 T0 그대로) // [pangyo-water] 정자→판교 탄천 낙차 (없으면 T0 그대로)
  corridorData.terrainT = T;
  // [streams] 지류는 코리더 본류 축이 붙었을 때만 (합류 높이가 본류 단면에 기대므로)
  return corridorData.streams?.streams?.length ? { ...T, streams: corridorData.streams } : T;
}

const KEEP_MINI = (() => { try { return isHudV3(); } catch { return false; } })(); // [hud-v3-minimap]
const QUALITY = { low: { detail: 450, lod: 1500 }, med: { detail: 650, lod: 1800 }, high: { detail: 850, lod: 2400 } };
const TILE_BUILD_BUDGET_MS = 8; // 한 프레임에 타일 빌드에 쓸 예산. 첫 타일은 무조건 하고, 남은 시간으로 더 붙인다.
const OVERVIEW_LOD = 4200;
const LINE_COLOR = { 신분당선: '#d4003b', 수인분당선: '#f5a200', 경강선: '#0054a6', '2호선': '#00a84d', '3호선': '#ef7c1c', '8호선': '#e6186c', '9호선': '#bdb092' };
const LINE_EN = { 신분당선: 'Shinbundang', 수인분당선: 'Suin-Bundang', 경강선: 'Gyeonggang', '2호선': 'Line 2', '3호선': 'Line 3', '8호선': 'Line 8', '9호선': 'Line 9' };
const TREE_KINDS = new Set(['primary', 'secondary', 'tertiary']);

const rectDist = (x, z, x0, z0, s) => Math.hypot(Math.max(x0 - x, 0, x - (x0 + s)), Math.max(z0 - z, 0, z - (z0 + s)));
const segNear = (x, z, { ax, az, bx, bz, hw }) => {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
  return Math.hypot(ax + dx * t - x, az + dz * t - z) < hw;
};

export async function createCorridor({ scene, corridorData, terrain, world, renderer, overlay, params, getSimTime = () => null, liveBus = null, slicer = null, nearBox = null }) {
  const { index, base, baseUrl } = corridorData;
  const TS = index.meta.tileSize;
  const live = index.meta.liveBox;
  setNightCut(live.z0 - 250); // [corridor] 저녁 건물 불빛은 정자(liveBox) 북쪽 250m 밖부터 = 수내 쪽
  const Q = QUALITY[params?.get('corridorq')] || QUALITY.med;
  // [gangnam] 모바일은 강남 박스 안에서만 상세 450m / LOD 1500m. 다른 지역은 그대로(기본 med).
  const gnBox = corridorData.gangnam?.meta?.box || null;
  const mobileHere = () => {
    if (params?.get('mobile') === '0') return false;
    if (params?.get('mobile') === '1') return true;
    try { return isMobileMode(); } catch { return false; }
  };
  const qualityAt = (x, z) => {
    if (!gnBox || !mobileHere()) return Q;
    const pad = 40;
    if (x >= gnBox.x0 - pad && x <= gnBox.x1 + pad && z >= gnBox.z0 - pad && z <= gnBox.z1 + pad) return QUALITY.low;
    return Q;
  };
  const root = new THREE.Group(); root.name = 'corridor'; scene.add(root);
  const liveOnRoad = world.onRoad, liveBlocked = world.isBlocked;

  // ---------- 탄천 구간 도로(제방·다리) : 라이브 terrain 이 다리 상판/교각/난간을 만들도록 build 전에 annotate ----------
  // [streams] 켜졌을 때(?streams=0 아님): base.ch 에 없던 탄천 본류 다리(분당수서로·여수대교 램프 등, streams.json mainBridges)도 같이 그림
  const SD = terrain?.streams ? corridorData.streams : null;
  const ch = base.ch.concat(SD?.mainBridges || []).map((r) => ({ ...r, p: r.p.map((p) => p.slice()) })).concat(migeumChRoads(corridorData.migeumWater)); // [migeum-water] 미금 탄천 띠 길·돌마교
  // [streams] 지류 위 다리(타일에 br=1 로 이미 있는 길): 상판 높이·교각·난간만 terrain 이 만든다. 리본은 타일이 그대로 그림
  const streamBridges = SD ? SD.bridges.map((r) => ({ ...r, p: r.p.map((p) => p.slice()) })) : [];
  terrain?.annotate({ roads: ch.concat(streamBridges), water: [], waterLines: [], parks: base.chParks.map((p) => ({ ...p })) });
  if (slicer) await slicer.tick('corridor-annotate');
  const chMesh = roadMesh(ch); if (chMesh) root.add(chMesh);
  if (slicer) await slicer.tick('corridor-roads');
  const chWater = corridorData.terrainT ? channelWaterMesh(mergeMigeumWater(corridorData.tancheon?.water, corridorData.migeumWater), terrain) : null; // [migeum-water] 미금 수면도 같은 메시 // 탄천 수면(수내→잠실)
  if (chWater && terrain.mainDrop) { const g = dropWaterGeometry(chWater.geometry, terrain); if (g !== chWater.geometry) { chWater.geometry.dispose(); chWater.geometry = g; } } // [pangyo-water]
  if (chWater) root.add(chWater);
  if (slicer) await slicer.tick('corridor-water');
  const chGrid = new Grid(30);
  for (const r of ch) if (CAR_KINDS.has(r.k)) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], hw = r.w / 2 + 0.6;
    chGrid.add({ ax, az, bx, bz, hw }, Math.min(ax, bx) - hw, Math.min(az, bz) - hw, Math.max(ax, bx) + hw, Math.max(az, bz) + hw);
  }
  const chOnRoad = (x, z) => chGrid.query(x, z).some((s) => segNear(x, z, s));

  // ---------- 타일 상태 ----------
  const tiles = new Map(Object.entries(index.tiles).map(([key, t]) => [key, { key, ...t, detail: null, lod: null, dState: 0, lState: 0 }])); // state 0 없음 1 로딩 2 데이터 3 빌드됨
  const buildQueue = [];
  const getJson = (f) => fetch(baseUrl + f).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const loaded = []; // 빌드된 상세 타일 (충돌/도로 판정은 이것만 훑는다)
  const detailTiles = () => loaded.slice();
  const near = (t, x, z, pad) => x >= t.x0 - pad && x <= t.x0 + TS + pad && z >= t.z0 - pad && z <= t.z0 + TS + pad;

  const corridorOnRoad = (x, z) => {
    if (chOnRoad(x, z)) return true;
    if (onExpressPavement(x, z, 2)) return true;
    for (const t of loaded) if (near(t, x, z, 40) && t.detail.onRoad(x, z)) return true;
    return false;
  };
  const corridorBlocked = (x, z, r = 0.35) => {
    for (const t of loaded) {
      if (!near(t, x, z, 120)) continue;
      for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (t.detail.blocked(x + dx, z + dz)) return true;
    }
    // [cityhall] pond railing / water — landmark collision (music-fountain plaza)
    if (cityhall?.isBlocked) {
      for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        if (cityhall.isBlocked(x + dx, z + dz, r)) return true;
      }
    }
    if (namsan?.isBlocked) {
      for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        if (namsan.isBlocked(x + dx, z + dz, r)) return true;
      }
    }
    if (myeongdong?.ready && myeongdong.isBlocked(x, z, r)) return true; // [myeongdong] 건물·성당·노점·역 캐노피 (자체 반경 판정)
    if (seongsu?.ready && seongsu.isBlocked(x, z, r)) return true; // [seongsu] OSM 필지 · 하우스 노웨어(층별 벽·기둥)
    if (incheon?.ready && incheon.isBlocked(x, z, r)) return true; // [incheon] 터미널 외벽·3층 도로 난간·실내 카운터
    return false;
  };
  // [gangnam-night] 카메라가 건물 안에 들어가지 않게. 로드된 상세 타일의 지붕 높이.
  const roofAt = (x, z) => {
    let h = 0;
    for (const t of loaded) {
      if (!near(t, x, z, 4) || !t.detail.roofAt) continue;
      h = Math.max(h, t.detail.roofAt(x, z));
    }
    return h;
  };
  const onRoadAll = (x, z) => liveOnRoad(x, z) || corridorOnRoad(x, z);

  function buildQueued(budgetMs = TILE_BUILD_BUDGET_MS) {
    if (!buildQueue.length) return;
    const t0 = performance.now();
    let n = 0;
    // 최소 1장은 짓고, 예산이 남으면 더 붙인다. 한 장의 빌드 자체는 쪼개지 않는다(셀 그리드 개편은 이 작업 밖).
    while (buildQueue.length && (n === 0 || performance.now() - t0 < budgetMs)) {
      buildOne();
      n++;
    }
  }
  function buildOne() {
    const job = buildQueue.shift(); if (!job) return;
    const t = tiles.get(job.key);
    if (job.kind === 'd' && t.dState === 2) {
      const tile = buildDetailTile(t.key, t.dData, { terrain, onRoadAll });
      const pgLm = pangyoLm?.build(t.key); if (pgLm) tile.group.add(pgLm); // [pangyo] 랜드마크는 그 타일과 같이 생기고 해제
      const mgLm = migeumLm?.build(t.key); if (mgLm) tile.group.add(mgLm); // [migeum] 출입구 캐노피
      const bpLm = bp24?.build(t.key); if (bpLm) tile.group.add(bpLm); // [bp24] 1층 유리 편의점
      tile.map = tileMap(t, t.dData);
      if (KEEP_MINI) tile.mini = miniData(t, t.dData); // [hud-v3-minimap] 타일이 언로드되면 같이 사라진다
      tile.hints = extractLifeHints(t.dData, live); // [life]
      t.dData = null; t.detail = tile; t.dState = 3; root.add(tile.group); loaded.push(t);
      if (propShadowsEnabled()) silenceSmallPropShadows(tile.group);
      applyTextureBudget(tile.group);
      if (t.lod) t.lod.group.visible = false;
      stats.builtDetail++;
    } else if (job.kind === 'l' && t.lState === 2) {
      const tile = buildLodTile(t.key, t.lData, base, SD ? terrain : null);
      t.lData = null; t.lod = tile; t.lState = 3; root.add(tile.group);
      if (propShadowsEnabled()) silenceSmallPropShadows(tile.group);
      applyTextureBudget(tile.group);
      tile.group.visible = t.dState !== 3;
      stats.builtLod++;
    }
  }
  // 휴대폰 미니맵용 타일 이미지 (phone.js drawBaseMap 재사용, 탄천 구간 도로 포함)
  function tileMap(t, j) {
    const bx = { x0: t.x0, z0: t.z0, x1: t.x0 + TS, z1: t.z0 + TS };
    const hit = (r) => r.p.some(([x, z]) => x >= bx.x0 - 50 && x <= bx.x1 + 50 && z >= bx.z0 - 50 && z <= bx.z1 + 50);
    try {
      return drawBaseMap({ meta: { bboxLocal: bx }, parks: j.parks, water: j.water, waterLines: j.wl, roads: j.r.concat(ch.filter(hit)), buildings: j.b.filter((b) => !b.nr) }, { features: {} });
    } catch { return null; }
  }
  // [hud-v3-minimap] 미니맵(src/ui-v2/hud-v3/minimap.js)용: 이미 받은 타일 JSON 의 도로·공원·물·건물 외곽 참조만 남긴다(복사 없음)
  function miniData(t, j) {
    const bx = { x0: t.x0, z0: t.z0, x1: t.x0 + TS, z1: t.z0 + TS };
    const hit = (r) => r.p.some(([x, z]) => x >= bx.x0 - 50 && x <= bx.x1 + 50 && z >= bx.z0 - 50 && z <= bx.z1 + 50);
    return { roads: (j.r || []).concat(ch.filter(hit)), parks: j.parks || [], water: j.water || [], waterLines: j.wl || [], buildings: (j.b || []).filter((b) => !b.nr) };
  }
  function requestDetail(t) {
    if (t.dState) return t.dPromise;
    t.dState = 1;
    return (t.dPromise = fetchCorridorTile(getJson, t, 'tiles').then((j) => {
      if (t.dState !== 1) return; // 그 사이 언로드
      if (!j) { t.dState = 0; return; }
      j = filterExpressHidden(corridorData.pangyoExpress, t.key, 'tiles', j); // [pangyo-express] 평면 고가차도 리본 빼기
      if (bp24) j = bp24.filter(t.key, j); // [bp24] 시청 앞 편의점 건물 1층 비우기
      j = hollowSeohyeonArcade(t.key, j); // [arcade] 서현점 AK플라자 1층 비우기
      j = filterCityHallHidden(corridorData.cityhall, j); // [cityhall] OSM 본관·부속 억제
      if (SD) prepStreamTile(j, SD.tiles[t.key], 'tile');
      t.dData = j; ingestTileRoads(j.r); t.dState = 2; buildQueue.push({ kind: 'd', key: t.key });
    }));
  }
  function requestLod(t) {
    if (t.lState) return;
    t.lState = 1;
    fetchCorridorTile(getJson, t, 'lod').then((j) => {
      if (t.lState !== 1) return;
      if (!j) { t.lState = 0; return; }
      j = filterExpressHidden(corridorData.pangyoExpress, t.key, 'lod', j); // [pangyo-express]
      j = filterCityHallHidden(corridorData.cityhall, j); // [cityhall]
      if (SD) prepStreamTile(j, SD.lod[t.key], 'lod');
      t.lData = j; t.lState = 2; buildQueue.push({ kind: 'l', key: t.key });
    });
  }
  // [streams] 하도 띠를 뺀 바닥/공원/수면 폴리곤으로 바꾸고, 길에 지형 높이를 붙임 (다리 br 은 그대로 0m → 위 annotate 의 상판과 같음)
  function prepStreamTile(j, rep, kind) {
    applyTileCuts(j, rep, kind);
    if (kind === 'tile') terrain.liftRoads(j.r || []);
  }
  function unloadDetail(t) {
    if (t.detail) { t.detail.dispose(); t.detail = null; loaded.splice(loaded.indexOf(t), 1); }
    t.dData = null; t.dState = 0; t.dPromise = null;
    if (t.lod) t.lod.group.visible = true;
  }
  function unloadLod(t) { if (t.lod) { t.lod.dispose(); t.lod = null; } t.lData = null; t.lState = 0; }

  let acc = 1, lastMode = 'follow';
  function stream(x, z, mode) {
    const qNow = qualityAt(x, z);
    const lodR = mode === 'overview' ? OVERVIEW_LOD : qNow.lod;
    const wantD = [];
    for (const t of tiles.values()) {
      const d = rectDist(x, z, t.x0, t.z0, TS);
      if (d < qNow.detail && mode !== 'overview') wantD.push([d, t]);
      else if (t.dState && d > qNow.detail + 250) unloadDetail(t);
      if (d < lodR) requestLod(t);
      else if (t.lState && d > lodR + 500) unloadLod(t);
    }
    wantD.sort((a, b) => a[0] - b[0]).forEach(([, t]) => requestDetail(t));
    // 가까운 타일부터 빌드
    buildQueue.sort((a, b) => {
      const ta = tiles.get(a.key), tb = tiles.get(b.key);
      return (a.kind === 'd' ? 0 : 1e5) + rectDist(x, z, ta.x0, ta.z0, TS) - ((b.kind === 'd' ? 0 : 1e5) + rectDist(x, z, tb.x0, tb.z0, TS));
    });
  }

  // ---------- 바깥 바닥: 지형 평면(-3000..3000) 밖을 같은 바닥 재질로 채움 (terrain.build 뒤에 호출) ----------
  let hapFlatRect = null; // [hangang] 2구간이 바닥을 그리는 사각형 (createHangang 뒤에 채움)
  function addOuterGround() {
    const mat = world.ground?.material; if (!mat) return;
    const B = index.meta.bounds, M = 3000, P = 800;
    const rects = [[B.x0 - P, B.z0 - P, B.x1 + P, -M], [M, -M, B.x1 + P, M], [B.x0 - P, -M, -M, M]].filter(([a, b, c, d]) => c > a && d > b);
    const TT = corridorData.terrainT, coveredMain = TT ? coveredFn(terrain, TT) : null; // 탄천 연장 구간은 바닥에 구멍(라이브 바닥과 같은 방식)
    const S = terrain?.streams, covered = coveredMain && S ? (x, z) => coveredMain(x, z) || S.covered(x, z) : coveredMain;
    for (const [a, b, c, d] of rects) {
      let g;
      if (covered) g = holeyGround(a, b, c, d, 0, 8, covered, TT.axis, S ? S.near : null);
      else { g = new THREE.PlaneGeometry(c - a, d - b); g.rotateX(-Math.PI / 2); g.translate((a + c) / 2, 0, (b + d) / 2); }
      if (hapFlatRect) g = clipOutsideRect(g, hapFlatRect); // [hangang] 2구간 사각형 안은 한강 지형이 바닥
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'corridorOuterGround'; root.add(m);
    }
  }

  // ---------- 역 표지판 + 라벨 ----------
  // [pangyo] 판교역은 라벨·표지판·이동(?at=pangyo)에 넣는다. 버스/차량 NPC(attachLife)에는 [pangyo-link] 가 켜졌을 때만 더한다
  const extraStops = gangnamEnabled()
    ? EXTRA_STATIONS.filter((spec) => spec.id === 'cheonggyesan').map((spec) => ({
      id: spec.id, name: spec.name, nameEn: spec.nameEn, lines: ['신분당선'], x: spec.x, z: spec.z,
      exits: (spec.exits || []).map((e) => ({ x: e.place?.x ?? e.x, z: e.place?.z ?? e.z, ref: e.ref })),
    }))
    : [];
  const stations = index.stations.concat(corridorData.pangyo?.stations || [], corridorData.migeum?.stations || [], corridorData.gangnam?.stations || [], extraStops).map((s) => ({ ...s, sign: null })); // [gangnam] ?at=gangnam · [gyeongbu] ?at=cheonggyesan
  const pgLabels = []; // [pangyo-link] 판교역 라벨: '판교역  신분당선 · 경강선' / 'Pangyo Stn.  Shinbundang · Gyeonggang', 노선색 배경
  for (const s of stations) {
    const lines = s.lines || [];
    const pg = s.id === 'pangyo' && pangyoLinkEnabled();
    const text = pg ? () => (isEn() ? `🚇 ${s.nameEn} Stn.  ${lines.map((l) => LINE_EN[l] || l).join(' · ')}` : `🚇 ${s.name}역  ${lines.join(' · ')}`) : null;
    // [cityhall] 야탑 라벨이 시청(~1km) 위로 겹쳐 보이지 않게 maxDist 축소
    const stMax = (corridorData.cityhall && s.id === 'yatap') ? 700 : 1500;
    const item = overlay.add({ cls: 'label station', text: text ? text() : `🚇 ${s.name} ${s.nameEn}  ${lines.join(' · ')}`, getPos: () => new THREE.Vector3(s.x, pg ? 20 : 10, s.z), maxDist: stMax }); // 판교역: 광장 데크 라벨과 겹치지 않게 20m
    if (pg) {
      item.el.style.background = `linear-gradient(90deg, ${LINE_COLOR[lines[0]] || '#d4003b'} 50%, ${LINE_COLOR[lines[1] || lines[0]] || '#0054a6'} 50%)`;
      pgLabels.push({ item, s, text });
    }
  }
  if (pgLabels.length) onLangChange(() => { for (const p of pgLabels) p.item.el.textContent = p.text(); });
  let homeLabel = null; // game.js 의 정자역 라벨(maxDist 4000): 판교역이 더 가까우면 숨겨서 '정자역' 태그가 판교에 뜨지 않게
  const homeLabelTick = (x, z) => {
    if (!homeLabel || !pgLabels.length) return;
    const h = homeLabel.getPos(), p = pgLabels[0].s;
    homeLabel.hidden = Math.hypot(x - p.x, z - p.z) < Math.hypot(x - h.x, z - h.z);
  };
  function placeSign(s) {
    // 라이브처럼 표지판이 차도/건물에 서지 않도록 출구(없으면 역 중심) 주변을 나선형으로 탐색
    const e = s.signAt || s.exits?.[0] || s; // [pangyo] signAt: 판교역은 출입구 캐노피와 안 겹치는 자리(build-pangyo.mjs)
    const p = { x: e.x, z: e.z };
    for (let r = 0, a = 0; r < 60 && (onRoadAll(p.x, p.z) || corridorBlocked(p.x, p.z, 1.5)); a += 0.5, r += 0.25) { p.x = e.x + Math.cos(a) * r; p.z = e.z + Math.sin(a) * r; }
    const lines = s.lines || [];
    const g = stationSign(p, {
      title: s.name,
      sub: [s.nameEn, ...lines.map((l) => LINE_EN[l] || l)].join(' · '),
      topLeftColor: LINE_COLOR[lines[0]] || '#f5a200',
      topRightColor: LINE_COLOR[lines[1] || lines[0]] || '#f5a200',
    });
    root.add(g); s.sign = g;
  }
  function updateSigns() {
    for (const s of stations) {
      if (s.sign) continue;
      const t = tiles.get(Math.floor(s.x / TS) + '_' + Math.floor(s.z / TS));
      if (t && t.dState === 3) placeSign(s);
    }
  }

  // ---------- 탄천 구간 가로수(라이브와 같은 규칙) ----------
  function chTrees() {
    const pts = [];
    let seed = 99173; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const r of ch) {
      if (!TREE_KINDS.has(r.k) || r.br) continue;
      const [oh, ot] = r.o || [0, 0];
      for (let i = 1 + oh; i < r.p.length - ot; i++) {
        const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az); if (L < 1e-3) continue;
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (let s = 6; s < L; s += 14) for (const side of [-1, 1]) {
          const x = ax + ((bx - ax) * s) / L + nx * side * (r.w / 2 + 1.6), z = az + ((bz - az) * s) / L + nz * side * (r.w / 2 + 1.6);
          if (nearBox && (x < nearBox.x0 || x > nearBox.x1 || z < nearBox.z0 || z > nearBox.z1)) continue;
          if (terrain && terrain.renderHeight(x, z) < -0.3) continue;
          if (!onRoadAll(x, z) && !liveBlocked(x, z, 0)) pts.push([x, z]);
        }
      }
    }
    if (pts.length) addInstancedTrees(root, pts, { rnd, crownRadius: 2.2, crownY: 5, trunkTop: 0.2, trunkBottom: 0.28, trunkHeight: 3.6, trunkColor: '#8a6b4e', scaleMin: 0.8, scaleSpan: 0.5 });
    return pts.length;
  }

  // ---------- 횡단보도 · 랜드마크 ----------
  const crossings = buildCorridorCrossings(root, base.crossings, { getSimTime });
  const schoolZone = mountYatapSchoolZone(root, params); // [schoolzone] 야탑초 어린이 보호구역. ?schoolzone=0 이면 null
  const landmarks = createLandmarks(root, index.landmarks, renderer);
  if (slicer) await slicer.tick('corridor-landmarks');
  const bp24Search = params || (typeof location !== 'undefined' ? location.search : '');
  const bp24Kind = bp24Mode(bp24Search); // [bp24] ?bp24=1 목록 · ?bp24=demo 목록+데모
  const bp24List = [...corridorPlacements(bp24Search), ...(bp24Kind ? bp24LocationsFor(bp24Kind) : [])];
  const bp24Seen = new Set();
  const bp24 = bp24List.length ? createBp24(bp24List.filter((s) => (bp24Seen.has(s.id) ? false : bp24Seen.add(s.id)))) : null;
  const pangyoLm = corridorData.pangyo ? createPangyoLandmarks(corridorData.pangyo, { overlay }) : null; // [pangyo]
  const migeumLm = corridorData.migeum && !migeumSubwayDrawsEntrances() ? createPangyoLandmarks(corridorData.migeum, { overlay, prefix: 'migeum' }) : null; // [migeum] 같은 빌더(출입구만). [migeum-sub] 지하철이 출입구를 그리면 안 만듦
  const gangnamLm = corridorData.gangnam && !gangnamSubwayDrawsEntrances() ? createPangyoLandmarks(corridorData.gangnam, { overlay, prefix: 'gangnam' }) : null; // [gangnam] 출구 캐노피. 지하철이 출입구를 그리면 안 만듦
  // [gangnam] OSM 이름 평문 라벨 (로고 없음). 영어는 name:en 이 있을 때만.
  const gnSignItems = [];
  for (const l of corridorData.gangnam?.landmarks || []) {
    if (l.model !== 'textSign' || !l.label?.ko || !l.pos) continue;
    const text = () => (isEn() && l.label.en ? l.label.en : l.label.ko);
    gnSignItems.push({ text, item: overlay.add({ cls: 'label landmark', text: text(), getPos: () => new THREE.Vector3(l.pos.x, (l.pos.y || 12) + 6, l.pos.z), maxDist: 320 }) });
  }
  if (gnSignItems.length) onLangChange(() => { for (const p of gnSignItems) p.item.el.textContent = p.text(); });
  // [perf-memory] 지역 지연 로드/해제 레지스트리. ?lazyregion=0 · ?perfmem=0 이면 null → 아래는 전부 예전 그대로(즉시 생성)
  const PF = perfFlags(params || (typeof location !== 'undefined' ? location.search : ''));
  const regions = PF.lazyregion ? createRegionRegistry() : null;
  let pangyoEx = null;
  const coverPts = (corridorData.gangnamExpress?.pts || []).filter(keepDeckPoint);
  const deckHalf = Math.max(Math.abs(expressLayout().nbOuterEdge), Math.abs(expressLayout().sbOuterEdge));
  const pangyoCoverFn = coverPts.length ? (x, z, hw = 8) => distToPts(x, z, coverPts) < deckHalf + Math.max(0, hw) - 0.6 : null;
  if (corridorData.pangyoExpress && !regions) { pangyoEx = buildPangyoExpress(corridorData.pangyoExpress, { coverFn: pangyoCoverFn, deckPts: coverPts }); root.add(pangyoEx.group); } // [pangyo-express] 판교IC~경부 합류(메시 2개)
  else if (corridorData.pangyoExpress) {
    // [perf-memory] 고속도로 메시는 LOD 타일 거리 안(+여유)일 때만 만들고, 멀어지면 dispose
    const E = corridorData.pangyoExpress; let b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const l of E.lines || []) for (const p of l.pts || []) { b.x0 = Math.min(b.x0, p[0]); b.x1 = Math.max(b.x1, p[0]); b.z0 = Math.min(b.z0, p[1]); b.z1 = Math.max(b.z1, p[1]); }
    if (!Number.isFinite(b.x0)) b = { x0: -1e9, x1: 1e9, z0: -1e9, z1: 1e9 };
    regions.register({ id: 'pangyo-express', boxes: [b], near: Q.lod + 300, far: Q.lod + 900,
      onEnter() { if (!pangyoEx) { pangyoEx = buildPangyoExpress(E, { coverFn: pangyoCoverFn, deckPts: coverPts }); root.add(pangyoEx.group); } },
      onLeave() { if (pangyoEx) { pangyoEx.dispose(); pangyoEx = null; } } });
  }

  // [cityhall] 성남시청 — 야탑 북측. 기본 켜짐. ?cityhall=0 이면 없음. lazyregion 있으면 지연, 없으면 즉시
  let cityhall = null;
  if (corridorData.cityhall) {
    const CH = corridorData.cityhall;
    const boxes = CH.meta?.boxes || (CH.meta?.box ? [CH.meta.box] : null);
    let unregGround = null;
    const mount = () => {
      if (!cityhall) cityhall = createCityHall({ data: CH, scene: root, overlay, baseUrl: corridorData.baseUrl });
      // Raised deck/tiers: feed into terrain.getGroundHeight (player + remotes + NPCs)
      if (!unregGround && terrain?.addGroundExtra && cityhall?.groundHeight) {
        unregGround = terrain.addGroundExtra((x, z, refY, h) => cityhall.groundHeight(x, z));
      }
    };
    const unmount = () => {
      if (unregGround) { unregGround(); unregGround = null; }
      if (cityhall) { cityhall.dispose(); cityhall = null; }
    };
    if (regions && boxes) {
      regions.register({ id: 'seongnam-cityhall', boxes, near: 700, far: 1200, onEnter: mount, onLeave: unmount });
    } else mount();
  }

const gnTransit = corridorData.gangnamTransit ? mountGangnamTransit(root, corridorData.gangnamTransit, { overlay, express: corridorData.gangnamExpress, liveBus, tiles: { size: TS, keys: new Set(Object.keys(index.tiles || {})) } }) : null; // [gangnam-bus] [gyeongbu-bus] [livebus]
  // [namsan] [hangang] 기본은 메시를 늦게 만든다(?lazylandmark=0 이면 예전처럼 부트에 전부 생성).
  // 미니맵·이동 목적지·섬 경계는 스텁으로 바로 쓰고, 메시는 가까이 오거나 ?at=/텔레포트일 때 짓는다.
  let namsan = null, hangang = null, namsanNpc = null;
  let namsanPending = false, hangangPending = false;
  let namsanBuilding = null, hangangBuilding = null;
  let myeongdong = null, myeongdongPending = false, myeongdongBuilding = null; // [myeongdong] 항상 지연 (남산을 먼저 짓고 이음매를 맞춘다)
  let seongsu = null, seongsuPending = false, seongsuBuilding = null; // [seongsu] 항상 지연 (성수역·하우스 노웨어 근처에서 짓는다)
  let incheon = null, incheonPending = false, incheonBuilding = null; // [incheon] 항상 지연 (공항 섬 근처에서 짓는다)
  const lazyLandmarks = landmarkLazyEnabled(params || (typeof location !== 'undefined' ? location.search : ''));
  setFlatClip(null);
  hapFlatRect = null;

  function applyHangangClip(h) {
    setFlatClip(null);
    hapFlatRect = null;
    if (!h?.hap) return;
    setFlatClip((x, z) => h.coversTileFlat(x, z));
    root.traverse((o) => {
      if (o.isMesh && (o.name === 'corridorFlat' || o.name === 'corridorLodFlat')) clipFlatGeometry(o.geometry);
    });
    const rect = h.hap.flatClipRect?.();
    hapFlatRect = rect || null;
    if (rect) {
      const targets = [];
      root.traverse((o) => { if (o.isMesh && o.name === 'corridorOuterGround') targets.push(o); });
      for (const o of root.parent?.children || []) if (o.isMesh && (o.name === 'liveWater' || o.name === 'liveWaterLines')) targets.push(o);
      for (const o of targets) {
        const ng = clipOutsideRect(o.geometry, rect);
        if (ng !== o.geometry) { o.geometry.dispose(); o.geometry = ng; }
      }
    }
  }

  function namsanOpts() {
    const ns = corridorData.namsan;
    return { scene: root, overlay, terrain, dem: ns.dem, osm: ns.osm, city: ns.city, cable: namsanCableEnabled(), renderer };
  }
  function hangangOpts() {
    const hg = corridorData.hangang;
    return {
      scene: root, overlay, terrain, dem: hg.dem, osm: hg.osm,
      bakeUrl: baseUrl + HANGANG_TERRAIN_BAKE_FILE,
      hap: hg.hap ? { ...hg.hap, bakeUrl: baseUrl + HAP_TERRAIN_BAKE_FILE } : null,
      foreign: makeForeignFn(index.meta?.islands || [index.meta.bounds], index.meta?.corridors || []),
    };
  }

  async function loadNamsanData() {
    const cur = corridorData.namsan;
    if (cur?.dem && cur?.osm) return cur;
    const [dem, osm, city] = await Promise.all([getJson(NAMSAN_DEM_FILE), getJson(NAMSAN_OSM_FILE), getJson(NAMSAN_CITY_FILE)]);
    corridorData.namsan = { dem, osm, city };
    return corridorData.namsan;
  }
  async function loadHangangData() {
    const cur = corridorData.hangang;
    if (cur?.dem && cur?.osm) return cur;
    const [dem, osm, hapDem, hapOsm] = await Promise.all([getJson(HANGANG_DEM_FILE), getJson(HANGANG_OSM_FILE), getJson(HAP_DEM_FILE), getJson(HAP_OSM_FILE)]);
    corridorData.hangang = { dem, osm, hap: (hapDem && hapOsm) ? { dem: hapDem, osm: hapOsm } : null };
    return corridorData.hangang;
  }

  function attachNamsanNpc() {
    if (namsanNpc || !namsan?.ready || !namsanNpcEnabled()) return;
    const mkNsNpc = () => createNamsanNpc({ namsan, osm: corridorData.namsan?.osm, city: corridorData.namsan?.city, parent: namsan.root });
    if (regions && namsan.bounds) {
      namsanNpc = lazyExtraCrowd(mkNsNpc);
      regions.register({ id: 'namsan-npc', boxes: [namsan.bounds], near: 450, far: 1100, onEnter: () => { namsanNpc.load(); }, onLeave: () => namsanNpc.unload() });
    } else namsanNpc = mkNsNpc();
  }

  let namsanYieldState = null;
  let hangangYieldState = null;

  async function buildNamsan(urgent = false) {
    if (!namsan || namsan.ready) return namsan;
    if (namsanBuilding) {
      if (urgent && namsanYieldState) { namsanYieldState.idle = false; namsanYieldState.budgetMs = LANDMARK_URGENT_SLICE_MS; }
      if (urgent) landmarkBuildGate.urgent = true;
      return namsanBuilding;
    }
    namsanBuilding = (async () => {
      const done = beginLandmarkBuild(urgent);
      try {
        const y = makeBuildYield({ idle: !urgent });
        namsanYieldState = y.state;
        if (urgent) y.state.budgetMs = LANDMARK_URGENT_SLICE_MS; // [gangnam-enter] 기다리는 도착이면 조각을 크게
        const slicer = makeSlicer(y, { name: 'namsan' });
        const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        await loadNamsanData();
        const nsMod = await import('./landmarks/namsan.js');
        namsan._bind(await nsMod.createNamsanAsync(namsanOpts(), y, slicer));
        namsanPending = false;
        attachNamsanNpc();
        const ms = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
        console.info(`[namsan] lazy-built in ${Math.round(ms)}ms jsMax=${slicer.maxJs().toFixed(1)}`);
        return namsan;
      } finally { done(); }
    })();
    return namsanBuilding;
  }

  // [myeongdong] 명동: 남산(이음매 높이·케이블카)을 먼저 짓고 그 북쪽에 붙인다
  let myeongdongYieldState = null;
  async function buildMyeongdong(urgent = false) {
    if (!myeongdong || myeongdong.ready) return myeongdong;
    if (myeongdongBuilding) {
      if (urgent && myeongdongYieldState) { myeongdongYieldState.idle = false; myeongdongYieldState.budgetMs = LANDMARK_URGENT_SLICE_MS; }
      if (urgent) landmarkBuildGate.urgent = true;
      return myeongdongBuilding;
    }
    myeongdongBuilding = (async () => {
      if (namsan && !namsan.ready) { try { await buildNamsan(urgent); } catch (e) { console.warn('[myeongdong] namsan first', e); } }
      const done = beginLandmarkBuild(urgent);
      try {
        const y = makeBuildYield({ idle: !urgent });
        myeongdongYieldState = y.state;
        if (urgent) y.state.budgetMs = LANDMARK_URGENT_SLICE_MS;
        const slicer = makeSlicer(y, { name: 'myeongdong' });
        const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const data = await getJson(MYEONGDONG_FILE);
        if (!data) { console.warn('[myeongdong] no data'); myeongdongPending = false; return myeongdong; }
        const mdMod = await import('./landmarks/myeongdong.js');
        myeongdong._bind(await mdMod.createMyeongdongAsync({ scene: root, overlay, terrain, data, namsan: namsan?.ready ? namsan : null }, y, slicer));
        myeongdongPending = false;
        const ms = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
        console.info(`[myeongdong] lazy-built in ${Math.round(ms)}ms jsMax=${slicer.maxJs().toFixed(1)}`);
        return myeongdong;
      } finally { done(); }
    })();
    return myeongdongBuilding;
  }

  // [seongsu] 성수동: 평지 섬이라 다른 지형을 기다리지 않는다
  let seongsuYieldState = null;
  async function buildSeongsu(urgent = false) {
    if (!seongsu || seongsu.ready) return seongsu;
    if (seongsuBuilding) {
      if (urgent && seongsuYieldState) { seongsuYieldState.idle = false; seongsuYieldState.budgetMs = LANDMARK_URGENT_SLICE_MS; }
      if (urgent) landmarkBuildGate.urgent = true;
      return seongsuBuilding;
    }
    seongsuBuilding = (async () => {
      const done = beginLandmarkBuild(urgent);
      try {
        const y = makeBuildYield({ idle: !urgent });
        seongsuYieldState = y.state;
        if (urgent) y.state.budgetMs = LANDMARK_URGENT_SLICE_MS;
        const slicer = makeSlicer(y, { name: 'seongsu' });
        const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const data = await getJson(SEONGSU_FILE);
        if (!data) { console.warn('[seongsu] no data'); seongsuPending = false; return seongsu; }
        const ssMod = await import('./landmarks/seongsu.js');
        seongsu._bind(await ssMod.createSeongsuAsync({ scene: root, overlay, terrain, data, mobile: (() => { try { return isMobileMode(); } catch { return false; } })() }, slicer));
        seongsuPending = false;
        const ms = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
        console.info(`[seongsu] lazy-built in ${Math.round(ms)}ms jsMax=${slicer.maxJs().toFixed(1)}`);
        return seongsu;
      } finally { done(); }
    })();
    return seongsuBuilding;
  }

  // [incheon] 인천공항 제1터미널: 평지 섬, 데이터 파일 없이 코드로 짓는다
  let incheonYieldState = null;
  async function buildIncheon(urgent = false) {
    if (!incheon || incheon.ready) return incheon;
    if (incheonBuilding) {
      if (urgent && incheonYieldState) { incheonYieldState.idle = false; incheonYieldState.budgetMs = LANDMARK_URGENT_SLICE_MS; }
      if (urgent) landmarkBuildGate.urgent = true;
      return incheonBuilding;
    }
    incheonBuilding = (async () => {
      const done = beginLandmarkBuild(urgent);
      try {
        const y = makeBuildYield({ idle: !urgent });
        incheonYieldState = y.state;
        if (urgent) y.state.budgetMs = LANDMARK_URGENT_SLICE_MS;
        const slicer = makeSlicer(y, { name: 'incheon' });
        const icMod = await import('./landmarks/incheon.js');
        incheon._bind(await icMod.createIncheonAsync({ scene: root, terrain, mobile: (() => { try { return isMobileMode(); } catch { return false; } })() }, slicer));
        incheonPending = false;
        return incheon;
      } finally { done(); }
    })();
    return incheonBuilding;
  }

  async function buildHangang(urgent = false) {
    if (!hangang || hangang.ready) return hangang;
    if (hangangBuilding) {
      if (urgent && hangangYieldState) { hangangYieldState.idle = false; hangangYieldState.budgetMs = LANDMARK_URGENT_SLICE_MS; }
      if (urgent) landmarkBuildGate.urgent = true;
      return hangangBuilding;
    }
    hangangBuilding = (async () => {
      const done = beginLandmarkBuild(urgent);
      try {
        const y = makeBuildYield({ idle: !urgent });
        hangangYieldState = y.state;
        if (urgent) y.state.budgetMs = LANDMARK_URGENT_SLICE_MS; // [gangnam-enter] 기다리는 도착이면 조각을 크게
        const slicer = makeSlicer(y, { name: 'hangang' });
        const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        await loadHangangData();
        const hgMod = await import('./landmarks/hangang.js');
        hangang._bind(await hgMod.createHangangAsync(hangangOpts(), y, slicer));
        applyHangangClip(hangang);
        hangangPending = false;
        const ms = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
        console.info(`[hangang] lazy-built in ${Math.round(ms)}ms jsMax=${slicer.maxJs().toFixed(1)}`);
        return hangang;
      } finally { done(); }
    })();
    return hangangBuilding;
  }

  let lmPrefetchV = null; // [seongsu-mobile] 폰·PC 미리 짓기 거리 (처음 부를 때 한 번 정한다)
  const lmPrefetch = () => lmPrefetchV || (lmPrefetchV = landmarkPrefetchM(mobileHere(), params || (typeof location !== 'undefined' ? location.search : '')));
  function landmarkNeeded(stub, x, z, lookX, lookZ, radius = LANDMARK_NEAR_M) {
    if (!stub || stub.ready) return false;
    const boxes = stub.boxes || (stub.bounds ? [stub.bounds] : []);
    if (!boxes.length) return false;
    if (distToBoxes(x, z, boxes) <= radius) return true;
    if (lookX != null && Number.isFinite(lookX) && distToBoxes(lookX, lookZ, boxes) <= radius) return true;
    return false;
  }

  // [gangnam-enter] 이미 있는 섬(정자·탄천 본선·강남역)과 경부 띠는 남산·한강 땅이 아니다.
  //   한강 2구간 DEM 사각형이 강남역 섬을 통째로 품고 있어서, 강남역 도착이 한강 전체 메시를 기다리며
  //   로딩 화면이 끝나지 않았다. 섬 위 도착은 메시를 바로 짓기 시작만 하고 기다리지 않는다(한강 땅 위 도착은 그대로 기다림).
  const onIsland = makeForeignFn(index.meta?.islands || [index.meta.bounds], index.meta?.corridors || []);
  const settleLandmarks = () => {
    if (namsan?.root) applyTextureBudget(namsan.root);
    if (hangang?.root) applyTextureBudget(hangang.root);
    if (myeongdong?.root) applyTextureBudget(myeongdong.root); // [myeongdong]
    if (seongsu?.root) applyTextureBudget(seongsu.root); // [seongsu]
    if (incheon?.root) applyTextureBudget(incheon.root); // [incheon]
  };

  async function ensureLandmarks(x, z, opts = {}) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const urgent = !!opts.urgent;
    const radius = urgent ? LANDMARK_NEAR_M : lmPrefetch().radius; // [seongsu-mobile] 폰은 2.6 km
    const wait = !urgent || !onIsland(x, z); // 섬 위 급한 도착은 기다리지 않는다
    const jobs = [];
    const hurry = urgent && wait; // 기다리지 않는 섬 위 도착은 평소 조각(8ms)으로 뒤에서 짓는다
    if (namsanPending && landmarkNeeded(namsan, x, z, opts.lookX, opts.lookZ, radius)) jobs.push(buildNamsan(hurry));
    if (hangangPending && landmarkNeeded(hangang, x, z, opts.lookX, opts.lookZ, radius)) jobs.push(buildHangang(hurry));
    if (myeongdongPending && landmarkNeeded(myeongdong, x, z, opts.lookX, opts.lookZ, radius)) jobs.push(buildMyeongdong(hurry)); // [myeongdong]
    if (seongsuPending && landmarkNeeded(seongsu, x, z, opts.lookX, opts.lookZ, radius)) jobs.push(buildSeongsu(hurry)); // [seongsu]
    if (incheonPending && landmarkNeeded(incheon, x, z, opts.lookX, opts.lookZ, radius)) jobs.push(buildIncheon(hurry)); // [incheon]
    if (!jobs.length) return;
    if (!wait) {
      Promise.all(jobs).then(settleLandmarks, (e) => console.warn('[landmark] background build', e));
      return;
    }
    await Promise.all(jobs);
    settleLandmarks();
  }

  function needsLandmark(x, z) {
    if (onIsland(x, z)) return false; // [gangnam-enter] 섬 위 순간이동은 남산·한강 메시를 기다리지 않는다
    return landmarkNeeded(namsan, x, z) || landmarkNeeded(hangang, x, z) || landmarkNeeded(myeongdong, x, z) || landmarkNeeded(seongsu, x, z) || landmarkNeeded(incheon, x, z);
  }

  if (corridorData.namsan) {
    namsan = wrapLandmark(makeNamsanMeta(corridorData.namsan));
    if (lazyLandmarks || corridorData.namsan.deferred) namsanPending = true;
    else {
      await loadNamsanData();
      const nsMod = await import('./landmarks/namsan.js');
      namsan._bind(nsMod.createNamsan(namsanOpts()));
    }
  }
  // [myeongdong] 남산이 켜져 있을 때만 (남산 지형·케이블카와 이어진다). ?myeongdong=0 이면 없음
  if (corridorData.namsan && myeongdongEnabled(params || (typeof location !== 'undefined' ? location.search : ''))) {
    myeongdong = wrapLandmark(makeMyeongdongMeta());
    myeongdongPending = true;
    if (!lazyLandmarks) await buildMyeongdong(true);
  }
  // [seongsu] 성수동 섬 (?seongsu=0 이면 없음). 스텁 = 경계·도착 자리, 메시·HQ 는 가까이 오면
  if (seongsuEnabled(params || (typeof location !== 'undefined' ? location.search : ''))) {
    seongsu = wrapLandmark({ bounds: { ...SEONGSU_BOUNDS }, boxes: [{ ...SEONGSU_BOUNDS }], spawn: { ...SEONGSU_SPAWN }, spawnY: () => SEONGSU_SPAWN.y, mini: { roads: [], buildings: [], parks: [], water: [], waterLines: [] }, liveMini: true, face: SEONGSU_SPAWN.face });
    seongsuPending = true;
    if (!lazyLandmarks) await buildSeongsu(true);
  }
  // [incheon] 인천공항 제1터미널 섬 (?incheon=0 이면 없음). 스텁 = 경계·도착 자리, 메시는 가까이 오면
  if (incheonEnabled(params || (typeof location !== 'undefined' ? location.search : ''))) {
    incheon = wrapLandmark({ bounds: { ...INCHEON_BOUNDS }, boxes: [{ ...INCHEON_BOUNDS }], spawn: { ...INCHEON_SPAWN }, spawnY: () => INCHEON_SPAWN.y, mini: { roads: [], buildings: [], parks: [], water: [], waterLines: [] }, face: INCHEON_SPAWN.face });
    incheonPending = true;
    if (!lazyLandmarks) await buildIncheon(true);
  }
  if (corridorData.hangang) {
    hangang = wrapLandmark(makeHangangMeta(corridorData.hangang));
    if (lazyLandmarks || corridorData.hangang.deferred || !corridorData.hangang.dem) hangangPending = true;
    else {
      await loadHangangData();
      const hgMod = await import('./landmarks/hangang.js');
      hangang._bind(hgMod.createHangang(hangangOpts()));
      applyHangangClip(hangang);
    }
  }

  const tower = index.landmarks.find((l) => l.id === 'lotte-world-tower');
  let lotte = null;
  if (tower) {
    const at = tower.fit || tower.pos;
    const label = overlay.add({ cls: 'label landmark', text: '🏙️ 롯데월드타워 Lotte World Tower · 555m', getPos: () => new THREE.Vector3(at.x, 570, at.z), maxDist: 9000, minDist: 60 });
    // 그랜드 오픈 이벤트: 오픈 전엔 타워 대신 카운트다운 (?lotteopen=now|done|pending, lotteOpening.js)
    const item = landmarks.items.find(({ l }) => l.id === 'lotte-world-tower');
    if (item) lotte = createLotteEvent({ root, tower: item.g, at, rotY: item.g.rotation.y, height: item.g.userData.params?.height || 555, halfM: tower.fit?.halfM || 36, label });
  }

  // ---------- 이동 가능 범위: 라이브 bbox ∪ 코리더 경계 ----------
  const lb = world.bounds, cb = index.meta.bounds;
  const bounds = { x0: Math.min(lb.x0, cb.x0), x1: Math.max(lb.x1, cb.x1), z0: Math.min(lb.z0, cb.z0), z1: Math.max(lb.z1, cb.z1) };
// [gangnam] 섬: 본선 사각형은 위 bounds 그대로. 강남 박스만 더한다. 그 사이는 범위 밖.
  if (index.meta.islands?.length > 1) {
    const main = { x0: bounds.x0, x1: bounds.x1, z0: bounds.z0, z1: bounds.z1 };
    bounds.islands = [main, ...index.meta.islands.slice(1).map((b) => ({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }))];
  }
  // [gyeongbu-bus] 경부 본선 띠 — 본선·강남 섬 사이로 판교IC에서 강남대로까지 달린다.
  if (index.meta.corridors?.length) bounds.corridors = index.meta.corridors;
  if (corridorData.pangyoExpress) {
    const raw = expressHeightFn(corridorData.pangyoExpress);
    const expPts = corridorData.gangnamExpress?.pts;
    setExpressHeightExtra(expPts?.length ? buildExpressHeightProfile(expPts, raw) : (x, z) => {
      const e = raw(x, z);
      return e == null ? null : e + 0.1;
    });
  }
  if (terrain?.addGroundExtra && corridorData.gangnamExpress?.pts) {
    const expPts = corridorData.gangnamExpress.pts;
    // [station-loop] 경부 본선 bbox(+200 m) 밖은 선분 전체 거리 계산을 건너뛴다(포장 반경 << 200 m, 결과 동일).
    let ex0 = Infinity, ex1 = -Infinity, ez0 = Infinity, ez1 = -Infinity;
    for (const p of expPts) { ex0 = Math.min(ex0, p[0]); ex1 = Math.max(ex1, p[0]); ez0 = Math.min(ez0, p[1]); ez1 = Math.max(ez1, p[1]); }
    ex0 -= 200; ex1 += 200; ez0 -= 200; ez1 += 200;
    terrain.addGroundExtra((x, z) => (x < ex0 || x > ex1 || z < ez0 || z > ez1 ? null : expressRoadHeight(x, z, expPts)));
  }
  if (coverPts.length) {
    const chunks = corridorData.pangyoExpress
      ? pangyoVisibleChunks(corridorData.pangyoExpress, pangyoCoverFn, coverPts)
      : [];
    setExpressSurface({ deckPts: coverPts, rampChunks: chunks });
  }
  if (terrain?.addGroundSurface) {
    terrain.addGroundSurface((x, z, refY) => expressSurfaceHeight(x, z, refY));
  }
  // [gyeongbu-bus] 본선 공백에는 상세 타일이 없다. 경부 본선·청계산로를 가상 타일로 미니맵에 올린다.
  const gbMini = (corridorData.gangnamExpress?.pts || corridorData.cheonggyeStreets)
    ? binGyeongbuMiniTiles({
      pts: corridorData.gangnamExpress?.pts,
      streets: corridorData.cheonggyeStreets,
      buildings: corridorData.cheonggyeBuildings,
      tileSize: TS,
    })
    : [];
  const gbKey = (t) => `${t.x0},${t.z0}`;
  const gbMaps = new Map();
  const gbMapOf = (t) => {
    let m = gbMaps.get(t.key);
    if (!m) {
      const bx = { x0: t.x0, z0: t.z0, x1: t.x0 + TS, z1: t.z0 + TS };
      m = drawBaseMap({ meta: { bboxLocal: bx }, parks: t.data.parks, water: t.data.water, waterLines: t.data.waterLines, roads: t.data.roads, buildings: t.data.buildings }, { features: {} });
      gbMaps.set(t.key, m);
    }
    return m;
  };
  // [namsan] 남산은 본선에서 떨어진 섬. 사각형을 넓히면 분당~남산 사이 공백이 걸을 수 있게 되므로 섬으로 넣는다.
  if (namsan?.bounds) {
    const nb = { x0: namsan.bounds.x0, x1: namsan.bounds.x1, z0: namsan.bounds.z0, z1: namsan.bounds.z1 };
    bounds.x0 = Math.min(bounds.x0, nb.x0);
    bounds.x1 = Math.max(bounds.x1, nb.x1);
    bounds.z0 = Math.min(bounds.z0, nb.z0);
    bounds.z1 = Math.max(bounds.z1, nb.z1);
    if (bounds.islands?.length) bounds.islands.push(nb);
  }
  if (myeongdong?.bounds) { // [myeongdong] 남산 섬 북쪽 변(z=-21300)에 맞닿은 섬 → 명동역에서 남산오르미까지 걸어서 이어진다
    for (const b of myeongdong.boxes?.length ? myeongdong.boxes : [myeongdong.bounds]) { // [ndm-walk] 명동 + 남대문시장 섬
      const mb = { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 };
      bounds.x0 = Math.min(bounds.x0, mb.x0);
      bounds.x1 = Math.max(bounds.x1, mb.x1);
      bounds.z0 = Math.min(bounds.z0, mb.z0);
      bounds.z1 = Math.max(bounds.z1, mb.z1);
      if (bounds.islands?.length) bounds.islands.push(mb);
    }
  }
  if (seongsu?.bounds) { // [seongsu] 성수역 ~ 하우스 노웨어 섬 (지하철 2호선·순간이동으로만 온다)
    const sb = { ...seongsu.bounds };
    bounds.x0 = Math.min(bounds.x0, sb.x0); bounds.x1 = Math.max(bounds.x1, sb.x1);
    bounds.z0 = Math.min(bounds.z0, sb.z0); bounds.z1 = Math.max(bounds.z1, sb.z1);
    if (bounds.islands?.length) bounds.islands.push(sb);
    if (bounds.islands?.length && hangang?.bounds) bounds.islands.push({ ...SEONGSU_LINK }); // [v4b] 성수 ↔ 북단 강변·다리 (걸어서 이어짐)
  }
  if (hangang?.bounds) {
    // [hangang-isolation] 1구간·2구간 사각형을 따로 섬으로 넣는다 (합친 사각형은 강남역~반포 사이 빈 땅까지 덮었다).
    for (const b of hangang.boxes || [hangang.bounds]) {
      const hb = { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 };
      bounds.x0 = Math.min(bounds.x0, hb.x0);
      bounds.x1 = Math.max(bounds.x1, hb.x1);
      bounds.z0 = Math.min(bounds.z0, hb.z0);
      bounds.z1 = Math.max(bounds.z1, hb.z1);
      if (bounds.islands?.length) bounds.islands.push(hb);
    }
  }
  if (incheon?.bounds) { // [incheon] 인천공항 섬 (공항버스·순간이동으로만 온다). 다른 섬을 다 넣은 뒤에 붙인다
    const ib = { ...incheon.bounds };
    // 섬 목록이 없던 월드라면 지금까지의 경계 사각형(= 예전 걸을 수 있는 범위)을 첫 섬으로 두고 공항 섬을 더한다
    if (!bounds.islands?.length) bounds.islands = [{ x0: bounds.x0, x1: bounds.x1, z0: bounds.z0, z1: bounds.z1 }];
    bounds.islands.push(ib);
  }

  const inLive = (x, z) => x >= live.x0 && x <= live.x1 && z >= live.z0 && z <= live.z1;

  const stats = { builtDetail: 0, builtLod: 0, chRoads: ch.length, signals: crossings.signals, chTrees: 0 };
  let chTreesDone = false;
  let life = null, pangyoNpc = null, migeumPeds = null, migeumNpc = null;
  // [namsan-npc] 남산 메시가 생긴 뒤 attachNamsanNpc() 에서 붙인다(?clife=0 · ?ccars=0 이어도 ?nnpc 로만 끔)
  if (!lazyLandmarks) attachNamsanNpc();
  let rx = null, rz = null; // [perf-memory] 지난 프레임 위치(진행 방향 추정)
  const api = {
    root, bounds, stations, tiles, stats, crossings, landmarks, inLive,
    bp24, // [bp24] null 이면 꺼짐
    schoolZone, // [schoolzone] null 이면 꺼짐(?schoolzone=0)
    pangyo: pangyoLm, // [pangyo] null 이면 꺼짐(?pangyo=0)
    migeum: migeumLm, // [migeum] null 이면 꺼짐(?migeum=0)
    gangnam: gangnamLm, // [gangnam] null 이면 꺼짐(?gangnam=0) 또는 지하철이 출입구를 그리는 중
    get pangyoExpress() { return pangyoEx; }, // [pangyo-express] null 이면 꺼짐(?pangyoexpress=0 · ?pangyo=0) · [perf-memory] 지연 로드면 멀 때 null
    get cityhall() { return cityhall; }, // [cityhall]
    get namsan() { return namsan; }, // [namsan]
    get hangang() { return hangang; }, // [hangang]
    get myeongdong() { return myeongdong; }, // [myeongdong]
    get seongsu() { return seongsu; }, // [seongsu]
    get incheon() { return incheon; }, // [incheon]
    ensureNear: (x, z, opts) => ensureLandmarks(x, z, opts), // [namsan] [hangang] 텔레포트·?at= 전에 메시 생성
    needsLandmark: (x, z) => needsLandmark(x, z),
    regions, // [perf-memory] 지역 지연 로드 레지스트리(null 이면 꺼짐). 미금 등은 regions.register({...}) 로 붙는다 — docs/perf-memory.md
    liveBox: live, // [ride]
    get lotte() { return lotte; },
    isBlocked: corridorBlocked, onRoad: corridorOnRoad, roofAt,
    afterTerrain() { addOuterGround(); },
    // 버스·차량·보행 NPC (수내 → 롯데). game.js 가 버스 프록시가 정해진 뒤 한 번 부른다. ?clife=0 이면 끔
    attachLife({ proxy, mode, liveDrive = null, liveCrossings = null } = {}) { // [ride] liveDrive: 정자 차도(읽기 전용, 정자 택시 호출용)
      const pgLink = !!corridorData.pangyo && pangyoLinkEnabled(); // [pangyo-link] 판교역: 택시/보행 NPC 역 목록 + 버스 8110(정자역→판교역, 정자 쪽과 같이 ?bus=sim 일 때만) (?pangyolink=0 끔)
      if (life || params?.get('clife') === '0') return life;
      // [pangyo-npc] 판교 IT 직장인 NPC: 코리더 보행 NPC crowd 를 같이 쓴다. ?pangyonpc=0 / ?pangyo=0 이면 없음
      // [migeum-npc] 미금역 출입구·보도 보행 NPC: 같은 crowd(draw call 0 추가). ?migeumnpc=0 / ?migeum=0 이면 없음
      const mgLoader = corridorData.migeum && migeumNpcEnabled() ? migeumNpcLoader({ mg: corridorData.migeum, baseUrl, ext: migeumCorridorRoadsOn(params) }) : null;
      migeumPeds = mgLoader ? createMigeumPeds({ mg: corridorData.migeum, loader: mgLoader, terrain, isFree: api.isFree, freeSpot: api.freeSpot, tileReady: (k) => tiles.get(k)?.dState === 3 }) : null;
      const mkPgNpc = () => corridorData.pangyo && pangyoNpcEnabled() ? createPangyoNpc({ pg: corridorData.pangyo, baseUrl, overlay, terrain, isFree: api.isFree, freeSpot: api.freeSpot, tileReady: (k) => tiles.get(k)?.dState === 3 }) : null;
      // [perf-memory] 판교 NPC 풀(아바타 96명·라벨·pangyo-npc.json)은 판교 상자 근처일 때만 만들고 멀어지면 버린다
      if (regions && corridorData.pangyo && pangyoNpcEnabled()) {
        pangyoNpc = lazyExtraCrowd(mkPgNpc);
        const boxes = corridorData.pangyo.meta?.boxes || (corridorData.pangyo.meta?.box ? [corridorData.pangyo.meta.box] : null);
        if (boxes) regions.register({ id: 'pangyo-npc', boxes, near: 350, far: 800, onEnter: () => { pangyoNpc.load(); }, onLeave: () => pangyoNpc.unload() });
        else pangyoNpc.load();
      } else pangyoNpc = mkPgNpc();
      life = createCorridorLife({ root, baseUrl, crossings, terrain, terrainT: corridorData.terrainT, world, overlay, stations: pgLink ? index.stations.concat(corridorData.pangyo.stations || []) : index.stations, pangyoLink: pgLink && mode === 'sim', migeumBus: !!corridorData.migeum && migeumBusEnabled() && mode === 'sim', express: corridorData.pangyoExpress, liveBox: live, params, proxy, mode, liveDrive, liveCrossings, renderer, hints: (x, z, r) => gatherLifeHints(loaded, x, z, r), extraCrowd: combineCrowds([pangyoNpc, migeumPeds]), migeumTaxi: corridorData.migeumTaxiBike?.taxi || null }); // [migeum-taxibike] null 이면 예전과 같음
      // [migeum-npc] 미금 차량(jz-traffic 시뮬 · 미금 차도 그래프). 박스 근처에 처음 올 때 만든다
      if (mgLoader) migeumNpc = mountMigeumNpc(root, { mg: corridorData.migeum, loader: mgLoader, params, world, transit: { crossings: crossings.crossings, pedLight: crossings.pedLight, source: { vehicles: () => life?.buses?.near || [] } }, getLife: () => life });
      return life;
    },
    get life() { return life; },
    get pangyoNpc() { return pangyoNpc; }, // [pangyo-npc]
    get migeumPeds() { return migeumPeds; }, get migeumNpc() { return migeumNpc; }, // [migeum-npc]
    get namsanNpc() { return namsanNpc; }, // [namsan-npc]
    update(dt, x, z, mode = 'follow') {
      if (namsanPending || hangangPending || myeongdongPending || seongsuPending) {
        let lx, lz;
        if (rx != null) {
          const vx = x - rx, vz = z - rz, spd = Math.hypot(vx, vz);
          if (spd > 0.4) { const L = lmPrefetch().look; lx = x + (vx / spd) * L; lz = z + (vz / spd) * L; } // [seongsu-mobile] 폰 0.6 km
        }
        void ensureLandmarks(x, z, { lookX: lx, lookZ: lz });
      }
      if (!chTreesDone) { chTreesDone = true; stats.chTrees = chTrees(); }
      acc += dt;
      if (acc > 0.25 || mode !== lastMode) { acc = 0; lastMode = mode; stream(x, z, mode); }
      buildQueued();
      updateSigns();
      crossings.update(dt);
      landmarks.update(dt);
      cityhall?.update(dt); // [cityhall] 음악분수 애니메이션
      namsan?.update(dt); // [namsan]
      hangang?.update?.(dt); // [hangang]
      myeongdong?.update?.(dt); // [myeongdong]
      seongsu?.update?.(dt); // [seongsu]
      lotte?.update(dt);
      bp24?.update(dt, x, z); // [bp24] 가까운 매장만 실내를 만든다
      updateNight(dt); // [corridor] 저녁 건물 불빛 페이드
      life?.update(dt, x, z);
      gnTransit?.update(dt, x, z); // [gangnam-bus]
      migeumNpc?.update(dt, x, z); // [migeum-npc]
      if (regions) { // [perf-memory] 진행 방향(초당 이동량)도 같이 넘겨 '향하는' 지역을 미리 로드
        const vx = rx == null || !dt ? 0 : (x - rx) / dt, vz = rz == null || !dt ? 0 : (z - rz) / dt; rx = x; rz = z;
        const fast = Math.hypot(vx, vz) > 400; // 텔레포트 한 프레임은 속도로 치지 않음
        regions.update(x, z, fast ? 0 : vx, fast ? 0 : vz, dt, fast);
      }
      (namsanNpc?.real || (namsanNpc && !namsanNpc.lazy ? namsanNpc : null))?.update?.(dt, x, z); // [namsan-npc]
      homeLabelTick(x, z); // [pangyo-link]
    },
    setHomeStationLabel(item) { homeLabel = item; }, // [pangyo-link] game.js 가 정자역 라벨을 넘긴다
    // 위치 주변 상세 타일을 즉시 로드·빌드 (텔레포트/스크린샷용)
    async preload(x, z, r = Q.detail) {
      regions?.update(x, z, 0, 0, 0, true); // [perf-memory] 텔레포트 도착지 지역을 바로 로드
      await ensureLandmarks(x, z, { urgent: true }); // [namsan] [hangang] 도착 전 메시
      const list = [...tiles.values()].filter((t) => rectDist(x, z, t.x0, t.z0, TS) < r);
      // 프레임 스트리머(아직 플레이어는 출발지)가 로딩 중인 먼 타일을 언로드하면 응답이 버려지므로, 빌드될 때까지 몇 번 다시 요청
      for (let i = 0; i < 4; i++) {
        await Promise.all(list.map(requestDetail));
        stream(x, z, 'follow');
        while (buildQueue.length) buildOne();
        if (list.every((t) => t.dState === 3)) break;
      }
      updateSigns();
    },
    // 차도·건물 밖(인도) 가장 가까운 지점 — 텔레포트 도착 위치
    // 인도(차도·건물 밖)인지
    isFree: (x, z) => !(onRoadAll(x, z) || liveBlocked(x, z, 1.2) || corridorBlocked(x, z, 1.2)),
    freeSpot(x0, z0) {
      const bad = (x, z) => onRoadAll(x, z) || liveBlocked(x, z, 1.2) || corridorBlocked(x, z, 1.2);
      if (!bad(x0, z0)) return { x: x0, z: z0 };
      for (let r = 1; r < 120; r += 1) for (let k = 0, n = Math.ceil(r * 1.5); k < n; k++) {
        const a = (k / n) * Math.PI * 2, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
        if (!bad(x, z)) return { x, z };
      }
      return { x: x0, z: z0 };
    },
    // 실내(범창고 등)에 들어갈 때 바깥 타일을 내려 메모리 확보. 나오면 stream 이 다시 올린다.
    unloadAll() {
      buildQueue.length = 0;
      for (const t of tiles.values()) { unloadDetail(t); unloadLod(t); }
    },
    counts() {
      let d = 0, l = 0; for (const t of tiles.values()) { if (t.dState === 3) d++; if (t.lState === 3 && t.lod.group.visible) l++; }
      return { detail: d, lod: l, queue: buildQueue.length };
    },
    detailTiles,
    mapTiles: () => {
      const maps = loaded.map((t) => t.detail.map).filter(Boolean);
      const have = new Set(loaded.map((t) => gbKey(t)));
      for (const t of gbMini) if (!have.has(gbKey(t))) maps.push(gbMapOf(t));
      return maps;
    },
    miniTiles: () => {
      const out = [];
      const have = new Set();
      for (const t of loaded) {
        if (!t.detail?.mini) continue;
        out.push({ key: t.key, x0: t.x0, z0: t.z0, size: TS, data: t.detail.mini });
        have.add(gbKey(t));
      }
      for (const t of gbMini) if (!have.has(gbKey(t))) out.push({ key: t.key, x0: t.x0, z0: t.z0, size: TS, data: t.data });
      return out;
    }, // [hud-v3-minimap] [gyeongbu-bus]
  };
  return api;
}
