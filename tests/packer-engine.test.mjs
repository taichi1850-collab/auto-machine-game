import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APARTMENT_BAY,
  DUMP_PIT,
  PACKER_APP_VERSION,
  PACKER_DEFAULT_MUTED,
  TRUCK_SCALE,
  WEIGHT_RULES
} from '../packer/packer-config.js';
import {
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
  togglePackerBoard
} from '../packer/packer-engine.js';
import { createPackerAudio } from '../packer/packer-audio.js';

// 自力徒歩ヘルパー（ワープ不使用：stepPackerWalkのみで目標地点へ歩く）
function walkManuallyTo(s, tx, tz, stopDist = 1.4, maxSteps = 320) {
  for (let i = 0; i < maxSteps; i++) {
    const dx = tx - s.player.x;
    const dz = tz - s.player.z;
    if (Math.hypot(dx, dz) <= stopDist) return true;
    stepPackerWalk(s, { x: dx, z: dz }, 0.05);
  }
  return Math.hypot(tx - s.player.x, tz - s.player.z) <= stopDist + 0.4;
}

// 自力運転ヘルパー（市役所 -> アパート駐車枠）
function driveManuallyToAptBay(s) {
  for (let i = 0; i < 360; i++) {
    const bay = isTruckInApartmentBay(s);
    if (bay.parked) return true;
    if (bay.inBay) {
      stepPackerDriving(s, { throttle: 0, steer: 0, brake: true }, 0.05);
      continue;
    }
    const targetHeading = Math.atan2(APARTMENT_BAY.cz - s.truck.z, APARTMENT_BAY.cx - s.truck.x);
    let diff = targetHeading - s.truck.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    stepPackerDriving(s, { throttle: 1, steer: Math.max(-1, Math.min(1, diff * 2.2)), brake: false }, 0.05);
  }
  return isTruckInApartmentBay(s).parked;
}

test('v0.7.0 Game 3 metadata, centralized locations, default mute, and concise dialogues', () => {
  assert.equal(PACKER_APP_VERSION, 'v0.7.0');
  assert.equal(PACKER_DEFAULT_MUTED, true);
  assert.equal(PACKER_LOCATIONS.cityHall.name, '市役所（福祉事務所）');
  assert.equal(PACKER_LOCATIONS.apartment.name, '不在アパート');
  assert.equal(PACKER_LOCATIONS.plant.name, 'エコクリーン松江');
  assert.equal(PACKER_CHARACTER.role, '福祉ケースワーカー');
  assert.equal('autoPark' in packerEngine, false, 'No warp helper allowed');

  for (const [k, v] of Object.entries(PACKER_DIALOGUES)) {
    assert.ok(v.text.length > 0 && v.text.length <= 68, `Dialogue ${k} must stay concise for 1-screen full text (${v.text.length})`);
    assert.equal(/\p{Extended_Pictographic}/u.test(v.text), false, `No OS emoji in ${k}`);
  }

  const audio = createPackerAudio();
  assert.equal(audio.isMuted(), true);
  audio.click();
  audio.compactAndCreak(0.9);
  audio.pitFallAlarm();
});

test('Phase 1-2 manual driving to apartment bay, 100kg quota block, exact 150.0kg safe, and >150kg (150.1 / 151kg) overload Game Over', () => {
  const s = createPackerSession(101);
  assert.equal(togglePackerBoard(s).reason, 'not_in_apt_bay');
  assert.equal(driveManuallyToAptBay(s), true, 'Must reach apartment bay via manual driving');

  // 枠から出たらセリフ同期が phase1_left_bay を返す
  assert.equal(getBayDialogueTransition(false, true), 'phase1_parked');
  assert.equal(getBayDialogueTransition(true, false), 'phase1_left_bay');

  // 降車して徒歩モードへ
  assert.equal(togglePackerBoard(s).ok, true);
  assert.equal(s.phaseIndex, 1);
  assert.equal(s.controlMode, 'foot');

  // 0kg（100kg未満）のまま出発不可
  assert.equal(departApartmentToPlant(s).reason, 'under_quota');

  // 1個運んで99.9kg未満のままだとまだ出発不可
  const first = s.cargo.items[0];
  first.weightKg = 99.9;
  assert.equal(walkManuallyTo(s, 0, -2.1, 0.9), true);
  assert.equal(walkManuallyTo(s, first.x, first.z, 1.4), true);
  assert.equal(pickupNearestItem(s).ok, true);
  const rear = getTruckRearPos(s.truck);
  assert.equal(walkManuallyTo(s, 0, -1.6, 0.9), true);
  assert.equal(walkManuallyTo(s, rear.x, rear.z, 2.2), true);
  assert.equal(loadCarriedItemIntoPacker(s).ok, true);
  assert.equal(departApartmentToPlant(s).reason, 'under_quota');

  // 150.0kg ちょうどはセーフ（過積載にならない）＆出発可能
  const second = s.cargo.items[1];
  second.weightKg = 50.1;
  assert.equal(walkManuallyTo(s, 0, -2.1, 0.9), true);
  assert.equal(walkManuallyTo(s, second.x, second.z, 1.4), true);
  assert.equal(pickupNearestItem(s).ok, true);
  assert.equal(walkManuallyTo(s, 0, -1.6, 0.9), true);
  assert.equal(walkManuallyTo(s, rear.x, rear.z, 2.2), true);
  const exactRes = loadCarriedItemIntoPacker(s);
  assert.equal(exactRes.ok, true, '150.0kg exact must be SAFE');
  assert.equal(s.cargo.loadedWeightKg, 150);
  assert.equal(s.gameOver, null);
  assert.equal(getSuspensionSagRatio(150), 1);
  assert.equal(getWeightFeelHint(150).level, 'critical');

  // 150.1kg で即座に過積載ゲームオーバー（別セッションで確認）
  const sOver = createPackerSession(102);
  driveManuallyToAptBay(sOver);
  togglePackerBoard(sOver);
  sOver.cargo.loadedWeightKg = 140.0;
  const itemOver = sOver.cargo.items[0];
  itemOver.weightKg = 10.1; // 合計 150.1kg
  walkManuallyTo(sOver, 0, -2.1, 0.9);
  walkManuallyTo(sOver, itemOver.x, itemOver.z, 1.4);
  assert.equal(pickupNearestItem(sOver).ok, true);
  walkManuallyTo(sOver, 0, -1.6, 0.9);
  const rearOver = getTruckRearPos(sOver.truck);
  walkManuallyTo(sOver, rearOver.x, rearOver.z, 2.2);
  const overRes = loadCarriedItemIntoPacker(sOver);
  assert.equal(overRes.event, 'overload');
  assert.equal(sOver.gameOver.reason, 'overload');
  assert.equal(sOver.gameOver.actualWeightKg, 150.1);
});

test('Phase 4 pit alignment: safe reverse dump succeeds, overrun triggers pit_fall_overrun, crooked dump triggers pit_fall_unsafe_dump', () => {
  // 1. 正常バック排出
  const sOk = createPackerSession(201);
  sOk.phaseIndex = 3;
  sOk.controlMode = 'truck';
  sOk.cargo.loadedWeightKg = 124;
  sOk.cargo.loadedCount = 8;
  // 車頭を南(+PI/2)へ向け、後部(z - 2.35 = -4.25)を北ピット適正ゾーンへ停車
  sOk.truck.x = 24.0;
  sOk.truck.z = -1.9;
  sOk.truck.heading = Math.PI / 2;
  sOk.truck.speed = 0;

  assert.equal(evaluatePitAlignment(sOk).readyToDump, true);
  const dumpOk = executePitDump(sOk);
  assert.equal(dumpOk.ok, true);
  assert.equal(dumpOk.event, 'dump_complete');
  assert.equal(sOk.phaseIndex, 4);
  assert.equal(sOk.cargo.dumped, true);

  // 2. ピットから遠い位置では落下せず too_far_from_pit を返す
  const sFar = createPackerSession(202);
  sFar.phaseIndex = 3;
  sFar.controlMode = 'truck';
  sFar.cargo.loadedWeightKg = 120;
  sFar.truck.x = 24.0;
  sFar.truck.z = 3.5;
  sFar.truck.heading = Math.PI / 2;
  assert.equal(executePitDump(sFar).reason, 'too_far_from_pit');
  assert.equal(sFar.gameOver, null);

  // 3. バック行き過ぎでピット縁(z < -5.18)踏み越え -> 即 pit_fall_overrun
  const sRun = createPackerSession(203);
  sRun.phaseIndex = 3;
  sRun.controlMode = 'truck';
  sRun.cargo.loadedWeightKg = 130;
  sRun.truck.x = 24.0;
  sRun.truck.z = -2.4;
  sRun.truck.heading = Math.PI / 2;
  let overrunTriggered = false;
  for (let i = 0; i < 40; i++) {
    const r = stepPackerDriving(sRun, { throttle: -1, steer: 0 }, 0.05);
    if (r.event === 'pit_fall_overrun') {
      overrunTriggered = true;
      break;
    }
  }
  assert.equal(overrunTriggered, true);
  assert.equal(sRun.gameOver.reason, 'pit_fall_overrun');

  // 4. ピット縁近くで大きく斜めのまま強制排出 -> pit_fall_unsafe_dump
  const sCrooked = createPackerSession(204);
  sCrooked.phaseIndex = 3;
  sCrooked.controlMode = 'truck';
  sCrooked.cargo.loadedWeightKg = 128;
  sCrooked.truck.x = 24.0;
  sCrooked.truck.z = -2.8;
  sCrooked.truck.heading = 0.2; // 横向きに近い斜め姿勢
  sCrooked.truck.speed = 0;
  const badRes = executePitDump(sCrooked);
  assert.equal(badRes.event, 'pit_fall_unsafe_dump');
  assert.equal(sCrooked.gameOver.reason, 'pit_fall_unsafe_dump');
});

test('Phase 5 truck scale weight estimation: +-10kg passes (S/A/B ranks) and +-11kg triggers weight_miss Game Over', () => {
  const prepScale = actualKg => {
    const s = createPackerSession(301);
    s.phaseIndex = 4;
    s.controlMode = 'truck';
    s.cargo.dumped = true;
    s.cargo.dumpedWeightKg = actualKg;
    s.cargo.loadedCount = 7;
    s.truck.x = TRUCK_SCALE.cx;
    s.truck.z = TRUCK_SCALE.cz;
    s.truck.speed = 0;
    assert.equal(isTruckOnScale(s).parked, true);
    return s;
  };

  // ±3kg以内 -> RANK S
  const sS = prepScale(124);
  const resS = submitWeightEstimate(sS, 127);
  assert.equal(resS.ok, true);
  assert.equal(resS.result.rank, 'S');
  assert.equal(resS.result.absDiffKg, 3);

  // ±6kg以内 -> RANK A
  const sA = prepScale(124);
  const resA = submitWeightEstimate(sA, 118);
  assert.equal(resA.ok, true);
  assert.equal(resA.result.rank, 'A');

  // ±10kgちょうど -> RANK B セーフ
  const sB = prepScale(124);
  const resB = submitWeightEstimate(sB, 134);
  assert.equal(resB.ok, true);
  assert.equal(resB.result.rank, 'B');
  assert.equal(resB.result.absDiffKg, WEIGHT_RULES.scaleToleranceKg);

  // +11kg -> weight_miss ゲームオーバー
  const sMissPlus = prepScale(124);
  const resMissP = submitWeightEstimate(sMissPlus, 135);
  assert.equal(resMissP.event, 'weight_miss');
  assert.equal(sMissPlus.gameOver.reason, 'weight_miss');
  assert.equal(sMissPlus.gameOver.diffKg, 11);

  // -11kg -> weight_miss ゲームオーバー
  const sMissMinus = prepScale(124);
  const resMissM = submitWeightEstimate(sMissMinus, 113);
  assert.equal(resMissM.event, 'weight_miss');
  assert.equal(sMissMinus.gameOver.reason, 'weight_miss');
  assert.equal(sMissMinus.gameOver.diffKg, -11);
});
