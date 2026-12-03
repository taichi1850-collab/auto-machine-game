import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_VERSION,
  BOLT_DIAMETERS,
  BOLT_LENGTHS,
  DEFAULT_MUTED,
  PLAYABLE_MACHINE_IDS,
  STORAGE_KEY
} from '../config.js';
import { createAudio } from '../audio.js';
import {
  adjustPickHeight,
  applyAirBlow,
  applyBrushStroke,
  applyPolishStroke,
  checkBoltFit,
  checkMicroscopeTap,
  computeHeightError,
  createSession,
  dipPartInIsosol,
  evaluateAssembly,
  evaluateBlockStack,
  evaluateDegrease,
  evaluateEmbossPass,
  evaluateHeightGap,
  evaluatePolishing,
  evaluateShiftClock,
  evaluateThicknessGauge,
  evaluateVision,
  findBlockGaugeSolution,
  nextExpectedUnit,
  placeAssemblyUnit,
  resetOvercutSpot,
  runVisionSampleTest,
  selectCauseForDefect,
  selectUnitBolt,
  setBlockGaugeStack,
  setPickHeight,
  setVisionOptics,
  setVisionRoiThreshold,
  simulateEmbossRun,
  testThicknessGauge,
  tickWorkTime,
  tightenUnitBolt,
  toggleBlockGauge
} from '../engine.js';
import { COMPANY, MACHINES, TOOLS, UNIT_CATALOG } from '../machines-data.js';

test('v0.6.0 metadata, 2 playable UI stages (Stage 1 & 5), default mute flag, 5-step Stage 1 & 7-step Stages 2-5, shortName/partShape, and storage compatibility', () => {
  assert.equal(APP_VERSION, 'v0.6.0');
  assert.deepEqual(PLAYABLE_MACHINE_IDS, ['miniflex_175_st_1', 'miniflex_ult_500_5']);
  assert.equal(DEFAULT_MUTED, true);
  assert.equal(STORAGE_KEY, 'matsue_precision_auto_machine_v010');
  assert.equal(COMPANY.name, '松江精密工業株式会社');
  assert.equal(COMPANY.shortDivision, '製造一課・組立係');
  assert.equal(COMPANY.mentor.name, 'ヒキチ先輩');
  assert.equal(TOOLS.length, 14);
  assert.equal(UNIT_CATALOG.length, 7);
  assert.deepEqual(BOLT_DIAMETERS, ['M2', 'M2.5', 'M3', 'M4', 'M5', 'M6']);
  assert.deepEqual(BOLT_LENGTHS, [4, 6, 8, 10, 12]);
  assert.equal(MACHINES.length, 5);
  assert.ok(MACHINES.every(m => m.unlocked === true));
  // Stage 1 stays 5 steps (no height_gap/vision); Stages 2-5 are full 7 steps with vision
  assert.equal(MACHINES[0].steps.length, 5);
  assert.equal(MACHINES[0].steps.includes('vision'), false);
  for (let i = 1; i < MACHINES.length; i++) {
    assert.equal(MACHINES[i].steps.length, 7, `${MACHINES[i].id} must have 7 steps`);
    assert.equal(MACHINES[i].steps.includes('vision'), true);
    assert.ok(MACHINES[i].vision, `${MACHINES[i].id} must define vision config`);
  }
  // All degrease parts & polish spots define compact shortName & valid partShape
  for (const m of MACHINES) {
    for (const p of m.degreaseParts) {
      assert.ok(p.shortName && p.shortName.length <= 6, `${m.id} part ${p.id} shortName must be compact`);
    }
    for (const sp of m.polishSpots) {
      assert.ok(sp.shortName && sp.shortName.length <= 6, `${m.id} spot ${sp.id} shortName must be compact`);
      assert.ok(['rail', 'die', 'guide'].includes(sp.partShape), `${m.id} spot ${sp.id} valid partShape`);
    }
  }
  assert.equal(MACHINES[2].maxPassDefectRatePct, 0.8);
  assert.equal(MACHINES[3].maxPassDefectRatePct, 0.7);
  assert.equal(MACHINES[4].maxPassDefectRatePct, 0.5);
  assert.equal(MACHINES[4].isFinalTrial, true);
  assert.equal(MACHINES[4].reorderPenaltySec, 25);
});

test('default audio is muted and emits zero Web Audio calls while muted', () => {
  let ctxCreated = 0;
  const origWindow = globalThis.window;
  globalThis.window = {
    AudioContext: class FakeAudioContext {
      constructor() {
        ctxCreated += 1;
      }
    }
  };
  try {
    const audio = createAudio();
    assert.equal(audio.isMuted(), true);
    audio.unlock();
    audio.dipLiquid();
    audio.brushScrub();
    audio.airBlow();
    audio.boltPlace();
    audio.boltReject('too_thick');
    audio.boltTurnTick(0.7);
    audio.boltTorqueOk();
    audio.boltTorqueBad();
    audio.blockClink();
    audio.dialTick();
    audio.gaugeSlide('just');
    audio.microscopeClick();
    audio.defectFound();
    audio.polishStroke('bench_grinder');
    audio.overcutAlarm();
    audio.embossTick(true);
    audio.passFanfare();
    audio.failBuzzer();
    assert.equal(ctxCreated, 0, 'AudioContext must not be created while muted');
  } finally {
    globalThis.window = origWindow;
  }
});

test('3-stage degreasing enforces aluminum vat dip -> brush scrub -> air gun dry', () => {
  const s = createSession('miniflex_175_st_2', 100);
  // 浸漬前のブラシ・エアは拒否
  assert.equal(applyBrushStroke(s, 0, 1.2).reason, 'needs_dip');
  assert.equal(applyAirBlow(s, 0, 50).reason, 'needs_dip');

  // ①アルミ缶へ浸漬
  const dipped = dipPartInIsosol(s, 0);
  assert.equal(dipped.ok, true);
  assert.equal(dipped.stage, 'brush');

  // ブラシ完了前のエア乾燥は拒否
  assert.equal(applyAirBlow(s, 0, 50).reason, 'needs_brush');

  // ②液中ブラシ洗い（3〜4往復相当で100%）
  for (let i = 0; i < 4; i++) {
    applyBrushStroke(s, 0, 1.3);
  }
  assert.equal(s.degrease.parts[0].stage, 'air');
  assert.equal(s.degrease.parts[0].brushProgress, 100);

  // ③エアガン乾燥
  for (let i = 0; i < 3; i++) {
    applyAirBlow(s, 0, 35);
  }
  assert.equal(s.degrease.parts[0].stage, 'done');
  assert.equal(s.degrease.parts[0].cleanliness, 100);

  // 残り2パーツも完了させて全体100%
  for (let p = 1; p < s.degrease.parts.length; p++) {
    dipPartInIsosol(s, p);
    for (let i = 0; i < 4; i++) applyBrushStroke(s, p, 1.3);
    for (let i = 0; i < 3; i++) applyAirBlow(s, p, 35);
  }
  const summary = evaluateDegrease(s);
  assert.equal(summary.allClean, true);
  assert.equal(summary.doneCount, 3);
  assert.equal(summary.rate, 100);
  assert.equal(summary.oilDefectRatePct, 0);
});

test('hex bolt diameter x length validation detects all 4 mismatch patterns and keeps completedCount accurate', () => {
  assert.deepEqual(checkBoltFit('M5', 8, 'M4', 8), { fit: false, reason: 'too_thick' });
  assert.deepEqual(checkBoltFit('M3', 8, 'M4', 8), { fit: false, reason: 'too_thin' });
  assert.deepEqual(checkBoltFit('M4', 12, 'M4', 8), { fit: false, reason: 'too_long' });
  assert.deepEqual(checkBoltFit('M4', 6, 'M4', 8), { fit: false, reason: 'too_short' });
  assert.deepEqual(checkBoltFit('M4', 8, 'M4', 8), { fit: true, reason: 'match' });

  const s = createSession('miniflex_175_st_2', 101);
  assert.equal(nextExpectedUnit(s).id, 'frame');
  assert.equal(placeAssemblyUnit(s, 'feeder').reason, 'wrong_order');

  // POS-1 frame (指定 M6×12) を配置した時点では完了数 0/7 のまま
  assert.equal(placeAssemblyUnit(s, 'frame').ok, true);
  assert.equal(evaluateAssembly(s).placedCount, 1);
  assert.equal(evaluateAssembly(s).completedCount, 0);

  // 4パターンの不一致すべてを検証（POS-2 feeder 指定 M4×10 を含めて確認）
  selectUnitBolt(s, 'frame', 'M4', 12);
  assert.equal(tightenUnitBolt(s, 'frame', 78).reason, 'too_thin');
  selectUnitBolt(s, 'frame', 'M6', 8);
  assert.equal(tightenUnitBolt(s, 'frame', 78).reason, 'too_short');
  assert.equal(evaluateAssembly(s).completedCount, 0);

  // 正しい M6×12 でもトルク不足は完了数に含まれない
  selectUnitBolt(s, 'frame', 'M6', 12);
  assert.equal(tightenUnitBolt(s, 'frame', 40).status, 'under');
  assert.equal(evaluateAssembly(s).completedCount, 0);

  // 適正トルク本締めで完了数が 1/7 に増える
  assert.equal(tightenUnitBolt(s, 'frame', 78).status, 'optimal');
  assert.equal(evaluateAssembly(s).completedCount, 1);

  // POS-2 feeder (指定 M4×10) で太すぎ＆長すぎも確認
  assert.equal(placeAssemblyUnit(s, 'feeder').ok, true);
  selectUnitBolt(s, 'feeder', 'M5', 10);
  assert.equal(tightenUnitBolt(s, 'feeder', 78).reason, 'too_thick');
  selectUnitBolt(s, 'feeder', 'M4', 12);
  assert.equal(tightenUnitBolt(s, 'feeder', 78).reason, 'too_long');
  selectUnitBolt(s, 'feeder', 'M4', 10);
  assert.equal(tightenUnitBolt(s, 'feeder', 78).status, 'optimal');
  assert.equal(evaluateAssembly(s).completedCount, 2);
});

test('block gauge enforces 1-per-size max, individual toggle removal, and every stage has a duplicate-free solution', () => {
  // 全ステージ（STAGE 2〜5）で各サイズ1個までの重複なし解が必ず存在することを自動検証
  for (const m of MACHINES) {
    if (!m.heightGap) continue;
    const sol = findBlockGaugeSolution(m.heightGap.blockPieces, m.heightGap.targetHeightMm);
    assert.ok(sol && sol.length > 0, `${m.id}: duplicate-free block solution must exist`);
    assert.equal(new Set(sol).size, sol.length, `${m.id}: solution must not reuse any block`);
    assert.equal(evaluateBlockStack(sol, m.heightGap.targetHeightMm).matched, true);
  }

  const s = createSession('miniflex_05_np_3', 102);
  // 重複ブロックの直接セットは拒否
  assert.equal(setBlockGaugeStack(s, [10, 10]).reason, 'duplicate_block');

  // トグル着脱操作：追加 → 再タップで取り外し
  const add10 = toggleBlockGauge(s, 10);
  assert.equal(add10.action, 'added');
  assert.deepEqual(add10.selectedBlocks, [10]);
  const rem10 = toggleBlockGauge(s, 10);
  assert.equal(rem10.action, 'removed');
  assert.deepEqual(rem10.selectedBlocks, []);

  // STAGE 3 (18.42mm, ±0.008mm, gap 0.03mm)
  for (const mm of [10, 5, 3, 0.4, 0.02]) toggleBlockGauge(s, mm);
  assert.equal(s.heightGap.blockVerified, true);

  assert.equal(computeHeightError(18.428, 18.42, 0.008).withinTolerance, true);
  assert.equal(computeHeightError(18.429, 18.42, 0.008).withinTolerance, false);
  setPickHeight(s, 18.42);
  assert.equal(s.heightGap.pickVerified, true);

  assert.equal(evaluateThicknessGauge(0.05, 0.03).status, 'tight');
  assert.equal(evaluateThicknessGauge(0.02, 0.03).status, 'loose');
  assert.equal(testThicknessGauge(s, 0.03).matched, true);
  assert.equal(evaluateHeightGap(s).passed, true);
});

test('microscope zoom requirement and allFound flag work for 3-defect stages (STAGE 4 & 5)', () => {
  const s = createSession('miniflex_ult_500_5', 103);
  s.inspect.connectorPicked = true;
  s.inspect.zoom = 20;
  // 80x必須傷を20xでタップすると倍率不足
  assert.equal(checkMicroscopeTap(s, 0.69, 0.44).needHigherZoom, true);

  s.inspect.zoom = 40;
  const r1 = checkMicroscopeTap(s, 0.29, 0.42);
  assert.equal(r1.hit, true);
  assert.equal(r1.allFound, false);

  s.inspect.zoom = 80;
  const r2 = checkMicroscopeTap(s, 0.69, 0.44);
  assert.equal(r2.hit, true);
  assert.equal(r2.allFound, false);

  const r3 = checkMicroscopeTap(s, 0.62, 0.64);
  assert.equal(r3.hit, true);
  assert.equal(r3.allFound, true);
});

test('polishing over-cut triggers reorder and stage-specific time penalty (-20s / Stage 5 -25s)', () => {
  const s5 = createSession('miniflex_ult_500_5', 104, { timerEnabled: true });
  let overcut = null;
  for (let i = 0; i < 12; i++) {
    const r = applyPolishStroke(s5, 'ult_stitch_die', 'diamond_file', 1.4);
    if (r.status === 'overcut') {
      overcut = r;
      break;
    }
  }
  assert.ok(overcut);
  assert.equal(overcut.timePenaltySec, 25);
  assert.equal(s5.usedTimeSec, 25);
  assert.equal(s5.polish.reOrderCount, 1);

  resetOvercutSpot(s5, 'ult_stitch_die');
  assert.equal(s5.polish.spots.find(x => x.id === 'ult_stitch_die').wearUm, 0);
});

test('2-stage shift timer transitions regular -> overtime -> critical -> missed (22:00)', () => {
  const s = createSession('miniflex_175_st_1', 105, { timerEnabled: true });
  assert.equal(evaluateShiftClock(s).status, 'regular');
  const ot = tickWorkTime(s, 160);
  assert.equal(ot.justEnteredOvertime, true);
  assert.equal(ot.clock.status, 'overtime');
  const crit = tickWorkTime(s, 60);
  assert.equal(crit.clock.status, 'critical');
  const miss = tickWorkTime(s, 30);
  assert.equal(miss.justMissed, true);
  assert.equal(miss.clock.status, 'missed');
  assert.equal(miss.clock.clockText, '22:00');
});

test('STAGE 1-5 emboss pass/fail boundaries (1.00%, 0.80%, 0.70%, 0.50%)', () => {
  assert.equal(evaluateEmbossPass(100, 10000, 1.0).passed, true);
  assert.equal(evaluateEmbossPass(101, 10000, 1.0).passed, false);
  assert.equal(evaluateEmbossPass(80, 10000, 0.8).passed, true);
  assert.equal(evaluateEmbossPass(81, 10000, 0.8).passed, false);
  assert.equal(evaluateEmbossPass(70, 10000, 0.7).passed, true);
  assert.equal(evaluateEmbossPass(71, 10000, 0.7).passed, false);
  assert.equal(evaluateEmbossPass(50, 10000, 0.5).passed, true);
  assert.equal(evaluateEmbossPass(51, 10000, 0.5).passed, false);
});

test('Step 6 Vision Inspection validates optics, ROI, loose/strict threshold tradeoff, limit sample, and Stage 1 skip', () => {
  // Stage 1 skips vision
  const s1 = createSession('miniflex_175_st_1', 201);
  assert.equal(s1.vision, null);
  assert.equal(evaluateVision(s1).applicable, false);
  assert.equal(evaluateVision(s1).passed, true);

  // Stage 2: optics -> ROI -> threshold loose/strict -> optimal + sample test
  const s2 = createSession('miniflex_175_st_2', 202);
  assert.equal(evaluateVision(s2).applicable, true);
  assert.equal(evaluateVision(s2).passed, false);

  // Too dark / overexposed / blur fail sample test with exact reason
  setVisionOptics(s2, 20, 62);
  assert.equal(runVisionSampleTest(s2).reason, 'too_dark');
  setVisionOptics(s2, 92, 62);
  assert.equal(runVisionSampleTest(s2).reason, 'overexposed');
  setVisionOptics(s2, 60, 20);
  assert.equal(runVisionSampleTest(s2).reason, 'blur');

  // Optimal optics, misaligned ROI
  setVisionOptics(s2, 60, 62);
  assert.equal(evaluateVision(s2).opticsVerified, true);
  setVisionRoiThreshold(s2, 15, 55);
  assert.equal(runVisionSampleTest(s2).reason, 'roi_off');

  // Loose threshold -> Good OK, Bad MISSED (+1.50% defect rate)
  setVisionRoiThreshold(s2, 50, 20);
  const looseRes = runVisionSampleTest(s2);
  assert.equal(looseRes.passed, false);
  assert.equal(looseRes.okPassed, true);
  assert.equal(looseRes.ngRejected, false);
  assert.equal(looseRes.reason, 'threshold_loose');
  assert.equal(evaluateVision(s2).visionDefectRatePct, 1.5);

  // Strict threshold -> Good NG false reject (+1.35% defect rate)
  setVisionRoiThreshold(s2, 50, 88);
  const strictRes = runVisionSampleTest(s2);
  assert.equal(strictRes.passed, false);
  assert.equal(strictRes.okPassed, false);
  assert.equal(strictRes.ngRejected, true);
  assert.equal(strictRes.reason, 'threshold_strict');
  assert.equal(evaluateVision(s2).visionDefectRatePct, 1.35);

  // Optimal threshold -> untested still adds small warning penalty until limit sample passes
  setVisionRoiThreshold(s2, 50, 55);
  assert.equal(evaluateVision(s2).roiVerified, true);
  assert.equal(evaluateVision(s2).sampleVerified, false);
  assert.equal(evaluateVision(s2).visionDefectRatePct, 0.35);

  // Run limit sample test -> PASS, 0% vision defect rate
  const passRes = runVisionSampleTest(s2);
  assert.equal(passRes.passed, true);
  assert.equal(passRes.okPassed, true);
  assert.equal(passRes.ngRejected, true);
  assert.equal(evaluateVision(s2).passed, true);
  assert.equal(evaluateVision(s2).visionDefectRatePct, 0);
});

test('end-to-end STAGE 5 full 7-step clean run passes <= 0.50% on-time with Graduation & 特級職人', () => {
  const s = createSession('miniflex_ult_500_5', 5555, { timerEnabled: true });
  tickWorkTime(s, 140); // 定時内 (regularSec = 260)

  // Step 1: 3-stage degreasing for all 3 parts
  for (let p = 0; p < s.degrease.parts.length; p++) {
    dipPartInIsosol(s, p);
    for (let k = 0; k < 6; k++) applyBrushStroke(s, p, 1.3);
    for (let k = 0; k < 4; k++) applyAirBlow(s, p, 35);
  }
  assert.equal(evaluateDegrease(s).allClean, true);

  // Step 2: 7-unit assembly with exact bolt diameter x length & Stage 5 torque band (72-83%)
  for (const u of s.assembly.units) {
    assert.equal(placeAssemblyUnit(s, u.id).ok, true);
    selectUnitBolt(s, u.id, u.boltDiameter, u.boltLength);
    assert.equal(tightenUnitBolt(s, u.id, 78).status, 'optimal');
  }
  assert.equal(evaluateAssembly(s).allOptimal, true);
  assert.equal(evaluateAssembly(s).completedCount, 7);

  // Step 3: 31.73mm blocks (no duplicates), ±0.005mm pick, 0.02mm feeler
  for (const mm of [20, 10, 1, 0.5, 0.2, 0.02, 0.01]) toggleBlockGauge(s, mm);
  adjustPickHeight(s, -(31.812 - 31.73));
  testThicknessGauge(s, 0.02);
  assert.equal(evaluateHeightGap(s).passed, true);

  // Step 4 & 5: 3 defects -> 3 causes -> mirror polish
  s.inspect.connectorPicked = true;
  s.inspect.zoom = 80;
  for (const d of MACHINES[4].defects) {
    assert.equal(checkMicroscopeTap(s, d.x, d.y).hit, true);
    assert.equal(selectCauseForDefect(s, d.id, d.correctCausePartId).correct, true);
  }
  for (const spot of s.polish.spots) {
    for (let k = 0; k < 20 && spot.status !== 'mirror_ok'; k++) {
      applyPolishStroke(s, spot.id, 'bench_grinder', 0.9);
    }
  }
  assert.equal(evaluatePolishing(s).allPassed, true);

  // Step 6: Vision Inspection (optics + ROI + threshold + limit sample test)
  const v = s.vision;
  setVisionOptics(s, Math.round((v.lightMin + v.lightMax) / 2), Math.round((v.focusMin + v.focusMax) / 2));
  setVisionRoiThreshold(s, v.targetRoi, Math.round((v.thresholdMin + v.thresholdMax) / 2));
  assert.equal(runVisionSampleTest(s).passed, true);
  assert.equal(evaluateVision(s).passed, true);

  // Step 7: 10,000-piece emboss <= 0.50% -> Graduation + 特級職人
  const result = simulateEmbossRun(s, 10000, 5555);
  assert.equal(result.passed, true);
  assert.ok(result.defectCount <= 50, `Expected <= 50 defects, got ${result.defectCount}`);
  assert.equal(result.onTimeBonus, true);
  assert.equal(result.graduated, true);
  assert.equal(result.masterTitle, '特級職人');
  assert.equal(result.rank, 'S');
});
