import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APARTMENT_BAY,
  DUMP_PIT,
  PACKER_APP_VERSION,
  PACKER_DEFAULT_MUTED,
  PACKER_PHYSICS,
  TRUCK_SCALE,
  WEIGHT_RULES
} from '../packer/packer-config.js';
import {
  MYSTERY_SPECIAL_TITLE,
  PACKER_CHARACTER,
  PACKER_DIALOGUES,
  PACKER_LOCATIONS
} from '../packer/packer-data.js';
import * as packerEngine from '../packer/packer-engine.js';
import {
  createPackerSession,
  departApartmentToPlant,
  evaluatePitAlignment,
  executePitDump,
  getBayDialogueTransition,
  getSuspensionSagRatio,
  getTruckRearPos,
  getWeightFeelHint,
  isTruckInApartmentBay,
  isTruckOnScale,
  loadCarriedItemIntoPacker,
  pickupNearestItem,
  stepPackerDriving,
  stepPackerWalk,
  submitWeightEstimate,
  togglePackerBoard,
  triggerTruckHorn
} from '../packer/packer-engine.js';
import { createPackerAudio } from '../packer/packer-audio.js';

function walkManuallyTo(s, tx, tz, stopDist = 1.4, maxSteps = 420) {
  for (let i = 0; i < maxSteps; i++) {
    const dx = tx - s.player.x;
    const dz = tz - s.player.z;
    if (Math.hypot(dx, dz) <= stopDist) return true;
    stepPackerWalk(s, { x: dx, z: dz }, 0.05);
  }
  return Math.hypot(tx - s.player.x, tz - s.player.z) <= stopDist + 0.4;
}

// 市街地の交差点・西橋を経由して自力運転で北側住宅街アパート駐車枠へ入る
function driveManuallyThroughTownToAptBay(s) {
  const waypoints = [
    { x: -14.0, z: 21.0, stop: 2.2 }, // 南西交差点（左折北上）
    { x: -14.0, z: 0.0, stop: 2.2 }, // 堀川・西橋通過
    { x: -14.0, z: -21.0, stop: 2.2 }, // 北西コーナー（右折東進）
    { x: APARTMENT_BAY.cx, z: APARTMENT_BAY.cz, stop: 1.5 }
  ];
  for (const wp of waypoints) {
    for (let i = 0; i < 320; i++) {
      if (Math.hypot(wp.x - s.truck.x, wp.z - s.truck.z) <= wp.stop) break;
      const targetHeading = Math.atan2(wp.z - s.truck.z, wp.x - s.truck.x);
      let diff = targetHeading - s.truck.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      stepPackerDriving(s, { throttle: 1, steer: Math.max(-1, Math.min(1, diff * 2.4)), brake: false }, 0.05);
    }
  }
  for (let b = 0; b < 40; b++) {
    stepPackerDriving(s, { throttle: 0, steer: 0, brake: true }, 0.05);
    if (isTruckInApartmentBay(s).parked) return true;
  }
  return isTruckInApartmentBay(s).parked;
}

test('v0.8.0 Game 3 metadata, guaranteed mystery coffin (50-70kg), default mute, and concise dialogues', () => {
  assert.equal(PACKER_APP_VERSION, 'v0.8.0');
  assert.equal(PACKER_DEFAULT_MUTED, true);
  assert.equal(PACKER_LOCATIONS.cityHall.name, '松江市役所（福祉事務所）');
  assert.equal(PACKER_LOCATIONS.apartment.name, '不在アパート 102号室');
  assert.equal(PACKER_LOCATIONS.plant.name, 'エコクリーン松江');
  assert.equal(PACKER_CHARACTER.role, '福祉ケースワーカー');
  assert.equal('autoPark' in packerEngine, false, 'No warp helper allowed');

  // どのシードでも必ず「？？？」が1個配置され 50〜70kg の整数範囲に収まる
  for (const seed of [1, 42, 777, 2026, 99999]) {
    const s = createPackerSession(seed);
    const mysteries = s.cargo.items.filter(i => i.isMystery);
    assert.equal(mysteries.length, 1, `Seed ${seed} must contain exactly 1 mystery coffin`);
    assert.equal(mysteries[0].name, '？？？');
    assert.ok(mysteries[0].weightKg >= 50 && mysteries[0].weightKg <= 70, `Mystery weight out of range: ${mysteries[0].weightKg}`);
  }

  for (const [k, v] of Object.entries(PACKER_DIALOGUES)) {
    assert.ok(v.text.length > 0 && v.text.length <= 72, `Dialogue ${k} must stay concise for 1-screen full text (${v.text.length})`);
    assert.equal(/\p{Extended_Pictographic}/u.test(v.text), false, `No OS emoji in ${k}`);
  }

  const audio = createPackerAudio();
  assert.equal(audio.isMuted(), true);
  audio.horn();
  audio.npcBump();
  audio.sonarBeep('best');
  audio.mysteryPickup();
  audio.compactAndCreak(0.95, true);
});

test('Matsue town route (turns + West Bridge), NPC traffic collision count (non-fatal), horn yield, and 100-150kg rules', () => {
  const s = createPackerSession(101);
  assert.equal(togglePackerBoard(s).reason, 'not_in_apt_bay');

  // クラクションで周辺一般車が譲歩する
  const nearNpc = s.traffic.npcs[0];
  nearNpc.x = s.truck.x + 5.0;
  nearNpc.z = s.truck.z;
  const hornRes = triggerTruckHorn(s);
  assert.equal(hornRes.ok, true);
  assert.ok(hornRes.yielded >= 1);

  // 一般車と接触しても即ゲームオーバーにならず接触カウントが増える
  nearNpc.x = s.truck.x + 1.2;
  nearNpc.z = s.truck.z;
  const bumpStep = stepPackerDriving(s, { throttle: 0.5, steer: 0 }, 0.05);
  assert.equal(bumpStep.ok, true);
  assert.equal(bumpStep.npcBumped, true);
  assert.equal(s.incidents.npcCollisions, 1);
  assert.equal(s.gameOver, null, 'NPC collision must not cause unfair instant Game Over');

  // 市役所 -> 交差点左折 -> 西橋 -> 北西右折 -> 不在アパート枠へ自力運転到達
  const sRoute = createPackerSession(102);
  assert.equal(driveManuallyThroughTownToAptBay(sRoute), true, 'Must reach apartment bay via turns and West Bridge');
  assert.equal(getBayDialogueTransition(false, true), 'phase1_parked');
  assert.equal(getBayDialogueTransition(true, false), 'phase1_left_bay');

  // 降車して 100kg 未満は出発不可、150.0kg ちょうどはセーフ
  assert.equal(togglePackerBoard(sRoute).ok, true);
  assert.equal(departApartmentToPlant(sRoute).reason, 'under_quota');

  const first = sRoute.cargo.items[0];
  first.weightKg = 99.9;
  walkManuallyTo(sRoute, 0, -25.8, 0.9);
  walkManuallyTo(sRoute, first.x, first.z, 1.4);
  assert.equal(pickupNearestItem(sRoute).ok, true);
  walkManuallyTo(sRoute, 0, -25.6, 0.9);
  const rear = getTruckRearPos(sRoute.truck);
  walkManuallyTo(sRoute, rear.x, rear.z, 2.2);
  assert.equal(loadCarriedItemIntoPacker(sRoute).ok, true);
  assert.equal(departApartmentToPlant(sRoute).reason, 'under_quota');

  const second = sRoute.cargo.items[1];
  second.weightKg = 50.1;
  walkManuallyTo(sRoute, 0, -25.8, 0.9);
  walkManuallyTo(sRoute, second.x, second.z, 1.4);
  assert.equal(pickupNearestItem(sRoute).ok, true);
  walkManuallyTo(sRoute, 0, -25.6, 0.9);
  walkManuallyTo(sRoute, rear.x, rear.z, 2.2);
  assert.equal(loadCarriedItemIntoPacker(sRoute).ok, true, '150.0kg exact must be SAFE');
  assert.equal(sRoute.cargo.loadedWeightKg, 150);
  assert.equal(getSuspensionSagRatio(150), 1);
  assert.equal(getWeightFeelHint(150).level, 'critical');
});

test('Mystery coffin ？？？ slows walk severely, triggers >150kg overload when greedy, and grants special title on clear', () => {
  const s = createPackerSession(303);
  driveManuallyThroughTownToAptBay(s);
  togglePackerBoard(s);

  const mystery = s.cargo.items.find(i => i.isMystery);
  assert.ok(mystery);
  mystery.weightKg = 62;

  // 既に95kg積んだ状態で「？？？」（62kg）を欲張ると 157kg > 150kg で即過積載ゲームオーバー
  s.cargo.loadedWeightKg = 95;
  walkManuallyTo(s, 0, -25.8, 0.9);
  walkManuallyTo(s, 0, -29.0, 1.0);
  walkManuallyTo(s, mystery.x, mystery.z, 1.5);
  const pickRes = pickupNearestItem(s);
  assert.equal(pickRes.ok, true);
  assert.equal(pickRes.isMystery, true);

  // ？？？運搬中は通常家具より極端に遅い
  const walkRes = stepPackerWalk(s, { x: 1, z: 0 }, 0.05);
  assert.equal(walkRes.speed, PACKER_PHYSICS.walkSpeedMystery);
  assert.ok(walkRes.speed < PACKER_PHYSICS.walkSpeedHeavyMin);

  walkManuallyTo(s, 0, -29.0, 1.2, 600);
  walkManuallyTo(s, 0, -25.4, 1.2, 600);
  const rear = getTruckRearPos(s.truck);
  walkManuallyTo(s, rear.x, rear.z, 2.2, 600);
  const overRes = loadCarriedItemIntoPacker(s);
  assert.equal(overRes.event, 'overload');
  assert.equal(s.gameOver.reason, 'overload');
  assert.equal(s.gameOver.actualWeightKg, 157);
  assert.ok(s.gameOver.breakdownText.includes('？？？(実測62kg)'));

  // ？？？を積んで安全圏（124kg）でクリアすると特別称号「見なかったことにした男」を獲得
  const sClear = createPackerSession(304);
  sClear.phaseIndex = 4;
  sClear.controlMode = 'truck';
  sClear.cargo.dumped = true;
  sClear.cargo.dumpedWeightKg = 124;
  sClear.cargo.loadedCount = 5;
  sClear.cargo.mysteryLoaded = true;
  sClear.cargo.mysteryWeightKg = 63;
  sClear.cargo.loadedItems = [
    { id: 'item_01', shortName: 'ゴミ袋', type: 'bag', isMystery: false, weightKg: 12 },
    { id: 'item_mystery', shortName: '？？？', type: 'mystery', isMystery: true, weightKg: 63 }
  ];
  sClear.truck.x = TRUCK_SCALE.cx;
  sClear.truck.z = TRUCK_SCALE.cz;
  sClear.truck.speed = 0;

  const clearRes = submitWeightEstimate(sClear, 125);
  assert.equal(clearRes.ok, true);
  assert.equal(clearRes.result.rank, 'S');
  assert.equal(clearRes.result.specialTitle, MYSTERY_SPECIAL_TITLE.badge);
  assert.ok(clearRes.result.breakdownText.includes('？？？(実測63kg)'));
});

test('Phase 4 pit sonar & dump safety (safe dump, overrun fall, crooked fall) and Phase 5 +-10kg vs +-11kg', () => {
  // 正常バック排出＋距離ソナー best
  const sOk = createPackerSession(401);
  sOk.phaseIndex = 3;
  sOk.controlMode = 'truck';
  sOk.cargo.loadedWeightKg = 124;
  sOk.cargo.loadedCount = 8;
  sOk.truck.x = 33.0;
  sOk.truck.z = 14.8; // rear.z = 14.8 - 2.35 = 12.45 (safeNearZ=13.45, brinkZ=11.5 -> best!)
  sOk.truck.heading = Math.PI / 2;
  sOk.truck.speed = 0;

  const pitEval = evaluatePitAlignment(sOk);
  assert.equal(pitEval.readyToDump, true);
  assert.equal(pitEval.sonarZone, 'best');
  assert.equal(executePitDump(sOk).event, 'dump_complete');
  assert.equal(sOk.phaseIndex, 4);

  // バック行き過ぎ -> pit_fall_overrun
  const sRun = createPackerSession(402);
  sRun.phaseIndex = 3;
  sRun.controlMode = 'truck';
  sRun.cargo.loadedWeightKg = 126;
  sRun.truck.x = 33.0;
  sRun.truck.z = 14.0;
  sRun.truck.heading = Math.PI / 2;
  let fell = false;
  for (let i = 0; i < 40; i++) {
    if (stepPackerDriving(sRun, { throttle: -1, steer: 0 }, 0.05).event === 'pit_fall_overrun') {
      fell = true;
      break;
    }
  }
  assert.equal(fell, true);
  assert.equal(sRun.gameOver.reason, 'pit_fall_overrun');

  // 斜め強制排出 -> pit_fall_unsafe_dump
  const sBad = createPackerSession(403);
  sBad.phaseIndex = 3;
  sBad.controlMode = 'truck';
  sBad.cargo.loadedWeightKg = 126;
  sBad.truck.x = 33.0;
  sBad.truck.z = 13.8;
  sBad.truck.heading = 0.2;
  sBad.truck.speed = 0;
  assert.equal(evaluatePitAlignment(sBad).sonarZone, 'danger');
  assert.equal(executePitDump(sBad).event, 'pit_fall_unsafe_dump');

  // 計量 ±10kg 合格 / ±11kg ゲームオーバー
  const sMiss = createPackerSession(404);
  sMiss.phaseIndex = 4;
  sMiss.controlMode = 'truck';
  sMiss.cargo.dumped = true;
  sMiss.cargo.dumpedWeightKg = 124;
  sMiss.truck.x = TRUCK_SCALE.cx;
  sMiss.truck.z = TRUCK_SCALE.cz;
  assert.equal(isTruckOnScale(sMiss).parked, true);
  assert.equal(submitWeightEstimate(sMiss, 135).event, 'weight_miss');
  assert.equal(sMiss.gameOver.diffKg, 11);
});
