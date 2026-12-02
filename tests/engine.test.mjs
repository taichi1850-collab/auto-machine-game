import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_VERSION, REORDER_TIME_PENALTY_SEC, STORAGE_KEY } from '../config.js';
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
  evaluateShiftClock,
  evaluateThicknessGauge,
  nextExpectedUnit,
  placeAssemblyUnit,
  resetOvercutSpot,
  selectCauseForDefect,
  setBlockGaugeStack,
  setPickHeight,
  simulateEmbossRun,
  sprayIsosol,
  testThicknessGauge,
  tickWorkTime,
  tightenUnitBolt
} from '../engine.js';
import { COMPANY, MACHINES, TOOLS, UNIT_CATALOG } from '../machines-data.js';

test('v0.3.0 metadata, 7 industry-standard units (including parts feeder), 14 tools, and storage compatibility', () => {
  assert.equal(APP_VERSION, 'v0.3.0');
  assert.equal(STORAGE_KEY, 'matsue_precision_auto_machine_v010');
  assert.equal(COMPANY.name, '松江精密工業株式会社');
  assert.equal(COMPANY.mentor.name, 'ヒキチ先輩');
  assert.equal(TOOLS.length, 14);
  assert.equal(UNIT_CATALOG.length, 7);
  assert.deepEqual(
    UNIT_CATALOG.map(u => u.id),
    ['frame', 'feeder', 'reel', 'stitch', 'insert', 'gap', 'emboss']
  );
  assert.equal(MACHINES[0].assemblyUnits.length, 4);
  assert.equal(MACHINES[1].assemblyUnits.length, 7);
  assert.equal(MACHINES[0].timeLimitSec, 240);
  assert.equal(MACHINES[0].regularSec, 150);
  assert.equal(MACHINES[1].timeLimitSec, 330);
  assert.equal(MACHINES[1].regularSec, 200);
});

test('2-stage degreasing blocks dry wiping before Isosol mist and cleans to 100% after spraying', () => {
  const s = createSession('miniflex_175_st_2', 100);
  // 乾拭きのみでは油が落ちにくい
  const dry = applyDegreaseStroke(s, 0, 1.5, 'cloth');
  assert.equal(dry.ok, false);
  assert.equal(dry.reason, 'needs_spray');
  assert.ok(s.degrease.parts[0].cleanliness <= 22);

  // アイソゾール噴射 → ウエス拭き上げで全パーツ100%完了
  for (let i = 0; i < s.degrease.parts.length; i++) {
    sprayIsosol(s, i, 100);
    for (let k = 0; k < 15; k++) {
      applyDegreaseStroke(s, i, 1.2, 'cloth');
    }
  }
  const summary = evaluateDegrease(s);
  assert.equal(summary.allClean, true);
  assert.equal(summary.rate, 100);
  assert.equal(summary.oilDefectRatePct, 0);
});

test('blueprint-guided 7-unit assembly enforces POS-1..POS-7 order and torque optimal zone', () => {
  const s = createSession('miniflex_175_st_2', 101);
  assert.equal(nextExpectedUnit(s).id, 'frame');

  // POS-1 (frame) の前に POS-2 (feeder) を置こうとすると設計図違反で拒否
  const wrongOrder = placeAssemblyUnit(s, 'feeder');
  assert.equal(wrongOrder.ok, false);
  assert.equal(wrongOrder.reason, 'wrong_order');
  assert.equal(wrongOrder.expectedPos, 'POS-1');

  // 未配置ユニットへの締付は不可
  assert.equal(tightenUnitBolt(s, 'frame', 76).reason, 'not_placed');

  // 正しい順番で7ユニットすべて配置＆適正トルク締結
  for (const id of ['frame', 'feeder', 'reel', 'stitch', 'insert', 'gap', 'emboss']) {
    const placed = placeAssemblyUnit(s, id);
    assert.equal(placed.ok, true);
    if (id === 'frame') {
      assert.equal(tightenUnitBolt(s, id, 45).status, 'under');
      assert.equal(tightenUnitBolt(s, id, 95).status, 'over');
    }
    assert.equal(tightenUnitBolt(s, id, 78).status, 'optimal');
  }
  const summary = evaluateAssembly(s);
  assert.equal(summary.allOptimal, true);
  assert.equal(summary.totalUnits, 7);
  assert.equal(summary.assemblyDefectRatePct, 0);
});

test('block gauge sum, pick ±0.010mm boundary, and feeler gauge (シック) exact fit', () => {
  assert.equal(evaluateBlockStack([20, 4, 0.3, 0.05], 24.35).matched, true);
  assert.equal(evaluateBlockStack([20, 4, 0.3], 24.35).matched, false);

  assert.equal(computeHeightError(24.360, 24.350).withinTolerance, true);
  assert.equal(computeHeightError(24.340, 24.350).withinTolerance, true);
  assert.equal(computeHeightError(24.361, 24.350).withinTolerance, false);
  assert.equal(computeHeightError(24.339, 24.350).withinTolerance, false);

  assert.equal(evaluateThicknessGauge(0.05, 0.05).status, 'just');
  assert.equal(evaluateThicknessGauge(0.08, 0.05).status, 'tight');
  assert.equal(evaluateThicknessGauge(0.03, 0.05).status, 'loose');

  const s = createSession('miniflex_175_st_2', 102);
  setBlockGaugeStack(s, [20, 4, 0.3, 0.05]);
  setPickHeight(s, 24.355);
  adjustPickHeight(s, -0.005);
  testThicknessGauge(s, 0.05);
  assert.equal(evaluateHeightGap(s).passed, true);
});

test('microscope requires zoom level for fine terminal scratch and detects defects cleanly', () => {
  const s = createSession('miniflex_175_st_2', 103);
  s.inspect.connectorPicked = true;
  s.inspect.zoom = 20;
  assert.equal(checkMicroscopeTap(s, 0.66, 0.56).needHigherZoom, true);

  s.inspect.zoom = 40;
  assert.equal(checkMicroscopeTap(s, 0.31, 0.34).hit, true);

  s.inspect.zoom = 80;
  assert.equal(checkMicroscopeTap(s, 0.66, 0.56).allFound, true);
});

test('polishing over-cut triggers reorder AND -20s delivery time penalty', () => {
  const s = createSession('miniflex_175_st_1', 104, { timerEnabled: true });
  assert.equal(selectCauseForDefect(s, 'housing_burr', 'reel_roller').correct, false);
  assert.equal(selectCauseForDefect(s, 'housing_burr', 'rail_entry').allVerified, true);

  let overcutRes = null;
  for (let i = 0; i < 15; i++) {
    const r = applyPolishStroke(s, 'rail_entry', 'diamond_file', 1.4);
    if (r.status === 'overcut') {
      overcutRes = r;
      break;
    }
  }
  assert.ok(overcutRes);
  assert.equal(s.polish.reOrderCount, 1);
  assert.equal(overcutRes.timePenaltySec, REORDER_TIME_PENALTY_SEC);
  assert.equal(s.usedTimeSec, REORDER_TIME_PENALTY_SEC);

  resetOvercutSpot(s, 'rail_entry');
  for (let i = 0; i < 3; i++) applyPolishStroke(s, 'rail_entry', 'diamond_file', 1.0);
  for (let i = 0; i < 14; i++) {
    if (applyPolishStroke(s, 'rail_entry', 'fiber_stone', 0.9).status === 'mirror_ok') break;
  }
  assert.equal(evaluatePolishing(s).allPassed, true);
});

test('2-stage shift timer transitions regular (08:30-17:30) -> overtime -> critical -> missed (22:00)', () => {
  const s = createSession('miniflex_175_st_1', 105, { timerEnabled: true });
  assert.equal(evaluateShiftClock(s).clockText, '08:30');
  assert.equal(evaluateShiftClock(s).status, 'regular');

  const t1 = tickWorkTime(s, 150);
  assert.equal(t1.clock.clockText, '17:30');
  assert.equal(t1.clock.status, 'regular');

  const t2 = tickWorkTime(s, 1);
  assert.equal(t2.justEnteredOvertime, true);
  assert.equal(t2.clock.status, 'overtime');
  assert.ok(t2.clock.overtimeMinutes > 0);

  const t3 = tickWorkTime(s, 65);
  assert.equal(t3.clock.status, 'critical');

  const t4 = tickWorkTime(s, 30);
  assert.equal(t4.justMissed, true);
  assert.equal(t4.clock.status, 'missed');
  assert.equal(t4.clock.clockText, '22:00');

  // 無制限モード
  const free = createSession('miniflex_175_st_1', 106, { timerEnabled: false });
  const tf = tickWorkTime(free, 999);
  assert.equal(tf.clock.status, 'unlimited');
  assert.equal(tf.justMissed, false);
});

test('10,000-piece emboss pass/fail boundary is strictly <= 100 (1.00%) pass and >= 101 (1.01%) fail', () => {
  assert.equal(evaluateEmbossPass(100, 10000).passed, true);
  assert.equal(evaluateEmbossPass(100, 10000).defectRatePct, 1.0);
  assert.equal(evaluateEmbossPass(101, 10000).passed, false);
  assert.equal(evaluateEmbossPass(101, 10000).defectRatePct, 1.01);
});

test('end-to-end Stage 2 full 7-unit clean run passes within regular shift with onTimeBonus and Rank S', () => {
  const clean = createSession('miniflex_175_st_2', 777, { timerEnabled: true });
  for (let i = 0; i < clean.degrease.parts.length; i++) {
    sprayIsosol(clean, i, 100);
    for (let k = 0; k < 15; k++) applyDegreaseStroke(clean, i, 1.2, 'cloth');
  }
  for (const id of ['frame', 'feeder', 'reel', 'stitch', 'insert', 'gap', 'emboss']) {
    placeAssemblyUnit(clean, id);
    tightenUnitBolt(clean, id, 78);
  }
  setBlockGaugeStack(clean, [20, 4, 0.3, 0.05]);
  setPickHeight(clean, 24.35);
  testThicknessGauge(clean, 0.05);
  selectCauseForDefect(clean, 'housing_guide_rub', 'guide_slide');
  selectCauseForDefect(clean, 'terminal_line_scratch', 'press_punch');
  for (let i = 0; i < 4; i++) applyPolishStroke(clean, 'guide_slide', 'oil_stone', 1.0);
  for (let i = 0; i < 16; i++) {
    if (applyPolishStroke(clean, 'guide_slide', 'arkansas_stone', 1.0).status === 'mirror_ok') break;
  }
  for (let i = 0; i < 3; i++) applyPolishStroke(clean, 'press_punch', 'router', 1.0);
  for (let i = 0; i < 18; i++) {
    if (applyPolishStroke(clean, 'press_punch', 'bench_grinder', 1.0).status === 'mirror_ok') break;
  }
  tickWorkTime(clean, 140);
  const res = simulateEmbossRun(clean, 10000, 777);
  assert.equal(res.passed, true);
  assert.equal(res.onTimeBonus, true);
  assert.equal(res.rank, 'S');
});
