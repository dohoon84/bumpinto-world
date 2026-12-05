// [taxi-intercity] 장거리 택시: 전환 시간·미터 요금·경유지·결제 훅(무료) 단위 테스트
import assert from 'node:assert/strict';
import { tripDuration, meterFare, tripWaypoints, payTrip, setTripPayer, taxiTripOn, ROAD_K } from '../../../src/ride/trip.js';

assert.equal(tripDuration(0), 4); assert.equal(tripDuration(10000), 6); assert.equal(tripDuration(25000), 9); assert.equal(tripDuration(80000), 10);
assert.ok(Math.abs(tripDuration(16120) - 7.224) < 0.01);
assert.equal(meterFare(0), 4800); assert.equal(meterFare(1600), 4800); assert.equal(meterFare(1601), 4900); assert.equal(meterFare(1600 + 131 * 10), 5800);
assert.equal(ROAD_K, 1.3);
assert.equal(taxiTripOn('?taxitrip=0'), false); assert.equal(taxiTripOn(''), true); assert.equal(taxiTripOn('?x=1'), true);
const w = tripWaypoints({ x: 0, z: 0 }, { x: 0, z: -10000 }, [
  { ko: '가', x: 100, z: -2000 }, { ko: '나', x: -300, z: -6000 }, { ko: '멀리', x: 5000, z: -5000 }, { ko: '출발옆', x: 0, z: -100 }, { ko: '나역', x: 0, z: -6100 },
]);
assert.deepEqual(w.map((q) => q.ko), ['가', '나']);
const free = await payTrip({ meters: 20000, meterWon: meterFare(20000) });
assert.equal(free.ok, true); assert.equal(free.amount, 0); assert.equal(free.free, true); assert.equal(free.meterWon, 18900); // 4800 + 100 × ceil(18400/131)=141
setTripPayer(async (q) => ({ ok: true, amount: Math.round(q.meterWon / 100), receiptId: 'r1' }));
const paid = await payTrip({ meters: 20000, meterWon: 18800 });
assert.equal(paid.amount, 188); assert.equal(paid.receiptId, 'r1');
setTripPayer(null);
console.log('ok taxi-trip');
