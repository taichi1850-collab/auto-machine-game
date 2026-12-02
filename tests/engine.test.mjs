import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adjustPickHeight,
  applyDegreaseStroke,
  applyPolishStroke,
  checkMicroscopeTap,
  computeHeightError,
  createSession,
  evaluateAssembly,
  evaluateBlockStack,
  evaluateDegrease,
  evaluateEmbossPass,
  evaluateHeightGap,
  evaluatePolishing,
  evaluateThicknessGauge,
  placeAssemblyUnit,
  resetOvercutSpot,
  selectCauseForDefect,
  setBlockGaugeStack,
  setPickHeight,
  simulateEmbossRun,
  testThicknessGauge,
  tightenUnitBolt
} from '../engine.js';
import { COMPANY, MACHINES, TOOLS } from '../machines-data.js';

test('machines-data defines Matsue Precision, Hikichi-senpai, 14 tools, and stages 1-5', () => {
  assert.equal(COMPANY.name, '松江精密工業株式会社');
  assert.equal(COMPANY.mentor.name, 'ヒキチ先輩');
  assert.equal(TOOLS.length, 14);
  assert.equal(MACHINES.length, 5);
  assert.equal(MACHINES[0].name, 'MINIFLEX 175-ST 1号機');
  assert.equal(MACHINES[1].name, 'MINIFLEX 175-ST 2号機');
  assert.equal(MACHINES[0].unlocked, true);
  assert.equal(MACHINES[1].unlocked, true);
  assert.equal(MACHINES[2].unlocked, false);
});

test('degreasing rejects non-Isosol tools and reduces oil defect rate to 0% at 100% clean', () => {
  const s = createSession('miniflex_175_st_2', 100);
  const wrong = applyDegreaseStroke(s, 0, 1.5, 'dry_cloth');
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, 'wrong_tool');
  assert.equal(evaluateDegrease(s).rate, 0);
  assert.ok(evaluateDegrease(s).oilDefectRatePct > 1.0);

  for (let i = 0; i < s.degrease.parts.length; i++) {
    for (let k = 0; k < 20; k++) {
      applyDegreaseStroke(s, i, 1.2, 'isosol');
    }
  }
  const summary = evaluateDegrease(s);
  assert.equal(summary.allClean, true);
  assert.equal(summary.rate, 100);
  assert.equal(summary.oilDefectRatePct, 0);
});

test('assembly requires unit placement before bolting and evaluates torque optimal zone', () => {
  const s = createSession('miniflex_175_st_1', 101);
  const unplaced = tightenUnitBolt(s, 'feeder', 76);
  assert.equal(unplaced.ok, false);
  assert.equal(unplaced.reason, 'not_placed');

  placeAssemblyUnit(s, 'feeder');
  assert.equal(tightenUnitBolt(s, 'feeder', 50).status, 'under');
  assert.equal(tightenUnitBolt(s, 'feeder', 95).status, 'over');
  assert.equal(tightenUnitBolt(s, 'feeder', 76).status, 'optimal');

  placeAssemblyUnit(s, 'rail');
  tightenUnitBolt(s, 'rail', 72);
  placeAssemblyUnit(s, 'emboss_unit');
  tightenUnitBolt(s, 'emboss_unit', 84);

  const summary = evaluateAssembly(s);
  assert.equal(summary.allOptimal, true);
  assert.equal(summary.assemblyDefectRatePct, 0);
});

test('block gauge sum, pick ±0.01mm boundary, and feeler gauge (シック) exact fit', () => {
  assert.equal(evaluateBlockStack([20, 4, 0.3, 0.05], 24.35).matched, true);
  assert.equal(evaluateBlockStack([20, 4, 0.3], 24.35).matched, false);

  // Pick dial tolerance exact boundary ±0.010mm
  assert.equal(computeHeightError(24.360, 24.350).withinTolerance, true);
  assert.equal(computeHeightError(24.340, 24.350).withinTolerance, true);
  assert.equal(computeHeightError(24.361, 24.350).withinTolerance, false);
  assert.equal(computeHeightError(24.339, 24.350).withinTolerance, false);

  // Feeler gauge (シック) exact check
  assert.equal(evaluateThicknessGauge(0.05, 0.05).status, 'just');
  assert.equal(evaluateThicknessGauge(0.08, 0.05).status, 'tight');
  assert.equal(evaluateThicknessGauge(0.03, 0.05).status, 'loose');

  const s = createSession('miniflex_175_st_2', 102);
  setBlockGaugeStack(s, [20, 4, 0.3, 0.05]);
  setPickHeight(s, 24.355);
  adjustPickHeight(s, -0.005);
  testThicknessGauge(s, 0.05);
  const hg = evaluateHeightGap(s);
  assert.equal(hg.passed, true);
  assert.equal(hg.heightDefectRatePct, 0);
  assert.equal(hg.gapDefectRatePct, 0);
});

test('microscope requires zoom level for fine terminal scratch and detects defects cleanly', () => {
  const s = createSession('miniflex_175_st_2', 103);
  s.inspect.connectorPicked = true;
  s.inspect.zoom = 20;

  // 80x defect tapped at 20x should request zoom
  const tooLow = checkMicroscopeTap(s, 0.66, 0.56);
  assert.equal(tooLow.hit, false);
  assert.equal(tooLow.needHigherZoom, true);

  s.inspect.zoom = 40;
  const hit1 = checkMicroscopeTap(s, 0.31, 0.34);
  assert.equal(hit1.hit, true);
  assert.equal(hit1.defect.id, 'housing_guide_rub');

  s.inspect.zoom = 80;
  const hit2 = checkMicroscopeTap(s, 0.66, 0.56);
  assert.equal(hit2.hit, true);
  assert.equal(hit2.allFound, true);
});

test('polishing detects over-cut tolerance failure on coarse tool and passes with proper mirror sequence', () => {
  const s = createSession('miniflex_175_st_1', 104);
  assert.equal(selectCauseForDefect(s, 'housing_burr', 'reel_roller').correct, false);
  assert.equal(selectCauseForDefect(s, 'housing_burr', 'rail_entry').allVerified, true);

  // Over-cutting with diamond_file triggers dimensional tolerance overflow
  let overcut = false;
  for (let i = 0; i < 15; i++) {
    const r = applyPolishStroke(s, 'rail_entry', 'diamond_file', 1.4);
    if (r.status === 'overcut') {
      overcut = true;
      break;
    }
  }
  assert.equal(overcut, true);
  assert.equal(s.polish.reOrderCount, 1);

  // Reorder part and polish properly: diamond_file (rough) -> fiber_stone (finish)
  resetOvercutSpot(s, 'rail_entry');
  for (let i = 0; i < 3; i++) applyPolishStroke(s, 'rail_entry', 'diamond_file', 1.0);
  for (let i = 0; i < 14; i++) {
    const r = applyPolishStroke(s, 'rail_entry', 'fiber_stone', 0.9);
    if (r.status === 'mirror_ok') break;
  }
  const pol = evaluatePolishing(s);
  assert.equal(pol.allPassed, true);
  assert.equal(pol.totalScratchRatePct, 0);
});

test('10,000-piece emboss pass/fail boundary is strictly <= 100 (1.00%) pass and >= 101 (1.01%) fail', () => {
  const pass100 = evaluateEmbossPass(100, 10000);
  assert.equal(pass100.passed, true);
  assert.equal(pass100.defectRatePct, 1.0);

  const fail101 = evaluateEmbossPass(101, 10000);
  assert.equal(fail101.passed, false);
  assert.equal(fail101.defectRatePct, 1.01);

  const pass0 = evaluateEmbossPass(0, 10000);
  assert.equal(pass0.passed, true);
  assert.equal(pass0.defectRatePct, 0);
});

test('end-to-end Stage 2 simulation fails when unpolished/dirty and passes cleanly after full adjustment', () => {
  const dirty = createSession('miniflex_175_st_2', 777);
  const badRes = simulateEmbossRun(dirty, 10000, 777);
  assert.equal(badRes.passed, false);
  assert.ok(badRes.defectCount > 100);
  assert.ok(badRes.returnStepIds.includes('degrease'));
  assert.ok(badRes.returnStepIds.includes('polish'));

  const clean = createSession('miniflex_175_st_2', 777);
  for (let i = 0; i < clean.degrease.parts.length; i++) {
    for (let k = 0; k < 20; k++) applyDegreaseStroke(clean, i, 1.2, 'isosol');
  }
  for (const u of clean.assembly.units) {
    placeAssemblyUnit(clean, u.id);
    tightenUnitBolt(clean, u.id, 78);
  }
  setBlockGaugeStack(clean, [20, 4, 0.3, 0.05]);
  setPickHeight(clean, 24.35);
  testThicknessGauge(clean, 0.05);
  selectCauseForDefect(clean, 'housing_guide_rub', 'guide_slide');
  selectCauseForDefect(clean, 'terminal_line_scratch', 'press_punch');

  // Spot 1: oil_stone -> arkansas_stone
  for (let i = 0; i < 4; i++) applyPolishStroke(clean, 'guide_slide', 'oil_stone', 1.0);
  for (let i = 0; i < 16; i++) {
    if (applyPolishStroke(clean, 'guide_slide', 'arkansas_stone', 1.0).status === 'mirror_ok') break;
  }
  // Spot 2: router -> bench_grinder
  for (let i = 0; i < 3; i++) applyPolishStroke(clean, 'press_punch', 'router', 1.0);
  for (let i = 0; i < 18; i++) {
    if (applyPolishStroke(clean, 'press_punch', 'bench_grinder', 1.0).status === 'mirror_ok') break;
  }

  clean.elapsedSec = 140;
  const goodRes = simulateEmbossRun(clean, 10000, 777);
  assert.equal(goodRes.passed, true);
  assert.ok(goodRes.defectCount <= 100);
  assert.ok(goodRes.defectRatePct <= 1.0);
  assert.equal(goodRes.rank, 'S');
});
