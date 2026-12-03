import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADACHI_POS,
  PARKING_BAY,
  SUCTION_CONFIG,
  WASTE_APP_VERSION,
  WASTE_DEFAULT_MUTED
} from '../waste/waste-config.js';
import {
  CHARACTERS,
  CLIENT_FACTORY,
  DEPARTURE_CHECKS,
  TANK_MAP,
  WASTE_COMPANY,
  WASTE_DIALOGUES,
  WITNESS_CHECKS
} from '../waste/waste-data.js';
import * as wasteEngine from '../waste/waste-engine.js';
import {
  attemptTankConnect,
  clearSludgeClog,
  confirmWitnessCheck,
  createWasteSession,
  departGarage,
  finishAndReturnToPlant,
  getActionProximity,
  getDriveDialogueTransition,
  getTankFrontPos,
  getTruckRearPos,
  isTruckParkedInBay,
  lockCamlockLever,
  pickupHeavyHose,
  placeAbsorbentMat,
  runAirPurgeDrain,
  setSuctionPump,
  setSuctionValve,
  stepPlayerWalk,
  stepSuction,
  stepTruckDriving,
  stowHeavyHose,
  talkToAdachi,
  toggleBoardTruck,
  toggleDepartureCheck,
  unlockCamlockAndCap
} from '../waste/waste-engine.js';

// 自力運転ヘルパー（ワープ不使用：stepTruckDriving のみで駐車枠へ自力進入＆停車）
function driveManuallyIntoBay(s) {
  for (let i = 0; i < 400; i++) {
    const dx = PARKING_BAY.cx - s.truck.x;
    const dz = PARKING_BAY.cz - s.truck.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.0) {
      stepTruckDriving(s, { throttle: 0, steer: 0, brake: true }, 0.05);
      if (isTruckParkedInBay(s).parked) return true;
      continue;
    }
    const desired = Math.atan2(dz, dx);
    let diff = desired - s.truck.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const steer = Math.max(-1, Math.min(1, diff * 2.2));
    stepTruckDriving(s, { throttle: 1, steer, brake: false }, 0.05);
  }
  return isTruckParkedInBay(s).parked;
}

// 自力徒歩ヘルパー（ワープ不使用：stepPlayerWalk のみで目標座標へ歩く）
function walkManuallyTo(s, tx, tz, stopDist = 0.8) {
  for (let i = 0; i < 260; i++) {
    const dx = tx - s.player.x;
    const dz = tz - s.player.z;
    if (Math.hypot(dx, dz) <= stopDist) return true;
    stepPlayerWalk(s, { x: dx, z: dz }, 0.05);
  }
  return Math.hypot(tx - s.player.x, tz - s.player.z) <= stopDist + 0.5;
}

test('v0.7.0 Game 2 metadata, no warp helper export, fictional company, NO 係長, and default mute', () => {
  assert.equal(WASTE_APP_VERSION, 'v0.7.0');
  assert.equal(WASTE_DEFAULT_MUTED, true);
  assert.equal('autoParkTruckForAssist' in wasteEngine, false, 'Warp assist must be completely removed');
  assert.equal(WASTE_COMPANY.name, '三晃エコ環境株式会社');
  assert.equal(CLIENT_FACTORY.name, '松江精密工業株式会社');
  assert.equal(CHARACTERS.ogawa.name, 'オガワ');
  assert.equal(CHARACTERS.adachi.name, 'アダチ主任');
  const serialized = JSON.stringify({ CHARACTERS, WASTE_DIALOGUES, WASTE_COMPANY, CLIENT_FACTORY });
  assert.equal(serialized.includes('係長'), false, '係長 must never appear in Game 2 data');
  assert.ok(WASTE_DIALOGUES.witness_ask_tank.text.includes('どのタンクすいますか？'));
  assert.ok(WASTE_DIALOGUES.drive_left_bay.text.includes('けん'));
});

test('Phase 2 parking bay dialogue transition syncs both entering and leaving bay', () => {
  assert.equal(getDriveDialogueTransition(false, false), null);
  assert.equal(getDriveDialogueTransition(false, true), 'drive_parked');
  assert.equal(getDriveDialogueTransition(true, true), null);
  assert.equal(getDriveDialogueTransition(true, false), 'drive_left_bay');
});

test('Phase 1-3 manual driving, strict walking proximity to Adachi, and 100kg hose slowdown', () => {
  const s = createWasteSession(2);
  assert.equal(departGarage(s).reason, 'incomplete_checks');
  for (const item of DEPARTURE_CHECKS) toggleDepartureCheck(s, item.id);
  assert.equal(departGarage(s).ok, true);

  // 未駐車では降車拒否
  assert.equal(toggleBoardTruck(s).reason, 'not_in_bay');

  // 自力運転で駐車枠へ入る
  assert.equal(driveManuallyIntoBay(s), true, 'Truck must reach parking bay via manual stepTruckDriving');
  assert.equal(isTruckParkedInBay(s).parked, true);

  // 枠から外へ出たら parked=false に戻り、セリフ同期も drive_left_bay を返す
  for (let i = 0; i < 35; i++) stepTruckDriving(s, { throttle: -1, steer: 0 }, 0.05);
  assert.equal(isTruckParkedInBay(s).parked, false);
  assert.equal(getDriveDialogueTransition(true, isTruckParkedInBay(s).parked), 'drive_left_bay');

  // 再び自力運転で枠内へ停めて降車
  assert.equal(driveManuallyIntoBay(s), true);
  assert.equal(toggleBoardTruck(s).ok, true);
  assert.equal(s.controlMode, 'foot');
  assert.equal(s.phaseIndex, 2);

  // 離れた位置からはアダチ主任と話せない（厳格近接判定）
  assert.equal(talkToAdachi(s).reason, 'too_far_from_adachi');

  // 自力徒歩でアダチ主任（2.4m以内）まで歩く
  const normalWalk = stepPlayerWalk(s, { x: -1, z: 0 }, 0.05);
  assert.equal(normalWalk.speed, SUCTION_CONFIG.walkSpeedNormal);
  assert.equal(walkManuallyTo(s, ADACHI_POS.x + 1.0, ADACHI_POS.z + 0.8, 1.0), true);
  assert.equal(getActionProximity(s).nearAdachi, true);
  assert.equal(talkToAdachi(s).ok, true);

  for (const chk of WITNESS_CHECKS) confirmWitnessCheck(s, chk.id);
  assert.equal(s.witness.completed, true);
  assert.equal(s.phaseIndex, 3);

  // 離れた場所からはホースを持てない → 車体後部へ歩いて持つと歩行速度が低下
  assert.equal(walkManuallyTo(s, -1.0, 1.0, 0.8), true);
  assert.equal(pickupHeavyHose(s).reason, 'too_far_from_truck');
  const rear = getTruckRearPos(s.truck);
  assert.equal(walkManuallyTo(s, rear.x, rear.z, 1.8), true);
  assert.equal(pickupHeavyHose(s).ok, true);
  const heavyWalk = stepPlayerWalk(s, { x: -1, z: 0 }, 0.05);
  assert.equal(heavyWalk.speed, SUCTION_CONFIG.walkSpeedCarryingHose);
  assert.ok(heavyWalk.speed < normalWalk.speed);
});

test('Phase 4 enforces proximity, mixing hazard block on wrong tanks, absorbent mat, and Camlock L+R', () => {
  const s = createWasteSession(3);
  for (const item of DEPARTURE_CHECKS) toggleDepartureCheck(s, item.id);
  departGarage(s);
  driveManuallyIntoBay(s);
  toggleBoardTruck(s);
  walkManuallyTo(s, ADACHI_POS.x + 1.0, ADACHI_POS.z + 0.8, 1.0);
  talkToAdachi(s);
  for (const chk of WITNESS_CHECKS) confirmWitnessCheck(s, chk.id);

  // 車体後部へ歩いて100kgホースを持つ
  const rear = getTruckRearPos(s.truck);
  walkManuallyTo(s, rear.x, rear.z, 1.8);
  assert.equal(pickupHeavyHose(s).ok, true);

  // 遠いタンクへは接続不可（ワープなし）
  assert.equal(attemptTankConnect(s, 'tank_chrome').reason, 'too_far_from_tank');

  // T-02 アルカリ前まで歩いて接続試行 → 混触危険ブロック
  const t2 = getTankFrontPos(TANK_MAP.tank_alkali);
  walkManuallyTo(s, t2.x, t2.z, 1.2);
  assert.equal(attemptTankConnect(s, 'tank_alkali').reason, 'mixing_hazard');
  assert.equal(s.incidents.mixMistakes, 1);

  // T-01 酸性メッキ前まで歩く → マット未敷設警告 → マット敷設 → 接続 → カムロック L+R
  const t1 = getTankFrontPos(TANK_MAP.tank_acid);
  walkManuallyTo(s, t1.x, t1.z, 1.2);
  assert.equal(attemptTankConnect(s, 'tank_acid').reason, 'need_mat');
  assert.equal(placeAbsorbentMat(s).ok, true);
  assert.equal(attemptTankConnect(s, 'tank_acid').ok, true);
  assert.equal(setSuctionPump(s, true).reason, 'hose_not_locked');
  assert.equal(lockCamlockLever(s, 'left').bothLocked, false);
  assert.equal(lockCamlockLever(s, 'right').bothLocked, true);
  assert.equal(s.phaseIndex, 4);
});

test('Phase 5 & 6 clean run handles sludge clogs, foam control, hose cleanup, and passes cleanly', () => {
  const s = createWasteSession(4);
  for (const item of DEPARTURE_CHECKS) toggleDepartureCheck(s, item.id);
  departGarage(s);
  driveManuallyIntoBay(s);
  toggleBoardTruck(s);
  walkManuallyTo(s, ADACHI_POS.x + 1.0, ADACHI_POS.z + 0.8, 1.0);
  talkToAdachi(s);
  for (const chk of WITNESS_CHECKS) confirmWitnessCheck(s, chk.id);

  const t1 = getTankFrontPos(TANK_MAP.tank_acid);
  walkManuallyTo(s, t1.x, t1.z, 1.2);
  assert.equal(placeAbsorbentMat(s).ok, true);
  const rear = getTruckRearPos(s.truck);
  walkManuallyTo(s, rear.x, rear.z, 1.8);
  assert.equal(pickupHeavyHose(s).ok, true);
  walkManuallyTo(s, t1.x, t1.z, 1.2);
  assert.equal(attemptTankConnect(s, 'tank_acid').ok, true);
  lockCamlockLever(s, 'left');
  lockCamlockLever(s, 'right');

  setSuctionValve(s, 50);
  assert.equal(setSuctionPump(s, true).ok, true);

  let clogsCleared = 0;
  for (let i = 0; i < 400 && !s.suction.completed; i++) {
    const step = stepSuction(s, 0.1);
    if (s.suction.foamSurge) setSuctionValve(s, 45);
    if (s.suction.clogged) {
      while (s.suction.clogged) clearSludgeClog(s, 'reverse_blow');
      clogsCleared += 1;
    }
    if (step.event === 'suction_complete') break;
  }

  assert.equal(s.suction.completed, true);
  assert.equal(s.suction.collectedL, 1800);
  assert.equal(clogsCleared, 2);
  assert.equal(s.incidents.overflowCount, 0);
  assert.equal(s.phaseIndex, 5);

  assert.equal(runAirPurgeDrain(s).ok, true);
  assert.equal(unlockCamlockAndCap(s).ok, true);
  assert.equal(stowHeavyHose(s).ok, true);
  const fin = finishAndReturnToPlant(s);
  assert.equal(fin.ok, true);
  assert.equal(fin.result.passed, true);
  assert.equal(fin.result.zeroAccident, true);
  assert.ok(['S', 'A'].includes(fin.result.rank));
});
