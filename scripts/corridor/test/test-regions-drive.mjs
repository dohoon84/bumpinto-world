// [taxi-regions] 강남·성수·명동 택시 차도 그래프 테스트: node scripts/corridor/test/test-regions-drive.mjs
//   1) 섬 박스 안  2) 큰 덩어리 하나(아무 두 노드 사이 경로 있음, 일방통행 포함)  3) CorridorCars.addRegionRoads 가 spawn 격자(cells/edges)는 건드리지 않음
import './dom-shim.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TAXI_REGIONS, buildRegionGraph, taxiRegionsOn, regionAt } from '../../../src/corridor/regionDrive.js';
import { astar } from '../../../src/ride/route.js';
import { createCorridorTraffic } from '../../../src/corridor/traffic.js';
import { Group } from 'three';

const D = new URL('../../../public/corridor/', import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(new URL(f, D)));
assert.equal(taxiRegionsOn('?taxiregions=0'), false); assert.equal(taxiRegionsOn(''), true); assert.equal(taxiRegionsOn('?x=1'), true);
let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const graphs = {};
for (const R of TAXI_REGIONS) {
  const g = buildRegionGraph(R, J(R.file)); graphs[R.id] = g;
  assert.ok(g.ways.length > 100, R.id + ' ways');
  for (const n of g.nodes) assert.ok(n[0] >= R.box.x0 && n[0] <= R.box.x1 && n[1] >= R.box.z0 && n[1] <= R.box.z1, R.id + ' in box');
  const nodes = g.nodes.map(([x, z]) => ({ x, z, out: [] }));
  g.ways.forEach((w, wi) => { for (let i = 1; i < w.n.length; i++) { const a = w.n[i - 1], b = w.n[i]; if (a === b) continue; if ((w.ow || 0) >= 0) nodes[a].out.push({ to: b, way: wi }); if ((w.ow || 0) <= 0) nodes[b].out.push({ to: a, way: wi }); } });
  let ok = 0, tries = 60;
  for (let k = 0; k < tries; k++) { const a = Math.floor(rnd() * nodes.length), b = Math.floor(rnd() * nodes.length); if (astar(nodes, g.ways, a, b) !== null) ok++; }
  assert.equal(ok, tries, R.id + ' 모든 노드쌍 경로');
  assert.equal(regionAt(g.nodes[0][0], g.nodes[0][1])?.id, R.id);
  console.log('ok', R.id, 'nodes', g.nodes.length, 'ways', g.ways.length);
}
assert.equal(regionAt(0, 0), null); // 정자는 섬이 아님

// 코리더 그래프에 덧붙이기: spawn 격자·간선은 그대로
const index = J('index.json'), base = J('base.json'), drive = J('drive.json'), live = index.meta.liveBox;
const T = createCorridorTraffic(new Group(), { drive, crossings: { crossings: [], pedLight: () => 'red' }, terrain: null, terrainT: null, world: { groundY: () => 0, onRoad: () => false, isBlocked: () => false }, stations: index.stations, liveBox: live, params: new URLSearchParams('cwalkers=0&ctrucks=0&ccars=20'), overlay: null, getBuses: () => [], hints: null });
const cars = T.cars; assert.ok(cars);
const n0 = cars.nodes.length, e0 = cars.edges.length, c0 = [...cars.cells.values()].reduce((a, v) => a + v.length, 0);
for (const R of TAXI_REGIONS) assert.ok(cars.addRegionRoads(R.id, graphs[R.id], R.box) > 0);
assert.equal(cars.addRegionRoads('seongsu', graphs.seongsu, TAXI_REGIONS[1].box), 0, '두 번 불러도 한 번만');
assert.equal(cars.edges.length, e0, 'spawn 간선 그대로'); assert.equal([...cars.cells.values()].reduce((a, v) => a + v.length, 0), c0, 'spawn 격자 그대로');
assert.ok(cars.nodes.length > n0 && cars.rg && cars.curbCells !== cars.cells);
assert.ok(cars._inRegion(-4615, -19688) && !cars._inRegion(0, 0));
// 무작위 주행(_choose)은 지역 길을 고르지 않음, 호출 택시(hired)·내려 준 택시(keep)는 고름
const rgNode = cars.nodes.findIndex((n, i) => i >= n0 && n.out.length > 1);
const t = { node: rgNode, prevNode: -1, segs: [], hired: false, keep: false };
for (let i = 0; i < 20; i++) assert.equal(cars._choose(t), null, '일반 주행은 섬 길 없음');
t.keep = true; assert.ok(cars._choose(t), 'keep 은 섬 길을 고름');
console.log('ok corridor graph', { nodes: cars.nodes.length - n0, edgesUnchanged: true });
