import * as THREE from 'three';
import { buildWorld, buildWorldAsync } from './world.js';
import { prepareShops } from './world/groundFloorShops.js'; // [shops]
import { prepareBuildingColours } from './world/buildingColours.js'; // [colours]
import { createAvatar, animateAvatar, animateRide, clearRidePose } from './entities/avatar.js';
import { KakaoBikes } from './entities/bike.js';
import { openLobby, getEnterScreen } from './lobby.js';
import { isStarbaseLive } from './worldGateFlags.js';
let _openWorldGate = null;
async function openWorldGate(opts) {
  if (!_openWorldGate) _openWorldGate = import('./worldGate.js').then((m) => m.openWorldGate);
  return (await _openWorldGate)(opts);
}
import { getCurrentRegion, getRegion, navigateToRegion, isFlightBetween } from './regions/index.js';
import { isEn, tr, toggleLang, onLangChange } from './i18n.js';
import { sanitizeLook, readSavedPassport, isPassportActive, setPassportActive } from './look.js';
import { NPCs, getNpcCapForRegion } from './entities/npcs.js';
import { createAtmosphere } from './weather.js';
import { Overlay, Bubble } from './overlay.js';
import { mountTitles, titlesEnabled } from './titles/index.js'; // [weekly-titles]
import { EMOTE_LIST, EMOTE_BY_ID, EMOTE_BY_CODE, EmoteFX } from './emotes.js';
import { Input } from './input.js';
import { createPresence } from './net/presence.js';
import { RemotePlayers } from './net/remotePlayers.js';
import { CHAT_RADIUS } from './net/protocol.js';
import { buildTransit, makeCrossingGuard, mergeSimExtra } from './transit/transit.js';
import { pangyoLinkEnabled, PANGYO_LINK_FILE } from './corridor/pangyo.js'; // [pangyo-link]
import { shouldSkipLandmarkPaint, markSlowGpu, makeSlicer, landmarkLazyEnabled, makeBuildYield, landmarkBuildGate } from './corridor/landmarks/lazyLandmarks.js';
import { bootFastEnabled, bootNeedsLandmarkData, markBoot } from './bootFast.js';
import { migeumBusEnabled, mergeMigeumBus, MIGEUM_BUS_FILE } from './corridor/migeumBus.js'; // [migeum-bus]
import { clampWorld } from './corridor/islands.js'; // [gangnam]
import { setNearScope, collectPlaces, placeCaption, sameIsland } from './corridor/nearScope.js'; // [gangnam-night]
import { gangnamNightEnabled, createGangnamNight } from './gangnam/night.js'; // [gangnam-night]
import { gangnamNpcEnabled } from './gangnam/npc/flags.js'; // [gangnam-npc]
import { mountGangnamNpc } from './gangnam/npc/mount.js'; // [gangnam-npc]
import { shortenBoom, boomPoint } from './gangnam/camClear.js'; // [gangnam-night]
import { createGangnamBillboards } from './gangnam/billboards/create.js'; // [gangnam-ads]
import { gangnamAdsEnabled } from './gangnam/billboards/manifest.js'; // [gangnam-ads]
import { gangnamNightlifeEnabled, createGangnamNightlife } from './gangnam/nightlife.js'; // [gangnam-nightlife]
import { gangnamStreetEnabled, createGangnamStreet } from './gangnam/streetDetail.js'; // [gangnam-street]
import { gangnamBrtEnabled, createGangnamBrt } from './gangnam/brtBuses.js'; // [gangnam-brt]
import { gangnamEnabled } from './corridor/gangnam.js'; // [gangnam] 브이월드 높이 출처 문구
import { BUS_CREDIT, gangnamBusEnabled } from './corridor/gangnamBus.js'; // [gangnam-bus]
import { liveBusEnabled, createLiveBusFeed } from './gangnam/liveBus.js'; // [livebus]
import { GYEONGGI_BUS_CREDIT } from './corridor/gyeongbuExpress.js'; // [gyeongbu-bus]
import { mountPhone } from './phone.js';
import { mountHandset } from './handset.js';
import { mountCamera } from './camera/index.js'; // [camera] 폰 카메라·사진 앱 (?camera=0 이면 끔, 본체는 처음 열 때 지연 로드)
import { mountBoard } from './board.js';
import { createNoticePopup } from './noticePopup.js'; // [notice-popup]
import { createSms } from './sms.js';
import { accountsOn } from './account/flags.js'; // [accounts]
import { takeResumePlace, takeContinue } from './ui-v2/resume.js'; // [econ-mobile] 모바일 '계속하기'·'이어서 입장' = 그만둔 자리 (#42 역을 직접 고르면 넘기지 않음)
import { trackEvent } from './analytics.js';
import { mountPlaceGuides, placeGuidesEnabled } from './guides/index.js'; // [place-guide]
import { createTerrain } from './world/terrain.js'; // [terrain]
import { Taxis } from './entities/taxis.js'; // [taxi]
import { mountJzTraffic, deliveryStops } from './entities/jzTraffic.js'; // [jz-traffic]
import { parseTrafficFix } from './trafficFix.js'; // [traffic-fix]
import { gameHour } from './weather.js'; // [jz-traffic]
import { watchEvening as watchEveningJz, withEveningScope, dropEveningWatchers } from './evening.js'; // [jz-traffic] [depot-perf]
import { Police } from './entities/police.js';
import { addRiversideFolk } from './entities/riversideFolk.js';
import { addStationPlaza } from './world/stationPlaza.js';
import { mountBungeoStall } from './world/bungeoStall.js'; // [bungeo] 우체통 앞 붕어빵 포장마차 (11~3월, ?bungeo=0|1)
import { mountDonationBillboards } from './world/donationBillboard.js';
import { mountUmbrellaSystem } from './entities/umbrellaVendor.js';
import { addDogPark } from './world/dogPark.js';
import { mountPerfMem } from './perf/index.js'; // [perf-memory]
import { mountStationCafe, updateStarbucksDoor } from './world/starbucksGlass.js';
import { addTrashBins } from './world/trashBins.js';
import { addStrayCats } from './world/strayCats.js';
import { createRoadsterShow } from './events/roadsterShow.js';
import { createTowerAddon } from './entities/towerAddon.js';
import { createLaunchShow } from './events/launchShow.js';
import { createTrucks } from './entities/trucks.js';
import { createAdminBike } from './entities/adminCruiser/adminBike.js'; // [bike]
import { createRoadBike, ROADBIKE_GIFT_ID, ROADBIKE_WHITE_GIFT_ID, ROADBIKE_WHITE_VEH_ID } from './entities/roadBike/roadBike.js'; // [roadbike]
import { createSuperbike, SUPERBIKE_GIFT } from './entities/superbike/superbike.js'; // [superbike]
import { prewarmRoadBikeDecals, roadBikeDecalStats } from './entities/roadBike/roadBikeModel.js'; // [memory]
import { mountMemHud } from './memHud.js'; // [memory] ?mem=1
import { busTextureStats } from './transit/busModel.js'; // [memory]
import { GIFT_ITEMS, giftItem, giftUnit } from './gifts/catalog.js';
import { holdingQty, onHoldings, replaceHoldings, setHoldingQty } from './gifts/holdings.js';
import { mountInventory } from './inventory.js'; // [inventory]
import { loadCorridorData, createCorridor, corridorTerrainData } from './corridor/index.js'; // [corridor]
import { mountTravel } from './corridor/travel.js'; // [corridor]
import { createDepartureHost, airportFlight, pendingAirportFlight } from './corridor/landmarks/incheonPass.js'; // [incheon-dep]
import { broEnabled, BRO_BOUNDS, createBroZone } from './bro/broZone.js'; // [bro]
import { createBroFlow } from './bro/broFlow.js'; // [bro]
import { createBroRoad } from './bro/broRoad.js'; // [bro-road]
import { createBroDrive, broDriveEnabled } from './bro/broVehicles.js'; // [bro-drive]
import { createBroFsd, broFsdEnabled } from './bro/broFsd.js'; // [bro-fsd]
let broFlow = null; let broZone = null; let broRecover = null; let broBlockedInstalled = false; let broLeft = false;
import { mountPerfHud } from './corridor/perfHud.js'; // [corridor]
import { mountAttribution } from './attribution.js'; // [attrib]
import { mountBgm } from './bgm/index.js'; // [bgm] ?bgm=0 이면 끔
import { createPlaygrounds } from './world/playgrounds.js'; // [playgrounds]
import { corridorStationLabel } from './corridor/globeCorridor.js'; // [corridor]
import { createStreetlights } from './world/streetlights.js'; // [streetlights]
import { createPangyoStreetlights, pangyoLampsEnabled, PANGYO_LAMPS_FILE } from './corridor/pangyoStreetlights.js'; // [pangyo-streetlights]
import { createMigeumStreetlights, migeumLampsEnabled, MIGEUM_LAMPS_FILE } from './corridor/migeumStreetlights.js'; // [migeum-lamps]
import { mountRide } from './ride/index.js'; // [ride] 코리더 버스·택시 탑승
import { mountAirportBus } from './ride/airportBus.js'; // [incheon-bus] 공항버스 5400 · 정자역 정류소 (?incheonbus=0 끔)
import { mountGyeongbuSoon } from './world/gyeongbuSoon.js'; // [gyeongbu] 경부고속도로 서울 방면 '준비 중' 안내 (?gyeongbu=0 끔)
import { mountSeoulToll } from './world/seoulToll.js'; // [gyeongbu-bus] 서울요금소
import { mountCheonggyeTerrain } from './corridor/cheonggyeTerrain.js'; // [gyeongbu-bus] 청계산 지형
import { createServerClock } from './subway/clock.js'; // [subway-sync] 서버 시계 (같은 열차 = 같은 순간)
import { isMobileMode } from './mobile/flag.js'; // [mobile]
import { mobileProfile, mobileProfileEnabled } from './mobile/profile.js'; // [mobile-profile] ?mprof=0 이면 예전 품질
import { applyTextureBudget, dropCpuSourcesAfterUpload } from './render/textureBudget.js'; // [mobile-profile] 긴 변 1024 캡 + 업로드 후 CPU 화상 폐기
import { propShadowsEnabled, silenceSmallPropShadows } from './perf/propShadows.js'; // 작은 소품 그림자 패스 생략
import { mountSubway, zoneLabel as subwayZoneLabel } from './subway/index.js'; // [subway] 정자역·코리더 역 출입구(실제 OSM 출구) + 지하 대합실. ?subway=0 이면 끔
import { arriveFixEnabled, pickFirstEnabled, entrySpawn, withArriveCap } from './corridor/arrive.js'; // [arrivefix] #43 (?arrivefix=0) · [pickfirst] #42 (?pickfirst=0)
import { mountBump24Game } from './bump24game/index.js'; // [bump24game] BUMP24 30초 장보기 (시청점 ?bp24=1&bp24game=1, 정자점은 기본 주소)
import { arcadeAtSpot, ARCADE_AT } from './arcade/flag.js'; // [arcade] 위치만 (게임 본체는 지연 로드)
import { prepareJeongjaBp24, mountBasemapBp24, bp24DoorInfo } from './corridor/bp24.js'; // [bump24-jeongja]
import { mountBp24Nav } from './corridor/bp24Nav.js'; // [bp24nav]
import { BUMP24_JEONGJA_AT, bump24AtSpot } from './corridor/bp24Locations.js';
import { mountUnderpass } from './world/underpass.js'; // [depot-underpass] 정자동 토끼굴(경부고속도로 밑 보행 지하통로)
import { mountBiseok } from './biseok/index.js'; // [biseok] 비석치기 가게 정자 광장 (?biseok=0 끔, 게임·Rapier 는 근처에서 지연 로드)
import { mountDepot, DEPOT_AT, DEPOT_SPAWN } from './depot/index.js'; // [depot] 범창고 정자점 (?depot=0 끔, ?at=depot 입구 앞)
import { evictGpu } from './evictGpu.js'; // [memory] 매장 입장 때 바깥 월드 GPU 를 잠시 내림
import { clearGroup, usedOutside } from './hibernate.js'; // [memory] 폰: 바깥 월드 CPU(정점·캔버스)도 내림
import { clearWorldVisualCaches } from './world.js';
import { isUiV2, uiV2Wanted } from './ui-v2/flag.js'; // [ui-v2] 게임 UI v2 (기본 켜짐 · ?ui=v1 끔)
import { controlsCardWanted } from './controlsCard/flag.js'; // [controls-card] 가운데 조작 안내 (기본 켜짐 · ?controlscard=0 이면 예전 접기)

const params = new URLSearchParams(location.search);
const mobileMode = isMobileMode(); // [mobile] 모바일 모드(핸드폰·?mobile=1): 가벼운 렌더 + 모바일 HUD
const region = getCurrentRegion();
const shot = params.has('shot');
const uiV2 = !shot && isUiV2() ? await import('./ui-v2/index.js') : null; // [ui-v2] 시작화면 → 월드 → 역 → 입장 → 로딩 → HUD
// 의도치 않은 새로고침(모바일 메모리 부족으로 탭이 죽을 때)이면 시작/로그인 화면으로 튕기지 않고 입장 카드로 이어간다.
// 지구본·나가기로 직접 나갈 때는 playAlive(false) 로 지운다.
const PLAY_ALIVE = 'bw.play.alive';
function playAlive(on) { try { if (on) sessionStorage.setItem(PLAY_ALIVE, '1'); else sessionStorage.removeItem(PLAY_ALIVE); } catch { /* 저장소 막힘 */ } }
function wasPlayAlive() { try { return sessionStorage.getItem(PLAY_ALIVE) === '1'; } catch { return false; } }
const crashResume = wasPlayAlive();
const autoEnter = params.get('enter') === '1' || crashResume;
const passportEnter = params.get('passport') === '1';
const fromRegionId = params.get('from');
const fromRegion = fromRegionId && fromRegionId !== region.id ? getRegion(fromRegionId) : null;
// [corridor] 지구본에서 코리더 역을 고르면 입장(로비/여권) 직후 그 역으로 이동. 다른 동네에서 오면 ?at= 로 넘어온다
const atQuery = params.get('at');
const bump24AtQuery = atQuery === BUMP24_JEONGJA_AT || (atQuery && atQuery.startsWith('bump24-'));
const arcadeAtQuery = atQuery === ARCADE_AT || atQuery === 'arcade-seohyeon' || (atQuery && atQuery.startsWith('arcade-'));
// bump24·arcade 전용 ?at= 은 코리더 역 이동이 아님 (없는 역 id 로 travel.go 가 돌지 않게)
let corridorAt = !shot && params.get('corridor') !== '0' && !bump24AtQuery && !arcadeAtQuery && atQuery !== DEPOT_AT ? atQuery : null;
let corridorArrive = null;
const arriveFix = arriveFixEnabled(); // [arrivefix]
const pickFirst = pickFirstEnabled(); // [pickfirst] #42 직접 고른 역 출구가 이어하기·서버 위치보다 우선
let arriving = false; // [arrivefix] 역 도착 전(숨김): 위치 저장·송신 멈춤
let arriveSeq = 0; // [arrivefix] 늦게 끝난 이전 도착이 새 도착을 풀지 않게
let arriveTravel = null; // [arrivefix] travel 은 아래에서 만들어진다(그 전에 부르면 TDZ) → 만들어진 뒤 여기에 넣는다
if (autoEnter || passportEnter || fromRegionId) {
  const cleanUrl = new URL(location.href);
  cleanUrl.searchParams.delete('enter');
  cleanUrl.searchParams.delete('passport');
  cleanUrl.searchParams.delete('from');
  history.replaceState(null, '', cleanUrl.toString());
}
// 일반 입장 로딩 문구 (처음 로그인해서 들어올 때와 같은 화면)
function getEnterLines(targetRegion) {
  if (isEn()) return targetRegion.enLobbyEnterLines || targetRegion.lobbyEnterLines;
  return targetRegion.lobbyEnterLines;
}
// [corridor] 지구본에서 역을 골랐으면 로비 제목·로딩 문구를 그 역 기준으로 (예: '서현역에 입장')
function entryRegion(r = region, at = corridorAt) {
  const st = at && r?.id === 'jeongja' ? corridorStationLabel(at) : null;
  if (!st) return r;
  const region = r;
  return {
    ...region,
    // 보딩패스 도착지: 지역(성남 정자동) 대신 고른 역 (양 언어 병기)
    airportName: `${st.ko} · ${st.short}`,
    enAirportName: `${st.ko} · ${st.short}`,
    lobbyTitle: `${st.ko}에 입장`,
    enLobbyTitle: `Enter ${st.en}, KR`,
    lobbyEnterLines: [`${st.ko} 출구로 걸어 나가는 중`, ...(region.lobbyEnterLines || []).slice(1)],
    enLobbyEnterLines: [`Walking out of ${st.en}…`, ...(region.enLobbyEnterLines || []).slice(1)],
    ...(region.flightLines ? { flightLines: [...region.flightLines.slice(0, -1), `🚇 ${st.ko} 도착 · 출구로 걸어 나가는 중…`] } : {}),
    ...(region.enFlightLines ? { enFlightLines: [...region.enFlightLines.slice(0, -1), `🚇 Arrived at ${st.en} · Walking out of the exit…`] } : {}),
  };
}
function getFlightLines(targetRegion) {
  if (isEn()) return targetRegion.enFlightLines || targetRegion.flightLines || targetRegion.enLobbyEnterLines;
  return targetRegion.flightLines || targetRegion.lobbyEnterLines;
}
// 지구본(노선도·리스트·게임 안 🌏)에서 직접 고른 입장이면 서버에 저장된 마지막 위치 대신 고른 곳(역 / 기본 스폰)으로.
// ?from= 은 다른 지역에서 지구본으로 고르고 넘어온 경우. ?at= 도 그 역을 고른 입장 (#42, ?pickfirst=0 이면 예전처럼 서버 위치가 우선).
// ?passport=1 / ?enter=1 만 있고 역을 고르지 않았으면 마지막 위치 이어하기.
let explicitPick = params.has('from') || (pickFirst && !!corridorAt);
let resumePlace = null; // [ui-v2] 그만둔 자리 {x,y,z,ry} — '계속하기'·'이어하기'(gateOpts.continue) 만 넣고 completeWorldJoin 이 한 번 쓴다
let continueEntry = false; // [pickfirst] 시작화면 '계속하기'·'이어하기'. 역을 직접 고른 입장과 구분
let arrivalFlightScreen = null;
if (fromRegion && !shot) {
  arrivalFlightScreen = getEnterScreen();
  // 나라가 바뀌었을 때만 비행기(보딩패스), 같은 나라면 일반 입장 로딩
  if (isFlightBetween(fromRegion, region)) {
    arrivalFlightScreen.show(getFlightLines(entryRegion()), {
      flight: pendingAirportFlight() && region.id === 'starbase' ? airportFlight(fromRegion, entryRegion()) : { from: fromRegion, to: entryRegion() }, // [corridor] 고른 역이 도착지
      minMs: 3400,
      startProgress: 0.22,
    });
  } else {
    arrivalFlightScreen.show(getEnterLines(entryRegion()));
  }
}
let startLobby = null;
let joinWithPassport = null;
let lobbyQueued = false;
let passportQueued = false;
const handleGateEnter = (chosenRegionId = region.id, gateOpts = undefined) => {
  const hasPassport = isPassportActive();
  corridorAt = gateOpts?.at || null; // [corridor]
  uiV2?.noteEnter(chosenRegionId || region.id, corridorAt); // [ui-v2] 마지막 역(이어하기) · 입장 카드 역 이름
  explicitPick = true;
  continueEntry = !!gateOpts?.continue; // [pickfirst] 역 선택(continue 없음)은 저장 자리를 쓰지 않음
  const keepPlace = !pickFirst || continueEntry;
  resumePlace = keepPlace && gateOpts?.place && (chosenRegionId || region.id) === region.id ? gateOpts.place : null; // [ui-v2] '계속하기'·'이어하기' = 그만둔 자리 (입장 때 지도 범위 확인)
  if (chosenRegionId && chosenRegionId !== region.id) {
    const targetRegion = getRegion(chosenRegionId);
    const screen = getEnterScreen();
    if (isFlightBetween(region, targetRegion)) {
      const dest = entryRegion(targetRegion, corridorAt); // [corridor] 고른 역이 있으면 그 역 이름
      screen.show(getFlightLines(dest), {
        flight: gateOpts?.airportDeparture ? airportFlight(region, dest) : { from: region, to: dest },
        minMs: 3400,
      });
    } else {
      screen.show(getEnterLines(targetRegion));
    }
    setTimeout(() => {
      navigateToRegion(chosenRegionId, {
        ...(hasPassport ? { passport: 1 } : { enter: 1 }),
        from: region.id,
        ...(corridorAt ? { at: corridorAt } : {}), // [corridor]
      });
    }, 850);
    return;
  }
  startDeferredBoot(hasPassport); // [globe-startup]
  if (hasPassport) {
    if (joinWithPassport) joinWithPassport();
    else passportQueued = true;
    return;
  }
  if (startLobby) startLobby();
  else lobbyQueued = true;
};
const isLocalEnv = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.hostname.endsWith('.local');
const lockedBeforeOpen = region.id === 'starbase' && !isStarbaseLive() && !isLocalEnv && !shot;
// [globe-startup] 첫 화면이 지구본이면 월드(건물·지형·코리더·NPC…) 빌드를 지구본을 떠날 때까지 미룬다.
//   빌드는 메인 스레드를 수 초 동안 통째로 막는 동기 작업이라, 지구본과 동시에 돌면 회전이 그동안 멈칫거린다.
//   데이터는 지금 내려받기만 하고(네트워크 스레드, 파싱 X), 입장을 누르면 로딩 화면을 띄운 뒤 빌드한다.
//   다른 지역을 고르면 페이지가 바뀌므로 이 동네 월드는 아예 빌드하지 않는다. ?enter=1 · ?passport=1 · ?from= · ?shot 은 기존처럼 바로 빌드.
let releaseBoot = null;
const bootGate = (!shot && (lockedBeforeOpen || !((passportEnter && readSavedPassport()) || autoEnter)))
  ? new Promise((resolve) => { releaseBoot = resolve; })
  : null;
const startDeferredBoot = (hasPassport) => {
  if (!releaseBoot) return;
  const go = releaseBoot;
  releaseBoot = null;
  if (!arrivalFlightScreen) {
    arrivalFlightScreen = getEnterScreen();
    arrivalFlightScreen.show(getEnterLines(entryRegion()), hasPassport ? null : { minMs: 400 });
  }
  // 로딩 화면이 한 번 그려진 다음에 무거운 빌드 시작
  requestAnimationFrame(() => setTimeout(go, 0));
};
const showUiV2Start = !shot && !!uiV2 && !lockedBeforeOpen && !(passportEnter && readSavedPassport()) && !autoEnter;
// [ui-v2] index.html 조기 로그인 껍데기: 시작화면을 안 타는 경로에서는 바로 치운다(타는 경로는 openStart 가 치움)
if (!showUiV2Start) import('./ui-v2/earlyStart.js').then((m) => m.dismissEarlyStart()).catch(() => {});
if (shot) document.body.classList.remove('in-gate');
else if (lockedBeforeOpen) openWorldGate({ onEnter: handleGateEnter });
else if (passportEnter && readSavedPassport()) passportQueued = true;
else if (autoEnter) lobbyQueued = true;
else if (uiV2) uiV2.openEntryFlow({ region, at: corridorAt, openGate: () => openWorldGate({ onEnter: handleGateEnter }), enter: handleGateEnter }); // [ui-v2]
else openWorldGate({ onEnter: handleGateEnter });

const worldFile = region.dataFiles?.world || 'jeongja.json';
const transitFile = region.features?.transit ? region.dataFiles?.transit : null;
const terrainFile = region.dataFiles?.terrain;
const driveFile = region.dataFiles?.drive;
const shopsFile = params.get('shops') === '0' ? null : region.dataFiles?.shops; // [shops] ?shops=0 이면 1층 상가 표시 끔
const coloursFile = params.get('colours') === '0' ? null : region.dataFiles?.colours; // [colours] ?colours=0 이면 건물 색 끔 (기존 모습)
// [globe-startup] 지구본이 떠 있는 동안에는 받기만 하고(바이트), JSON 파싱은 빌드 직전에. 실패·!ok 는 null
const bootBytes = new Map();
const fetchBytes = (url) => {
  if (!bootBytes.has(url)) bootBytes.set(url, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
  return bootBytes.get(url);
};
const parseBytes = (buf) => (buf ? JSON.parse(new TextDecoder().decode(buf)) : null);
const fetchJsonNull = async (url) => { try { return parseBytes(await fetchBytes(url)); } catch { return null; } };
// [corridor] loadCorridorData 와 같은 규칙(r.ok 아니면 null)으로 응답을 흉내낸다
const fetchPrefetched = async (url) => { const buf = await fetchBytes(url); return { ok: !!buf, json: async () => parseBytes(buf) }; };
const dataUrl = (file) => (file ? import.meta.env.BASE_URL + file : null);
// 없어도 되는 작은 데이터 파일: 실패·404 면 null (기능만 꺼진다)
const fetchOptionalJson = (file) => (file ? fetchJsonNull(dataUrl(file)) : null);
// [terrain] [taxi] 추가 데이터 (없어도 동작). ?terrain=0 이면 평평한 기존 지형, ?taxis=0 이면 택시 없음
const corridorDir = region.features?.corridor && params.get('corridor') !== '0' ? region.dataFiles?.corridor : null; // [corridor] ?corridor=0 이면 정자만
const corridorStreams = params.get('streams') !== '0';
const terrainUrl = !terrainFile || params.get('terrain') === '0' ? null : dataUrl(terrainFile);
const driveUrl = !driveFile || params.get('taxis') === '0' ? null : dataUrl(driveFile);
const bootUrls = [dataUrl(worldFile), dataUrl(transitFile), terrainUrl, driveUrl, dataUrl(shopsFile), dataUrl(coloursFile)];
if (corridorDir) for (const f of ['index.json', 'base.json', 'tancheon.json', ...(corridorStreams ? ['streams.json'] : [])]) bootUrls.push(dataUrl(corridorDir) + f);
for (const u of bootUrls) if (u) fetchBytes(u); // 바로 다운로드 시작 (파싱 없음)
if (bootGate) await bootGate; // [globe-startup] 지구본을 떠날 때까지 빌드 대기

const [data, transitData] = await Promise.all([
  fetchBytes(dataUrl(worldFile)).then((buf) => { if (!buf) throw new Error(`failed to load ${worldFile}`); return parseBytes(buf); }),
  transitFile ? fetchJsonNull(dataUrl(transitFile)) : Promise.resolve(null),
]);
const [terrainData, driveData, corridorData, shopsData, coloursData] = await Promise.all([
  terrainUrl ? fetchJsonNull(terrainUrl) : null,
  driveUrl ? fetchJsonNull(driveUrl) : null,
  corridorDir ? loadCorridorData(dataUrl(corridorDir), { streams: corridorStreams, fetchFn: fetchPrefetched, deferLandmarks: bootFastEnabled(params) && landmarkLazyEnabled(params) && !bootNeedsLandmarkData(params) }) : null,
  fetchOptionalJson(shopsFile), // [shops]
  fetchOptionalJson(coloursFile), // [colours]
]);
markBoot('data-loaded');

// --- 렌더러/씬 ---
const subwayOn = region.id === 'jeongja' && params.get('subway') !== '0'; // [subway]
const mprof = mobileProfile(params, mobileMode); // antialias 등은 컨텍스트 생성 전에 결정 (?mprof=0 이면 예전 설정)
const renderer = new THREE.WebGLRenderer({ antialias: mprof.antialias, logarithmicDepthBuffer: mprof.logarithmicDepthBuffer, preserveDrawingBuffer: params.has('shot'), ...(subwayOn ? { stencil: true } : {}) }); // [subway] 출입구 계단 구멍은 스텐실로 그림. [mobile-profile] 폰은 MSAA 를 끈다. 로그 깊이는 남산·한강 깜빡임을 피하려고 켠다
renderer.setPixelRatio(mprof.pixelRatio);
renderer.setSize(innerWidth, innerHeight);
markSlowGpu(renderer);
if (mprof.on && landmarkBuildGate.slowGpu && renderer.getPixelRatio() > 1) {
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
}
const wantShadow = !params.has('noshadow') && !(mobileMode && params.get('shadow') !== '1'); // [mobile] 폰은 그림자 끔 (?shadow=1 로 켬)
renderer.shadowMap.enabled = wantShadow && !bootFastEnabled(params);
renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('app').appendChild(renderer.domElement);
let glContextLost = false;
// [webgl] 폰에서 텍스처·드로우가 많을 때 컨텍스트가 죽으면 탭이 새로고침된 것처럼 튕긴다. 자동 리로드는 하지 않고 안내만 띄운다.
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  console.warn('[webgl] context lost');
  if (document.getElementById('bw-gl-lost')) return;
  const el = document.createElement('div');
  el.id = 'bw-gl-lost';
  el.setAttribute('role', 'alertdialog');
  el.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);font-family:system-ui,sans-serif';
  el.innerHTML = '<div style="background:#1b2430;color:#f4f7fb;padding:22px 24px;border-radius:16px;max-width:20rem;text-align:center">'
    + '<b style="display:block;margin-bottom:8px">화면을 다시 그릴 수 없어요</b>'
    + '<p style="margin:0 0 14px;font-size:14px;line-height:1.45;opacity:.9">메모리가 부족해 그래픽이 끊겼어요. 페이지를 다시 열면 이어갈 수 있어요.</p>'
    + '<button type="button" id="bw-gl-lost-go" style="padding:10px 16px;border:0;border-radius:10px;background:#ffe169;color:#1b2430;font-weight:700;cursor:pointer">다시 열기</button></div>';
  el.querySelector('#bw-gl-lost-go').onclick = () => location.reload();
  document.body.appendChild(el);
  glContextLost = true; // [depot] 잃은 동안은 그리지 않고, 복구되면 그 자리에서 다시 그린다
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  glContextLost = false;
  document.getElementById('bw-gl-lost')?.remove();
  try {
    renderer.resetState();
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobileMode ? (document.body.classList.contains('depot-inside') ? 1 : 1.5) : 2));
    renderer.setSize(innerWidth, innerHeight, false);
  } catch (err) { console.warn('[webgl-restore]', err); }
}, false);
const bgm = mountBgm({ params }); // [bgm] 배경음악 + 상단 미니 플레이어 (입장 때 시작, ?bgm=0 이면 null)
const memHud = mountMemHud({ // [memory] ?mem=1 일 때만 설치 (기본 꺼짐)
  renderer, params, getCorridor: () => corridor,
  getExtra: () => { const b = busTextureStats(), r = roadBikeDecalStats(); return `bus tex routes ${b.routes} (in use ${b.inUse} · idle ${b.idle}/${b.idleMax}) · bike decals ${r.drawn}/${r.total}`; },
});

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfe3f5');
scene.fog = new THREE.Fog('#d6eef8', 400, 1800);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.3, 5000);

// 하늘(그라데이션 돔). 색은 한국 표준시와 날씨에 맞춰 다시 칠한다.
let skyGeo;
let skyDome;
{
  const g = new THREE.SphereGeometry(3000, 24, 12), col = [], top = new THREE.Color('#7ec4ef'), bot = new THREE.Color('#e9f6fb');
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = Math.max(0, p.getY(i) / 3000); const c = bot.clone().lerp(top, Math.pow(t, 0.6)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  skyGeo = g;
  skyDome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  skyDome.name = 'sky-dome';
  skyDome.frustumCulled = false;
  scene.add(skyDome);
}
const hemi = new THREE.HemisphereLight('#ffffff', '#c9b99a', 1.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4e0', 2.0);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
function setShadowSpan(span) { const c = sun.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.near = 1; c.far = span * 4 + 600; c.updateProjectionMatrix(); }

// --- 월드 ---
markBoot('world-start');
const bootFast = bootFastEnabled(params);
const bootYield = bootFast ? makeBuildYield({ idle: false }) : null;
const bootSlicer = bootFast ? makeSlicer(bootYield, { name: 'boot' }) : null;
if (bootYield) { await bootYield(); bootSlicer.mark(); } // 로딩 화면 한 프레임
const bootFineBox = (() => {
  if (!bootFast || !data?.meta?.bboxLocal) return null;
  const b = data.meta.bboxLocal, pad = 1200;
  return { x0: b.x0 - pad, z0: b.z0 - pad, x1: b.x1 + pad, z1: b.z1 + pad };
})();
const terrain = terrainData ? createTerrain(corridorTerrainData(terrainData, corridorData), data) : null; // [terrain] [corridor] 코리더 켜짐: 탄천 축 연장
terrain?.annotate(data); // [terrain] 도로/수면에 높이 부여 (buildWorld 전에)
markBoot('terrain-annotate');
if (bootSlicer) bootSlicer.mark();
const tower = region.features?.launchTower && params.get('tower') !== '0' ? createTowerAddon(data) : null; // [tower] buildWorld 전에 _skip 마킹
const jeongjaBp24Prep = region.features?.jeongjaBuildings ? prepareJeongjaBp24(data, params) : []; // [bump24-jeongja] 1층을 비우기 전에
const worldRoot = new THREE.Group(); worldRoot.name = 'jeongja-world'; worldRoot.userData.perfContainer = true; scene.add(worldRoot); // [memory] 정자 로컬 월드를 한 그룹에 모아 매장 안에서 내릴 수 있게
const shopsPrep = prepareShops(data, shopsData);
const coloursPrep = prepareBuildingColours(data, coloursData);
const worldWatchers = []; // [depot-perf] 정자 월드(건물·지형)가 건 저녁 감시자 — 폰에서 월드를 다시 지을 때 옛 것을 푼다
const inWorldScope = (f) => withEveningScope(worldWatchers, f);
const worldOpts = { shops: shopsPrep, colours: coloursPrep, isMobile: mobileMode, step: inWorldScope };
let world = bootSlicer // [shops] 1층 상가 띠/차양/간판 · [colours] 건물 외벽·지붕 색
  ? await buildWorldAsync(worldRoot, data, region, worldOpts, bootSlicer)
  : buildWorld(worldRoot, data, region, worldOpts);
markBoot('buildWorld');
tower?.build(scene, renderer); // [tower] 발사탑 1·2기(메카질라), 스타십 풀스택, 부스터 캐치, OLM, 탱크 팜 생성
const jeongjaBp24 = jeongjaBp24Prep.length ? mountBasemapBp24(scene, jeongjaBp24Prep) : null; // [bump24-jeongja]
const overlay = new Overlay(document.getElementById('overlay'), camera);
const corridorClock = { simTime: () => null };
// [corridor] 정자 → 롯데월드타워 코리더: 탄천 구간 도로는 terrain.build 전에 annotate 해야 다리 구조물이 같이 생긴다
let ride = null; // [ride] mountRide (코리더가 있을 때만)
const liveBus = corridorDir && corridorData?.gangnam && liveBusEnabled() ? createLiveBusFeed() : null; // [livebus]
const corridor = corridorData ? await createCorridor({ scene, corridorData, terrain, world, renderer, overlay, params, getSimTime: () => corridorClock.simTime(), liveBus, slicer: bootSlicer, nearBox: bootFineBox }) : null;
markBoot('createCorridor');
if (corridor?.namsan || corridor?.hangang) { camera.far = Math.max(camera.far, 14000); camera.updateProjectionMatrix(); } // [namsan] [hangang]


let terrainFineBox = bootSlicer ? bootFineBox : null; // [depot-perf] 폰에서 범창고를 나와 월드를 다시 지을 때 부팅 때와 같은 범위·밀도로 (먼 탄천은 rest 빌드가 돈 뒤에만)
if (terrain) { bootSlicer ? await terrain.buildAsync(worldRoot, world, overlay, bootSlicer, { fineBox: bootFineBox, step: inWorldScope }) : terrain.build(worldRoot, world, overlay, { step: inWorldScope }); world.groundY = terrain.getGroundHeight; world.vehicleY = terrain.getVehicleHeight; }
markBoot('terrain-build');
if (corridor) {
  corridor.afterTerrain();
  const liveBlocked = world.isBlocked, liveOnRoad = world.onRoad;
  world.isBlocked = (x, z, r) => liveBlocked(x, z, r) || corridor.isBlocked(x, z, r);
  world.onRoad = (x, z) => liveOnRoad(x, z) || corridor.onRoad(x, z);
} // [terrain] world.groundY(x,z,refY) — NPC/원격 플레이어/택시가 사용
// [playgrounds] OSM 놀이터 세트 + 조경 (scripts/corridor/build-playgrounds.mjs). ?playgrounds=0 이면 데이터 요청·메시 없음
const playgroundsFile = params.get('playgrounds') === '0' ? null : region.dataFiles?.playgrounds;
const playgroundLandFile = params.get('pgland') === '0' ? null : region.dataFiles?.playgroundLand; // ?pgland=0: 조경만 끔
const playgrounds = playgroundsFile ? createPlaygrounds({ scene, terrain, corridor, liveBox: data.meta.bboxLocal, url: import.meta.env.BASE_URL + playgroundsFile, landUrl: playgroundLandFile ? import.meta.env.BASE_URL + playgroundLandFile : null }) : null;
// [streetlights] 차도 T자 가로등 (scripts/corridor/build-streetlights.mjs). ?streetlights=0 이면 데이터 요청·메시 없음
const streetlightsFile = params.get('streetlights') === '0' ? null : region.dataFiles?.streetlights;
// [pangyo-streetlights] 판교역 일대는 판교 데이터(도로·데크)로 따로 굽은 가로등으로 바꿔 그린다 — 데크 LED 와 같은 저녁 값. ?pangyo=0 · ?pangyolamps=0 이면 기존 그대로
const pangyoLampsOn = !!(streetlightsFile && corridor && corridorData?.pangyo && pangyoLampsEnabled());
// [migeum-lamps] 미금역 일대도 같은 방식(미금 데이터로 구운 가로등으로 바꿔 그림). ?migeum=0 · ?migeumlamps=0 이면 기존 코리더 가로등 그대로
const migeumLampsOn = !!(streetlightsFile && corridor && corridorData?.migeum && migeumLampsEnabled());
const lampSkipBoxes = [...(pangyoLampsOn ? corridorData.pangyo.meta.boxes : []), ...(migeumLampsOn ? corridorData.migeum.meta.boxes : [])];
const streetlights = streetlightsFile ? createStreetlights({ scene, terrain, corridor, camera, liveBox: data.meta.bboxLocal, url: import.meta.env.BASE_URL + streetlightsFile, skipBoxes: lampSkipBoxes }) : null;
const pangyoLamps = pangyoLampsOn ? createPangyoStreetlights({ scene, terrain, corridor, url: import.meta.env.BASE_URL + corridorDir + PANGYO_LAMPS_FILE }) : null;
const migeumLamps = migeumLampsOn ? createMigeumStreetlights({ scene, terrain, corridor, url: import.meta.env.BASE_URL + corridorDir + MIGEUM_LAMPS_FILE }) : null;
const gnMobile = params.get('mobile') === '1' || (params.get('mobile') !== '0' && (() => { try { return isMobileMode(); } catch { return false; } })()); // [gangnam-night]
setNearScope({ islands: corridor?.bounds?.islands || null }); // [gangnam-night] 정류장·지명은 지금 섬 안에서만
const placeList = collectPlaces(corridor?.stations, corridorData?.gangnam?.landmarks, data.station); // [gangnam-night] 정자 라이브 역은 corridor.stations 에 없음
const gangnamNight = corridorDir && corridorData?.gangnam && gangnamNightEnabled()
  ? createGangnamNight({ scene, terrain, url: import.meta.env.BASE_URL + corridorDir + 'gangnam/night.json', mobile: gnMobile })
  : null;
const gangnamAds = corridorDir && corridorData?.gangnam && gangnamAdsEnabled()
  ? createGangnamBillboards({ scene, terrain, baseUrl: import.meta.env.BASE_URL, mobile: gnMobile })
  : null;
let gangnamNpc = null;
const gangnamNightlife = corridorDir && corridorData?.gangnam && gangnamNightlifeEnabled()
  ? createGangnamNightlife({
    scene, terrain, url: import.meta.env.BASE_URL + corridorDir + 'gangnam/nightlife.json', mobile: gnMobile,
    followNpc: !!(corridor && corridorDir && corridorData?.gangnam && gangnamNpcEnabled()),
    getNpcTraffic: () => gangnamNpc?.traffic || null,
  })
  : null; // [gangnam-nightlife]
gangnamNpc = corridor && corridorDir && corridorData?.gangnam && gangnamNpcEnabled()
  ? mountGangnamNpc({
    scene, terrain, overlay, params, mobile: gnMobile, gangnam: corridorData.gangnam,
    baseUrl: import.meta.env.BASE_URL + corridorDir,
    isFree: (x, z) => corridor.isFree(x, z),
    freeSpot: (x, z) => corridor.freeSpot(x, z),
    tileReady: (k) => corridor.tiles?.get?.(k)?.dState === 3,
    getLife: () => corridor?.life, // [taxi-regions] 호출 택시를 강남 차량이 피함
  })
  : null; // [gangnam-npc]
const gangnamStreet = corridorDir && corridorData?.gangnam && gangnamStreetEnabled()
  ? createGangnamStreet({ scene, terrain, url: import.meta.env.BASE_URL + corridorDir + 'gangnam/street.json', mobile: gnMobile })
  : null; // [gangnam-street]
const gangnamBrt = corridorDir && corridorData?.gangnam && gangnamBrtEnabled()
  ? createGangnamBrt({
    scene, terrain, overlay,
    url: import.meta.env.BASE_URL + corridorDir + 'gangnam/street.json',
    mobile: gnMobile,
    getNpc: () => gangnamNpc,
    liveBus,
  })
  : null; // [gangnam-brt]
const st = data.station;
const homeStationLabel = overlay.add({
  cls: 'label station',
  text: region.stationOverlayText || (st.name === 'Starbase' ? '🚀 Starbase' : '🚇 정자역  신분당선 · 수인분당선'),
  getPos: () => new THREE.Vector3(st.x, 10, st.z),
  maxDist: 4000,
});
corridor?.setHomeStationLabel?.(homeStationLabel); // [pangyo-link] 판교역 근처에선 정자역 라벨 숨김
const LABEL_RANGE = {
  cafe: [160, 0], shop: [150, 0], mart: [170, 0], academy: [180, 0], hotel: [220, 0],
  plaza: [320, 16], public: [640, 20],
  school: [1600, 25], landmark: [1600, 25], water: [2500, 0],
};
const LABEL_PREFIX = { cafe: '☕ ', shop: '🏪 ', mart: '🛒 ', academy: '📚 ' };
for (const l of data.labels) {
  const y = l.y ?? (l.kind === 'cafe' || l.kind === 'shop' || l.kind === 'mart' || l.kind === 'academy' ? 5 : 14);
  // 아파트는 단지가 많아 면적이 클수록 멀리, 작은 오피스텔은 가까이서만. 학교·회사는 기존 랜드마크 거리.
  const [maxDist, minDist] = l.kind === 'apt'
    ? [Math.min(1100, Math.round(260 + Math.sqrt(Math.max(l.area || 400, 400)) * 3.5)), 40]
    : (LABEL_RANGE[l.kind] || [1600, 25]);
  overlay.add({ cls: 'label ' + l.kind, text: (LABEL_PREFIX[l.kind] || '') + l.text, getPos: () => new THREE.Vector3(l.x, y, l.z), maxDist, minDist });
}

// --- 플레이어 ---
const PALETTE = ['#4f7cff', '#ff6b6b', '#20c997', '#f59f00', '#845ef7', '#e64980'];
const shotColor = shot && params.has('ws') ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : PALETTE[0];
const me = {
  name: params.get('name') || (shot ? (isEn() ? 'Explorer' : '나 (김도훈)') : ''),
  look: sanitizeLook(shot ? { color: shotColor, hat: '#ffd166', bag: '#ef476f', hair: 'short', top: 'long' } : { hair: 'short', top: 'hoodie' }),
};
me.color = me.look.color;
let player = createAvatar(me.look);
let joined = shot;
player.visible = joined;
scene.add(player);
function wear(next) {
  const pos = player.position.clone(), rotY = player.rotation.y, vis = player.visible, phoneOpen = player.userData.phoneOpen, umb = player.userData.umbrella || '';
  const cup = player.userData.coffee || '';
  scene.remove(player);
  player = createAvatar(next);
  player.position.copy(pos); player.rotation.y = rotY; player.visible = vis;
  player.userData.phoneOpen = phoneOpen;
  player.userData.umbrella = umb;
  player.userData.coffee = cup;
  scene.add(player);
}
const pos = new THREE.Vector3(world.signPos.x + 4, 0, world.signPos.z + 4);
for (let r = 0, a = 0; (world.isBlocked(pos.x, pos.z) || world.onRoad(pos.x, pos.z)) && r < 80; a += 0.7, r += 0.3) pos.set(world.signPos.x + Math.cos(a) * r, 0, world.signPos.z + Math.sin(a) * r);
player.position.copy(pos);
// [zone] 지하철 대합실 안에서는 내 이름표·말풍선·리액션이 대합실 속 내 아바타를 따라간다
let selfInterior = null;
const selfPos = () => selfInterior?.player.position || player.position;
const nameTag = overlay.add({
  cls: 'tag',
  text: me.name || '나',
  getPos: () => (selfInterior ? selfPos().clone().setY(selfPos().y + (selfInterior.player.userData.jumpY || 0) + (selfInterior.player.userData.sit ? 1.55 : 2.15)) : player.position.clone().setY(player.position.y + (player.userData.jumpY || 0) + (player.userData.sit || player.userData.afk ? 1.55 : 2.15))),
  maxDist: 60,
}); // [terrain] 높이 상대
nameTag.hidden = !joined;
const myBubble = new Bubble(overlay, 'me', () => (selfInterior ? selfPos().clone().setY(selfPos().y + (selfInterior.player.userData.jumpY || 0) + (selfInterior.player.userData.sit ? 2.15 : 2.7)) : player.position.clone().setY(player.position.y + (player.userData.jumpY || 0) + (player.userData.sit || player.userData.afk ? 2.15 : 2.7))), {
  getName: () => me.name || '나',
  getColor: () => me.color || '#4f7cff',
}); // [terrain]
const stationCafe = world.starbucksRooms?.door
  ? mountStationCafe(world.starbucksRooms.door)
  : { update() {}, order() {}, near: false, bind() {} };
stationCafe.bind((id, outside) => stationCafe.order(player, (line) => myBubble.say(line, 3200), id, outside));

// ?npcs=N 은 0부터 상한까지. 이름 있는 주민을 먼저 두고, 나머지는 출퇴근·점심에 맞춰 켠다.
const npcCap = getNpcCapForRegion(region.id);
const npcParam = params.get('npcs');
const npcCount = npcParam == null ? (mobileMode ? Math.ceil(npcCap * 0.4) : npcCap) : Math.max(0, Math.min(npcCap, Number(npcParam) || 0)); // [mobile] 폰은 상한의 40%
const npcs = new NPCs(scene, overlay, world, data, { count: npcCount, terrain, region });
const bikes = new KakaoBikes(scene, world, data);
if (corridorData?.migeumTaxiBike?.bike) bikes.addInstanced(scene, corridorData.migeumTaxiBike.bike.spots, world.groundY); // [migeum-taxibike] 미금역 카카오바이크(인스턴스 1개) · ?migeumbike=0 / ?migeum=0 끔

// [roadster] 스타베이스 지역일 때 발사탑 남쪽 약 350m 빈터 (2730, -280) 에 로드스터 점프 쇼 무대 생성 (?roadster=0 으로 끔)
const playerProxy = {
  get position() { return player.position; },
  get rotation() { return player.rotation; },
  get visible() { return player.visible; },
  set visible(v) { player.visible = v; },
  get userData() { return player.userData; },
};
const roadster = region.features?.roadsterShow && params.get('roadster') !== '0'
  ? createRoadsterShow({ scene, overlay, player: playerProxy, camera, sun, params })
  : null;
const launch = tower && region.features?.launchShow
  ? createLaunchShow({ scene, overlay, player: playerProxy, camera, sun, params, tower, roadster, world })
  : null;

// --- 버스/횡단보도/신호 ---
// 공개 호스트 기본은 실서버 프록시(jeongja-bus-proxy)를 통한 실시간 모드(로컬/LAN 은 시뮬 — 아래 localBusHost). 실패 시 시뮬로 자동 폴백.
// ?bus=sim 이면 시뮬만. ?proxy= 로 프록시 주소를 바꾼다 (?proxy=local 이면 로컬 8788).
const DEFAULT_BUS_PROXY = import.meta.env?.VITE_BUS_PROXY_URL || 'https://jeongja-bus-proxy.xn0texn073.workers.dev';
const busParam = params.get('bus');
const proxyParam = params.get('proxy');
const busProxy = proxyParam === 'local'
  ? 'http://127.0.0.1:8788'
  : params.has('proxy')
    ? (proxyParam || '')
    : (params.has('shot') && !busParam ? '' : DEFAULT_BUS_PROXY);
// [live-ride] 기본 버스 모드는 '호스트'로 정함(PC·모바일 같음): 로컬/개발(localhost·127.x·사설 LAN 10.x/172.16–31.x/192.168.x·*.local·Vite dev)
//   = 시뮬(실시간 데이터 없이도 바로 탐) · 공개 호스트(bumpinto.world 등) = 실시간. ?bus=sim / ?bus=realtime 은 어디서나 우선.
const isLocalHost = (h, dev = false) => dev || /^(localhost|127\.|0\.0\.0\.0$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$)/.test(h) || /\.local$/.test(h);
const localBusHost = isLocalHost(location.hostname, !!import.meta.env?.DEV);
const busMode = busParam === 'sim' ? 'sim' : busParam === 'realtime' ? (busProxy ? 'realtime' : 'sim') : (localBusHost && !proxyParam) ? 'sim' : busProxy ? 'realtime' : 'sim'; // ?proxy=… 를 직접 주면(로컬 워커 등) 실시간
// [bus-net] 시뮬 모드(?bus=sim)이고 코리더가 있을 때만 정자 안 GBIS 추가 경로(220 정자역→서현 방향·7007-1 미금→수내 방향·380)를 덧붙인다. 실시간(기본)은 원본 그대로
const jzSimExtra = transitData && busMode === 'sim' && corridorDir && params.get('busnet') !== '0' ? await fetch(import.meta.env.BASE_URL + corridorDir + 'jz-sim.json').then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;
const pgLinkLive = transitData && busMode === 'sim' && corridorDir && pangyoLinkEnabled() ? await fetch(import.meta.env.BASE_URL + corridorDir + PANGYO_LINK_FILE).then((r) => (r.ok ? r.json() : null)).then((j) => j?.live || null).catch(() => null) : null; // [pangyo-link] 시뮬일 때만 정자 안 8110 조각(정자역→코리더 경계)
const mgBusLive = transitData && busMode === 'sim' && corridorDir && corridorData?.migeum && migeumBusEnabled() ? await fetch(import.meta.env.BASE_URL + corridorDir + MIGEUM_BUS_FILE).then((r) => (r.ok ? r.json() : null)).then((j) => j?.live || null).catch(() => null) : null; // [migeum-bus] 시뮬일 때만 정자 안 미금 노선 조각(G8110 정자역↔남쪽 경계 · 마을 2)
const transit = transitData ? buildTransit(scene, mergeMigeumBus(mergeSimExtra(jzSimExtra ? mergeSimExtra(transitData, jzSimExtra) : transitData, pgLinkLive), mgBusLive, { flag: 'simExtra' }), world, overlay, { mode: busMode, proxy: busProxy, fix: parseTrafficFix(params) }) : null; // [traffic-fix] ?trafficfix=0 → 버스 교착 판정도 예전대로
corridor?.attachLife({ proxy: busProxy, mode: busMode, ...(params.get('ride') !== '0' ? { liveDrive: driveData, liveCrossings: transitData?.crossings } : {}) }); // [corridor] 수내→롯데 버스·차량·보행 NPC (?clife=0 끔) · [ride] 정자 차도는 택시 호출용으로만 덧붙임
if (transit) {
  corridorClock.simTime = () => transit.simTime; // [corridor] 코리더 신호등도 같은 시계
  npcs.guard = makeCrossingGuard(transit);
  // NPC 한 명(고양이 제외)은 역 앞 신호 횡단보도를 왕복 -> 빨간불이면 멈춰 기다림
  const sigC = transit.crossings.filter((c) => c.sig && c.w >= 9).sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
  const idx = npcs.list.findIndex((n, i) => i > 0 && !n.def.cat);
  if (sigC && idx >= 0) {
    const [dx, dz] = sigC.dir, nx = -dz, nz = dx;
    // 같은 교차로 클러스터에서 같은 축(평행)인 횡단보도를 묶어 중앙분리대 건너편까지 이어지게
    const along = transit.crossings.filter((c) => c.sig && c.cl === sigC.cl && Math.abs(c.dir[0] * dx + c.dir[1] * dz) > 0.9 && Math.abs((c.x - sigC.x) * dx + (c.z - sigC.z) * dz) < 4)
      .map((c) => (c.x - sigC.x) * nx + (c.z - sigC.z) * nz + 0);
    const lo = Math.min(...along) - sigC.w / 2 - 5, hi = Math.max(...along) + sigC.w / 2 + 5;
    npcs.assignPath(idx, [[sigC.x + nx * lo, sigC.z + nz * lo], [sigC.x + nx * hi, sigC.z + nz * hi]]);
  }
}
// [terrain] 산책하는 NPC 한 명은 가까운 탄천 계단으로 내려가 둔치를 걷다 돌아옴
if (terrain) {
  const route = terrain.riversideRoute(st.x, st.z);
  const wi = npcs.list.findIndex((n, i) => i >= 5 && !n.def.cat); // 기본 7명 중 '산책하는 동네 주민'
  if (route && wi >= 0) npcs.assignPath(wi, route);
}
// [taxi] 시뮬레이션 택시 (?taxis=N, 기본 24, ?taxis=0 끔) — 택시 활성화 지역에서만
const taxiCount = !region.features?.taxis || params.get('taxis') === '0'
  ? 0
  : Math.max(0, Math.min(80, Number(params.get('taxis') || 24) || 24));
const taxis = taxiCount ? new Taxis(scene, overlay, { drive: driveData, data, transit, world, count: taxiCount }) : null;
// [jz-traffic] 정자 일반 차량 NPC(배달 오토바이·경차·승용차·포터·전기차 등). ?jzcars=0 끔(기존 그대로), ?jzcars=N 기본 대수
let airportBus = null; // [incheon-bus] jzTraffic.extra 에서 읽을 수 있게 먼저 선언
const jzTraffic = region.id === 'jeongja' && region.features?.taxis ? mountJzTraffic(scene, {
  params, drive: driveData, data, transit, world, taxis, hour: () => gameHour(), stops: deliveryStops(shopsData, data), watchEvening: watchEveningJz,
  peds: () => { const a = []; for (const n of npcs.list) if (n.active !== false && n.pos) a.push(n.pos); return a; },
  extra: () => { const a = []; for (const t of corridor?.life?.traffic?.cars?.list || []) if (!t.parked && (t.hired || t.keep)) { const p = t.mesh.position, h = t.mesh.rotation.y; a.push({ x: p.x, z: p.z, hx: Math.sin(h), hz: Math.cos(h), hl: 2.35, hw: 0.9, v: t.v || 0, ext: true }); } const ab = airportBus?.obstacle?.(); if (ab) a.push(ab); return a; },
}) : null;
const police = !region.features?.taxis || params.get('police') === '0'
  ? null
  : new Police(scene, overlay, { drive: driveData, data, transit, world, count: 2 });
const riverFolk = terrain ? addRiversideFolk(scene, overlay, terrain, world, st) : null;
const noopModule = {
  blocks: () => false,
  update() {},
  findSeat: () => null,
  closeModal() {},
  isNear: false,
  nearGate: false,
  toggleGate() {},
  bindCallbacks() {},
  onPlayerEmote() {},
  handleHotkeyU() {},
  umbrellaTheme: '',
};
const stationPlaza = region.features?.stationPlaza ? addStationPlaza(scene, overlay, world) : noopModule;
const bungeo = region.features?.stationPlaza ? mountBungeoStall({ scene, overlay, terrain, params }) : null; // [bungeo] 끄면 null (메시·데이터 없음)
const dogPark = region.features?.dogPark ? addDogPark(scene, overlay, terrain) : noopModule;
const strayCats = region.features?.strayCats && terrain
  ? addStrayCats(scene, overlay, terrain, world, st, dogPark.bounds || null, data)
  : noopModule;
const donationBoards = region.features?.stationPlaza
  ? mountDonationBillboards({ scene, overlay, world, camera, domElement: renderer.domElement })
  : noopModule;
const cam = { yaw: Math.PI * 0.85, pitch: 0.32, dist: 14, mode: params.get('view') === 'overview' ? 'overview' : 'follow' };
let setViewMode = (m) => { cam.mode = m; }; // setMode 가 생기기 전(여권 입장)에도 따라가기 모드만 바꿔 둔다
const atmosphere = createAtmosphere({
  scene, sun, hemi, skyGeo,
  getMode: () => cam.mode,
  clock: document.getElementById('hud-clock'),
  region,
});
npcs.setCrowdLevel(atmosphere.state.rush || 'normal');
let rushNow = atmosphere.state.rush || 'normal';

// --- 멀티플레이 프레즌스(지금은 목업, ?ws=URL 이면 실서버) ---
const emoteFx = new EmoteFX(scene, document.getElementById('overlay'), camera);
const umbrellas = region.features?.umbrellas
  ? mountUmbrellaSystem({
      scene,
      overlay,
      world,
      terrain,
      weather: atmosphere,
      emoteFx,
      onUmbrellaChange(holding) {
        player.userData.umbrella = holding;
        emitMyStateNow();
      },
    })
  : noopModule;
{
  const origBlocked = world.isBlocked;
  world.isBlocked = (x, z, r) =>
    origBlocked(x, z, r) ||
    stationPlaza.blocks(x, z) ||
    !!bungeo?.blocks(x, z) || // [bungeo]
    dogPark.blocks(x, z) ||
    donationBoards.blocks(x, z) ||
    umbrellas.blocks(x, z) ||
    !!world.starbucksRooms?.door?.blocks?.(x, z, r);
}
const trashBins = region.id === 'jeongja'
  ? addTrashBins(scene, overlay, world, world.starbucksRooms?.door || null)
  : { near: () => null, blocks: () => false, bins: [] };
{
  const withBins = world.isBlocked;
  world.isBlocked = (x, z, r) => withBins(x, z, r) || trashBins.blocks(x, z);
}
// [subway] 정자역 출입구 (실제 출구 위치·번호, OSM). 들어가면 별도 대합실 Scene, 그동안 바깥 월드는 갱신·렌더 건너뜀
const subwayCanEnter = () => joined && !bikes.riding && !adminBike?.riding && !giftRiding() && !ride?.active && !trucks?.current;
const serverClock = createServerClock(); // [subway-sync] presence 'time' 응답으로 맞춤 (아래 presence.on('time'))
const subway = subwayOn ? mountSubway({
  scene, overlay, data, world, terrain, renderer, params, now: serverClock.serverNow,
  getAudioLevel: () => (bgm ? { muted: bgm.player.muted, volume: bgm.player.volume } : null), // [subway-voice] 안내 방송 = BGM HUD 음소거·볼륨
  corridor, getPlayer: () => player, // [subway] 코리더 역(수내~잠실) 출입구. ?corridor=0 이면 정자역만
  getLook: () => me.look,
  canEnter: () => subwayCanEnter(),
  onEnter: () => { trackEvent('subway_enter'); wakeFromAfk(); if (mySit) standUpFromSeat(); },
  // [zone] 대합실 프레즌스: 같은 구역 사람만 대합실 Scene 에, 이름표·말풍선·리액션도 대합실 카메라로
  onInterior: (zone, inside) => {
    selfInterior = inside;
    overlay.setView(zone, inside?.camera);
    emoteFx.setView(inside?.scene, inside?.camera);
    remotes.setZone(zone, inside?.scene);
    nameTag.zone = zone;
    myBubble.item.zone = zone;
    if (zone) emitMyStateNow();
  },
  getSelf: () => ({ emote: myEmote, afk: myAfk, jy: jumpY }),
  passKey: (e) => !!EMOTE_BY_CODE[e.code] || e.code === 'KeyC' || e.code === 'KeyZ' || e.code === 'Space', // 리액션 숫자키·C 앉기·Z 자리비움·Space 점프는 안에서도 (바깥과 같은 키)

  onExit: (e) => {
    if (mySit || jumpY) { mySit = ''; sitExitPos = null; player.userData.sit = ''; jumpY = 0; jumpVel = 0; renderEmoteBar(); } // [subway-pose] 지하에서 앉은 채 나오면 일어선 채로
    if (!e) return;
    const { x, z, ry } = e.spawn;
    player.position.set(x, terrain ? terrain.getGroundHeight(x, z, e.y) : 0, z);
    player.rotation.y = ry; // 계단을 등지고 선다
    cam.yaw = ry + Math.PI / 2; cam.pitch = Math.max(cam.pitch, 0.35); cam.dist = Math.max(cam.dist, 9); // 카메라는 옆에서 (뒤는 캐노피 지붕이 가림). 앞으로 걸어도 다시 안 들어감
    emitMyStateNow();
  },
}) : null;
// [bump24game] BUMP24 장보기 미니게임. 정자점은 기본 주소에서도 문 앞 안내. 시청점은 ?bp24game=1. 지하철과 같이 별도 Scene.
const bump24Game = region.id === 'jeongja' ? mountBump24Game({
  renderer, params, getPlayer: () => player, getCorridor: () => corridor, getCamera: () => camera,
  getAudioLevel: () => (bgm ? { muted: bgm.player.muted, volume: bgm.player.volume } : null),
  getSelfName: () => { try { return presence?.me?.name || '나'; } catch { return '나'; } }, // presence 는 아래에서 만들어짐(TDZ) → 초기화 전이면 기본값
  getLook: () => me.look,
  toggleMute: bgm ? () => bgm.player.setMuted(!bgm.player.muted) : null,
  isMobile: mobileMode,
  canEnter: () => subwayCanEnter() && !subway?.active,
  onInterior: (zone, inside) => {
    selfInterior = inside;
    overlay.setView(zone, inside?.camera);
    emoteFx.setView(inside?.scene, inside?.camera);
    remotes.setZone(zone, inside?.scene);
    nameTag.zone = zone;
    myBubble.item.zone = zone;
    if (zone) emitMyStateNow();
  },
}) : null;
if (bump24Game) { const withB24 = world.isBlocked; world.isBlocked = (x, z, r) => withB24(x, z, r) || bump24Game.blocks(x, z, r); } // [bump24game] 랭킹 토템
// [arcade] BUMP 오락실 서현점 · 범핑팡 (?arcade=0 끔)
// [arcade] 모바일은 presence join 전에도 문 앞 탭 입장이 되어야 함 → joined 불필요. 탈것·지하철·BUMP24 충돌만 막음.
let biseok = null; // [biseok] 아래(오락실 뒤)에서 만듦
const arcadeCanApproach = () => !bikes.riding && !adminBike?.riding && !giftRiding() && !ride?.active && !trucks?.current && !subway?.active && !bump24Game?.active && !biseok?.active;
let arcadeGame = null;
const arcadeOpts = {
  renderer, scene, params, getPlayer: () => player, getCamera: () => camera,
  getAudioLevel: () => (bgm ? { muted: bgm.player.muted, volume: bgm.player.volume } : null),
  getSelfName: () => { try { return presence?.me?.name || '나'; } catch { return '나'; } },
  toggleMute: bgm ? () => bgm.player.setMuted(!bgm.player.muted) : null,
  getBgmPlayer: () => bgm?.player || null,
  canEnter: () => arcadeCanApproach(),
  onInterior: (zone, inside) => {
    selfInterior = inside;
    overlay.setView(zone, inside?.camera);
    emoteFx.setView(inside?.scene, inside?.camera);
    remotes.setZone(zone, inside?.scene);
    nameTag.zone = zone;
    myBubble.item.zone = zone;
    if (zone) emitMyStateNow();
  },
};
const attachArcade = (game) => {
  arcadeGame = game;
  if (arcadeGame) { const withArc = world.isBlocked; world.isBlocked = (x, z, r) => withArc(x, z, r) || arcadeGame.blocks(x, z, r); }
};
if (region.id === 'jeongja') {
  const arcadeModP = import('./arcade/index.js');
  if (!bootFast || arcadeAtSpot(atQuery)) {
    attachArcade((await arcadeModP).mountArcade(arcadeOpts));
  } else {
    arcadeModP.then((m) => attachArcade(m.mountArcade(arcadeOpts))).catch((e) => console.warn('[arcade]', e));
  }
}
// [biseok] 비석치기 가게 — 정자 광장 농구장 동쪽. 외관·전광판만 바로, 게임(Rapier)은 근처에서 import(). ?biseok=0 끔.
biseok = region.id === 'jeongja' ? mountBiseok({
  renderer, scene, overlay, params, getPlayer: () => player,
  getAudioLevel: () => (bgm ? { muted: bgm.player.muted, volume: bgm.player.volume } : null),
  getBgmPlayer: () => bgm?.player || null,
  getSelfName: () => { try { return presence?.me?.name || '나'; } catch { return '나'; } },
  isMobile: mobileMode,
  canEnter: () => arcadeCanApproach() && !arcadeGame?.active && !depot?.active,
  onInterior: (zone, inside) => {
    selfInterior = inside;
    overlay.setView(zone, inside?.camera);
    emoteFx.setView(inside?.scene, inside?.camera);
    remotes.setZone(zone, inside?.scene);
    nameTag.zone = zone;
    myBubble.item.zone = zone;
    if (zone) emitMyStateNow();
  },
}) : null;
if (biseok) { const withBsk = world.isBlocked; world.isBlocked = (x, z, r) => withBsk(x, z, r) || biseok.blocks(x, z, r); }
// [depot] 범창고(BUMP DEPOT) 정자점 — 바깥은 외피만, 안(선반·상품·카트·물리)은 들어갈 때 지연 로드하고 나오면 해제. 정자만(?depot=0 끔).
let worldParkedForDepot = false;
let worldCpuDropped = false;
function rebuildJeongjaWorld() {
  try { clearGroup(worldRoot); } catch (e) { console.warn('[depot-park]', e); }
  try { clearWorldVisualCaches(); } catch (e) { console.warn('[depot-park]', e); }
  dropEveningWatchers(worldWatchers); // 옛 월드의 저녁 감시자가 내린 메시를 붙잡고 쌓이지 않게
  const next = buildWorld(worldRoot, data, region, { ...worldOpts, reuseData: true });
  world.ground = next.ground;
  world.block = next.block;
  // 매 프레임 world.* 로 읽는 간판 풀·스타벅스 문도 새 메시로 (isBlocked 등 game.js 가 감싼 함수는 그대로)
  for (const k of ['shops', 'starbucksRooms', 'colours']) if (next[k]) world[k] = next[k];
  // 계단·징검다리 이름표는 부팅 때 이미 붙어 있다 — overlay 를 넘기면 드나들 때마다 같은 이름표가 쌓인다
  if (terrain) terrain.build(worldRoot, world, null, { fineBox: terrainFineBox || undefined, step: inWorldScope });
  worldRoot.visible = true;
}
const PARK_DROP_NAMES = new Set([
  'corridor', 'cheonggyeTerrain', 'perfInstanced',
  'gangnamStreet', 'gangnamNightlife',
]); // 매장 안에서 안 보이는 먼 지역·코리더 CPU. 나오면 근처 타일은 stream 이 다시 올린다.
function parkFarOutdoor(on) { // 숨기기만: 이 묶음들은 나올 때 다시 지을 길이 없어서 CPU 를 내리면 빈 메시·빈 텍스처로 남는다
  for (const ch of scene.children) {
    if (!PARK_DROP_NAMES.has(ch.name)) continue;
    if (on) {
      if (!ch.userData.bwParked) ch.userData.bwParkedVisible = ch.visible; // [depot-perf] 원래 꺼져 있던 묶음(강남 거리 등)은 나와서도 꺼진 채로
      ch.visible = false;
      ch.userData.bwParked = true;
    } else if (ch.userData.bwParked) {
      ch.visible = ch.userData.bwParkedVisible !== false;
      ch.userData.bwParked = false;
    }
  }
}
function parkWorldForDepot(on) {
  if (on) {
    if (worldParkedForDepot) return;
    worldParkedForDepot = true;
    try { corridor?.unloadAll?.(); } catch (e) { console.warn('[depot-park]', e); }
    try { evictGpu(scene); } catch (e) { console.warn('[depot-park]', e); }
    if (mobileMode) {
      // 월드 루트 밖에서도 쓰는 지오메트리·텍스처(택시·광장·코리더 파사드 등)는 남긴다 — 나와서 다시 지을 때 그대로 씀
      let keep = null;
      try { keep = usedOutside(scene, [worldRoot]); } catch (e) { console.warn('[depot-park]', e); }
      try { clearGroup(worldRoot, keep); } catch (e) { console.warn('[depot-park]', e); }
      try { clearWorldVisualCaches(); } catch (e) { console.warn('[depot-park]', e); }
      worldRoot.visible = false;
      try { parkFarOutdoor(true); } catch (e) { console.warn('[depot-park]', e); }
      worldCpuDropped = true;
      renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false);
    }
  } else if (worldParkedForDepot) {
    worldParkedForDepot = false;
    if (mobileMode) { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight, false); }
    if (worldCpuDropped) {
      worldCpuDropped = false;
      try { rebuildJeongjaWorld(); } catch (e) { console.warn('[depot-park]', e); }
      try { // [depot-perf] 새로 지은 월드도 부팅 때와 같은 예산(작은 소품 그림자 끔·폰 텍스처 캡)과 병합·인스턴싱·컬링을 받게
        if (propShadowsEnabled(params)) silenceSmallPropShadows(worldRoot);
        applyTextureBudget(worldRoot, { search: params, mobileMode });
        perfMem?.rescan?.();
      } catch (e) { console.warn('[depot-park]', e); }
      try { parkFarOutdoor(false); } catch (e) { console.warn('[depot-park]', e); }
      try {
        const p = player?.position;
        if (p && corridor?.preload) corridor.preload(p.x, p.z, 180);
      } catch (e) { console.warn('[depot-park]', e); }
    }
  }
}
const depot = region.id === 'jeongja' ? mountDepot({
  renderer, scene, params, overlay, getPlayer: () => player, isMobile: mobileMode, // [depot-ext] overlay = 이름표
  groundY: terrain ? (x, z) => terrain.getGroundHeight(x, z, 0) : null,
  canEnter: () => subwayCanEnter() && !subway?.active && !bump24Game?.active && !arcadeGame?.active,
  getAudioLevel: () => (bgm ? { muted: bgm.player.muted, volume: bgm.player.volume } : null),
  getBgmPlayer: () => bgm?.player || null,
  onPark: parkWorldForDepot,
  onInterior: (zone, inside) => {
    selfInterior = inside;
    overlay.setView(zone, inside?.camera);
    emoteFx.setView(inside?.scene, inside?.camera);
    remotes.setZone(zone, inside?.scene);
    nameTag.zone = zone;
    myBubble.item.zone = zone;
    if (zone) emitMyStateNow();
  },
}) : null;
if (depot) { const withDepot = world.isBlocked; world.isBlocked = (x, z, r) => withDepot(x, z, r) || depot.blocks(x, z, r); }
const underpass = region.id === 'jeongja' && subwayOn ? mountUnderpass({ scene, overlay, terrain, getPlayer: () => player }) : null; // [depot-underpass] ?underpass=0 끔 (스텐실 구멍은 subway 와 같은 renderer 설정)
if (underpass) { const withUp = world.isBlocked; world.isBlocked = (x, z, r) => withUp(x, z, r) || underpass.blocks(x, z, r); }
const gyeongbuSoon = corridor && !corridorData?.gangnam ? mountGyeongbuSoon({ getPos: () => player.position, params, isEn }) : null; // [gyeongbu] 강남이 열려 있으면 본선이 이어지므로 안내하지 않음
const seoulToll = region.id === 'jeongja' ? mountSeoulToll(scene, location.search) : null; // [gyeongbu-bus] 궁내동 서울요금소 (?seoultg=0 끔). 정자 전용(스타베이스 좌표와 겹침)
void seoulToll;
const cheonggyeTerrain = region.id === 'jeongja' ? mountCheonggyeTerrain(scene, { search: location.search, expressPts: corridorData?.gangnamExpress?.pts }) : null; // [gyeongbu-bus] 판교–양재 청계산 지형 (?cgterrain=0 끔)
void cheonggyeTerrain;
if (subway) {
  const withSubway = world.isBlocked;
  world.isBlocked = (x, z, r) => withSubway(x, z, r) || subway.blocks(x, z, r);
}
const bp24Nav = region.id === 'jeongja' ? mountBp24Nav({ // [bp24nav] ?bp24nav=0 이면 null. 매장 아이콘·정자점 표지·이정표
  scene, overlay, world, station: data.station, terrain, search: params, getPlayer: () => player,
  getExits: () => subway?.exits || [],
}) : null;
const presence = createPresence({ station: st, region });
if (npcs.guard) presence.setGuard?.(npcs.guard);
const remotes = new RemotePlayers(scene, overlay, presence, () => selfPos(), (t) => myBubble.say(t, 6000), terrain?.getGroundHeight, emoteFx); // [terrain] 원격 플레이어도 지형 높이
// [myeongdong-cathedral] 성당 실내 전용 레이어(1). 실내는 창·벽이 닫혀 있어 바깥 도시를 그릴 필요가 없다 → draw 수를 실내 몫으로 줄인다.
const CATH_LAYER = 1;
let cathLayerReady = null;
function layerAll(o) { o.traverse((c) => c.layers.enable(CATH_LAYER)); }
function cathedralLayer() {
  const md = corridor?.myeongdong;
  if (cam.mode !== 'follow' || !md?.ready || !md.camInside?.(camera.position.x, camera.position.z, camera.position.y)) return false;
  const cg = md.cathedralInterior?.group?.parent;
  if (!cg) return false;
  if (cathLayerReady !== cg) { cathLayerReady = cg; layerAll(cg); for (const c of scene.children) if (c.isLight) c.layers.enable(CATH_LAYER); if (skyDome) skyDome.layers.enable(CATH_LAYER); }
  layerAll(player); // 옷·장비가 바뀌어도 따라가게 매번
  for (const p of remotes.peers.values()) { layerAll(p.mesh); layerAll(p.bikeMesh); }
  camera.layers.set(CATH_LAYER);
  return true;
}
const titleLayer = titlesEnabled(params) ? mountTitles({ renderer, camera, overlay, nameTag, remotes, presence, params }) : null; // [weekly-titles] 머리 위 칭호(아틀라스 메시 1, ?titles=0 끔, ?titlePreview=1 미리보기)
if (titleLayer) overlay.getOccluders = () => titleLayer.boxes || [];
// [bike] 관리자 크루저 (인벤토리에서 어느 지역이든 소환/수납 가능, ?bike=0 끔)
let canRideAdminBike = () => false;
let getAdminBikeTank = () => 'red';
let inventory = null;
// [gift-ride] 선물함에서 꺼내 F 로 타는 탈것들 (CR·1 블랙/화이트, 슈퍼바이크 RR). { id: 카탈로그 id, ride, help: [ko, en] }
const giftRides = [];
function giftMount() { return giftRides.find((g) => g.ride.riding)?.ride || null; }
function giftRiding() { return !!giftMount(); }
function stowGiftRides() {
  for (const { ride } of giftRides) if (ride.summoned || ride.riding) ride.stow();
}
function dismountGiftRides() {
  for (const { ride } of giftRides) if (ride.riding) ride.dismount();
}
const adminBike = params.get('bike') !== '0'
  ? createAdminBike({
      scene, overlay, world, data, params, cam, player: playerProxy, renderer, terrain, presence, remotes, spawn: pos,
      getTrucks: () => trucks,
      getRoadBike: () => ({
        get riding() { return giftRiding(); },
        near: () => giftRides.some((g) => g.ride.near()),
      }),
      camera, // [bikeaudio]
      canRide: () => canRideAdminBike(),
      getTankColor: () => getAdminBikeTank(),
      onChange: () => { inventory?.refresh(); emitMyStateNow(); },
    })
  : null;
{
  const env = {
    scene, overlay, world, data, params, cam, player: playerProxy, renderer, terrain, presence, remotes,
    getTrucks: () => trucks,
    onChange: () => { inventory?.refresh(); emitMyStateNow(); },
  };
  const add = (id, ride, help) => { if (ride) giftRides.push({ id, ride, help }); };
  const road = ['CR·1 로드바이크 · W 페달 · S 브레이크 · A/D 조향 · Shift 스프린트 · 최고 50 km/h · F 내리기',
    'CR·1 Road Bike · W Pedal · S Brake · A/D Steer · Shift Sprint · 50 km/h max · F Dismount'];
  add(ROADBIKE_GIFT_ID, createRoadBike({ ...env, colorway: 'black', name: 'CR·1' }), road);
  add(ROADBIKE_WHITE_GIFT_ID, createRoadBike({ ...env, vehId: ROADBIKE_WHITE_VEH_ID, colorway: 'white', name: 'CR·1 White' }), road);
  add(SUPERBIKE_GIFT.id, createSuperbike({ ...env, camera }), [
    '슈퍼바이크 RR · W 가속 · S 브레이크 · A/D 조향 · Shift 풀스로틀(303 km/h) · 평소 270 km/h · Space 앞바퀴 들기 · N 소리 · F 내리기',
    'Superbike RR · W Throttle · S Brake · A/D Steer · Shift Full throttle (303 km/h) · 270 km/h cruise · Space Wheelie · N Mute · F Dismount',
  ]);
}
// [truck] 탈 수 있는 'Steel Truck' 주차 (스타베이스만, ?trucks=N 기본 20, ?trucks=0 끔, F 탑승/하차)
const trucks = region.features?.trucks && params.get('trucks') !== '0'
  ? createTrucks({ scene, overlay, world, data, params, camera, cam, player: playerProxy, renderer, terrain, presence, remotes, spawn: pos })
  : null;
// [corridor] 플레이어·바이크 이동 범위를 코리더까지 확장. 버스(transit)는 위에서 이미 라이브 bounds 를 잡아 두어 영향 없음
if (corridor) { world.liveBounds = world.bounds; world.bounds = corridor.bounds; }
// [bro] 실제 좌표로는 스타베이스 bbox 밖이라, 스타베이스 지역의 별도 구역으로 경계를 넓힌다
if (region.id === 'starbase' && broEnabled() && world.bounds && Number.isFinite(world.bounds.x0)) {
  const b = world.bounds;
  world.bounds = { ...b, islands: [{ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }, { ...BRO_BOUNDS }] };
}
let broRoad = null; // [bro-road]
let broDrive = null; // [bro-drive]
let broFsd = null; // [bro-fsd]
let broRoadsterBtns = null; // [bro-road] 로드스터 쇼 패널 요소 캐시
if (region.id === 'starbase' && broEnabled()) {
  broRoad = createBroRoad({ scene });
  if (world.bounds) world.bounds = { ...world.bounds, corridors: [...(world.bounds.corridors || []), broRoad.corridor()] };
  if (broDriveEnabled()) broDrive = createBroDrive({ scene, road: broRoad, player: playerProxy, cam, mobile: mobileMode });
  if (broFsdEnabled()) broFsd = createBroFsd({ scene, road: broRoad, player: playerProxy, cam, mobile: mobileMode });
}
const statusEl = document.getElementById('presence-status');
const presencePanel = document.getElementById('presence-panel');
let presenceOpen = false;
let presenceTimer = 0;

const escHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function nearestSpotLabel(x, z) {
  let bestText = isEn() ? (region.enDefaultSpotName || region.defaultSpotName || 'Center Plaza') : (region.defaultSpotName || '정자역 광장');
  let bestDist = Math.hypot(x - st.x, z - st.z);
  for (const l of data.labels || []) {
    const d = Math.hypot(x - l.x, z - l.z);
    if (d < bestDist) {
      bestDist = d;
      bestText = l.text;
    }
  }
  const nt = corridor?.namsan?.tower;
  if (nt) {
    const d = Math.hypot(x - nt.ox, z - nt.oz);
    if (d < 450 && d < bestDist) {
      bestDist = d;
      bestText = isEn() ? 'N Seoul Tower' : '남산서울타워';
    }
  }
  return { name: bestText, dist: Math.round(bestDist) };
}

function compassDir(dx, dz) {
  const dirs = isEn()
    ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
    : ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  return dirs[Math.round(deg / 45) % 8];
}

function renderPresencePanel() {
  if (!presencePanel || !presenceOpen) return;
  const en = isEn();
  const peers = remotes.list({ all: true }); // [zone] 역 안 사람도 목록에는 보임
  const myZone = remotes.zone;
  const zoneName = (z) => (subwayZoneLabel(z, en) || (z ? (en ? 'Indoors' : '실내') : (en ? 'Outside' : '바깥'))); // [zone] 역 대합실 이름
  const mySpot = myZone ? { name: zoneName(myZone), dist: 0 } : nearestSpotLabel(player.position.x, player.position.z);
  const peerRows = peers.length
    ? peers
        .map((p) => {
          if (p.zone || myZone) { // [zone] 다른 구역이면 위치·이동 버튼 없이 구역만
            const same = p.zone === myZone;
            const d = same ? Math.round(Math.hypot(p.x - selfPos().x, p.z - selfPos().z)) : null;
            const where = `${p.zone ? '🚇' : '📍'} ${escHtml(zoneName(p.zone))}${same ? ` · ${d}m` : ''}`;
            return `
            <li class="p-row">
              <div class="p-info">
                <div class="p-title">
                  <span class="p-swatch" style="background:${escHtml(p.color)}"></span>
                  <strong>${escHtml(p.name)}</strong>
                </div>
                <small>${where}</small>
              </div>
            </li>`;
          }
          const spot = nearestSpotLabel(p.x, p.z);
          const dx = p.x - player.position.x;
          const dz = p.z - player.position.z;
          const dist = Math.round(Math.hypot(dx, dz));
          const dir = dist > 3 ? (en ? `${compassDir(dx, dz)} ${dist}m` : `${compassDir(dx, dz)}쪽 ${dist}m`) : (en ? 'Right here' : '바로 옆');
          const statusBadge = p.riding
            ? (en ? ' · 🚲 Riding' : ' · 🚲 바이크 탑승 중')
            : p.afk
              ? (en ? ' · 💤 AFK' : ' · 💤 자리비움')
              : p.sit
                ? (en ? ' · 🧘 Sitting' : ' · 🧘 휴식 중')
                : '';
          const nearText = en ? `Near ${escHtml(spot.name)} (${spot.dist}m)` : `${escHtml(spot.name)} 근처 (${spot.dist}m)`;
          return `
            <li class="p-row">
              <div class="p-info">
                <div class="p-title">
                  <span class="p-swatch" style="background:${escHtml(p.color)}"></span>
                  <strong>${escHtml(p.name)}</strong>
                  <span class="p-dir">${escHtml(dir)}</span>
                </div>
                <small>📍 ${nearText}${statusBadge}</small>
              </div>
              <div class="p-actions">
                <button type="button" class="p-btn" data-peer-look="${escHtml(p.id)}" title="${en ? 'Look toward player' : '그 방향 바라보기'}">${en ? 'Look' : '방향'}</button>
                <button type="button" class="p-btn go" data-peer-go="${escHtml(p.id)}" title="${en ? 'Teleport next to player' : '그 플레이어 옆으로 이동'}">${en ? 'Go' : '이동'}</button>
              </div>
            </li>`;
        })
        .join('')
    : `<li class="p-empty">${en ? 'No other players online right now.<br><small>Share the link with friends or your community!</small>' : '현재 다른 접속자가 없습니다.<br><small>친구나 커뮤니티에 링크를 공유해 보세요!</small>'}</li>`;

  const myNearText = en ? `Near ${escHtml(mySpot.name)} (${mySpot.dist}m)` : `${escHtml(mySpot.name)} 근처 (${mySpot.dist}m)`;
  const listHtml = `
    <li class="p-row me">
      <div class="p-info">
        <div class="p-title">
          <span class="p-swatch" style="background:${escHtml(me.color || '#4f7cff')}"></span>
          <strong>${escHtml(me.name || (en ? 'Me' : '나'))}</strong>
          <span class="p-me-badge">${en ? 'ME' : '나'}</span>
        </div>
        <small>📍 ${myNearText}</small>
      </div>
    </li>
    ${peerRows}`;

  const headText = en ? `🟢 Online Players (${peers.length + 1})` : `🟢 실시간 접속자 (${peers.length + 1}명)`;
  const footText = en ? 'Player locations & directions are also shown on the bottom-right minimap' : '우측 하단 미니맵에도 접속자 위치·방향이 표시됩니다';
  let listEl = presencePanel.querySelector('.p-list');
  if (!listEl) {
    presencePanel.innerHTML = `
      <div class="p-head">
        <span class="p-head-title">${headText}</span>
        <button type="button" class="p-close" data-presence-close="1" aria-label="Close">✕</button>
      </div>
      <ul class="p-list">${listHtml}</ul>
      <div class="p-foot">${footText}</div>`;
  } else {
    const prevScroll = listEl.scrollTop;
    const headTitle = presencePanel.querySelector('.p-head-title');
    if (headTitle) headTitle.textContent = headText;
    const footEl = presencePanel.querySelector('.p-foot');
    if (footEl) footEl.textContent = footText;
    listEl.innerHTML = listHtml;
    listEl.scrollTop = prevScroll;
  }
}

function setPresenceOpen(next) {
  if (!presencePanel) return;
  presenceOpen = next;
  presencePanel.hidden = !presenceOpen;
  statusEl?.classList.toggle('open', presenceOpen);
  clearInterval(presenceTimer);
  if (presenceOpen) {
    renderPresencePanel();
    presenceTimer = setInterval(renderPresencePanel, 1000);
  }
}

statusEl?.addEventListener('click', () => setPresenceOpen(!presenceOpen));
statusEl?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    setPresenceOpen(!presenceOpen);
  }
});

presencePanel?.addEventListener('click', (e) => {
  if (e.target.closest('[data-presence-close]')) {
    setPresenceOpen(false);
    return;
  }
  const lookBtn = e.target.closest('[data-peer-look]');
  if (lookBtn) {
    const peer = remotes.list().find((p) => p.id === lookBtn.dataset.peerLook);
    if (!peer) return;
    const dx = peer.x - player.position.x;
    const dz = peer.z - player.position.z;
    if (Math.hypot(dx, dz) > 0.1) {
      setMode('follow');
      cam.yaw = Math.atan2(-dx, -dz);
      cam.pitch = 0.22;
      player.rotation.y = Math.atan2(dx, dz);
    }
    return;
  }
  const goBtn = e.target.closest('[data-peer-go]');
  if (goBtn) {
    const peer = remotes.list().find((p) => p.id === goBtn.dataset.peerGo);
    if (!peer) return;
    if (bikes.riding) dismountBike();
    let tx = peer.x + 2.2;
    let tz = peer.z + 1.2;
    for (let a = 0; a < Math.PI * 2; a += 0.6) {
      const cx = peer.x + Math.cos(a) * 2.4;
      const cz = peer.z + Math.sin(a) * 2.4;
      if (!world.isBlocked(cx, cz)) {
        tx = cx;
        tz = cz;
        break;
      }
    }
    const ty = terrain ? terrain.getGroundHeight(tx, tz, peer.y || 0) : 0;
    player.position.set(tx, ty, tz);
    const dx = peer.x - tx;
    const dz = peer.z - tz;
    player.rotation.y = Math.atan2(dx, dz);
    setMode('follow');
    cam.yaw = Math.atan2(-dx, -dz);
    cam.pitch = 0.25;
    rememberPlace(true);
    renderPresencePanel();
  }
});

let lastPresenceRawStatus = '';
function paintPresenceStatus(s = lastPresenceRawStatus) {
  lastPresenceRawStatus = s;
  if (!statusEl) return;
  if (!s) {
    statusEl.innerHTML = '';
    statusEl.className = '';
    return;
  }
  const en = isEn();
  const m = String(s).match(/^(현재 접속자\s*)(\d+)명$/);
  if (m) {
    statusEl.className = 'is-live' + (presenceOpen ? ' open' : '');
    const lbl = en ? 'Online ' : m[1];
    const cnt = en ? m[2] : `${m[2]}명`;
    statusEl.innerHTML = `<span class="live-dot" aria-hidden="true"></span><span class="live-label">${lbl}</span><strong class="live-count">${cnt}</strong><span class="live-caret" aria-hidden="true">▾</span>`;
  } else {
    const trStatus = en
      ? (s.includes('확인 중') ? 'Connecting…' : s.includes('다른 탭') ? 'Active in another tab' : s.includes('끊김') ? 'Reconnecting…' : s)
      : s;
    statusEl.className = (/끊김|재시도/.test(s) ? 'is-warn' : 'is-wait') + (presenceOpen ? ' open' : '');
    statusEl.innerHTML = `<span class="live-dot" aria-hidden="true"></span><span class="live-label">${trStatus}</span>`;
  }
  if (presenceOpen) renderPresencePanel();
}
presence.on('status', (s) => paintPresenceStatus(s));
onHoldings(() => {
  for (const { id, ride } of giftRides) ride.setStock(holdingQty(id));
  inventory?.refresh();
});
presence.on('time', (m) => serverClock.add(m)); // [subway-sync]
presence.on('welcome', (m) => {
  if (m.weather === 'rain' || m.weather === '') atmosphere.setSharedWeather(m.weather);
  if (Array.isArray(m.gifts)) replaceHoldings(m.gifts);
  inventory?.refresh();
});
// [economy] 산 탈것: 구매 성공 → 서버에 보유 다시 요청 → 받은 보유로 교체(재접속 없이 바로 탈 수 있음)
presence.on('holdings', (m) => {
  if (Array.isArray(m.gifts)) replaceHoldings(m.gifts);
  inventory?.refresh();
});
addEventListener('bw:econ-owned', () => presence.syncGifts?.());
let giftWait = 0;
presence.on('gift', (m) => {
  clearTimeout(giftWait);
  const def = giftItem(m.item);
  if (!def) return;
  const en = isEn();
  const label = en ? def.enName : def.name;
  const unit = Math.max(1, Math.floor(Number(m.unit) || giftUnit(def.id)));
  if (!m.ok) {
    const msg = {
      offline: en ? 'That player is not in this region.' : '같은 지역에 접속 중인 상대가 아닙니다.',
      not_owner: en ? `Not enough ${label} to gift.` : `선물할 ${label}이 부족합니다.`,
      not_found: en ? 'Could not find that player.' : '상대 계정을 찾지 못했습니다.',
      bad_item: en ? 'This item cannot be gifted.' : '선물할 수 없는 아이템입니다.',
      bad_phone: en ? 'Enter an 11-digit mobile number starting with 010.' : '010으로 시작하는 11자리 번호를 입력해 주세요.',
      phone_mismatch: en ? 'That number does not match this player. The gift was not sent.' : '전화번호가 그 사람과 같지 않습니다. 선물은 넘어가지 않았습니다.',
    }[m.error] || (en ? 'Could not send the gift.' : '선물을 전달하지 못했습니다.');
    inventory?.notify(msg);
    return;
  }
  const left = typeof m.qty === 'number'
    ? setHoldingQty(def.id, m.qty)
    : setHoldingQty(def.id, m.mine ? holdingQty(def.id) + unit : Math.max(holdingQty(def.id) - unit, 0));
  inventory?.notify('');
  myBubble.say(
    m.mine
      ? (en
        ? `${m.fromName || 'Someone'} gifted you ${unit} ${label} · you have ×${left}`
        : `${m.fromName || '누군가'}님이 ${label} ${unit}개를 선물했습니다 · 보유 ×${left}`)
      : (en
        ? `Gifted ${unit} ${label} to ${m.toName || 'them'} · left ×${left}`
        : `${m.toName || '상대'}님에게 ${label} ${unit}개를 선물했습니다 · 남은 ×${left}`),
    5000,
  );
  emitMyStateNow();
});
presence.on('weather', (m) => atmosphere.setSharedWeather(m.mode));
const sms = createSms();
// [accounts] 구글 로그인 칩 — ?accounts=1 (또는 VITE_ACCOUNTS=1) 일 때만 불러온다. 기본은 아무것도 안 바뀜.
if (accountsOn()) import('./account/ui.js').then((m) => m.mountAccount({ sms })).catch(() => {});
function resolveAdminTank() {
  if (isLocalEnv) {
    const q = (params.get('tank') || '').toLowerCase();
    if (q === 'red' || q === 'black') return q;
  }
  const s = sms.session;
  if (!s || s.off || !s.isAdmin) return null;
  return s.bikeTank === 'black' ? 'black' : 'red';
}
getAdminBikeTank = () => resolveAdminTank() || 'red';
canRideAdminBike = () =>
  (isLocalEnv && (params.has('shot') || params.has('tank'))) ||
  Boolean(sms.session && !sms.session.off && sms.session.isAdmin); // [bike] 실서버는 번호 서버에서 인증된 관리자 세션만 탑승
function syncRainControl() {
  atmosphere.setRainAllowed(canRideAdminBike());
}
atmosphere.setRainRequest(() => {
  if (!canRideAdminBike()) return;
  presence.sendWeather(atmosphere.state.override === 'rain' ? '' : 'rain');
});
syncRainControl();
const handset = mountHandset({ sms });
let noticePopup = null; // [notice-popup]
const board = mountBoard({ sms, getMe: () => me, onOpen: () => noticePopup?.markSeen() });
noticePopup = createNoticePopup({
  params,
  // 게시판 공지 탭과 같은 소스(서버 /board 또는 로컬 테스트 게시판). 실패하면 팝업 없음.
  fetchNotices: async () => (await sms.board('list', { category: 'notice', page: 1 }))?.items || [],
  open: () => !!board.openNotices?.(),
  busy: () => {
    try {
      const b = document.body.classList;
      return !joined || b.contains('in-gate') || b.contains('in-lobby') || b.contains('cc-open') || board.open || handset.open ||
        !!cameraApp?.open || !!donationBoards.open || !!ride?.active || !!adminBike?.riding || !!giftRiding();
    } catch { return true; }
  },
});
function requestGift(itemId) {
  return (peerId, phone) => {
    if (holdingQty(itemId) < giftUnit(itemId)) return;
    const en = isEn();
    clearTimeout(giftWait);
    inventory?.notify(en ? 'Checking the number…' : '전화번호를 확인하는 중…');
    giftWait = setTimeout(() => {
      inventory?.notify(en ? 'The gift server did not respond. Deploy the phone server update first.' : '선물 서버가 응답하지 않았습니다. 번호 서버 업데이트가 필요합니다.');
    }, 5000);
    presence.sendGift(itemId, peerId, phone);
  };
}
// 꺼내거나 탑승하는 아이템만 여기 등록한다. 나머지는 카탈로그 수량만으로 선물함에 나타난다.
const customGiftIds = new Set([ROADBIKE_GIFT_ID, ROADBIKE_WHITE_GIFT_ID, SUPERBIKE_GIFT.id]);
const plainGifts = GIFT_ITEMS.filter((def) => !customGiftIds.has(def.id)).map((def) => ({
  id: def.id,
  category: 'gift',
  icon: def.icon || '🎁',
  name: def.name,
  enName: def.enName || def.name,
  giftUnit: giftUnit(def.id),
  unitName: def.unitName || '개',
  isAvailable: () => joined && holdingQty(def.id) > 0,
  getQty: () => holdingQty(def.id),
  canGift: () => holdingQty(def.id) >= giftUnit(def.id),
  getStatusText(en) {
    const n = holdingQty(def.id);
    const u = giftUnit(def.id);
    const word = def.unitName || '개';
    return en ? `Held ×${n} · each gift sends ${u}` : `보유 ×${n} · 한 번에 ${u}${word}`;
  },
  onGift: requestGift(def.id),
}));
inventory = mountInventory({
  capacity: 4,
  isReady: () => joined,
  getOwnerLabel: () => me.name || sms.session?.display || '',
  getPeers: () => remotes.list({ all: true }).map((p) => ({ id: p.id, name: p.name })), // [zone] 역 안 사람 포함
  items: [
    ...(adminBike
    ? [
        {
          id: 'admin-cruiser',
          icon: '🏍️',
          name: 'Admin Cruiser',
          enName: 'Admin Cruiser',
          isAvailable: () => joined && canRideAdminBike(),
          isActive: () => Boolean(adminBike.summoned || adminBike.riding),
          isRiding: () => Boolean(adminBike.riding),
          getBadge(en) {
            const isRed = getAdminBikeTank() === 'red';
            return {
              color: isRed ? '#c9182b' : '#252830',
              text: isRed ? (en ? 'RED TANK' : '레드 탱크') : (en ? 'BLACK TANK' : '블랙 탱크'),
            };
          },
          getStatusText(en) {
            if (adminBike.riding) return en ? 'Riding · Space Wheelie · F Dismount / Click to stow' : '탑승 중 · Space 앞바퀴 들기 · F 하차 / 누르면 수납';
            if (adminBike.summoned) return en ? 'Parked nearby · F to ride / Click to stow' : '소환됨 · 근처에서 F 탑승 / 누르면 수납';
            return en ? 'Summon next to you & press F to ride' : '내 옆에 꺼내 세워두고 F로 탑승';
          },
          getActionLabel(en, { active }) {
            return active ? (en ? 'Stow' : '수납') : (en ? 'Summon' : '꺼내기');
          },
          onUse() {
            if (bikes.riding) dismountBike();
            dismountGiftRides();
            if (mySit) {
              standUpFromSeat();
              renderEmoteBar();
            }
            wakeFromAfk();
            adminBike.toggleSummon();
            emitMyStateNow();
          },
        },
      ]
    : []),
    ...giftRides.map(({ id, ride: bike }) => {
      const def = giftItem(id);
      return {
          id,
          category: 'gift',
          icon: def?.icon || '🎁',
          name: def?.name || id,
          enName: def?.enName || id,
          isAvailable: () => joined && holdingQty(id) > 0,
          giftUnit: giftUnit(id),
          unitName: def?.unitName || '대',
          isActive: () => Boolean(bike.summoned || bike.riding),
          isRiding: () => Boolean(bike.riding),
          getQty: () => holdingQty(id),
          canGift: () => holdingQty(id) >= giftUnit(id),
          getStatusText(en) {
            const n = bike.stock;
            if (bike.riding) return en ? `Riding · stock ×${n} · F dismount / click to stow` : `탑승 중 · 보유 ×${n} · F 하차 / 누르면 수납`;
            if (bike.summoned) return en ? `Parked · stock ×${n} · F to ride / click to stow` : `세워 둠 · 보유 ×${n} · F 탑승 / 누르면 수납`;
            return en ? `Stock ×${n} · summon beside you · gift sends 1` : `보유 ×${n} · 꺼내 세우기 · 선물은 1대씩`;
          },
          getActionLabel(en, { active }) {
            return active ? (en ? 'Stow' : '수납') : (en ? 'Summon' : '꺼내기');
          },
          onUse() {
            if (bike.stock < 1) return;
            if (bikes.riding) dismountBike();
            if (adminBike?.riding) adminBike.dismount();
            dismountGiftRides();
            if (mySit) {
              standUpFromSeat();
              renderEmoteBar();
            }
            wakeFromAfk();
            bike.toggleSummon();
            emitMyStateNow();
          },
          onGift: requestGift(id),
      };
    }),
    ...plainGifts,
  ],
});
// [memory] 로드바이크 림·타이어 데칼은 지연 생성 — 인벤토리(꺼내기 버튼)에 다가가면 유휴 시간에 미리 그려 둔다.
{
  const warm = () => { if (giftRides.some((g) => g.id === ROADBIKE_GIFT_ID || g.id === ROADBIKE_WHITE_GIFT_ID)) prewarmRoadBikeDecals(); };
  const orb = document.getElementById('inventory-orb');
  orb?.addEventListener('pointerenter', warm);
  orb?.addEventListener('pointerdown', warm);
  addEventListener('keydown', (e) => { if (e.code === 'KeyI') warm(); });
}
function applySession(session) {
  const place = session?.place;
  if (!place) return;
  let px = Number(place.x) || 0;
  let pz = Number(place.z) || 0;
  let py = Number(place.y) || 0;
  // 이전 위치에 구조물(전광판·분수대 등)이 새로 생겨 막혀 있으면 가장 가까운 안전 위치로 자동 이동
  if (world.isBlocked(px, pz) || world.onRoad(px, pz)) {
    for (let r = 0.6; r < 14; r += 0.5) {
      let found = false;
      for (let a = 0; a < Math.PI * 2; a += 0.45) {
        const cx = px + Math.cos(a) * r;
        const cz = pz + Math.sin(a) * r;
        if (!world.isBlocked(cx, cz) && !world.onRoad(cx, cz)) {
          px = cx;
          pz = cz;
          py = terrain ? terrain.getGroundHeight(cx, cz, py) : 0;
          found = true;
          break;
        }
      }
      if (found) break;
    }
  }
  player.position.set(px, py, pz);
  player.rotation.y = place.ry || 0;
}
const globeBtn = document.getElementById('btn-globe');
const leaveBtn = document.getElementById('btn-leave');
if (globeBtn) globeBtn.hidden = !joined;
leaveBtn.hidden = !joined;
const reopenGate = () => {
  if (mobileMode) { // [mobile] 모바일은 지구본 대신 모바일 시작화면으로 (전체 리로드는 UX 결정 — 바꾸지 않음)
    playAlive(false);
    const u = new URL(location.href);
    for (const k of ['enter', 'passport', 'from', 'at']) u.searchParams.delete(k);
    location.href = u.toString();
    return;
  }
  document.body.classList.remove('in-lobby');
  document.body.classList.add('in-gate');
  openWorldGate({ onEnter: handleGateEnter });
};
function jeongjaBump24Spot() {
  const st = jeongjaBp24Prep.find((s) => s.id === BUMP24_JEONGJA_AT) || jeongjaBp24Prep[0];
  if (!st) return null;
  const info = bp24DoorInfo(st);
  let x = info.x, z = info.z;
  if (world.isBlocked(x, z) || world.onRoad(x, z)) {
    const ox = -st.b[0], oz = -st.b[1];
    for (let d = 0.4; d <= 2.4; d += 0.4) {
      const nx = info.x + ox * d, nz = info.z + oz * d;
      if (!world.isBlocked(nx, nz) && !world.onRoad(nx, nz)) { x = nx; z = nz; break; }
    }
  }
  return { x, z, face: info.face, yawIn: info.yawIn };
}
function landBump24Jeongja() {
  if (region.id !== 'jeongja' || atQuery !== BUMP24_JEONGJA_AT) return false;
  const spot = jeongjaBump24Spot();
  if (!spot) return false;
  player.position.set(spot.x, terrain ? terrain.getGroundHeight(spot.x, spot.z, 0) : 0, spot.z);
  player.rotation.y = spot.yawIn;
  cam.yaw = spot.face; cam.pitch = -0.06; cam.dist = 6.5; // 맞은편 건물에 들어가지 않고 차도에서 간판을 보게
  setViewMode('follow');
  return true;
}
function landArcade() {
  if (region.id !== 'jeongja') return false; // 서현·정자점 좌표가 스타베이스에 나타나지 않게
  const spot = arcadeAtSpot(atQuery);
  if (!spot) return false;
  player.position.set(spot.x, terrain ? terrain.getGroundHeight(spot.x, spot.z, 0) : 0, spot.z);
  player.rotation.y = spot.yaw || 0;
  cam.yaw = spot.face ?? Math.PI; cam.pitch = -0.06; cam.dist = 7;
  setViewMode('follow');
  return true;
}
function landDepot() { // [depot] ?at=depot → 범창고 입구 앞. 정자가 아니면 무시
  if (region.id !== 'jeongja' || atQuery !== DEPOT_AT || !depot) return false;
  const { x, z } = DEPOT_SPAWN;
  player.position.set(x, terrain ? terrain.getGroundHeight(x, z, 0) : 0, z);
  player.rotation.y = DEPOT_SPAWN.yaw;
  cam.yaw = DEPOT_SPAWN.face; cam.pitch = 0.18; cam.dist = 9;
  setViewMode('follow');
  return true;
}
function landBump24At() {
  if (region.id !== 'jeongja' || !atQuery || atQuery === BUMP24_JEONGJA_AT) return false;
  const spot = bump24AtSpot(atQuery);
  if (!spot) return false;
  const st = jeongjaBp24Prep.find((s) => s.id === spot.id);
  let x = spot.x, z = spot.z, yaw = 0, face = Math.PI;
  if (st) {
    const info = bp24DoorInfo(st);
    x = info.x; z = info.z; yaw = info.yawIn; face = info.face;
    if (world.isBlocked(x, z) || world.onRoad(x, z)) {
      const ox = -st.b[0], oz = -st.b[1];
      for (let d = 0.4; d <= 2.4; d += 0.4) {
        const nx = info.x + ox * d, nz = info.z + oz * d;
        if (!world.isBlocked(nx, nz) && !world.onRoad(nx, nz)) { x = nx; z = nz; break; }
      }
    }
  }
  player.position.set(x, terrain ? terrain.getGroundHeight(x, z, 0) : 0, z);
  player.rotation.y = yaw;
  cam.yaw = face; cam.pitch = -0.06; cam.dist = 6.5;
  setViewMode('follow');
  return true;
}
async function completeWorldJoin(name, look, session) {
  setPassportActive(true);
  me.name = name; me.color = look.color; me.look = look;
  mySit = ''; myAfk = false; myEmote = ''; myEmoteUntil = 0; idleTime = 0;
  wear(look);
  const picked = explicitPick;
  explicitPick = false;
  const continued = continueEntry || takeContinue(); continueEntry = false; // [pickfirst] PC gateOpts.continue · 모바일 '계속하기'
  const rp = resumePlace ?? takeResumePlace(); resumePlace = null; // [econ-mobile] 모바일은 시작화면이 넘겨준 자리 (역을 직접 고르면 entrySpawn 이 무시)
  const spawn = entrySpawn({ resume: rp, bounds: corridor?.bounds || world.bounds, inWater: world.inWater, picked, continued, sessionPlace: session?.place || null, at: corridorAt, placeOf: arriveTravel ? (id) => arriveTravel.placeOf(id) : null, fix: arriveFix, pickFirst });
  // [namsan] [hangang] 저장 자리·역 도착이 남산/한강이면 메시를 먼저 짓는다
  if (corridor?.ensureNear) {
    let ex, ez;
    if (spawn.kind === 'resume' && rp && Number.isFinite(rp.x)) { ex = rp.x; ez = rp.z; }
    else if (spawn.kind === 'session' && session?.place && Number.isFinite(session.place.x)) { ex = session.place.x; ez = session.place.z; }
    else if (spawn.kind === 'station' && Number.isFinite(spawn.x)) { ex = spawn.x; ez = spawn.z; }
    else if (corridorAt && arriveTravel) {
      const d = arriveTravel.placeOf(corridorAt);
      if (d && Number.isFinite(d.x)) { ex = d.x; ez = d.z; }
    }
    if (Number.isFinite(ex)) await corridor.ensureNear(ex, ez, { urgent: true });
  }
  if (landArcade() || landBump24Jeongja() || landBump24At() || landDepot()) { arriveTravel?.cancel?.(); corridorAt = null; } // [arcade] [bump24-stores]
  else if (spawn.kind === 'resume') { arriveTravel?.cancel?.(); corridorAt = null; applySession({ place: rp }); }
  else if (spawn.kind === 'session') { if (spawn.stay) { arriveTravel?.cancel?.(); corridorAt = null; } applySession(session); }
  else if (spawn.kind === 'station') placeHiddenAt(spawn.x, spawn.z); // [arrivefix] ① 정자 기본 위치가 아니라 그 역 출구에 숨긴 채로
  else player.position.copy(pos);
  arriving = spawn.hidden;
  const seq = ++arriveSeq;
  player.visible = !arriving;
  nameTag.hidden = arriving;
  nameTag.el.textContent = name;
  nameTag.el.classList.remove('is-afk');
  renderEmoteBar();
  document.body.classList.remove('in-gate', 'in-lobby');
  if (globeBtn) globeBtn.hidden = false;
  leaveBtn.hidden = false;
  handset.signIn();
  me.phone = sms.session?.phone || '';
  presence.connect(me);
  joined = true;
  playAlive(true);
  bgm?.enter(); // [bgm] 입장: opening_day 부터 (사용자 입력이 아직 없었으면 첫 클릭/키 입력 때)
  adminBike?.refreshStyle?.();
  inventory?.refresh();
  syncRainControl();
  trackEvent('world_join', { region: region.id, has_pin: !!session?.hasPin, resumed: !!session?.place });
  const toStation = !!corridorAt;
  const arrive = corridorArrive?.(); // [corridor]
  // [bp24-poster] 게임 입장 뒤 이벤트 포스터를 한 번 띄우고, 닫힌 다음에 공지 팝업 예약 (둘이 겹치지 않게)
  if (!bp24PosterTried) {
    bp24PosterTried = true;
    setTimeout(() => {
      import('./notice/posterPopup.js').then(async (m) => {
        const poster = m.showPoster();
        if (poster?.closed) await poster.closed;
      }).catch(() => {}).finally(() => noticePopup?.schedule());
    }, 800);
  } else noticePopup?.schedule(); // [notice-popup] 입장 1.5초 후, 안 본 공지가 있을 때만 게시판 공지 탭 1회
  if (picked && !toStation) { try { rememberPlace(true); } catch {} } // 고른 기본 스폰을 새 마지막 위치로 저장 (역 이동은 teleport 가 저장)
  if (!arriving) return undefined;
  // [arrivefix] ② 그 역 타일이 지어지고 출구 앞 인도로 옮겨질 때까지(최대 8초) 숨김 유지 → ③ 보이기. 호출한 쪽은 이걸 기다린 뒤 로딩 화면을 닫는다
  return withArriveCap(arrive).then((why) => {
    if (seq !== arriveSeq || !arriving) return why;
    arriving = false;
    if (!joined) return why;
    player.visible = true;
    nameTag.hidden = false;
    emitMyStateNow();
    rememberPlace(true);
    return why;
  });
}
// [arrivefix] 숨긴 채로 (x,z) 에 세우기 — 프레임 스트리머가 출발지 대신 이 근처 타일을 받는다
let bp24PosterTried = false; // [bp24-poster] 페이지당 한 번만
function placeHiddenAt(x, z) {
  player.position.set(x, terrain ? terrain.getGroundHeight(x, z, 0) : 0, z);
  player.visible = false;
}
joinWithPassport = async () => {
  const passport = readSavedPassport();
  if (!passport) {
    if (arrivalFlightScreen) {
      await arrivalFlightScreen.finish();
      arrivalFlightScreen = null;
    }
    startLobby?.();
    return;
  }
  const screen = arrivalFlightScreen || getEnterScreen();
  if (!arrivalFlightScreen) {
    // 같은 동네 재입장(여권): 비행기 문구가 아니라 처음 입장할 때와 같은 로딩 문구
    screen.show(getEnterLines(entryRegion()));
  }
  arrivalFlightScreen = null;
  document.body.classList.remove('in-gate', 'in-lobby');
  // [arrivefix] 로그인 상태 역 입장: 서버 입장 요청과 그 역 타일 받기를 동시에 (먼저 숨긴 채로 역 출구에 세워 스트리머도 그쪽을 본다)
  // [pickfirst] '계속하기'는 저장 자리라 역 출구에 미리 세우지 않음
  if (arriveFix && corridorAt && !resumePlace && !(pickFirst && continueEntry) && arriveTravel) {
    const d = arriveTravel.placeOf(corridorAt);
    if (d && !d.home && Number.isFinite(d.x)) { placeHiddenAt(d.x, d.z); arriveTravel.prewarm?.(corridorAt); }
  }
  let session = null;
  try {
    session = await sms.enter({ name: passport.name, look: passport.look, preview: false });
  } catch {
    session = { off: true, name: passport.name, look: passport.look, place: null };
  }
  await completeWorldJoin(session?.name || passport.name, sanitizeLook(session?.look || passport.look), session);
  await screen.finish();
};
startLobby = async () => {
  document.body.classList.remove('in-gate');
  document.body.classList.add('in-lobby');
  if (uiV2) await uiV2.beforeLobby({ at: corridorAt, go: (id) => travel?.go(id) }); // [ui-v2] 입장 카드 뒤 = 고른 역 장면 (로딩 화면 아래에서 이동)
  if (arrivalFlightScreen) {
    const s = arrivalFlightScreen;
    arrivalFlightScreen = null;
    await s.finish();
  }
  openLobby({
    sms,
    region: entryRegion(), // [corridor] 고른 역 이름으로 로비 제목·로딩 문구
    onBack: reopenGate,
    onJoin(name, look, session) {
      return completeWorldJoin(name, look, session); // [arrivefix] 역 도착 약속 → 로비가 기다린 뒤 로딩 화면을 닫는다
    },
  });
};
if (passportQueued) joinWithPassport();
else if (lobbyQueued) startLobby();
if (joined) {
  me.phone = sms.session?.phone || '';
  presence.connect(me);
}

// --- 채팅 & 주변 대화 전체보기 로그 ---
const chatForm = document.getElementById('chat'), chatInput = document.getElementById('chat-input');
const chatLogToggle = document.getElementById('chat-log-toggle');
const chatUnreadEl = document.getElementById('chat-unread');
const chatLogPanel = document.getElementById('chat-log-panel');
const chatLogs = [];
const MAX_CHAT_LOGS = 200;
const CHAT_PAGE = 40;
let chatSeq = 0;
let chatFromId = 0;
let chatLogOpen = false;
let chatIncludeNpc = false;
let chatUnread = 0;
let chatPendingNew = 0;
let chatStickToBottom = true;
let chatLoadingOlder = false;

function syncChatUnread() {
  if (!chatUnreadEl) return;
  if (chatUnread > 0 && !chatLogOpen) {
    chatUnreadEl.hidden = false;
    chatUnreadEl.textContent = chatUnread > 99 ? '99+' : String(chatUnread);
  } else {
    chatUnreadEl.hidden = true;
  }
}

function filteredChatLogs() {
  return chatIncludeNpc ? chatLogs : chatLogs.filter((item) => item.kind !== 'npc');
}

function chatWindowStart(filtered) {
  if (!chatFromId) return Math.max(0, filtered.length - CHAT_PAGE);
  const idx = filtered.findIndex((item) => item.id >= chatFromId);
  return idx < 0 ? 0 : idx;
}

function pinChatWindow() {
  if (chatFromId) return;
  const filtered = filteredChatLogs();
  const start = Math.max(0, filtered.length - CHAT_PAGE);
  if (filtered[start]) chatFromId = filtered[start].id;
}

function syncChatNewBtn(en = isEn()) {
  const btn = chatLogPanel?.querySelector('[data-chat-latest]');
  if (!btn) return;
  const n = chatPendingNew;
  btn.hidden = n <= 0;
  btn.textContent = n > 1
    ? (en ? `New messages ${n} ↓` : `새 메시지 ${n} ↓`)
    : (en ? 'New messages ↓' : '새 메시지 ↓');
}

function onChatListScroll() {
  if (chatLoadingOlder) return;
  const listEl = chatLogPanel?.querySelector('.c-list');
  if (!listEl) return;
  const atBottom = listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight <= 16;
  if (atBottom) {
    chatStickToBottom = true;
    if (chatPendingNew) {
      chatPendingNew = 0;
      syncChatNewBtn();
    }
    return;
  }
  if (chatStickToBottom) {
    chatStickToBottom = false;
    pinChatWindow();
  }
  if (listEl.scrollTop <= 40) loadOlderChat();
}

function loadOlderChat() {
  if (chatLoadingOlder) return;
  const listEl = chatLogPanel?.querySelector('.c-list');
  if (!listEl) return;
  const filtered = filteredChatLogs();
  const start = chatWindowStart(filtered);
  if (start <= 0) return;
  chatLoadingOlder = true;
  const prevHeight = listEl.scrollHeight;
  const prevTop = listEl.scrollTop;
  chatFromId = filtered[Math.max(0, start - CHAT_PAGE)].id;
  renderChatLogPanel({ scrollMode: 'prepend', prevHeight, prevTop });
  requestAnimationFrame(() => { chatLoadingOlder = false; });
}

function renderChatLogPanel({ scrollMode, prevHeight = 0, prevTop = 0 } = {}) {
  if (!chatLogPanel || !chatLogOpen) return;
  if (!scrollMode) scrollMode = chatStickToBottom ? 'bottom' : 'preserve';
  const en = isEn();
  const filtered = filteredChatLogs();
  const start = chatWindowStart(filtered);
  const visibleLogs = filtered.slice(start);
  const rowsHtml = visibleLogs.length
    ? visibleLogs
        .map((item) => {
          const badge =
            item.kind === 'me'
              ? `<span class="c-badge me">${en ? 'ME' : '나'}</span>`
              : item.kind === 'npc'
                ? '<span class="c-badge npc">NPC</span>'
                : `<span class="c-swatch" style="background:${escHtml(item.color || '#20c997')}"></span>`;
          return `
            <li class="c-row ${escHtml(item.kind)}">
              <div class="c-meta">
                <div class="c-who">
                  ${badge}
                  <strong>${escHtml(item.name)}</strong>
                </div>
                <time class="c-time">${escHtml(item.time)}</time>
              </div>
              <p class="c-text">${escHtml(item.text)}</p>
            </li>`;
        })
        .join('')
    : `<li class="c-empty">${
        chatIncludeNpc
          ? (en ? 'No nearby (30m) messages yet.' : '아직 근처(30m)에서 들린 대화가 없습니다.')
          : (en
              ? 'No player messages yet.<br><small>Say hi to nearby players (30m) or turn on <b>Include NPCs</b> above!</small>'
              : '아직 주고받은 플레이어 대화가 없습니다.<br><small>근처(30m) 접속자와 인사하거나 상단의 <b>NPC 대사 포함</b>을 켜보세요!</small>')
      }</li>`;

  const headTitleHtml = en ? '💬 Nearby Chat Log <small>(30m)</small>' : '💬 주변 대화 전체보기 <small>(30m)</small>';
  const npcToggleText = en ? '🗣️ Include NPCs' : '🗣️ NPC 대사 포함';
  const newBtnHtml = `<button type="button" class="c-new" data-chat-latest="1" hidden>${en ? 'New messages ↓' : '새 메시지 ↓'}</button>`;
  let listEl = chatLogPanel.querySelector('.c-list');
  let anchor = null;
  if (listEl && scrollMode === 'prepend') anchor = { h: prevHeight, t: prevTop };
  else if (listEl && scrollMode === 'preserve') anchor = { t: listEl.scrollTop };
  if (!listEl) {
    chatLogPanel.innerHTML = `
      <div class="c-head">
        <span class="c-title">${headTitleHtml}</span>
        <div class="c-head-actions">
          <button type="button" class="c-npc-toggle${chatIncludeNpc ? ' on' : ''}" data-chat-npc-toggle="1" aria-pressed="${chatIncludeNpc}">
            ${npcToggleText}
          </button>
          <button type="button" class="c-close" data-chat-close="1" aria-label="Close">✕</button>
        </div>
      </div>
      <div class="c-list-wrap">
        <ul class="c-list">${rowsHtml}</ul>
        ${newBtnHtml}
      </div>`;
    listEl = chatLogPanel.querySelector('.c-list');
    listEl.addEventListener('scroll', onChatListScroll);
  } else {
    const titleEl = chatLogPanel.querySelector('.c-title');
    if (titleEl) titleEl.innerHTML = headTitleHtml;
    const npcBtn = chatLogPanel.querySelector('[data-chat-npc-toggle]');
    if (npcBtn) {
      npcBtn.textContent = npcToggleText;
      npcBtn.classList.toggle('on', chatIncludeNpc);
      npcBtn.setAttribute('aria-pressed', String(chatIncludeNpc));
    }
    listEl.innerHTML = rowsHtml;
  }
  if (scrollMode === 'bottom') listEl.scrollTop = listEl.scrollHeight;
  else if (anchor?.h != null) listEl.scrollTop = anchor.t + (listEl.scrollHeight - anchor.h);
  else if (anchor) listEl.scrollTop = anchor.t;
  listEl.classList.toggle('fade-old', listEl.scrollHeight > listEl.clientHeight + 4);
  syncChatNewBtn(en);
}

function setChatLogOpen(next) {
  if (!chatLogPanel) return;
  chatLogOpen = next;
  chatLogPanel.hidden = !chatLogOpen;
  chatLogToggle?.classList.toggle('open', chatLogOpen);
  chatLogToggle?.setAttribute('aria-expanded', String(chatLogOpen));
  if (chatLogOpen) {
    chatUnread = 0;
    chatPendingNew = 0;
    chatFromId = 0;
    chatStickToBottom = true;
    syncChatUnread();
    renderChatLogPanel({ scrollMode: 'bottom' });
  } else {
    chatPendingNew = 0;
  }
}

overlay.onSay = ({ cls, text, pos, meta }) => {
  if (!joined || !text) return;
  if (cls === 'npc') {
    if (!pos || Math.hypot(player.position.x - pos.x, player.position.z - pos.z) > CHAT_RADIUS) return;
  }
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const name = meta?.getName
    ? meta.getName()
    : (meta?.name || (cls === 'me' ? (me.name || '나') : cls === 'remote' ? '손님' : '주민'));
  const color = meta?.getColor
    ? meta.getColor()
    : (meta?.color || (cls === 'me' ? (me.color || '#4f7cff') : cls === 'remote' ? '#20c997' : '#9775fa'));

  // 동일 화자가 직전에 같은 대사를 연속으로 띄운 경우 중복 누적 방지
  const last = chatLogs[chatLogs.length - 1];
  if (cls === 'npc' && last && last.kind === 'npc' && last.name === name && last.text === text) return;

  chatLogs.push({ id: ++chatSeq, kind: cls, name, color, text, time: `${hh}:${mm}` });
  if (chatLogs.length > MAX_CHAT_LOGS) chatLogs.shift();
  if (mobileMode && (cls !== 'npc' || chatIncludeNpc)) dispatchEvent(new CustomEvent('bw:chat', { detail: chatLogs[chatLogs.length - 1] })); // [mobile] 모바일 채팅 미리보기·패널

  if (chatLogOpen && (cls !== 'npc' || chatIncludeNpc)) {
    const follow = chatStickToBottom || cls === 'me';
    if (follow) {
      chatPendingNew = 0;
      chatStickToBottom = true;
      renderChatLogPanel({ scrollMode: 'bottom' });
    } else {
      pinChatWindow();
      chatPendingNew += 1;
      renderChatLogPanel({ scrollMode: 'preserve' });
    }
  } else if (!chatLogOpen && (cls === 'remote' || (cls === 'npc' && chatIncludeNpc))) {
    chatUnread++;
    syncChatUnread();
  }
};

chatLogToggle?.addEventListener('click', () => setChatLogOpen(!chatLogOpen));
chatLogPanel?.addEventListener('click', (e) => {
  if (e.target.closest('[data-chat-close]')) {
    setChatLogOpen(false);
    return;
  }
  if (e.target.closest('[data-chat-latest]')) {
    chatPendingNew = 0;
    chatStickToBottom = true;
    renderChatLogPanel({ scrollMode: 'bottom' });
    return;
  }
  if (e.target.closest('[data-chat-npc-toggle]')) {
    chatIncludeNpc = !chatIncludeNpc;
    chatFromId = 0;
    chatPendingNew = 0;
    chatStickToBottom = true;
    renderChatLogPanel({ scrollMode: 'bottom' });
  }
});

chatForm.addEventListener('submit', (e) => {
  e.preventDefault(); const text = chatInput.value.trim(); if (!text) return chatInput.blur();
  myBubble.say(text, 6000);
  if (myBubble.item.el.classList.contains('shouting')) {
    triggerEmote('fuss', false);
  }
  presence.sendChat(text); chatInput.value = ''; chatInput.blur();
});

// --- 호들갑(리액션/이모트) 퀵바 & 단축키 (1~6) + 앉기(C) & 자동 대기모드(30초) ---
const emoteBar = document.getElementById('emote-bar');
// [hudfix] 하단 HUD 기준선: 리액션 바 윗변(--emote-top)·미니맵 윗변(--minimap-top)을 화면 아래에서 잰 px 로 CSS 변수에 기록.
// 탈것 타기/내리기 안내(트럭·크루저·로드바이크)는 리액션 바 위, 속도계는 미니맵 위에 놓여 어떤 창 크기에서도 겹치지 않음.
function syncHudBaselines() {
  const root = document.documentElement.style;
  const er = emoteBar?.getBoundingClientRect();
  if (er && er.height > 0) root.setProperty('--emote-top', `${Math.round(innerHeight - er.top)}px`);
  const pr = document.getElementById('phone')?.getBoundingClientRect();
  if (pr && pr.height > 0) root.setProperty('--minimap-top', `${Math.round(innerHeight - pr.top)}px`);
}
addEventListener('resize', syncHudBaselines);
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(syncHudBaselines);
  if (emoteBar) ro.observe(emoteBar);
  const ph = document.getElementById('phone'); if (ph) ro.observe(ph);
}
requestAnimationFrame(syncHudBaselines);
const AFK_TIMEOUT_SEC = 30;
let emoteFolded = false;
let myEmote = '';
let myEmoteUntil = 0;
let emoteCombo = 0;
let lastEmoteAt = 0;
let mySit = ''; // '' | 'ground' | 'beanbag' | 'bench' | 'ledge'
// [cityhall] plaza tier/promenade seats + stationPlaza beanbags/benches
function findNearbySeat(px, pz) {
  return stationPlaza.findSeat?.(px, pz) || corridor?.cityhall?.findSeat?.(px, pz) || corridor?.myeongdong?.findSeat?.(px, pz) || null; // [cathedral-sit] 명동성당 장의자
}
function seatSurfaceY(seat) {
  // avatar.js bench sit pose assumes player.y is ~0.44m below the seat top
  // (rig drops ~0.26 so butt lands on a ~0.44m bench). Raised tiers use the same delta.
  if (seat?.y != null) return Math.max(0, seat.y - 0.44);
  return terrain ? terrain.getGroundHeight(seat.x, seat.z, player.position.y) : 0;
}

let sitExitPos = null; // 좌석에서 일어날 때 복귀할 안전한 좌표
let mySeatPew = null; // [cathedral-sit] 명동성당 장의자 자리(앉아 있을 때)
let myAfk = false;
let idleTime = 0;
let myZzzTimer = 0;
let nearSeatHint = null;

function standUpFromSeat() {
  if (subway?.active) { subway.standUp(); sitExitPos = null; mySit = ''; player.userData.sit = ''; return; } // [subway-pose]
  if (!mySit && !sitExitPos) return;
  if (sitExitPos) {
    const ty = terrain ? terrain.getGroundHeight(sitExitPos.x, sitExitPos.z, player.position.y) : 0;
    player.position.set(sitExitPos.x, ty, sitExitPos.z);
    sitExitPos = null;
  }
  mySit = '';
  player.userData.sit = '';
  if (mySeatPew) { corridor?.myeongdong?.cathedralInterior?.setPlayerSeat?.(null); mySeatPew = null; }
}

function syncMyNameTag() {
  const baseName = me.name || tr('나', 'Me');
  const want = myAfk ? `${baseName} 💤 ${tr('자리비움', 'AFK')}` : baseName;
  if (nameTag.el.textContent !== want) {
    nameTag.el.textContent = want;
    nameTag.el.classList.toggle('is-afk', myAfk);
  }
}

function wakeFromAfk() {
  idleTime = 0;
  if (myAfk) {
    myAfk = false;
    syncMyNameTag();
    renderEmoteBar();
  }
}

function renderEmoteBar() {
  if (!emoteBar) return;
  const en = isEn();
  if (emoteFolded) {
    emoteBar.classList.add('folded');
    emoteBar.innerHTML = `
      <button type="button" class="emote-fold-btn" data-emote-fold="0" title="${en ? 'Expand Emotes · Sit · AFK bar' : '리액션·앉기·자리비움 바 펼치기'}">
        <span>${en ? '🎉 Emotes (1~9) · 🧘 Sit (C) · 💤 AFK (Z)' : '🎉 리액션 (1~9) · 🧘 앉기 (C) · 💤 자리비움 (Z)'}</span>
        <span class="caret">▴</span>
      </button>`;
    return;
  }
  emoteBar.classList.remove('folded');
  const sitTitle = mySit
    ? (en ? 'Stand up (Key C)' : '일어나기 (단축키 C)')
    : nearSeatHint
      ? `${nearSeatHint.label} (C)`
      : (en ? 'Sit down (Key C — snaps to nearby benches/beanbags)' : '자리에 앉기 (단축키 C — 빈백·벤치 근처에선 맞춰 앉아요)');
  const sitLabel = mySit
    ? (en ? 'Stand' : '일어나기')
    : nearSeatHint
      ? (en ? 'Sit' : nearSeatHint.label.replace(/\s*\(C\)$/, '').replace(/^.\s*/, ''))
      : (en ? 'Sit' : '앉기');
  const sitIcon = mySit ? '🚶' : nearSeatHint ? nearSeatHint.label.split(' ')[0] : '🧘';
  const btns = EMOTE_LIST.map(
    (e) => {
      const lbl = en ? (e.enLabel || e.label) : e.label;
      const tip = en ? `${lbl} (Key ${e.digit} — mash for combo!)` : `${lbl} (단축키 ${e.digit} 연타 가능!)`;
      return `
      <button type="button" class="emote-btn ${myEmote === e.id ? 'active' : ''}" data-emote-id="${e.id}" title="${escHtml(tip)}">
        <kbd>${e.digit}</kbd>
        <span class="em-ico">${e.icon}</span>
        <span class="em-lbl">${escHtml(lbl)}</span>
      </button>`;
    },
  ).join('');
  emoteBar.innerHTML = `
    <div class="emote-list">
      <button type="button" class="emote-btn sit-btn ${mySit ? 'active' : ''}" data-sit-toggle="1" title="${escHtml(sitTitle)}">
        <kbd>C</kbd>
        <span class="em-ico">${sitIcon}</span>
        <span class="em-lbl">${escHtml(sitLabel)}</span>
      </button>
      <button type="button" class="emote-btn afk-btn ${myAfk ? 'active' : ''}" data-afk-toggle="1" title="${en ? 'Toggle AFK mode (Key Z)' : '자리비움/업무중 모드 전환 (단축키 Z)'}">
        <kbd>Z</kbd>
        <span class="em-ico">💤</span>
        <span class="em-lbl">${myAfk ? (en ? 'Back' : '복귀') : (en ? 'AFK' : '자리비움')}</span>
      </button>
      <span class="emote-sep" aria-hidden="true"></span>
      ${btns}
    </div>
    <button type="button" class="emote-fold-btn icon-only" data-emote-fold="1" title="${en ? 'Collapse bar' : '리액션 바 접기'}" aria-label="Collapse">▾</button>`;
}
renderEmoteBar();

function toggleSit() {
  if (!joined || board.open || adminBike?.riding || giftRiding()) return;
  if (ride?.active) return; // [ride] 탑승 중엔 이미 좌석
  wakeFromAfk();
  if (bikes.riding) dismountBike();
  if (mySit) {
    standUpFromSeat();
    renderEmoteBar();
    emitMyStateNow();
    return;
  }
  myEmote = '';
  myEmoteUntil = 0;
  player.userData.emote = '';
  if (subway?.active) { // [subway-pose] 대합실·승강장·열차: 벤치·좌석, 없으면 바닥
    if (!subway.canPose) return;
    mySit = subway.sitDown();
    trackEvent('player_sit', { kind: mySit, subway: subway.room });
    renderEmoteBar();
    emitMyStateNow();
    return;
  }
  const seat = findNearbySeat(player.position.x, player.position.z);
  if (seat) {
    sitExitPos = {
      x: seat.exitX ?? player.position.x,
      z: seat.exitZ ?? player.position.z,
    };
    const ty = seatSurfaceY(seat);
    player.position.set(seat.x, ty, seat.z);
    player.rotation.y = seat.ry;
    mySit = seat.kind;
    if (seat.pew) { mySeatPew = seat.seat || true; corridor?.myeongdong?.cathedralInterior?.setPlayerSeat?.(seat.seat); } // [cathedral-sit]
  } else {
    sitExitPos = null;
    mySit = 'ground';
  }
  player.userData.sit = mySit;
  trackEvent('player_sit', { kind: mySit, ...(mySeatPew ? { place: 'cathedral_pew' } : {}) });
  renderEmoteBar();
  emitMyStateNow();
}

function toggleAfk() {
  if (!joined || board.open) return;
  if (ride?.active) return; // [ride]
  if (bikes.riding) dismountBike();
  if (myAfk) {
    myAfk = false;
    idleTime = 0;
    standUpFromSeat();
    syncMyNameTag();
    renderEmoteBar();
    emitMyStateNow();
    return;
  }
  myEmote = '';
  myEmoteUntil = 0;
  player.userData.emote = '';
  if (!mySit && subway?.active) mySit = subway.canPose ? subway.sitDown() : ''; // [subway-pose]
  else if (!mySit) {
    const seat = findNearbySeat(player.position.x, player.position.z);
    if (seat) {
      sitExitPos = {
        x: seat.exitX ?? player.position.x,
        z: seat.exitZ ?? player.position.z,
      };
      const ty = seatSurfaceY(seat);
      player.position.set(seat.x, ty, seat.z);
      player.rotation.y = seat.ry;
      mySit = seat.kind;
    } else {
      sitExitPos = null;
      mySit = 'ground';
    }
    player.userData.sit = mySit;
  }
  myAfk = true;
  idleTime = AFK_TIMEOUT_SEC;
  myZzzTimer = 0;
  syncMyNameTag();
  emoteFx.spawnZzz(selfPos()); // [zone]
  trackEvent('player_afk_toggle', { afk: true });
  renderEmoteBar();
  emitMyStateNow();
}

function triggerEmote(emoteId, sendNet = true) {
  if (!joined || board.open) return;
  wakeFromAfk();
  if (mySit) {
    standUpFromSeat();
  }
  const def = EMOTE_BY_ID[emoteId];
  if (!def) return;
  const now = performance.now();
  if (now - lastEmoteAt < 900) {
    emoteCombo = Math.min(99, emoteCombo + 1);
  } else {
    emoteCombo = 1;
  }
  lastEmoteAt = now;
  myEmote = def.id;
  myEmoteUntil = now + 3400;
  player.userData.emote = myEmote;
  emoteFx.burst(selfPos(), def.id, emoteCombo); // [zone]
  umbrellas.onPlayerEmote(def.id, player.position);
  if (sendNet) {
    presence.sendEmote(def.id, emoteCombo);
    trackEvent('emote_use', { emote: def.id, combo: emoteCombo });
  }
  renderEmoteBar();
}

umbrellas.bindCallbacks({
  onTriggerDance() {
    triggerEmote('dance', true);
  },
  getPlayer() {
    return { pos: player.position, ry: player.rotation.y };
  },
});

emoteBar?.addEventListener('click', (e) => {
  if (emoteBar.dataset.suppressClick === '1') {
    delete emoteBar.dataset.suppressClick;
    return;
  }
  const foldBtn = e.target.closest('[data-emote-fold]');
  if (foldBtn) {
    emoteFolded = foldBtn.dataset.emoteFold === '1';
    renderEmoteBar();
    return;
  }
  const sitBtn = e.target.closest('[data-sit-toggle]');
  if (sitBtn) {
    toggleSit();
    sitBtn.blur();
    return;
  }
  const afkBtn = e.target.closest('[data-afk-toggle]');
  if (afkBtn) {
    toggleAfk();
    afkBtn.blur();
    return;
  }
  const btn = e.target.closest('[data-emote-id]');
  if (btn) {
    triggerEmote(btn.dataset.emoteId, true);
    btn.blur();
  }
});

let emoteDrag = null;
function emoteListEl() {
  return emoteBar?.querySelector('.emote-list') || null;
}
emoteBar?.addEventListener('pointerdown', (e) => {
  const list = emoteListEl();
  if (!list || e.button !== 0) return;
  emoteDrag = { x: e.clientX, left: list.scrollLeft, moved: false, pointerId: e.pointerId };
});
emoteBar?.addEventListener('pointermove', (e) => {
  if (!emoteDrag || emoteDrag.pointerId !== e.pointerId) return;
  const dx = e.clientX - emoteDrag.x;
  if (!emoteDrag.moved && Math.abs(dx) < 5) return;
  const list = emoteListEl();
  if (!list) return;
  emoteDrag.moved = true;
  emoteBar.classList.add('dragging');
  list.scrollLeft = emoteDrag.left - dx;
});
function endEmoteDrag(e) {
  if (!emoteDrag || emoteDrag.pointerId !== e.pointerId) return;
  if (emoteDrag.moved) emoteBar.dataset.suppressClick = '1';
  emoteDrag = null;
  emoteBar.classList.remove('dragging');
}
emoteBar?.addEventListener('pointerup', endEmoteDrag);
emoteBar?.addEventListener('pointercancel', endEmoteDrag);
emoteBar?.addEventListener('wheel', (e) => {
  const list = emoteListEl();
  if (!list || list.scrollWidth <= list.clientWidth + 1) return;
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (!delta) return;
  list.scrollLeft += delta;
  e.preventDefault();
}, { passive: false });

// --- 입력/카메라 ---
const input = new Input(renderer.domElement);
const viewBtn = document.getElementById('btn-view');
const hudEl = document.getElementById('hud');
const helpEl = document.querySelector('#hud .help');
const helpFoldBtn = document.getElementById('help-fold');
const HELP_FOLD_KEY = 'jeongja3d.helpFolded';
let helpFolded = true;
try { helpFolded = localStorage.getItem(HELP_FOLD_KEY) !== '0'; } catch {}
function syncHelpFoldUi() {
  hudEl?.classList.toggle('is-folded', helpFolded);
  if (!helpFoldBtn) return;
  const en = isEn();
  const open = helpFoldBtn.querySelector('.when-open');
  const closed = helpFoldBtn.querySelector('.when-closed');
  if (open) open.textContent = en ? 'Hide ▴' : '접기 ▴';
  if (closed) closed.textContent = en ? 'Keys ▾' : '조작 ▾';
  const label = helpFolded
    ? (en ? 'Show controls' : '조작 안내 펼치기')
    : (en ? 'Hide controls' : '조작 안내 접기');
  helpFoldBtn.title = label;
  helpFoldBtn.setAttribute('aria-label', label);
  helpFoldBtn.setAttribute('aria-expanded', helpFolded ? 'false' : 'true');
}
helpFoldBtn?.addEventListener('click', () => {
  helpFolded = !helpFolded;
  try { localStorage.setItem(HELP_FOLD_KEY, helpFolded ? '1' : '0'); } catch {}
  syncHelpFoldUi();
  helpFoldBtn.blur();
});
syncHelpFoldUi();
const HELP_WALK_KO = 'WASD/방향키 이동 · Shift 달리기 · Space 점프 · C 앉기 · Z 자리비움 · 1~9 리액션 · Enter 채팅(!! 외침) · M 위에서 보기 · E 바이크';
const HELP_WALK_EN = 'WASD/Arrows Move · Shift Run · Space Jump · C Sit · Z AFK · 1~9 Emotes · Enter Chat (!! Shout) · M Overview · E Bike';
const HELP_RIDE_KO = '카카오바이크 · W 전진 · S 브레이크 · A/D 회전 · Shift 빠르게 · Space 점프 · E 내리기';
const HELP_RIDE_EN = 'Bike · W Forward · S Brake · A/D Turn · Shift Boost · Space Jump · E Dismount';
const HELP_CRUISER_KO = 'Admin Cruiser · W 가속 · S 브레이크 · A/D 조향 · Shift 부스트 · Space 앞바퀴 들기 · N 소리 · F 내리기';
const HELP_CRUISER_EN = 'Admin Cruiser · W Throttle · S Brake · A/D Steer · Shift Boost · Space Wheelie · N Mute · F Dismount';
const getHelpWalk = () => (isEn() ? HELP_WALK_EN : HELP_WALK_KO);
const getHelpRide = () => (isEn() ? HELP_RIDE_EN : HELP_RIDE_KO);
const getHelpCruiser = () => (isEn() ? HELP_CRUISER_EN : HELP_CRUISER_KO);
const getHelpGiftRide = () => giftRides.find((g) => g.ride.riding)?.help[isEn() ? 1 : 0] || '';
const syncViewBtnText = () => {
  if (!viewBtn) return;
  viewBtn.textContent = cam.mode === 'overview'
    ? tr('🚶 걸어다니기', '🚶 Walk')
    : tr('🗺️ 위에서 보기', '🗺️ Overview');
};
const setMode = (m) => {
  cam.mode = m;
  syncViewBtnText();
  setShadowSpan(m === 'overview' ? 750 : 90);
  scene.fog.near = m === 'overview' ? 1500 : 350;
  scene.fog.far = m === 'overview' ? 4500 : 1600;
};
setViewMode = setMode;
setMode(cam.mode);
viewBtn.onclick = () => setMode(cam.mode === 'overview' ? 'follow' : 'overview');

const rideBtn = document.getElementById('ride-btn');
const RIDE_Y = 0.16;
const JUMP_V = 6.2;
const BIKE_JUMP_V = 4.8;
const JUMP_GRAVITY = 18;
let jumpY = 0;
let jumpVel = 0;
let rideUi = '';
function triggerJump() {
  if (!joined || board.open) return;
  wakeFromAfk();
  if (mySit) {
    standUpFromSeat();
    renderEmoteBar();
  }
  if (jumpY <= 0.001) {
    jumpVel = bikes.riding ? BIKE_JUMP_V : JUMP_V;
  }
}
function seatPlayer() {
  const b = bikes.riding;
  const back = 0.12;
  player.position.set(b.x - Math.sin(b.ry) * back, (b.y || 0) + RIDE_Y + jumpY, b.z - Math.cos(b.ry) * back);
  player.rotation.y = b.ry;
  player.userData.jumpY = 0;
}
function dismountBike() {
  const b = bikes.riding;
  if (!b) return;
  jumpY = 0;
  jumpVel = 0;
  b.mesh.position.y = b.y || 0;
  clearRidePose(player);
  const fx = Math.sin(b.ry), fz = Math.cos(b.ry);
  const spots = [[b.x + fz * 0.95, b.z - fx * 0.95], [b.x - fz * 0.95, b.z + fx * 0.95], [b.x - fx * 0.8, b.z - fz * 0.8]];
  let spot = null;
  for (const [x, z] of spots) if (!world.isBlocked(x, z) && !bikes.blocks(x, z, b, b.y)) { spot = [x, z]; break; }
  bikes.dismount();
  const x = spot ? spot[0] : b.x, z = spot ? spot[1] : b.z;
  player.position.set(x, terrain ? terrain.getGroundHeight(x, z, b.y) : 0, z);
}
function toggleRide() {
  if (!joined || adminBike?.riding || giftRiding()) return;
  wakeFromAfk();
  if (bikes.riding) { dismountBike(); emitMyStateNow(); return; }
  const b = bikes.nearest(player.position.x, player.position.z, undefined, player.position.y);
  if (!b) return;
  jumpY = 0;
  jumpVel = 0;
  standUpFromSeat();
  myEmote = '';
  myEmoteUntil = 0;
  player.userData.jumpY = 0;
  player.userData.emote = '';
  renderEmoteBar();
  bikes.mount(b);
  seatPlayer();
  animateRide(player, 0, 0);
  emitMyStateNow();
}
function syncRideUi(force = false) {
  const gift = giftRides.find((g) => g.ride.riding);
  if (gift) {
    if (!force && rideUi === gift.id) return;
    rideUi = gift.id;
    rideBtn.hidden = true;
    helpEl.textContent = getHelpGiftRide();
    return;
  }
  if (adminBike?.riding) {
    if (!force && rideUi === 'cruiser') return;
    rideUi = 'cruiser';
    rideBtn.hidden = true;
    helpEl.textContent = getHelpCruiser();
    return;
  }
  const near = joined && !bikes.riding && bikes.nearest(player.position.x, player.position.z, undefined, player.position.y);
  const mode = bikes.riding ? 'ride' : near ? 'near' : '';
  if (!force && mode === rideUi) return;
  rideUi = mode;
  rideBtn.hidden = !mode;
  rideBtn.textContent = mode === 'ride'
    ? tr('🚲 내리기 (E)', '🚲 Dismount (E)')
    : tr('🚲 카카오바이크 타기 (E)', '🚲 Ride Bike (E)');
  helpEl.textContent = mode === 'ride' ? getHelpRide() : getHelpWalk();
}
rideBtn.addEventListener('click', toggleRide);
const homeBtn = document.getElementById('btn-home');
const quickSpotBtns = [];
let attribution = null; // [attrib]
function syncGameLocale() {
  const en = isEn();
  const langLauncher = document.getElementById('lang-launcher');
  if (langLauncher) {
    const lbl = langLauncher.querySelector('.board-label');
    if (lbl) lbl.textContent = en ? 'KO' : 'EN';
    langLauncher.title = en ? '한국어 UI로 전환 (Switch to Korean)' : 'Switch UI to English';
  }
  syncViewBtnText();
  if (homeBtn) {
    homeBtn.textContent = en
      ? (region.enHomeBtnLabel || region.homeBtnLabel || '🚇 Station')
      : (region.homeBtnLabel || '🚇 역으로');
  }
  if (dogParkBtn && !dogParkBtn.hidden) {
    dogParkBtn.textContent = en ? '🐕 Dog Park' : '🐕 반려견운동장가기';
  }
  for (const { btn, qs } of quickSpotBtns) {
    btn.textContent = en ? (qs.enLabel || qs.label) : qs.label;
  }
  if (globeBtn) {
    globeBtn.textContent = en ? '🌏 Globe' : '🌏 지구본';
    globeBtn.title = en ? 'Travel to another neighborhood with your character' : '내 캐릭터 그대로 다른 동네(지구본)로 이동';
  }
  if (leaveBtn) leaveBtn.textContent = en ? 'Leave' : '나가기';
  if (chatInput) {
    chatInput.placeholder = en
      ? 'Say something (Enter) · end with !! to shout!'
      : '말 걸기 (Enter) · 끝에 !! 붙이면 호들갑 외침!';
  }
  const chatToggleSpan = chatLogToggle?.querySelector('span:first-child');
  if (chatToggleSpan) chatToggleSpan.textContent = en ? '💬 Chat Log' : '💬 전체보기';
  const contribLbl = document.querySelector('#contribute-launcher .board-label');
  if (contribLbl) contribLbl.textContent = en ? 'Contribute' : '함께 만들기';
  const boardLbl = document.querySelector('#board-Launcher .board-label');
  if (boardLbl) boardLbl.textContent = en ? 'Board' : '게시판';
  const attrEl = document.getElementById('attribution');
  if (attrEl) {
    // [attrib] "… OpenStreetMap" 까지는 늘 보이고 나머지는 ⓘ 버튼 뒤에 접힌다 (문구·링크는 그대로)
    attribution ||= mountAttribution(attrEl);
    const main = en
      ? '© <a href="https://crazylabs.co.kr" target="_blank" rel="noopener">CrazyLabs</a> · <a href="https://github.com/dohoon84/bumpinto-world" target="_blank" rel="noopener">Source Available</a> · Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
      : '© <a href="https://crazylabs.co.kr" target="_blank" rel="noopener">CrazyLabs</a> · <a href="https://github.com/dohoon84/bumpinto-world" target="_blank" rel="noopener">소스 공개 (영리 서비스 금지)</a> · 지도 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
    let rest = '(ODbL)';
    // [corridor] Overture footprint · 브이월드 건물 높이 / [colours] 브이월드 건물 속성(→ 외벽색 추정). 같은 브이월드 GIS건물통합정보라 한 번만 적는다
    if (corridorDir) rest += ' · <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>';
    const vworldUse = [corridorDir && (en ? 'heights' : '높이'), world.colours && (en ? 'attributes' : '속성')].filter(Boolean);
    if (vworldUse.length) rest += en
      ? ` · Building ${vworldUse.join(' & ')}: <a href="https://www.vworld.kr" target="_blank" rel="noopener">VWorld</a> (MOLIT, KOGL Type 1)`
      : ` · 건물 ${vworldUse.join('·')}: <a href="https://www.vworld.kr" target="_blank" rel="noopener">브이월드</a> (국토교통부, 공공누리 제1유형)`;
    // [gangnam] 강남 9칸만 브이월드 GIS건물통합정보 hg·층수로 높이를 보탰다. 공공누리 제1유형 출처.
    if (corridorDir && gangnamEnabled(location.search)) rest += en
      ? ' · Gangnam building heights: MOLIT VWorld GIS building data (KOGL Type 1: attribution), <a href="https://www.data.go.kr/data/15083092/fileData.do" target="_blank" rel="noopener">https://www.data.go.kr/data/15083092/fileData.do</a>'
      : ' · 건물 높이: 국토교통부 브이월드 GIS건물통합정보 (공공누리 제1유형: 출처표시), <a href="https://www.data.go.kr/data/15083092/fileData.do" target="_blank" rel="noopener">https://www.data.go.kr/data/15083092/fileData.do</a>';
    if (corridorDir && gangnamBusEnabled(location.search)) rest += ` · ${BUS_CREDIT} · ${GYEONGGI_BUS_CREDIT}`;
    // [shops] 1층 상가 출처 (소상공인시장진흥공단 상가(상권)정보, 공공데이터포털 15083033)
    if (world.shops) rest += en
      ? ' · Shops: <a href="https://www.data.go.kr/data/15083033/fileData.do" target="_blank" rel="noopener">SEMAS</a> (data.go.kr)'
      : ' · 상가: <a href="https://www.data.go.kr/data/15083033/fileData.do" target="_blank" rel="noopener">소상공인시장진흥공단</a>';
    attribution.set(main, rest, en);
  }
  syncRideUi(true);
  syncHelpFoldUi();
  syncMyNameTag();
  renderEmoteBar();
  paintPresenceStatus();
  if (presenceOpen) renderPresencePanel();
  if (chatLogOpen) renderChatLogPanel();
}
document.getElementById('lang-launcher')?.addEventListener('click', () => {
  toggleLang();
});
onLangChange(() => syncGameLocale());
homeBtn.onclick = () => {
  ride?.forceAlight('teleport'); // [ride]
  if (bikes.riding) dismountBike();
  if (adminBike?.riding) adminBike.dismount(); // [bike]
  dismountGiftRides();
  standUpFromSeat();
  wakeFromAfk();
  roadster?.stop?.();
  launch?.setCinematic?.(false);
  player.position.copy(pos);
  setMode('follow');
  rememberPlace(true);
};
// [corridor] 순간이동(지구본 역 선택 · ?at=<역>|lotte) · 성능 HUD(`)
function teleportTo(x, z, y, face) {
  const move = () => { teleportToMove(x, z, y); if (Number.isFinite(face)) { cam.yaw = face; cam.pitch = Math.min(cam.pitch, 0.12); } }; // [myeongdong] 도착 방향(명동 거리를 보게)
  if (corridor?.needsLandmark?.(x, z)) return corridor.ensureNear(x, z, { urgent: true }).then(move);
  return move();
}
function teleportToMove(x, z, y) {
  ride?.forceAlight('teleport'); // [ride] 순간이동·지구본 이동이면 자동 하차
  if (bikes.riding) dismountBike();
  if (adminBike?.riding) adminBike.dismount();
  dismountGiftRides();
  standUpFromSeat();
  wakeFromAfk();
  renderEmoteBar(); // 앉아 있다 순간이동하면 C 칩 표시도 '앉기'로 되돌림
  const gy = (y != null && Number.isFinite(y)) ? y : (terrain ? terrain.getGroundHeight(x, z, 0) : 0);
  player.position.set(x, gy, z);
  setMode('follow');
  rememberPlace(true);
}
// [place-guide] 장소 가이드(남대문시장 …): 데이터(public/guides/*.json) + 일반 패널/길안내. 명동 땅이 준비되면 가까이서 붙는다
const placeGuides = corridor && placeGuidesEnabled() ? mountPlaceGuides({
  hosts: { myeongdong: () => corridor.myeongdong },
  parentOf: () => scene,
  camera, canvas: renderer.domElement, getPlayer: () => player, mobile: mobileMode,
  setSuppressOthers: (on) => { const cg = corridor?.namsan?.cableGuide; if (cg) cg.suppressed = on; },
  track: (n, p) => trackEvent(n, p),
}) : null;
const travel = corridor ? mountTravel({ corridor, home: () => homeBtn.onclick(), teleport: teleportTo }) : null;
arriveTravel = travel; // [arrivefix]
if (corridor) { corridor.place = (id) => travel?.go(id); corridor.placeOf = (id) => travel?.dests.find((d) => d.id === id) || null; }
// [ride] 버스(E 탑승/하차 벨) · 택시(Y 호출) · V 시점. ?corridor=0 이면 corridor 가 없어 아무것도 붙지 않는다.
ride = corridor && params.get('ride') !== '0' ? mountRide({
  corridor, getPlayer: () => player, remotes, camera, cam, setMode, canvas: renderer.domElement, travel, handset,
  prepare: () => {
    if (bikes.riding) dismountBike();
    if (adminBike?.riding) adminBike.dismount();
    dismountGiftRides();
    standUpFromSeat();
    wakeFromAfk();
    myEmote = ''; myEmoteUntil = 0;
    renderEmoteBar();
  },
  canBoard: () => joined && !board.open && !trucks?.current,
  emitNow: () => emitMyStateNow(),
  myId: () => remotes.myId,
  // [ride] 정자 버스 탑승: ?bus=sim 일 때만(정자 시뮬 버스가 정류장에 섬). 기본 실시간 모드에선 null → 정자 동작 그대로
  jzBuses: transit?.rideSim ? (() => { const a = Object.assign(Object.create(transit.rideSim), { gy: (x, z, ref = 0) => (terrain ? terrain.getGroundHeight(x, z, ref) : 0), vgy: (x, z, ref = 0) => (terrain ? terrain.getVehicleHeight(x, z, ref) : 0) }); return () => a; })() : null,
  params,
  // [ride] 정자 안을 달리는 호출 택시가 피해야 할 정자 라이브 택시·버스(읽기만)
  regionObstacles: (x, z, R) => gangnamNpc?.obstacles(x, z, R) || [], // [taxi-regions] 강남 안 호출 택시가 피할 강남 NPC 차량(읽기만)
  regionTick: (dt, x, z) => gangnamNpc?.update(dt, x, z), // [taxi-intercity] ffTaxi 때도 강남 NPC 를 같이 진행
  liveObstacles: (x, z, R) => {
    const out = [];
    for (const t of taxis?.list || []) { const q = t.mesh.position; if (Math.abs(q.x - x) > R || Math.abs(q.z - z) > R) continue; const [sx, sz, dx, dz] = taxis._sample(t, t.s); out.push({ x: sx, z: sz, dx, dz, t }); }
    for (const b of transit?.source?.vehicles?.() || []) if (Math.abs(b.x - x) < R && Math.abs(b.z - z) < R) out.push({ x: b.x, z: b.z, dx: Math.sin(b.heading ?? 0), dz: Math.cos(b.heading ?? 0), bus: true, dwell: b.state === 'dwell' });
    for (const o of jzTraffic?.obstacles(x, z, R) || []) out.push(o); // [jz-traffic]
    return out;
  },
}) : null;
if (ride) { ride.setOverlay(overlay); remotes.rideHook = (p, dt) => ride.remoteHook(p, dt); }
// [incheon-bus] 공항버스 5400: 정자역 07051 정류소 ↔ 인천공항 T1. 기존 ride 의 active·탑승 가능·카메라를 감싸서 게임 쪽 분기는 그대로 둔다.
airportBus = corridor && params.get('ride') !== '0' ? mountAirportBus({
  scene, corridor, terrain, getPlayer: () => player, cam, ride, params,
  // [incheon-bus] 앞차 따라가기: 정자 라이브 택시·버스·일반 차량 (택시가 쓰는 것과 같은 목록, 읽기만)
  obstacles: (x, z, R) => {
    const out = [];
    for (const v of taxis?.list || []) { const q = v.mesh.position; if (Math.abs(q.x - x) > R || Math.abs(q.z - z) > R) continue; const [sx, sz, dx, dz] = taxis._sample(v, v.s); out.push({ x: sx, z: sz, dx, dz, t: v }); }
    for (const b of transit?.source?.vehicles?.() || []) if (Math.abs(b.x - x) < R && Math.abs(b.z - z) < R) out.push({ x: b.x, z: b.z, dx: Math.sin(b.heading ?? 0), dz: Math.cos(b.heading ?? 0), bus: true });
    for (const o of jzTraffic?.obstacles(x, z, R) || []) out.push(o);
    return out;
  },
  prepare: () => { if (bikes.riding) dismountBike(); if (adminBike?.riding) adminBike.dismount(); dismountGiftRides(); standUpFromSeat(); wakeFromAfk(); myEmote = ''; myEmoteUntil = 0; renderEmoteBar(); },
  canBoard: () => joined && !board.open && !trucks?.current,
}) : null;
if (airportBus) {
  if (ride) {
    // 원래 getter 를 먼저 꺼내 둔다(화살표로 감싸면 바꾼 뒤의 getter 를 다시 불러 재귀가 된다)
    const dActive = Object.getOwnPropertyDescriptor(ride, 'active').get, dBoard = Object.getOwnPropertyDescriptor(ride, 'canBoardBus').get, rideCam = ride.camera;
    Object.defineProperty(ride, 'active', { get: () => dActive.call(ride) || airportBus.active });
    Object.defineProperty(ride, 'canBoardBus', { get: () => dBoard.call(ride) || airportBus.canBoard });
    ride.camera = (c, dt) => (airportBus.active ? airportBus.camera(c, dt) : rideCam(c, dt));
    const rideForce = ride.forceAlight;
    ride.forceAlight = (...a) => { airportBus.forceAlight(); return rideForce.apply(ride, a); };
  }
}
const perfHud = mountPerfHud({ renderer, corridor, params });
const cameraApp = mountCamera({ // [camera]
  handset, renderer, scene, camera, cam, params, sms,
  getInfo: () => {
    const sp = subway?.active ? { ko: subway.place(false), en: subway.place(true) } : null; // [camera] 지하: '정자역 · 수인분당선 승강장' 등
    return { region: region.id, regionName: sp?.ko || region.name, regionEnName: sp?.en || region.enName || region.name, x: player.position.x, z: player.position.z, name: me?.name || '' };
  },
  getView: () => biseok?.view() || arcadeGame?.view() || bump24Game?.view() || depot?.view() || subway?.view() || null, // [camera] [arcade] [bump24game] 매장·지하 장면
});
let bootReady = true;
let bootTravel = Promise.resolve();
if (arcadeAtSpot(atQuery)) landArcade(); // [arcade] arcade-seohyeon · arcade-jeongja
else if (atQuery === BUMP24_JEONGJA_AT) landBump24Jeongja(); // [bump24-jeongja] ?shot=1 처럼 입장 함수를 안 타는 시작
else if (landBump24At()) { /* [bump24-stores] */ }
else if (landDepot()) { /* [depot] */ }
else if (travel && atQuery) {
  // [namsan] [hangang] ?at= 스폰은 메시가 생긴 뒤에 __jj.ready 를 켠다
  bootReady = false;
  bootTravel = Promise.resolve(travel.go(atQuery)).catch((err) => {
    console.warn('[travel] at= failed', err);
  }).then(() => {
    if (window.__jj) window.__jj.ready = true;
    // 소프트웨어 GPU 에서 첫 프레임 그림자 맵은 수 초짜리 롱태스크가 된다. 실기기만 입장 뒤 켠다 (?shadow=1 이면 강제).
    if (wantShadow && !renderer.shadowMap.enabled && (params.get('shadow') === '1' || !landmarkBuildGate.slowGpu)) {
      requestAnimationFrame(() => { renderer.shadowMap.enabled = true; });
    }
    // [boot-fast] 정자 근처를 먼저 연 뒤, 한 템포 쉬고 먼 탄천 바닥·수로를 조각으로 이어 짓는다
    if (bootFast && terrain?.buildAsync && bootFineBox) {
      const startRest = () => {
        const restSlicer = makeSlicer(makeBuildYield({ idle: true }), { name: 'boot-rest' });
        terrainFineBox = null;
        terrain.buildAsync(worldRoot, world, overlay, restSlicer, { fineBox: null, step: inWorldScope }).catch((e) => console.warn('[boot-fast] terrain rest', e));
      };
      setTimeout(startRest, 2500);
    }
  });
}
// [corridor] 지구본 역 선택 → 입장 완료 후 역 출구 앞 인도로 (위치 저장 성공 여부와 무관)
corridorArrive = () => {
  if (!corridorAt || !travel) return undefined;
  const id = corridorAt;
  corridorAt = null;
  return travel.go(id).then((ok) => {
    if (!ok) return;
    const u = new URL(location.href);
    if (u.searchParams.get('at') === id) { u.searchParams.delete('at'); history.replaceState(null, '', u.toString()); }
  });
};
if (joined) corridorArrive();
const dogParkBtn = document.getElementById('btn-dogpark');
if (dogParkBtn) {
  if (!region.features?.dogPark) {
    dogParkBtn.hidden = true;
  } else {
    dogParkBtn.onclick = () => {
      if (bikes.riding) dismountBike();
      standUpFromSeat();
      wakeFromAfk();
      const tx = 89.0;
      const tz = -236.2;
      const ty = terrain ? terrain.getGroundHeight(tx, tz, -6) : 0;
      player.position.set(tx, ty, tz);
      player.rotation.y = Math.PI;
      setMode('follow');
      cam.yaw = 0.0;
      cam.pitch = 0.25;
      cam.dist = 13.0;
      rememberPlace(true);
      emitMyStateNow();
    };
  }
  // 상단 '🐕 반려견운동장가기' 버튼과 P 단축키는 없앰(사용자 요청). onclick 코드는 남겨 둠
  dogParkBtn.hidden = true;
}
if (Array.isArray(region.quickSpots) && region.quickSpots.length) {
  const buttonsWrap = document.getElementById('buttons');
  for (const qs of region.quickSpots) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = `btn-spot-${qs.id}`;
    b.textContent = qs.label;
    if (qs.title) b.title = qs.title;
    b.onclick = () => {
      if (bikes.riding) dismountBike();
      if (adminBike?.riding) adminBike.dismount(); // [bike]
      dismountGiftRides();
      standUpFromSeat();
      wakeFromAfk();
      roadster?.stop?.();
      launch?.setCinematic?.(false);
      let tx = qs.x, tz = qs.z;
      for (let r = 0, a = 0; (world.isBlocked(tx, tz) || world.onRoad(tx, tz)) && r < 40; a += 0.65, r += 0.4) {
        tx = qs.x + Math.cos(a) * r;
        tz = qs.z + Math.sin(a) * r;
      }
      const ty = terrain ? terrain.getGroundHeight(tx, tz, 0) : 0;
      player.position.set(tx, ty, tz);
      if (qs.ry != null) player.rotation.y = qs.ry;
      setMode('follow');
      if (qs.camYaw != null) cam.yaw = qs.camYaw;
      if (qs.camPitch != null) cam.pitch = qs.camPitch;
      if (qs.camDist != null) cam.dist = qs.camDist;
      rememberPlace(true);
      emitMyStateNow();
    };
    buttonsWrap?.insertBefore(b, globeBtn || leaveBtn);
    quickSpotBtns.push({ btn: b, qs });
  }
}
syncGameLocale();
function pauseWorldSession() {
  if (bikes.riding) dismountBike();
  if (adminBike?.summoned || adminBike?.riding) adminBike.stow();
  stowGiftRides();
  inventory?.setOpen(false);
  if (trucks?.driving) trucks.exit();
  roadster?.stop?.();
  launch?.stop?.();
  rememberPlace(true);
  board.close();
  donationBoards.closeModal();
  handset.close();
  cameraApp?.close(); // [camera]
  setPresenceOpen(false);
  setChatLogOpen(false);
  mySit = '';
  myAfk = false;
  myEmote = '';
  myEmoteUntil = 0;
  idleTime = 0;
  player.userData.sit = '';
  player.userData.afk = false;
  player.userData.emote = '';
  nameTag.el.classList.remove('is-afk');
  renderEmoteBar();
  joined = false;
  bgm?.leave(); // [bgm] 페이드아웃 후 정지
  player.visible = false;
  nameTag.hidden = true;
  myBubble.item.hidden = true;
  presence.close();
  if (globeBtn) globeBtn.hidden = true;
  leaveBtn.hidden = true;
  rideUi = '';
  rideBtn.hidden = true;
  helpEl.textContent = getHelpWalk();
  inventory?.refresh();
}
if (globeBtn) {
  globeBtn.onclick = () => {
    if (!joined) return;
    setPassportActive(true);
    pauseWorldSession();
    reopenGate();
  };
}
leaveBtn.onclick = () => {
  if (!joined) return;
  playAlive(false);
  setPassportActive(false);
  pauseWorldSession();
  startLobby?.();
};
// [incheon-dep] 인천공항 출국 흐름 (?incheondep=0 이면 끔)
// [bro] 인천 출발편은 스타베이스가 아니라 BRO 구역에 내린다
// BRO에 머무는 동안의 단계는 이 탭의 sessionStorage에 저장한다
try { localStorage.removeItem('bw.incheon.broInside'); } catch { /* noop */ }
if (region.id !== 'starbase') { try { sessionStorage.removeItem('bw.incheon.broInside'); } catch { /* noop */ } } // [bro]
if (region.id === 'starbase' && broEnabled()) {
  let wantBro = false;
  let resumeBro = '';
  try {
    wantBro = sessionStorage.getItem('bw.incheon.bro') === '1';
    resumeBro = sessionStorage.getItem('bw.incheon.broInside') || '';
  } catch { /* noop */ }
  const startBro = (resumeStage = '') => {
    try {
      sessionStorage.removeItem('bw.incheon.bro');
      sessionStorage.setItem('bw.incheon.broInside', resumeStage || 'gate');
    } catch { /* noop */ }
    broZone = createBroZone({ scene });
    if (!broBlockedInstalled) {
      broBlockedInstalled = true;
      const baseBlocked = world.isBlocked.bind(world);
      world.isBlocked = (x, z, r) => baseBlocked(x, z, r) || (broZone ? broZone.blocks(x, z, r || 0.35) : false);
    }
    document.getElementById('bro-flow')?.remove();
    broFlow = createBroFlow({
      mobile: mobileMode,
      player: () => player,
      zone: broZone,
      resumeStage,
      starbaseArrival: { x: 16, z: 36, y: 0 }, // [bro-road] STARBASE 표지 기둥(0,0)을 피한 도착 지점
      onLeave: () => {
        broLeft = true;
        try { sessionStorage.removeItem('bw.incheon.broInside'); } catch { /* noop */ }
        broZone?.dispose();
        broZone = null;
        document.body.classList.remove('in-bro');
      },
    });
    document.body.classList.add('in-bro');
    broFlow.placeArrival();
  };
  if (wantBro) startBro();
  else if (resumeBro) startBro(resumeBro);
  // 저장된 위치가 BRO 좌표인데 구역이 없으면 BRO를 다시 만들고 게이트에 세운다
  broRecover = () => {
    const p = player.position;
    if (!broZone && joined && !broLeft && p.x >= BRO_BOUNDS.x0 && p.x <= BRO_BOUNDS.x1 && p.z >= BRO_BOUNDS.z0 && p.z <= BRO_BOUNDS.z1) {
      startBro(p.z < 8 ? 'ride' : 'gate');
    }
  };
}
const incheonDep = createDepartureHost({
  regionId: region.id, mobile: mobileMode, cam,
  airport: () => (corridor?.incheon?.ready ? corridor.incheon : null),
  player: () => player,
  name: () => me.name,
  active: () => joined && !arriving && !handset.open && !board.open,
  setFollow: () => setMode('follow'),
  prepare: () => { if (bikes.riding) dismountBike(); if (adminBike?.riding) adminBike.dismount(); dismountGiftRides(); standUpFromSeat(); wakeFromAfk(); myEmote = ''; myEmoteUntil = 0; },
  animate: (speed, dt) => { player.userData.sit = ''; animateAvatar(player, speed, dt); },
  openWallet: () => handset.openApp('wallet'),
  fly: () => {
    // 지구본 이동과 같은 handleGateEnter: isFlightBetween → 기존 탑승권 화면 → navigateToRegion
    setPassportActive(true);
    pauseWorldSession();
    const u = new URL(location.href);
    if (u.searchParams.has('at')) { u.searchParams.delete('at'); history.replaceState(null, '', u.toString()); }
    try { sessionStorage.setItem('bw.incheon.flight', '1'); } catch { /* noop */ }
    try { if (broEnabled()) sessionStorage.setItem('bw.incheon.bro', '1'); } catch { /* noop */ }
    handleGateEnter('starbase', { airportDeparture: true });
  },
});

input.onKey = (e) => {
  if (incheonDep.onKey(e)) return; // [incheon-dep] 체크인·보안검색·탑승 E, 카드 닫기 Esc
  if (broFlow?.onKey(e)) return; // [bro]
  if (placeGuides?.onKey(e)) return; // [place-guide] 남대문시장 안내판·안내원 E · 패널 Esc/1–6/←→
  if (corridor?.namsan?.cableGuide?.onKey?.(e)) return; // [cableguide] 케이블카 승강장 E/Enter: 바로 타기·다음 칸 예약
  if (arcadeGame?.onKey(e)) return; // [arcade] 오락실·범핑팡
  if (biseok?.onKey(e)) return; // [biseok] 비석치기 들어가기·랭킹·나가기
  if (bump24Game?.onKey(e)) return; // [bump24game] 매장 들어가기·담기
  if (depot?.onKey(e)) return; // [depot] 범창고 들어가기·카트·담기
  if (subway?.onKey(e)) return; // [subway] 입구 앞 E · 대합실 안에서는 출구 고르기 등
  if (e.code === 'KeyM') viewBtn.onclick();
  if (e.code === 'KeyH') document.getElementById('btn-home').onclick();
  if (e.code === 'Enter') { e.preventDefault(); chatInput.focus(); }
  if (airportBus?.onKey(e)) return; // [incheon-bus] 5400 탑승·하차 벨·노선도 닫기·시점
  if (e.code === 'KeyE' && !e.repeat && !ride?.handleE()) {
    // [cityhall] 육교 엘리베이터: 근처면 상·하판 토글, 아니면 카카오바이크
    const el = corridor?.cityhall?.tryElevator?.(player.position.x, player.position.z, player.position.y);
    if (el) {
      player.position.set(el.x, el.y, el.z);
    } else {
      toggleRide();
    }
  }
  if (e.code === 'KeyY' && !e.repeat && ride && joined) ride.hail(); // [ride] 택시 호출
  if (e.code === 'KeyX' && !e.repeat && ride?.ride?.mode === 'taxi') ride.requestStop(); // [ride] 택시 '세워주세요'
  if (e.code === 'KeyV' && !e.repeat && ride?.active) ride.toggleCam(); // [ride] 창가 1인칭 ↔ 뒤쪽 3인칭
  if (e.code === 'KeyU' && !e.repeat) umbrellas.handleHotkeyU();
  if (e.code === 'KeyG' && !e.repeat && dogPark.nearGate) dogPark.toggleGate();
  if (e.code === 'KeyF' && !e.repeat) {
    if (donationBoards.isNear) donationBoards.openModal('hotkey_f');
    else if (dogPark.nearGate) dogPark.toggleGate();
  }
  if (e.code === 'KeyC' && !e.repeat) toggleSit(); // 134e7c7(스타벅스 커밋)에서 실수로 빠졌던 앉기 단축키 복구
  if (e.code === 'KeyZ' && !e.repeat) toggleAfk();
  if (e.code === 'Space' && !e.repeat) triggerJump();
  const emoteDef = EMOTE_BY_CODE[e.code];
  if (emoteDef) triggerEmote(emoteDef.id, true);
};
if (mobileMode) import('./mobile/hud.js').then((m) => m.mountMobileHud({ handset })); // [mobile]
if (controlsCardWanted()) import('./controlsCard/index.js').then((m) => m.mountControlsCard()).catch((e) => console.warn('[controls-card]', e));
if (mobileMode && !shot && uiV2Wanted()) import('./mobile/econ/index.js').then((m) => m.mountMobileEcon({ handset })).catch((e) => console.warn('[econ-mobile]', e)); // [econ-mobile] 모바일 경제 UI (?ui=v2)
const ov = { yaw: 0.35, pitch: 0.95, dist: 1000 };
const phone = mountPhone({
  data, region, extraTiles: corridor ? () => corridor.mapTiles() : null,
  placeAt: (x, z) => placeCaption(x, z, placeList, corridor?.bounds?.islands), // [gangnam-night] 미니맵 지명
  peerHere: (px, pz, x, z) => sameIsland(x, z, px, pz, corridor?.bounds?.islands), // 다른 섬 접속자 이름(판교러버 등)은 가장자리 라벨로 안 그림
}); // [corridor]

let placeAt = 0, placeMark = '';
function rememberPlace(force = false) {
  if (!joined || !sms.session || arriving) return; // [arrivefix] 역 도착 전(숨김)에는 저장하지 않음
  const p = player.position;
  const here = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)},${player.rotation.y.toFixed(2)}`;
  const now = performance.now();
  if (!force && (now - placeAt < 8000 || here === placeMark)) return;
  placeAt = now; placeMark = here;
  if (sms.session) sms.session.place = { x: p.x, y: p.y, z: p.z, ry: player.rotation.y };
  sms.savePlace({ x: p.x, y: p.y, z: p.z, ry: player.rotation.y });
}
addEventListener('pagehide', () => { rememberPlace(true); presence.close(); });
addEventListener('beforeunload', () => { rememberPlace(true); presence.close(); });
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    presence.close();
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') rememberPlace(true);
});

function mergeVehicleNets(...parts) {
  const out = {};
  const pv = [];
  for (const part of parts) {
    if (!part) continue;
    const { veh, ...rest } = part;
    if (veh?.pk) pv.push(veh);
    else if (veh) {
      Object.assign(out, rest);
      out.veh = veh;
    } else Object.assign(out, rest);
  }
  if (pv.length) out.pv = pv;
  return out;
}
// [zone] 대합실 안이면 실내 위치(구역 띠 좌표)와 리액션·자리비움만 보낸다. 바깥이면 null
function subwayPresenceState() {
  const zs = subway?.netState();
  return zs ? { ...zs, riding: false, jy: Number(jumpY.toFixed(2)), emote: myEmote, sit: mySit, afk: myAfk, umb: '' } : null; // [subway-pose] 점프·앉기·자리비움도 같은 역 사람에게
}
function emitMyStateNow() {
  if (!joined || arriving) return; // [arrivefix]
  const zs = subwayPresenceState();
  if (zs) { presence.sendState(zs, true); return; }
  const aboard = !!(adminBike?.riding || giftRiding());
  presence.sendState(
    {
      x: player.position.x,
      z: player.position.z,
      ry: player.rotation.y,
      moving: moveSpeed > 0,
      riding: !!bikes.riding,
      jy: Number(jumpY.toFixed(2)),
      emote: bikes.riding || aboard ? '' : myEmote,
      sit: bikes.riding || aboard ? '' : mySit,
      afk: bikes.riding || aboard ? false : myAfk,
      umb: bikes.riding || aboard ? '' : (umbrellas.umbrellaTheme || ''),
      ...mergeVehicleNets(trucks?.net(), adminBike?.net(), ...giftRides.map((g) => g.ride.net())),
      ...(ride?.net() || {}), // [ride] 탑승 중: 차량 중심 x/z·방향 + sit='bus:…'/'taxi:…'
    },
    true,
  );
}

// 백그라운드 탭에서도 30초 자동 자리비움 전환 및 멀티플레이 상태 동기화가 멈추지 않도록 보조 타이머 실행
let lastFrameAt = performance.now();
setInterval(() => {
  if (!joined || document.body.classList.contains('in-gate') || document.body.classList.contains('in-lobby')) return;
  const now = performance.now();
  // requestAnimationFrame이 백그라운드에서 멈춘 경우(0.5초 이상 경과)
  if (now - lastFrameAt > 500) {
    if (!bikes.riding && !adminBike?.riding && !giftRiding() && !myEmote && !handset.open && !cameraApp?.open && !board.open && !ride?.active) { // [ride] 탑승 중엔 자리비움 없음
      idleTime += 1.0;
      if (!myAfk && idleTime >= AFK_TIMEOUT_SEC) {
        myAfk = true;
        if (!mySit) mySit = subway?.active ? (subway.canPose ? subway.sitDown() : '') : 'ground'; // [subway-pose]
        player.userData.sit = subway?.active ? '' : mySit;
        player.userData.afk = true;
        syncMyNameTag();
        renderEmoteBar();
      }
    }
    emitMyStateNow();
  }
}, 1000);
// [subway-pose] 지하(대합실·승강장·열차): 점프 물리·앉기 동기화·자동 자리비움 — 바깥 frame() 과 같은 규칙
function subwayPoseTick(dt, looked) {
  const { f, s, jump } = input.axes();
  const can = subway.canPose && joined && !board.open;
  if (f || s || (jump && can)) wakeFromAfk();
  else if (looked) wakeFromAfk();
  if (can && jump && jumpY <= 0.001) { if (mySit) { standUpFromSeat(); renderEmoteBar(); } jumpVel = JUMP_V; }
  if (!subway.canPose) { jumpY = 0; jumpVel = 0; }
  if (jumpY > 0 || jumpVel > 0) { jumpY += jumpVel * dt; jumpVel -= JUMP_GRAVITY * dt; if (jumpY <= 0) { jumpY = 0; jumpVel = 0; } }
  // 방이 직접 일어나게 한 경우(걷기·방 바뀜·열차 E) 내 상태도 맞춘다
  const k = subway.sitKind;
  if (subway.canPose && k !== mySit) { mySit = k; player.userData.sit = ''; renderEmoteBar(); emitMyStateNow(); }
  const moving = (subway.inside?.speed || 0) > 0.05;
  if (joined && !moving && !jumpY && !myEmote && !handset.open && !cameraApp?.open && !board.open && subway.canPose) {
    idleTime += dt;
    if (!myAfk && idleTime >= AFK_TIMEOUT_SEC) {
      myAfk = true;
      if (!mySit) mySit = subway.sitDown();
      myZzzTimer = 0;
      syncMyNameTag(); renderEmoteBar(); emitMyStateNow();
    }
  } else if (moving) idleTime = 0;
  if (myAfk && subway.canPose) { myZzzTimer -= dt; if (myZzzTimer <= 0) { myZzzTimer = 1.6; emoteFx.spawnZzz(selfPos()); } }
}
const timer = new THREE.Timer();
const tmp = new THREE.Vector3();
let moveSpeed = 0;
// [resize] 창 크기 맞추기. resize 리스너는 부팅(데이터·월드 로딩 await)이 끝나야 걸리므로, 그 사이에 창을 넓히면(맥 전체화면·창 최대화)
//   캔버스가 처음 크기(예: 화면 절반)로 남아 오른쪽이 배경 하늘색으로 비고, 매장처럼 innerWidth 로 화면비를 잡는 장면은 왼쪽에 찌그러져 보였다.
//   그래서 매 프레임 캔버스 크기를 창 크기와 비교해 다르면 맞춘다(숫자 비교뿐이라 비용 없음).
const _viewSize = new THREE.Vector2();
function syncViewSize() {
  const w = innerWidth, h = innerHeight;
  if (!w || !h) return;
  renderer.getSize(_viewSize);
  if (_viewSize.x !== w || _viewSize.y !== h) renderer.setSize(w, h);
  if (camera.aspect !== w / h) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
}
// [depot-leave] frame() 은 맨 끝에서 다음 requestAnimationFrame(frame) 을 건다. 그래서 중간에 한 번이라도 throw 하면
//   고리가 영영 끊겨 화면은 마지막 그림(예: 범창고 안)에 멈추고, DOM·키 입력만 산다 — 매장 나가기 페이드·워치독도 이 고리 안이라 같이 멈춘다.
//   한 프레임이 던져도 다음 프레임은 꼭 걸고, 에러는 처음 3번 + 600번마다 콘솔에 남긴다.
let frameErrs = 0;
function frame() {
  try { frameBody(); } catch (e) {
    frameErrs++;
    if (frameErrs <= 3 || frameErrs % 600 === 0) console.error(`[frame] 프레임 예외 (${frameErrs}회) — 루프는 계속`, e);
    requestAnimationFrame(frame);
  }
}
function frameBody() {
  lastFrameAt = performance.now();
  if (glContextLost) { requestAnimationFrame(frame); return; }
  syncViewSize();
  timer.update(); const dt = Math.min(timer.getDelta(), 0.1);
  if ((document.body.classList.contains('in-gate') || document.body.classList.contains('in-lobby')) && !uiV2?.peekFrame()) { // [ui-v2] 입장 카드 뒤 역 장면: 잠깐만 그리고 멈춤
    input.consumeLook();
    requestAnimationFrame(frame);
    return;
  }
  // 셰이더는 실제로 그려지는 첫 present 가 만든다. compile(scene) 은 숨은·먼 물체와
  // DoubleSide 부가 배리언트까지 만들어 프로그램 수가 부모(00a8179)보다 늘어난다.
  if (worldWarm && !worldWarm.noted && !document.body.classList.contains('in-lobby') && !document.body.classList.contains('in-gate')) {
    if (mobileProfileEnabled(params, mobileMode)) applyTextureBudget(scene, { search: params, mobileMode });
    const drop = mobileProfileEnabled(params, mobileMode) ? dropCpuSourcesAfterUpload(renderer, scene) : { dropped: 0 };
    const info = renderer.info;
    (window.__boot ||= {}).warmup = {
      ms: 0,
      mode: 'first-present',
      textures: texBudget.count,
      texChanged: texBudget.changed.slice(0, 12),
      parallel: !!renderer.extensions?.has?.('KHR_parallel_shader_compile'),
      programs: info.programs?.length,
      cpuDropped: drop.dropped,
    };
    worldWarm.noted = true;
    worldWarm.nextBudgetAt = performance.now() + 2000;
    markBoot('warmup-first-present');
  } else if (worldWarm?.noted && mobileProfileEnabled(params, mobileMode) && performance.now() >= (worldWarm.nextBudgetAt || 0)) {
    // 스트리밍 타일·늦게 생긴 간판 아틀라스도 같은 1024 캡을 적용한다.
    applyTextureBudget(scene, { search: params, mobileMode });
    worldWarm.nextBudgetAt = performance.now() + 2000;
  }
  const [dy, dp, dz] = input.consumeLook();
  // [subway] 대합실 안: 대합실만 갱신·렌더하고 바깥 월드(NPC·버스·코리더 타일·그림자)는 통째로 건너뜀
  if (subway?.zone) remotes.update(dt); // [zone] 대합실에 있는 다른 사람 (그리기 전에 위치 갱신)
  if (subway?.active && subway.frame(dt, [dy, dp, dz], input.axes())) {
    subwayPoseTick(dt, dy || dp || dz);
    if (myEmote && performance.now() > myEmoteUntil) {
      myEmote = ''; myEmoteUntil = 0;
      if (!emoteFolded) emoteBar?.querySelectorAll('.emote-btn.active').forEach((b) => b.classList.remove('active'));
    }
    if (joined) presence.sendState(subwayPresenceState() || { x: player.position.x, z: player.position.z, ry: player.rotation.y, moving: false, riding: false, jy: 0, emote: '', sit: '', afk: false, umb: '' });
    myBubble.tick();
    overlay.update(innerWidth, innerHeight); titleLayer?.render(renderer, innerWidth, innerHeight);
    emoteFx.update(dt, innerWidth, innerHeight);
    perfHud.tick();
    memHud.tick();
    bgm?.setDuck(!!subway.voiceActive); // [subway-voice] 지하(대합실·승강장·열차)에선 이 경로로 돌므로 여기서도 안내 방송 중 BGM 줄임
    requestAnimationFrame(frame);
    return;
  }
  // [arcade] 오락실 안
  if ((arcadeGame?.active || arcadeGame?.busy) && arcadeGame.frame(dt)) {
    myBubble.tick();
    overlay.update(innerWidth, innerHeight); titleLayer?.render(renderer, innerWidth, innerHeight);
    emoteFx.update(dt, innerWidth, innerHeight);
    perfHud.tick();
    memHud.tick();
    requestAnimationFrame(frame);
    return;
  }
  // [biseok] 비석치기 경기 중: 월드 렌더 건너뛰고 세로 패널만
  if ((biseok?.active || biseok?.busy) && biseok.frame(dt)) {
    perfHud.tick();
    memHud.tick();
    requestAnimationFrame(frame);
    return;
  }
  // [bump24game] 매장 안: 도시 렌더 건너뛰고 내부 장면만
  if ((bump24Game?.active || bump24Game?.busy) && bump24Game.frame(dt, [dy, dp, dz], input.axes())) {
    myBubble.tick();
    overlay.update(innerWidth, innerHeight); titleLayer?.render(renderer, innerWidth, innerHeight);
    emoteFx.update(dt, innerWidth, innerHeight);
    perfHud.tick();
    memHud.tick();
    requestAnimationFrame(frame);
    return;
  }
  // [depot] 범창고 안: 도시 렌더 건너뛰고 내부 장면만
  if ((depot?.active || depot?.busy) && depot.frame(dt, [dy, dp, dz], input.axes())) {
    myBubble.tick();
    overlay.update(innerWidth, innerHeight);
    emoteFx.update(dt, innerWidth, innerHeight);
    perfHud.tick();
    memHud.tick();
    requestAnimationFrame(frame);
    return;
  }
  if (cam.mode === 'follow') {
    // pitch +: 내려다보기, -: 올려다보기. ±90° 직전에서 멈춰 시점이 뒤집히지 않게 한다.
    cam.yaw += dy; cam.pitch = THREE.MathUtils.clamp(cam.pitch + dp, -1.2, 1.45); cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + dz), cam.distMin ?? 4, cam.distMax ?? 120);
  } else { ov.yaw += dy; ov.pitch = THREE.MathUtils.clamp(ov.pitch + dp, 0.08, 1.5); ov.dist = THREE.MathUtils.clamp(ov.dist * (1 + dz), 150, 2500); }

  // 이동. 걸을 때는 카메라 기준, 바이크는 핸들(W 전진 · A/D 회전). 건물 안으로는 못 들어감.
  let { f, s, run, jump } = input.axes();
  const broFsdDist = broFsd ? broFsd.distanceToPlayer() : Infinity;
  const broDriveDist = broDrive ? broDrive.nearestDist() : Infinity;
  if (broDrive?.update(dt, f, s, { otherBusy: !!broFsd?.active, otherDist: broFsdDist })) { f = 0; s = 0; jump = false; } // [bro-drive]
  if (broFsd?.update(dt, { otherBusy: !!broDrive?.driving, otherDist: broDriveDist })) { f = 0; s = 0; jump = false; } // [bro-fsd]
  if (ride?.active) { if (f || s || jump) idleTime = 0; f = 0; s = 0; jump = false; } // [ride] 탑승 중엔 걷기·점프 대신 차량이 움직임
  if (subway?.busy) { f = 0; s = 0; jump = false; } // [subway] 들어가는/나오는 페이드 동안
  if (incheonDep.busy) { f = 0; s = 0; jump = false; } // [incheon-dep] 체크인 카드·자동 이동 중
  if (bump24Game?.busy) { f = 0; s = 0; jump = false; } // [bump24game] 페이드 동안
  if (depot?.busy) { f = 0; s = 0; jump = false; } // [depot] 페이드 동안
  if (arcadeGame?.busy || arcadeGame?.active) { f = 0; s = 0; jump = false; } // [arcade]
  if (biseok?.busy || biseok?.active) { f = 0; s = 0; jump = false; } // [biseok]
  if (dy || dp || dz || f || s || jump) wakeFromAfk();
  if (joined && jump && !board.open && jumpY <= 0.001 && !adminBike?.riding && !giftRiding()) { // [bike] [roadbike]
    if (mySit) {
      standUpFromSeat();
      renderEmoteBar();
    }
    jumpVel = bikes.riding ? BIKE_JUMP_V : JUMP_V;
  }
  if (jumpY > 0 || jumpVel > 0) {
    jumpY += jumpVel * dt;
    jumpVel -= JUMP_GRAVITY * dt;
    if (jumpY <= 0) {
      jumpY = 0;
      jumpVel = 0;
    }
  }
  moveSpeed = 0;
  // [gift-ride] 모두 매 프레임 갱신(세워 둔 것·원격 중계도 움직이게). 하나라도 타는 중이면 그 입력을 쓴다
  let cycling = false;
  for (const { ride } of giftRides) cycling = ride.update(dt, f, s, run, dy, jump && !board.open) || cycling; // Space = 앞바퀴 들기(윌리, 지원하는 탈것만)
  const cruising = !!adminBike?.update(dt, cycling ? 0 : f, cycling ? 0 : s, cycling ? false : run, dy, !cycling && jump && !board.open); // [bike] Space = 앞바퀴 들기(윌리)
  const driving = trucks?.update(dt, (cruising || cycling) ? 0 : f, (cruising || cycling) ? 0 : s, run, dy) || cruising || cycling; // [truck] [bike] [roadbike]
  if ((cruising || cycling) && bikes.riding) {
    clearRidePose(player);
    bikes.dismount();
    jumpY = 0;
    jumpVel = 0;
  } else if (driving && bikes.riding) dismountBike();
  if (driving) {
    moveSpeed = Math.abs((cycling ? (giftMount()?.bike.v || 0) : cruising ? adminBike.bike.v : trucks.current?.v) || 0);
    idleTime = 0;
    if (cruising || cycling) {
      mySit = '';
      myAfk = false;
      myEmote = '';
      myEmoteUntil = 0;
      player.userData.sit = '';
      player.userData.afk = false;
      player.userData.emote = '';
      player.userData.jumpY = 0;
    }
  } else if (joined && bikes.riding) {
    const b = bikes.riding;
    const turn = 2.5 / (1 + Math.abs(bikes.speed) * 0.09);
    b.ry -= s * turn * dt;
    if (Math.abs(f) < 0.05) {
      bikes.speed *= Math.max(0, 1 - 2.2 * dt);
      if (Math.abs(bikes.speed) < 0.12) bikes.speed = 0;
    } else {
      const want = f > 0 ? (run ? 13.5 : 8.6) * Math.min(1, f) : -2.3 * Math.min(1, -f);
      const rate = f > 0 ? 10 : 16;
      const d = want - bikes.speed;
      bikes.speed += Math.sign(d) * Math.min(Math.abs(d), rate * dt);
    }
    const mx = Math.sin(b.ry), mz = Math.cos(b.ry);
    const dist = bikes.speed * dt;
    const steps = Math.max(1, Math.ceil(Math.abs(dist) / 0.35));
    const h = dist / steps;
    const bb = world.bounds;
    for (let i = 0; i < steps; i++) {
      const nx = clampWorld(b.x + mx * h, b.z, bb).x;
      const nz = clampWorld(b.x, b.z + mz * h, bb).z;
      let yx = null, yz = null;
      const xOk = !world.isBlocked(nx, b.z, 0.4) && !bikes.blocks(nx, b.z, b, b.y) && (!terrain || (yx = terrain.canMove(b.x, b.z, b.y, nx, b.z)) != null);
      const zOk = !world.isBlocked(b.x, nz, 0.4) && !bikes.blocks(b.x, nz, b, b.y) && (!terrain || (yz = terrain.canMove(b.x, b.z, b.y, b.x, nz)) != null);
      if (xOk) { b.x = nx; if (terrain) b.y = yx; }
      if (zOk) { b.z = nz; if (terrain) b.y = yz; }
      if (!xOk && !zOk) { bikes.speed = 0; break; }
    }
    bikes.place(b);
    b.mesh.position.y = (b.y || 0) + jumpY;
    seatPlayer();
    moveSpeed = Math.abs(bikes.speed);
    player.userData.phoneOpen = false;
    animateRide(player, moveSpeed, dt);
    bikes.spin(dt);
  } else {
    if (joined && (f || s)) {
      if (mySit) {
        standUpFromSeat();
        renderEmoteBar();
      }
      const yaw = cam.mode === 'follow' ? cam.yaw : ov.yaw;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx;
      let mx = fx * f + rx * s, mz = fz * f + rz * s; const L = Math.hypot(mx, mz); mx /= L; mz /= L;
      const sp = (run ? 9 : 4.2) * Math.min(1, Math.hypot(f, s)), step = sp * dt;
      const p = player.position, bb = world.bounds;
      const nx = clampWorld(p.x + mx * step, p.z, bb).x, nz = clampWorld(p.x, p.z + mz * step, bb).z;
      // 현재 위치가 구조물 충돌 반경 내부에 끼어 있는 경우, 장애물에서 멀어지는 방향으로는 탈출 허용
      const stuckNow = world.isBlocked(p.x, p.z);
      if (terrain) { // [terrain] 계단/경사/다리 판정 + 높이 따라가기 (축별 슬라이딩 유지)
        let y;
        if ((!world.isBlocked(nx, p.z) || stuckNow) && !bikes.blocks(nx, p.z, null, p.y) && (y = terrain.canMove(p.x, p.z, p.y, nx, p.z)) != null) { p.x = nx; p.y = y; }
        if ((!world.isBlocked(p.x, nz) || stuckNow) && !bikes.blocks(p.x, nz, null, p.y) && (y = terrain.canMove(p.x, p.z, p.y, p.x, nz)) != null) { p.z = nz; p.y = y; }
      } else {
        if ((!world.isBlocked(nx, p.z) || stuckNow) && !bikes.blocks(nx, p.z, null, p.y)) p.x = nx;
        if ((!world.isBlocked(p.x, nz) || stuckNow) && !bikes.blocks(p.x, nz, null, p.y)) p.z = nz;
      }
      const target = Math.atan2(mx, mz);
      player.rotation.y += Math.atan2(Math.sin(target - player.rotation.y), Math.cos(target - player.rotation.y)) * Math.min(1, dt * 12);
      moveSpeed = sp;
    }
    if (!terrain && player.position.y !== 0) player.position.y = 0; // [terrain] 지형이 있으면 둔치 높이를 유지

    // 빈백·벤치 근처 좌석 감지하여 하단 앉기 버튼 문구 자동 전환
    const foundSeat = !mySit && joined ? findNearbySeat(player.position.x, player.position.z) : null;
    if ((foundSeat?.label || '') !== (nearSeatHint?.label || '')) {
      nearSeatHint = foundSeat || null;
      if (!emoteFolded) renderEmoteBar();
    }

    // 30초 동안 아무 입력이 없으면 자동 대기모드(자리비움/졸기) 전환
    if (joined && moveSpeed < 0.05 && !myEmote && !handset.open && !cameraApp?.open && !board.open && !ride?.active) { // [ride]
      idleTime += dt;
      if (!myAfk && idleTime >= AFK_TIMEOUT_SEC) {
        myAfk = true;
        if (!mySit) {
          if (foundSeat) {
            sitExitPos = {
              x: foundSeat.exitX ?? player.position.x,
              z: foundSeat.exitZ ?? player.position.z,
            };
            const ty = seatSurfaceY(foundSeat);
          player.position.set(foundSeat.x, ty, foundSeat.z);
            player.rotation.y = foundSeat.ry;
            mySit = foundSeat.kind;
          } else {
            sitExitPos = null;
            mySit = 'ground';
          }
        }
        syncMyNameTag();
        renderEmoteBar();
        emitMyStateNow();
      }
    } else {
      idleTime = 0;
    }

    if (myAfk) {
      myZzzTimer -= dt;
      if (myZzzTimer <= 0) {
        myZzzTimer = 1.6;
        emoteFx.spawnZzz(player.position);
      }
    }

    if (myEmote && (performance.now() > myEmoteUntil || moveSpeed > 6.5)) {
      myEmote = '';
      myEmoteUntil = 0;
      if (!emoteFolded) {
        emoteBar?.querySelectorAll('.emote-btn.active').forEach((b) => b.classList.remove('active'));
      }
    }
    player.userData.phoneOpen = handset.open;
    player.userData.jumpY = jumpY;
    player.userData.emote = myEmote;
    player.userData.sit = ride?.active || player.userData.cabinSit ? 'bench' : mySit; // [ride] 버스·택시 좌석 · [incheon-cabin] 기내 좌석
  corridor?.cityhall?.setPlayerPos?.(player.position.x, player.position.z);
    player.userData.afk = ride?.active ? false : myAfk;
    player.userData.umbrella = umbrellas.umbrellaTheme || '';
    animateAvatar(player, moveSpeed, dt);
  }
  syncRideUi();
  if (joined && !arriving) { // [arrivefix] 역 도착 전에는 위치를 보내지 않음
    const aboard = cruising || cycling;
    presence.sendState({ x: player.position.x, z: player.position.z, ry: player.rotation.y, moving: moveSpeed > 0, riding: !!bikes.riding, jy: Number(jumpY.toFixed(2)), emote: bikes.riding || aboard ? '' : myEmote, sit: bikes.riding || aboard ? '' : mySit, afk: bikes.riding || aboard ? false : myAfk, umb: bikes.riding || aboard ? '' : (umbrellas.umbrellaTheme || ''), ...mergeVehicleNets(trucks?.net(), adminBike?.net(), ...giftRides.map((g) => g.ride.net())), ...(ride?.net() || {}) }); // [bike] [roadbike] [ride]
  }
  rememberPlace();

  const rush = atmosphere.state.rush || 'normal';
  if (rush !== rushNow) {
    rushNow = rush;
    npcs.setCrowdLevel(rush);
  }
  npcs.update(dt, player.position, camera);
  transit?.update(dt, player.position);
  if (jzTraffic) jzTraffic.update(dt, camera.position); else taxis?.update(dt); // [taxi] [jz-traffic] 일반 차량이 있으면 택시도 함께(충돌 안전망)
  police?.update(dt, player.position, { riding: !!bikes.riding });
  riverFolk?.update(dt, player.position);
  stationPlaza.update(dt, player.position);
  subway?.outdoorTick(dt, subwayCanEnter() ? player.position : null); // [subway] 입구 안내 + 걸어 들어가면 진입
  bump24Game?.outdoorTick(dt, (subwayCanEnter() && !subway?.active && !arcadeGame?.active) ? player.position : null); // [bump24game] 문 앞 들어가기 안내
  arcadeGame?.outdoorTick(dt, arcadeCanApproach() ? player.position : null); // [arcade] joined 대기 없이 문 앞 안내
  depot?.outdoorTick(dt, (arcadeCanApproach() && !arcadeGame?.active) ? player.position : null); // [depot] 범창고 문 앞 안내
  biseok?.outdoorTick(dt, (arcadeCanApproach() && !arcadeGame?.active && !depot?.active) ? player.position : null); // [biseok] 문 앞·전광판 안내, 근처면 게임 미리 받기
  if (underpass) { underpass.tick(player); if (bikes.riding && underpass.zone(player.position.x, player.position.z) != null && player.position.y < -0.05) dismountBike(); } // [depot-underpass]
  gyeongbuSoon?.tick(dt); // [gyeongbu]
  bungeo?.update(dt, joined ? player.position : null, camera, cam.mode); // [bungeo]
  dogPark.update(dt, player.position);
  {
    const doorPeople = [player.position];
    for (const n of npcs.list) if (n.active !== false) doorPeople.push(n.pos);
    for (const p of remotes.list()) doorPeople.push(p);
    updateStarbucksDoor(world.starbucksRooms?.door, dt, doorPeople);
    stationCafe.update(
      joined ? player.position : null,
      !!player.userData.coffee,
      !!(joined && trashBins.near(player.position.x, player.position.z)),
    );
  }
  strayCats.update(dt, {
    player: player.position,
    remotes: remotes.list(),
    npcs: npcs.list,
    folk: riverFolk?.actors,
  });
  donationBoards.update(dt, joined ? player.position : null);
  umbrellas.update(dt, joined ? player.position : null, player.rotation.y);
  airportBus?.update(dt); // [incheon-bus]
  ride?.update(dt); // [ride] 내 버스·택시 위치/좌석, 다른 사람의 탑승(유령 차량) — remotes.update 전에
  remotes.update(dt);
  myBubble.tick();

  // 케이블카는 캐빈을 먼저 옮긴 다음 카메라를 둔다(한 프레임 늦지 않게).
  if (corridor && !worldParkedForDepot) {
    const cPre = cam.mode === 'follow' ? player.position : sun.target.position;
    corridor.update(dt, cPre.x, cPre.z, cam.mode);
    corridor.namsan?.tickPlayer?.(dt, player, cam);
    corridor.hangang?.tickPlayer?.(dt, player, cam);
    corridor.myeongdong?.tickPlayer?.(dt, player, cam, atmosphere); // [myeongdong] [myeongdong-cathedral] 해 방향·날씨
    corridor.seongsu?.tickPlayer?.(dt, player, cam, atmosphere, camera); // [seongsu] 사옥 층별 표시·실내 지연 생성
    corridor.incheon?.tickPlayer?.(dt, player); // [incheon] 멀리 가면 숨김, 터미널 근처에서 실내 생성·해제
    incheonDep.update(dt); // [incheon-dep]
  }
  broRecover?.(); // [bro]
  broFlow?.update(dt, joined); // [bro]
  broRoad?.update(player.position.x, player.position.z); // [bro-road]
  { const rb = (broRoadsterBtns ||= document.getElementById('rs-btns')); if (rb && region.id === 'starbase') { const near = Math.hypot(player.position.x - 2730, player.position.z + 280) < 1400 || Math.hypot(player.position.x, player.position.z) < 1600; rb.style.display = near ? 'flex' : 'none'; } } // [bro-road] 도로 위에서는 로드스터 쇼 패널이 미니맵을 가리지 않게

  // 카메라
  const P = player.position;
  if (ride?.camera(camera, dt)) sun.target.position.copy(P); // [ride] 창가 1인칭 / 뒤쪽 3인칭
  else if (corridor?.namsan?.cable?.applyRideCamera?.(camera, dt, player, cam)) sun.target.position.copy(P);
  else if (cam.mode === 'follow') {
    // 남산 일대는 도심 야경이 수 km 까지 보여야 해서 안개를 멀리 민다.
    if (corridor?.namsan?.tower && corridor.namsan.root?.visible !== false && Math.hypot(P.x - corridor.namsan.tower.ox, P.z - corridor.namsan.tower.oz) < 8000) { // [seongsu-mobile] 잠든(폰 3.2 km 밖) 남산은 안개를 밀지 않는다
      scene.fog.near = 650; scene.fog.far = 10500;
    }
    const hgFog = corridor?.hangang; // [hangang-isolation] 한강 땅(다른 섬 제외) 200 m 안에서만
    if (hgFog?.ownDist && hgFog.ownDist(P.x, P.z) <= 200) {
      scene.fog.near = 650; scene.fog.far = 10500;
    }
    // 가슴 높이 피벗을 공전하고, 시선은 피벗을 지나 앞쪽으로 보낸다.
    // 그래서 좌우는 한 바퀴, 위는 하늘, 아래는 바닥까지 화면 가운데로 들어온다.
    const eye = P.y + 1.6, yaw = cam.yaw;
    let pitch = cam.pitch;
    const gnBox = corridorData?.gangnam?.meta?.box;
    const inGn = gnBox && P.x >= gnBox.x0 && P.x <= gnBox.x1 && P.z >= gnBox.z0 && P.z <= gnBox.z1;
    let dist = cam.dist;
    if (inGn && corridor?.roofAt) {
      dist = shortenBoom(cam.dist, (d) => {
        const q = boomPoint(P.x, P.z, eye, yaw, pitch, d);
        return corridor.roofAt(q.x, q.z) > q.y + 0.6;
      });
    }
    const mdC = corridor?.myeongdong; // [myeongdong-cathedral] 성당 안에서는 붐을 실내 공간 안으로
    if (mdC?.ready && mdC.inCathedral?.(P.x, P.z)) {
      dist = shortenBoom(dist, (d) => { const q = boomPoint(P.x, P.z, eye, yaw, pitch, d); return !mdC.camInside(q.x, q.z, q.y); }, { min: 1.2 });
    }
    if (depot && !depot.active && depot.blocks(P.x + Math.sin(yaw) * dist * Math.cos(pitch), P.z + Math.cos(yaw) * dist * Math.cos(pitch), 0.6)) { // [depot-live] 범창고 주차 차량·구조물 속으로 카메라가 들어가 검은 면이 비치지 않게
      const inCar = (pt) => (d) => { const q = boomPoint(P.x, P.z, eye, yaw, pt, d); return q.y < P.y + 2.4 && depot.blocks(q.x, q.z, 0.35); };
      // 먼저 차 지붕(승합차 1.96 m) 위로 들어 올려 보고(이번 프레임만, cam.pitch 는 그대로), 그래도 막히면 붐을 줄인다
      const overCar = (pt) => (d) => { const q = boomPoint(P.x, P.z, eye, yaw, pt, d); return depot.blocks(q.x, q.z, 0.35, true) || (q.y < P.y + 2.15 && depot.blocks(q.x, q.z, 0.35)); };
      const up = [0.35, 0.6, 0.85, 1.05].find((pt) => pt > pitch && shortenBoom(dist, overCar(pt), { min: 1.2 }) >= dist - 1e-3);
      if (up != null) pitch = up;
      else dist = shortenBoom(dist, inCar(pitch), { min: 1.2 });
    }
    if (underpass?.covered(P)) dist = shortenBoom(dist, (d) => { const q = boomPoint(P.x, P.z, eye, yaw, pitch, d); return underpass.camBlocked(q.x, q.y, q.z); }, { min: 1.0 }); // [depot-underpass] 토끼굴 안: 붐을 터널 안으로
    const ssC = corridor?.seongsu; // [seongsu] 하우스 노웨어 실내: 붐을 벽·천장 안쪽으로
    if (ssC?.ready && ssC.hqFloor) {
      dist = shortenBoom(dist, (d) => { const q = boomPoint(P.x, P.z, eye, yaw, pitch, d); return ssC.camBlocked(q.x, q.y, q.z); }, { min: 1.2 });
    }
    const bx = Math.sin(yaw), bz = Math.cos(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), aim = 4;
    const camX = P.x + bx * dist * cp, camZ = P.z + bz * dist * cp;
    // renderHeight 는 정자 DEM 만 본다. 남산 높이는 addGroundExtra 로만 들어가서
    // 산비탈에서 follow 카메라가 회색 경사면 속에 묻히지 않게 그 표면을 쓴다.
    // getGroundHeight(Infinity) 는 다리 상판·고속도로 extras 와 남산 DEM 바깥 분지 폴백(~40 m)까지
    // 끌어올려 정자·탄천 둔치·고속도로 아래에서 카메라가 떠 버리므로, 플레이어 근처 단차만 보고
    // 남산 구역에서만 캡 없는 남산 높이를 추가로 취한다.
    const renderH = terrain?.renderHeight?.(camX, camZ);
    const walkH = terrain?.getGroundHeight?.(camX, camZ, P.y);
    let camH = Number.isFinite(walkH) ? walkH : renderH;
    const nt = corridor?.namsan?.tower;
    const md = corridor?.myeongdong; // [myeongdong] 명동 땅 위면 남산 높이 대신 명동 높이로 카메라 바닥
    const mdOwn = md?.ready && md.ownDist?.(camX, camZ) <= 60;
    if (mdOwn) {
      const mdH = md.heightAt?.(camX, camZ);
      if (Number.isFinite(mdH) && !(Number.isFinite(camH) && camH >= mdH)) camH = mdH;
    } else if (nt && Math.hypot(P.x - nt.ox, P.z - nt.oz) < 2800) {
      const nsH = corridor.namsan.surfaceY?.(camX, camZ) ?? corridor.namsan.heightAt?.(camX, camZ);
      if (Number.isFinite(nsH) && !(Number.isFinite(camH) && camH >= nsH)) camH = nsH;
    }
    const hg = corridor?.hangang;
    if (hg?.owns?.(P.x, P.z)) { // [hangang-isolation] 강남역 섬 등 다른 섬 안에서는 카메라 바닥을 건드리지 않는다
      const hgH = hg.surfaceY?.(camX, camZ, P.y) ?? hg.heightAt?.(camX, camZ);
      if (Number.isFinite(hgH) && !(Number.isFinite(camH) && camH >= hgH)) camH = hgH;
    }
    const camFloor = terrain ? 1.2 + (Number.isFinite(camH) ? camH : 0) : 0.45;
    camera.position.set(camX, Math.max(camFloor, eye + dist * sp), camZ);
    corridor?.incheon?.clampCabinCamera?.(camera.position, P); // [incheon-cabin] 기내 안에서는 카메라를 객실 안에 둔다
    broZone?.clampCamera?.(camera.position, P); // [bro] 지붕이 있는 BRO 실내에서는 카메라를 천장 아래·벽 안에 둔다
    underpass?.clampCamera(camera.position, P); // [depot-underpass] 덮인 터널 안이면 카메라를 터널 부피 안에 가둠
    camera.lookAt(P.x - bx * aim * cp, eye - aim * sp, P.z - bz * aim * cp); // [terrain] 시선 기준 높이는 P.y + 1.6
    if (corridor?.incheon?.seatCamera?.(camera, player)) nameTag.hidden = true; // [incheon-cabin] 앉은 동안 창밖 시점, 이름표 숨김
    sun.target.position.copy(P);
  } else {
    const usePlayerCenter = (region.id === 'starbase' && joined && st.x === 0 && st.z === 0) || (corridor && joined && !corridor.inLive(P.x, P.z)); // [corridor] 코리더에선 내 위치 중심
    const cx = usePlayerCenter ? P.x : st.x;
    const cz = usePlayerCenter ? P.z : st.z + 60;
    const c = new THREE.Vector3(cx, 0, cz);
    tmp.set(Math.sin(ov.yaw) * Math.cos(ov.pitch), Math.sin(ov.pitch), Math.cos(ov.yaw) * Math.cos(ov.pitch)).multiplyScalar(ov.dist);
    camera.position.copy(c).add(tmp); camera.lookAt(c);
    sun.target.position.copy(c);
  }
  jeongjaBp24?.update(player.position.x, player.position.z); // [bump24-jeongja] 가까운 매장만 실내
  bp24Nav?.update(dt); // [bp24nav] 표지 까딱임 · 안내선 시작점
  if (playgrounds) { const c = cam.mode === 'follow' ? P : sun.target.position; playgrounds.update(dt, c.x, c.z, cam.mode); } // [playgrounds] 거리·타일 기준 표시
  if (streetlights) { const c = cam.mode === 'follow' ? P : sun.target.position; streetlights.update(dt, c.x, c.z, cam.mode); } // [streetlights] 거리·타일 기준 표시 + 밤 페이드
  if (pangyoLamps) { const c = cam.mode === 'follow' ? P : sun.target.position; pangyoLamps.update(dt, c.x, c.z, cam.mode); } // [pangyo-streetlights]
  if (migeumLamps) { const c = cam.mode === 'follow' ? P : sun.target.position; migeumLamps.update(dt, c.x, c.z, cam.mode); } // [migeum-lamps]
  if (gangnamNight) { const c = cam.mode === 'follow' ? P : sun.target.position; gangnamNight.update(dt, c.x, c.z); } // [gangnam-night]
  if (gangnamAds) { const c = cam.mode === 'follow' ? P : sun.target.position; gangnamAds.update(dt, c.x, c.z); } // [gangnam-ads]
  if (gangnamNpc) { const c = cam.mode === 'follow' ? P : sun.target.position; gangnamNpc.update(dt, c.x, c.z, cam.mode === 'follow' ? cam.yaw : ov.yaw); } // [gangnam-npc]
  if (gangnamNightlife) { const c = cam.mode === 'follow' ? P : sun.target.position; gangnamNightlife.update(dt, c.x, c.z); } // [gangnam-nightlife]
  if (gangnamStreet) { const c = cam.mode === 'follow' ? P : sun.target.position; gangnamStreet.update(dt, c.x, c.z); } // [gangnam-street]
  if (liveBus) { const c = cam.mode === 'follow' ? P : sun.target.position; liveBus.tick(dt, { x: c.x, z: c.z }); } // [livebus]
  if (gangnamBrt) { const c = cam.mode === 'follow' ? P : sun.target.position; gangnamBrt.update(dt, c.x, c.z); } // [gangnam-brt]
  world.shops?.update(dt, P.x, P.z); // [shops] 주변 70m 상호 간판 풀
  const viewYaw = cam.mode === 'follow' ? cam.yaw : ov.yaw;
  const moveYaw = player.rotation.y + (bikes.riding && bikes.speed < -0.2 ? Math.PI : 0);
  phone.tick({
    x: player.position.x, z: player.position.z, dt,
    moving: moveSpeed > 0.25,
    moveYaw, lookYaw: Math.atan2(-Math.sin(viewYaw), -Math.cos(viewYaw)),
    peers: remotes.list(),
  });
  atmosphere.update(dt, camera);
  roadster?.update(dt); // [roadster] 시네마틱 카메라가 켜져 있으면 camera/sun.target 덮어씀
  launch?.update(dt); // [launch] 5분 주기 발사·핫스테이징·젓가락 캐치 쇼
  sun.position.copy(sun.target.position).addScaledVector(atmosphere.sunDir, 500);
  // 원점에 고정된 r=3000 하늘은 남산(약 23 km) 밖에서 보이지 않는다. 카메라를 따라가게 한다.
  if (skyDome) skyDome.position.copy(camera.position);
  if (joined) placeGuides?.update(dt); // [place-guide] 안내판·안내원·표지·길 화살표 (가까이 와야 JSON 을 받는다)
  if (!shouldSkipLandmarkPaint()) {
    const inCath = cathedralLayer(); // [myeongdong-cathedral] 카메라가 성당 안이면 성당·아바타·조명만 그린다(창은 불투명 → 바깥은 안 보임)
    // [cathedral-sit] 밤 성당 안: 하늘빛(hemi)이 달빛 수준이라 아바타(플레이어·기도하는 사람)만 까맣게 뜬다 → 그 프레임만 따뜻한 실내 밝기로 올렸다 되돌린다(새 조명 없음)
    const hemiSave = inCath && hemi.intensity < 1.2 ? [hemi.intensity, hemi.color.getHex(), hemi.groundColor.getHex()] : null;
    if (hemiSave) { hemi.intensity = 1.2; hemi.color.set('#ffe2bc'); hemi.groundColor.set('#7a5a3e'); }
    const ssFar = corridor?.seongsu?.ready ? corridor.seongsu.hideFar() : null; // [seongsu] 성수 섬 안: 먼 랜드마크는 이 프레임만 숨김
    renderer.render(scene, camera);
    if (ssFar) corridor.seongsu.showFar(ssFar);
    if (hemiSave) { hemi.intensity = hemiSave[0]; hemi.color.setHex(hemiSave[1]); hemi.groundColor.setHex(hemiSave[2]); }
    if (inCath) camera.layers.set(0);
    overlay.update(innerWidth, innerHeight); titleLayer?.render(renderer, innerWidth, innerHeight);
    emoteFx.update(dt, innerWidth, innerHeight);
  }
  perfHud.tick();
  if (bgm) { const mdA = corridor?.myeongdong; bgm.setAmbience(joined && !subway?.active && mdA?.ready && mdA.inCathedral?.(player.position.x, player.position.z) ? 'cathedral' : ''); } // [cathedral-bgm] 명동성당 안: 성당 배경음으로 크로스페이드 (바뀔 때만)
  bgm?.setDuck(!!ride?.active || !!adminBike?.riding || !!giftMount() || !!subway?.voiceActive); // [bgm] 버스·바이크 소리 · [subway-voice] 지하철 안내 방송 중 살짝 줄임 (바뀔 때만 동작)
  memHud.tick();
  requestAnimationFrame(frame);
}
// [perf-memory] 정적 병합·인스턴싱·먼 소품 숨기기 (?perfmem=0 이면 null, 예전과 같음). 첫 프레임 전에 한 번
const perfMem = mountPerfMem({ scene, renderer, camera, params, getPlayer: () => player, corridor, bikes });
if (propShadowsEnabled(params)) {
  const n = silenceSmallPropShadows(scene);
  if (n) markBoot('prop-shadows-off');
}
addEventListener('resize', syncViewSize);
// [boot-fast] 텍스처 예산은 첫 업로드 전에 적용한다. 셰이더 웜업은 ready 를 막지 않고, 로비/게이트가 끝난 뒤 프러스텀만 조각으로 데운다.
const texBudget = applyTextureBudget(scene, { search: params, mobileMode });
if (texBudget.count) markBoot('tex-budget-' + texBudget.count);
const worldWarm = bootFast ? { noted: false } : null;
requestAnimationFrame(frame);

// 스크린샷/디버그용 훅
window.__jj = {
  airportBus: airportBus?.debug || null, // [incheon-bus] 테스트용
  get placeGuide() { return placeGuides?.get('namdaemun') || null; }, // [place-guide] 테스트·모바일 HUD
  placeGuides,
  createAvatar,
  sanitizeLook,
  wake: () => wakeFromAfk(), // [myeongdong] 스크린샷 스크립트: 느린 렌더에서 자동 AFK(Zzz) 풀기
  perfmem: perfMem, // [perf-memory]
ready: bootReady, region, tower, renderer, corridor, namsan: corridor?.namsan || null, hangang: corridor?.hangang || null, myeongdong: corridor?.myeongdong || null, seongsu: corridor?.seongsu || null, schoolZone: corridor?.schoolZone || null, playgrounds, streetlights, pangyoLamps, migeumLamps, gangnamNight, gangnamAds, gangnamNightlife, gangnamNpc, gangnamStreet, gangnamBrt, liveBus, // [corridor] [schoolzone] [playgrounds] [streetlights] [gangnam-night] [gangnam-nightlife] [gangnam-npc] [gangnam-street] [gangnam-brt] [livebus] [namsan]
  placeCaption: (x, z) => placeCaption(x, z, placeList, corridor?.bounds?.islands), // [gangnam-night]

  bungeo, // [bungeo]
  launch, roadster, trucks, bike: adminBike, giftRides, inventory, data, world, worldRoot, npcs, transit, camera, cam, ov, setMode, terrain, taxis, jzTraffic, police, weather: atmosphere, umbrellas, dogPark, strayCats, // [terrain] [taxi] [roadster] [tower] [launch] [truck] [bike] [roadbike] [inventory]
  incheonDep: () => incheonDep.debug(), // [incheon-dep] 테스트용
  get player() { return player; },
  get arriving() { return arriving; }, // [arrivefix]
  gateEnter(at) { if (!joined) return; setPassportActive(true); pauseWorldSession(); handleGateEnter(region.id, at ? { at } : undefined); }, // [arrivefix] 테스트용: 게임 안 🌏 → 역 고르기와 같은 흐름
  teleport(x, z, y) {
    const move = () => { if (mySit) { sitExitPos = null; standUpFromSeat(); renderEmoteBar(); } ride?.forceAlight('teleport'); if (bikes.riding) dismountBike(); if (adminBike?.riding) adminBike.dismount(); dismountGiftRides(); player.position.set(x, y ?? (terrain ? terrain.getGroundHeight(x, z, 0) : 0), z); };
    if (corridor?.needsLandmark?.(x, z)) return corridor.ensureNear(x, z, { urgent: true }).then(move);
    move();
  }, // [terrain] [bike] [roadbike] [namsan] [hangang]

  bikes, toggleRide, triggerEmote, clampWorld, // [ndm-walk] clampWorld: 걷기 테스트가 플레이어와 같은 경계 판정을 쓰게
  get ride() { return ride; }, remotes, presence, // [ride]
  cameraApp, // [camera]
  subway, serverClock, // [subway] [subway-sync]
  bump24Game, arcadeGame, jeongjaBp24, bp24Nav, depot, underpass, get biseok() { return biseok; }, // [biseok]
  // [depot] [depot-underpass] // [bump24game] [arcade] [bump24-jeongja] [bp24nav]
  titles: titleLayer, // [weekly-titles]
  get pose() { return { sit: mySit, afk: myAfk, jy: jumpY, pew: !!mySeatPew }; }, // [subway-pose] 테스트용
  get pew() { return { near: !mySit && !!nearSeatHint?.pew, seated: !!mySeatPew && !!mySit }; }, // [cathedral-sit] 모바일 행동 버튼
  toggleSit: () => toggleSit(), // [cathedral-sit] 테스트용
  bgm, // [bgm]
  nearNpc(i = 0, d = 3) { const n = npcs.list[i]; player.position.set(n.pos.x + d, 0, n.pos.z + d * 0.5); },
};
