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
  WASTE_COMPANY,
  WASTE_DIALOGUES,
  WASTE_TANKS,
  WITNESS_CHECKS
} from '../waste/waste-data.js';
import {
  attemptTankConnect,
  autoParkTruckForAssist,
  clearSludgeClog,
  confirmWitnessCheck,
  createWasteSession,
  departGarage,
  finishAndReturnToPlant,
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

test('Game 2 metadata, fictional company name, character settings (NO 係長), and default mute', () => {
  assert.equal(WASTE_APP_VERSION, 'v0.6.0');
  assert.equal(WASTE_DEFAULT_MUTED, true);
  assert.equal(WASTE_COMPANY.name, '三晃エコ環境株式会社');
  assert.equal(CLIENT_FACTORY.name, '松江精密工業株式会社');
  assert.equal(CHARACTERS.ogawa.name, 'オガワ');
  assert.equal(CHARACTERS.adachi.name, 'アダチ主任');
  // 係長表記が一切存在しないことを自動検証
  const serialized = JSON.stringify({ CHARACTERS, WASTE_DIALOGUES, WASTE_COMPANY, CLIENT_FACTORY });
  assert.equal(serialized.includes('係長'), false, '係長 must never appear in Game 2 data');
  assert.ok(WASTE_DIALOGUES.witness_ask_tank.text.includes('どのタンクすいますか？'));
  assert.ok(WASTE_DIALOGUES.garage_start.text.includes('けん'));
});

test('Phase 1 departure checks enforce all 4 items including absorbent mat', () => {
  const s = createWasteSession(1);
  assert.equal(departGarage(s).reason, 'incomplete_checks');
  for (const item of DEPARTURE_CHECKS) {
    toggleDepartureCheck(s, item.id);
  }
  assert.equal(departGarage(s).ok, true);
  assert.equal(s.phaseIndex, 1);
  assert.equal(s.controlMode, 'truck');
});

test('Phase 2 & 3 sandbox truck driving, parking bay check, exit truck, and 100kg hose walk slowdown', () => {
  const s = createWasteSession(2);
  for (const item of DEPARTURE_CHECKS) toggleDepartureCheck(s, item.id);
  departGarage(s);

  // 未駐車では降車拒否
  assert.equal(toggleBoardTruck(s).reason, 'not_in_bay');

  // 運転物理で東方向(+X)へ前進
  const startX = s.truck.x;
  for (let i = 0; i < 30; i++) stepTruckDriving(s, { throttle: 1, steer: 0 }, 0.05);
  assert.ok(s.truck.x > startX + 3, 'Truck must drive forward in sandbox');

  // バック駐車枠へ収める
  autoParkTruckForAssist(s);
  assert.equal(isTruckParkedInBay(s).parked, true);
  assert.equal(isTruckParkedInBay(s).backedIn, true);

  // 降車して徒歩モードへ
  const exitRes = toggleBoardTruck(s);
  assert.equal(exitRes.ok, true);
  assert.equal(s.controlMode, 'foot');
  assert.equal(s.phaseIndex, 2);

  // 徒歩移動速度（手ぶら vs 100kgホース運搬中で速度半減）
  const normalWalk = stepPlayerWalk(s, { x: -1, z: 0 }, 0.05);
  assert.equal(normalWalk.speed, SUCTION_CONFIG.walkSpeedNormal);

  // アダチ主任と会話 → 立会3項目確認
  assert.equal(talkToAdachi(s).ok, true);
  for (const chk of WITNESS_CHECKS) confirmWitnessCheck(s, chk.id);
  assert.equal(s.witness.completed, true);
  assert.equal(s.witness.conesPlaced, true);
  assert.equal(s.phaseIndex, 3);

  // 100kg黒ホースを持つと歩行速度が低下
  assert.equal(pickupHeavyHose(s).ok, true);
  const heavyWalk = stepPlayerWalk(s, { x: 1, z: 0 }, 0.05);
  assert.equal(heavyWalk.speed, SUCTION_CONFIG.walkSpeedCarryingHose);
  assert.ok(heavyWalk.speed < normalWalk.speed);
});

test('Phase 4 enforces mixing hazard block on wrong tanks, absorbent mat, and L+R Camlock locking', () => {
  const s = createWasteSession(3);
  for (const item of DEPARTURE_CHECKS) toggleDepartureCheck(s, item.id);
  departGarage(s);
  autoParkTruckForAssist(s);
  toggleBoardTruck(s);
  talkToAdachi(s);
  for (const chk of WITNESS_CHECKS) confirmWitnessCheck(s, chk.id);

  pickupHeavyHose(s);
  // 混触厳禁：アルカリ・クロムタンクは即ブロック＆減点
  assert.equal(attemptTankConnect(s, 'tank_alkali').reason, 'mixing_hazard');
  assert.equal(attemptTankConnect(s, 'tank_chrome').reason, 'mixing_hazard');
  assert.equal(s.incidents.mixMistakes, 2);

  // 正しいT-01でも吸着マット未敷設なら警告ブロック
  assert.equal(attemptTankConnect(s, 'tank_acid').reason, 'need_mat');
  assert.equal(s.incidents.noMatAttempts, 1);

  // 吸着マット敷設後に接続 → カムロック左右ロック完了でPhase 5へ
  placeAbsorbentMat(s);
  assert.equal(attemptTankConnect(s, 'tank_acid').ok, true);
  assert.equal(setSuctionPump(s, true).reason, 'hose_not_locked');
  assert.equal(lockCamlockLever(s, 'left').bothLocked, false);
  assert.equal(lockCamlockLever(s, 'right').bothLocked, true);
  assert.equal(s.phaseIndex, 4);
});

test('Phase 5 & 6 full clean run handles sludge clogs, foam throttle control, hose cleanup, and achieves S rank', () => {
  const s = createWasteSession(4);
  for (const item of DEPARTURE_CHECKS) toggleDepartureCheck(s, item.id);
  departGarage(s);
  autoParkTruckForAssist(s);
  toggleBoardTruck(s);
  talkToAdachi(s);
  for (const chk of WITNESS_CHECKS) confirmWitnessCheck(s, chk.id);
  placeAbsorbentMat(s);
  pickupHeavyHose(s);
  attemptTankConnect(s, 'tank_acid');
  lockCamlockLever(s, 'left');
  lockCamlockLever(s, 'right');

  // 吸引開始（安全バルブ 50% で泡立ちオーバーフローを回避しつつ、スラッジ詰まりを解消）
  setSuctionValve(s, 50);
  assert.equal(setSuctionPump(s, true).ok, true);

  let clogsCleared = 0;
  let foamSawSurge = false;
  for (let i = 0; i < 400 && !s.suction.completed; i++) {
    const step = stepSuction(s, 0.1);
    if (s.suction.foamSurge) {
      foamSawSurge = true;
      setSuctionValve(s, 45);
    }
    if (s.suction.clogged) {
      while (s.suction.clogged) {
        clearSludgeClog(s, 'reverse_blow');
      }
      clogsCleared += 1;
    }
    if (step.event === 'suction_complete') break;
  }

  assert.equal(s.suction.completed, true);
  assert.equal(s.suction.collectedL, 1800);
  assert.equal(clogsCleared, 2, 'Both sludge clogs must trigger and be cleared');
  assert.equal(foamSawSurge, true, 'Foam surge must trigger');
  assert.equal(s.incidents.overflowCount, 0);
  assert.equal(s.phaseIndex, 5);

  // Phase 6 ホース片付け（手順順を厳守）
  assert.equal(unlockCamlockAndCap(s).reason, 'need_air_purge');
  assert.equal(runAirPurgeDrain(s).ok, true);
  assert.equal(stowHeavyHose(s).reason, 'need_cap_first');
  assert.equal(unlockCamlockAndCap(s).ok, true);
  assert.equal(s.hose.carrying, true);
  assert.equal(stowHeavyHose(s).ok, true);
  assert.equal(s.hose.carrying, false);

  const fin = finishAndReturnToPlant(s);
  assert.equal(fin.ok, true);
  assert.equal(fin.result.passed, true);
  assert.equal(fin.result.rank, 'S');
  assert.equal(fin.result.score, 100);
  assert.equal(fin.result.zeroAccident, true);
});

test('Phase 5 full-throttle during foam surge causes overflow penalty', () => {
  const s = createWasteSession(5);
  for (const item of DEPARTURE_CHECKS) toggleDepartureCheck(s, item.id);
  departGarage(s);
  autoParkTruckForAssist(s);
  toggleBoardTruck(s);
  talkToAdachi(s);
  for (const chk of WITNESS_CHECKS) confirmWitnessCheck(s, chk.id);
  placeAbsorbentMat(s);
  pickupHeavyHose(s);
  attemptTankConnect(s, 'tank_acid');
  lockCamlockLever(s, 'left');
  lockCamlockLever(s, 'right');

  setSuctionValve(s, 100);
  setSuctionPump(s, true);
  for (let i = 0; i < 300 && !s.suction.completed; i++) {
    stepSuction(s, 0.1);
    if (s.suction.clogged) {
      clearSludgeClog(s, 'reverse_blow');
      clearSludgeClog(s, 'reverse_blow');
    }
    if (s.incidents.overflowCount > 0) break;
  }
  assert.ok(s.incidents.overflowCount >= 1, 'Full throttle during foam surge must cause overflow');
});
