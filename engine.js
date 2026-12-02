// 純粋ゲームロジック（DOM非依存・単体テスト可能 / v0.4.0）
import {
  BLOCK_GAUGE_PIECES,
  BOLT_DIAMETER_MM,
  EMBOSS_TARGET_COUNT,
  HEIGHT_TOLERANCE_MM,
  MAX_PASS_DEFECT_RATE_PCT,
  REORDER_TIME_PENALTY_SEC,
  SHIFT_DEADLINE_MIN,
  SHIFT_REGULAR_END_MIN,
  SHIFT_START_MIN,
  TORQUE_OPTIMAL_MAX,
  TORQUE_OPTIMAL_MIN
} from './config.js';
import { MACHINE_MAP, TOOL_MAP } from './machines-data.js';

export function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const roundTo = (v, digits = 3) => {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
};
const toMicrons = mm => Math.round(Number(mm) * 1000);

export function createSession(machineId, seed = 20261202, { timerEnabled = true } = {}) {
  const machine = MACHINE_MAP[machineId];
  if (!machine || !machine.unlocked) {
    throw new Error(`Unknown or locked machine: ${machineId}`);
  }

  const degrease = {
    activePartIndex: 0,
    parts: machine.degreaseParts.map(p => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName || p.name,
      material: p.material,
      requiredBrushStrokes: p.requiredBrushStrokes || 5,
      stage: 'dip',      // 'dip' | 'brush' | 'air' | 'done'
      dipped: false,     // ①アルミ缶へ浸漬済か
      brushProgress: 0,  // ②液中ブラシ洗浄 0..100
      dryProgress: 0,    // ③エアガン乾燥 0..100
      cleanliness: 0     // 総合脱脂率 0..100
    }))
  };

  const assembly = {
    activeUnitId: null,
    wrongAttempts: 0,
    wrongBoltAttempts: 0,
    units: machine.assemblyUnits.map(u => ({
      id: u.id,
      name: u.name,
      shortName: u.shortName,
      posIndex: u.posIndex,
      posLabel: u.posLabel,
      boltDiameter: u.boltDiameter,
      boltLength: u.boltLength,
      boltSpec: u.boltSpec,
      torqueSpec: u.torqueSpec,
      slotX: u.slotX,
      slotY: u.slotY,
      placed: false,
      selectedDiameter: 'M4',
      selectedLength: 8,
      boltMatched: false,
      lastBoltCheck: null, // null | 'match' | 'too_thick' | 'too_thin' | 'too_long' | 'too_short'
      bolted: false,
      torque: 0,
      torqueStatus: 'pending' // pending | optimal | under | over
    }))
  };

  const heightGap = machine.heightGap
    ? {
        activeTab: 'block', // 'block' | 'pick' | 'gap'
        targetHeightMm: machine.heightGap.targetHeightMm,
        currentHeightMm: machine.heightGap.initialHeightMm,
        minHeightMm: machine.heightGap.minHeightMm,
        maxHeightMm: machine.heightGap.maxHeightMm,
        toleranceMm: machine.heightGap.toleranceMm || HEIGHT_TOLERANCE_MM,
        targetGapMm: machine.heightGap.targetGapMm,
        availableBlocks: [...(machine.heightGap.blockPieces || BLOCK_GAUGE_PIECES)],
        selectedBlocks: [],
        blockVerified: false,
        pickVerified: false,
        testedGapMm: null,
        gapStatus: 'pending', // pending | tight | loose | just
        gapVerified: false
      }
    : null;

  const inspect = {
    connectorPicked: false,
    zoom: 20,
    viewX: 0.5,
    viewY: 0.5,
    foundDefectIds: []
  };

  const polish = {
    activeSpotId: machine.polishSpots[0]?.id || null,
    selectedToolId: machine.polishSpots[0]?.recommendedTools?.[0] || 'diamond_file',
    causeMap: Object.fromEntries(machine.defects.map(d => [d.id, null])),
    causesVerified: false,
    hintShownIds: [],
    reOrderCount: 0,
    spots: machine.polishSpots.map(s => ({
      id: s.id,
      defectId: s.defectId,
      name: s.name,
      shortName: s.shortName || s.name,
      partShape: s.partShape || 'guide',
      symptom: s.symptom,
      tags: [...s.tags],
      initialRa: s.initialRa,
      currentRa: s.initialRa,
      targetRa: s.targetRa,
      wearUm: 0,
      maxWearUm: s.maxWearUm,
      recommendedTools: [...s.recommendedTools],
      guideNote: s.guideNote,
      status: 'rough' // rough | polishing | mirror_ok | overcut
    }))
  };

  const vision = machine.vision
    ? {
        activeTab: 'optics', // 'optics' | 'roi' | 'sample'
        lightLevel: machine.vision.initialLight,
        lightMin: machine.vision.lightMin,
        lightMax: machine.vision.lightMax,
        focusLevel: machine.vision.initialFocus,
        focusMin: machine.vision.focusMin,
        focusMax: machine.vision.focusMax,
        roiOffset: machine.vision.initialRoi,
        targetRoi: machine.vision.targetRoi,
        roiTol: machine.vision.roiTol,
        threshold: machine.vision.initialThreshold,
        thresholdMin: machine.vision.thresholdMin,
        thresholdMax: machine.vision.thresholdMax,
        specLabel: machine.vision.specLabel,
        sampleTested: false,
        sampleVerified: false,
        lastSampleResult: null
      }
    : null;

  return {
    machineId: machine.id,
    seed: seed >>> 0,
    steps: [...machine.steps],
    stepIndex: 0,
    timerEnabled: Boolean(timerEnabled),
    timeLimitSec: machine.timeLimitSec || 300,
    regularSec: machine.regularSec || 180,
    torqueOptimalMin: machine.torqueOptimalMin ?? TORQUE_OPTIMAL_MIN,
    torqueOptimalMax: machine.torqueOptimalMax ?? TORQUE_OPTIMAL_MAX,
    reorderPenaltySec: machine.reorderPenaltySec ?? REORDER_TIME_PENALTY_SEC,
    maxPassDefectRatePct: machine.maxPassDefectRatePct ?? MAX_PASS_DEFECT_RATE_PCT,
    usedTimeSec: 0,
    timePenaltySec: 0,
    overtimeNotified: false,
    deliveryMissed: false,
    startedAtMs: 0,
    elapsedSec: 0,
    degrease,
    assembly,
    heightGap,
    inspect,
    polish,
    vision,
    lastEmbossResult: null
  };
}

// ============================================================
// 短納期＆残業タイムリミット（現場時計 08:30→17:30→22:00）
// ============================================================
export function formatClockMinutes(totalMinutes) {
  const m = Math.max(0, Math.round(totalMinutes));
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function evaluateShiftClock(session) {
  if (!session.timerEnabled) {
    return {
      enabled: false,
      status: 'unlimited',
      label: '無制限',
      clockText: 'FREE',
      remainingSec: null,
      overtimeMinutes: 0,
      missed: false
    };
  }
  const used = Math.max(0, Number(session.usedTimeSec) || 0);
  const limit = session.timeLimitSec;
  const reg = session.regularSec;
  const remainingSec = Math.max(0, Math.ceil(limit - used));

  if (used >= limit) {
    return {
      enabled: true,
      status: 'missed',
      label: '納期超過',
      clockText: formatClockMinutes(SHIFT_DEADLINE_MIN),
      remainingSec: 0,
      overtimeMinutes: SHIFT_DEADLINE_MIN - SHIFT_REGULAR_END_MIN,
      missed: true
    };
  }

  if (used <= reg) {
    const ratio = reg > 0 ? used / reg : 1;
    const clockMin = SHIFT_START_MIN + (SHIFT_REGULAR_END_MIN - SHIFT_START_MIN) * ratio;
    return {
      enabled: true,
      status: 'regular',
      label: '定時',
      clockText: formatClockMinutes(clockMin),
      remainingSec,
      overtimeMinutes: 0,
      missed: false
    };
  }

  const otDuration = Math.max(1, limit - reg);
  const otRatio = clamp((used - reg) / otDuration, 0, 1);
  const clockMin = SHIFT_REGULAR_END_MIN + (SHIFT_DEADLINE_MIN - SHIFT_REGULAR_END_MIN) * otRatio;
  const overtimeMinutes = Math.max(1, Math.round(clockMin - SHIFT_REGULAR_END_MIN));
  const status = remainingSec <= 30 ? 'critical' : 'overtime';
  return {
    enabled: true,
    status,
    label: status === 'critical' ? '締切迫る' : '残業',
    clockText: formatClockMinutes(clockMin),
    remainingSec,
    overtimeMinutes,
    missed: false
  };
}

export function tickWorkTime(session, deltaSec) {
  const dt = Math.max(0, Number(deltaSec) || 0);
  session.elapsedSec = roundTo(session.elapsedSec + dt, 2);
  if (!session.timerEnabled) {
    return { clock: evaluateShiftClock(session), justEnteredOvertime: false, justMissed: false };
  }
  const prev = evaluateShiftClock(session);
  session.usedTimeSec = roundTo(Math.min(session.timeLimitSec, session.usedTimeSec + dt), 2);
  const clock = evaluateShiftClock(session);

  const justEnteredOvertime = !session.overtimeNotified &&
    prev.status === 'regular' &&
    (clock.status === 'overtime' || clock.status === 'critical');
  if (justEnteredOvertime) session.overtimeNotified = true;

  const justMissed = !session.deliveryMissed && clock.missed;
  if (justMissed) session.deliveryMissed = true;

  return { clock, justEnteredOvertime, justMissed };
}

export function applyTimePenalty(session, penaltySec = session.reorderPenaltySec || REORDER_TIME_PENALTY_SEC) {
  const sec = Math.max(0, Number(penaltySec) || 0);
  session.timePenaltySec += sec;
  if (!session.timerEnabled) {
    return { clock: evaluateShiftClock(session), justEnteredOvertime: false, justMissed: false };
  }
  const prev = evaluateShiftClock(session);
  session.usedTimeSec = roundTo(Math.min(session.timeLimitSec, session.usedTimeSec + sec), 2);
  const clock = evaluateShiftClock(session);
  const justEnteredOvertime = !session.overtimeNotified &&
    prev.status === 'regular' &&
    (clock.status === 'overtime' || clock.status === 'critical');
  if (justEnteredOvertime) session.overtimeNotified = true;
  const justMissed = !session.deliveryMissed && clock.missed;
  if (justMissed) session.deliveryMissed = true;
  return { clock, justEnteredOvertime, justMissed };
}

// ============================================================
// 工程1：アイソゾール脱脂（実務3段階：①アルミ缶浸漬 → ②液中ブラシ洗い → ③エアガン乾燥）
// ============================================================
function recomputePartCleanliness(part) {
  if (!part.dipped) {
    part.cleanliness = 0;
    part.stage = 'dip';
    return;
  }
  const score = 15 + part.brushProgress * 0.55 + part.dryProgress * 0.30;
  part.cleanliness = part.dryProgress >= 100 ? 100 : roundTo(clamp(score, 0, 99.5), 1);
  if (part.dryProgress >= 100) part.stage = 'done';
  else if (part.brushProgress >= 100) part.stage = 'air';
  else part.stage = 'brush';
}

export function dipPartInIsosol(session, partIndex) {
  const part = session.degrease.parts[partIndex];
  if (!part) return { ok: false, reason: 'invalid_part' };
  const alreadyDipped = part.dipped;
  part.dipped = true;
  recomputePartCleanliness(part);
  return {
    ok: true,
    alreadyDipped,
    stage: part.stage,
    cleanliness: part.cleanliness,
    summary: evaluateDegrease(session)
  };
}

export function applyBrushStroke(session, partIndex, strokePower = 1) {
  const part = session.degrease.parts[partIndex];
  if (!part) return { ok: false, reason: 'invalid_part' };
  if (!part.dipped) {
    return {
      ok: false,
      reason: 'needs_dip',
      stage: part.stage,
      cleanliness: part.cleanliness,
      summary: evaluateDegrease(session)
    };
  }
  const before = part.brushProgress;
  // 3〜4往復の軽快なテンポで100%へ到達する係数
  const gain = (100 / part.requiredBrushStrokes) * 1.15 * clamp(Number(strokePower) || 1, 0.35, 2.0);
  part.brushProgress = roundTo(clamp(part.brushProgress + gain, 0, 100), 1);
  if (part.brushProgress >= 97) part.brushProgress = 100;
  recomputePartCleanliness(part);
  return {
    ok: true,
    brushProgress: part.brushProgress,
    justBrushed: before < 100 && part.brushProgress >= 100,
    stage: part.stage,
    cleanliness: part.cleanliness,
    summary: evaluateDegrease(session)
  };
}

export function applyAirBlow(session, partIndex, amount = 34) {
  const part = session.degrease.parts[partIndex];
  if (!part) return { ok: false, reason: 'invalid_part' };
  if (!part.dipped) {
    return {
      ok: false,
      reason: 'needs_dip',
      stage: part.stage,
      cleanliness: part.cleanliness,
      summary: evaluateDegrease(session)
    };
  }
  if (part.brushProgress < 100) {
    return {
      ok: false,
      reason: 'needs_brush',
      stage: part.stage,
      cleanliness: part.cleanliness,
      summary: evaluateDegrease(session)
    };
  }
  const before = part.dryProgress;
  part.dryProgress = roundTo(clamp(part.dryProgress + clamp(Number(amount) || 34, 6, 100), 0, 100), 1);
  if (part.dryProgress >= 97) part.dryProgress = 100;
  recomputePartCleanliness(part);
  return {
    ok: true,
    dryProgress: part.dryProgress,
    justDried: before < 100 && part.dryProgress >= 100,
    partDone: part.stage === 'done',
    stage: part.stage,
    cleanliness: part.cleanliness,
    summary: evaluateDegrease(session)
  };
}

export function evaluateDegrease(session) {
  const parts = session.degrease.parts;
  const avg = parts.reduce((sum, p) => sum + p.cleanliness, 0) / Math.max(1, parts.length);
  const rate = roundTo(avg, 1);
  const residualPct = Math.max(0, 100 - rate);
  const oilDefectRatePct = residualPct <= 2 ? 0 : roundTo(residualPct * 0.035, 3);
  return {
    rate,
    allClean: parts.every(p => p.stage === 'done' && p.cleanliness >= 98),
    doneCount: parts.filter(p => p.stage === 'done').length,
    totalParts: parts.length,
    oilDefectRatePct
  };
}

// ============================================================
// 工程2：設計図＆自動機組み立て（配置 → ボルト径×長さ選定 → PB六角レンチ本締め）
// ============================================================
export function nextExpectedUnit(session) {
  return session.assembly.units.find(u => !u.placed) || null;
}

export function placeAssemblyUnit(session, unitId, targetPosIndex = null) {
  const unit = session.assembly.units.find(u => u.id === unitId);
  if (!unit) return { ok: false, reason: 'unknown_unit' };
  if (unit.placed) return { ok: true, alreadyPlaced: true, unit };

  const expected = nextExpectedUnit(session);
  const wrongOrder = expected && expected.id !== unit.id;
  const wrongSlot = targetPosIndex !== null && Number(targetPosIndex) !== unit.posIndex;
  if (wrongOrder || wrongSlot) {
    session.assembly.wrongAttempts += 1;
    return {
      ok: false,
      reason: 'wrong_order',
      expectedUnit: expected,
      expectedPos: expected?.posLabel || `POS-${unit.posIndex}`
    };
  }

  unit.placed = true;
  unit.lastBoltCheck = null;
  session.assembly.activeUnitId = unit.id;
  return { ok: true, unit };
}

export function selectUnitBolt(session, unitId, diameter = null, length = null) {
  const unit = session.assembly.units.find(u => u.id === unitId);
  if (!unit) return { ok: false, reason: 'unknown_unit' };
  if (diameter !== null && BOLT_DIAMETER_MM[diameter] !== undefined) {
    unit.selectedDiameter = diameter;
  }
  if (length !== null && Number(length) > 0) {
    unit.selectedLength = Number(length);
  }
  unit.lastBoltCheck = null;
  return {
    ok: true,
    selectedDiameter: unit.selectedDiameter,
    selectedLength: unit.selectedLength,
    selectedSpec: `${unit.selectedDiameter}×${unit.selectedLength}`
  };
}

export function checkBoltFit(selectedDiameter, selectedLength, requiredDiameter, requiredLength) {
  const selD = BOLT_DIAMETER_MM[selectedDiameter] || 0;
  const reqD = BOLT_DIAMETER_MM[requiredDiameter] || 0;
  const selL = Number(selectedLength) || 0;
  const reqL = Number(requiredLength) || 0;

  if (selD > reqD) return { fit: false, reason: 'too_thick' };
  if (selD < reqD) return { fit: false, reason: 'too_thin' };
  if (selL > reqL) return { fit: false, reason: 'too_long' };
  if (selL < reqL) return { fit: false, reason: 'too_short' };
  return { fit: true, reason: 'match' };
}

export function validateUnitBolt(session, unitId) {
  const unit = session.assembly.units.find(u => u.id === unitId);
  if (!unit) return { ok: false, reason: 'unknown_unit' };
  if (!unit.placed) return { ok: false, reason: 'not_placed' };

  const fit = checkBoltFit(unit.selectedDiameter, unit.selectedLength, unit.boltDiameter, unit.boltLength);
  unit.lastBoltCheck = fit.reason;
  if (!fit.fit) {
    session.assembly.wrongBoltAttempts += 1;
    unit.boltMatched = false;
    return {
      ok: false,
      reason: fit.reason,
      selectedSpec: `${unit.selectedDiameter}×${unit.selectedLength}`,
      requiredSpec: unit.boltSpec
    };
  }
  unit.boltMatched = true;
  return {
    ok: true,
    reason: 'match',
    selectedSpec: `${unit.selectedDiameter}×${unit.selectedLength}`,
    requiredSpec: unit.boltSpec
  };
}

export function evaluateTorque(torqueValue, minOpt = TORQUE_OPTIMAL_MIN, maxOpt = TORQUE_OPTIMAL_MAX) {
  const t = clamp(Number(torqueValue) || 0, 0, 100);
  if (t >= minOpt && t <= maxOpt) return 'optimal';
  return t < minOpt ? 'under' : 'over';
}

export function tightenUnitBolt(session, unitId, torqueValue) {
  const unit = session.assembly.units.find(u => u.id === unitId);
  if (!unit) return { ok: false, reason: 'unknown_unit' };
  if (!unit.placed) return { ok: false, reason: 'not_placed' };

  const boltCheck = validateUnitBolt(session, unitId);
  if (!boltCheck.ok) {
    return {
      ok: false,
      reason: boltCheck.reason,
      selectedSpec: boltCheck.selectedSpec,
      requiredSpec: boltCheck.requiredSpec,
      summary: evaluateAssembly(session)
    };
  }

  const status = evaluateTorque(torqueValue, session.torqueOptimalMin, session.torqueOptimalMax);
  unit.torque = roundTo(clamp(torqueValue, 0, 100), 1);
  unit.torqueStatus = status;
  unit.bolted = true;
  return {
    ok: true,
    status,
    torque: unit.torque,
    summary: evaluateAssembly(session)
  };
}

export function evaluateAssembly(session) {
  const units = session.assembly.units;
  const allPlaced = units.every(u => u.placed);
  const allBolted = units.every(u => u.bolted && u.boltMatched);
  const completedCount = units.filter(u => u.placed && u.boltMatched && u.bolted && u.torqueStatus === 'optimal').length;
  const badTorqueCount = units.filter(u => u.bolted && u.torqueStatus !== 'optimal').length;
  const unboltedCount = units.filter(u => !u.bolted || !u.boltMatched).length;
  const assemblyDefectRatePct = roundTo(badTorqueCount * 0.42 + unboltedCount * 1.2, 3);
  return {
    allPlaced,
    allBolted,
    allOptimal: completedCount === units.length,
    placedCount: units.filter(u => u.placed).length,
    boltedCount: units.filter(u => u.bolted && u.boltMatched).length,
    completedCount,
    totalUnits: units.length,
    badTorqueCount,
    assemblyDefectRatePct
  };
}

// ============================================================
// 工程3：精密高さ＆隙間出し（ブロック各1回まで＆個別着脱・ピック・シック）
// ============================================================
export function evaluateBlockStack(selectedBlocks, targetHeightMm) {
  const sumMicrons = selectedBlocks.reduce((acc, mm) => acc + toMicrons(mm), 0);
  const targetMicrons = toMicrons(targetHeightMm);
  const sumMm = sumMicrons / 1000;
  const diffMm = (sumMicrons - targetMicrons) / 1000;
  return {
    sumMm: roundTo(sumMm, 3),
    diffMm: roundTo(diffMm, 3),
    matched: sumMicrons === targetMicrons
  };
}

export function findBlockGaugeSolution(blockPieces, targetHeightMm) {
  const target = toMicrons(targetHeightMm);
  const pieces = blockPieces.map(mm => ({ mm: Number(mm), um: toMicrons(mm) }));
  let found = null;
  function dfs(idx, rem, chosen) {
    if (found) return;
    if (rem === 0) {
      found = [...chosen];
      return;
    }
    if (idx >= pieces.length || rem < 0) return;
    chosen.push(pieces[idx].mm);
    dfs(idx + 1, rem - pieces[idx].um, chosen);
    chosen.pop();
    dfs(idx + 1, rem, chosen);
  }
  dfs(0, target, []);
  return found;
}

export function setBlockGaugeStack(session, selectedBlocks) {
  const hg = session.heightGap;
  if (!hg) return { ok: false, reason: 'not_applicable' };

  const seen = new Set();
  const normalized = [];
  for (const val of selectedBlocks) {
    const um = toMicrons(val);
    if (seen.has(um)) {
      return { ok: false, reason: 'duplicate_block', duplicateMm: um / 1000 };
    }
    seen.add(um);
    normalized.push(um / 1000);
  }

  hg.selectedBlocks = normalized;
  const check = evaluateBlockStack(hg.selectedBlocks, hg.targetHeightMm);
  hg.blockVerified = check.matched;
  if (!hg.blockVerified) hg.pickVerified = false;
  return { ok: true, ...check };
}

export function toggleBlockGauge(session, pieceMm) {
  const hg = session.heightGap;
  if (!hg) return { ok: false, reason: 'not_applicable' };
  const targetUm = toMicrons(pieceMm);
  const idx = hg.selectedBlocks.findIndex(b => toMicrons(b) === targetUm);
  let action;
  if (idx >= 0) {
    hg.selectedBlocks.splice(idx, 1);
    action = 'removed';
  } else {
    const valid = hg.availableBlocks.some(b => toMicrons(b) === targetUm);
    if (!valid) return { ok: false, reason: 'invalid_block' };
    hg.selectedBlocks.push(targetUm / 1000);
    action = 'added';
  }
  const check = evaluateBlockStack(hg.selectedBlocks, hg.targetHeightMm);
  hg.blockVerified = check.matched;
  if (!hg.blockVerified) hg.pickVerified = false;
  return { ok: true, action, selectedBlocks: [...hg.selectedBlocks], ...check };
}

export function computeHeightError(currentHeightMm, targetHeightMm, toleranceMm = HEIGHT_TOLERANCE_MM) {
  const diffMicrons = toMicrons(currentHeightMm) - toMicrons(targetHeightMm);
  const errorMm = diffMicrons / 1000;
  const tolMicrons = toMicrons(toleranceMm);
  return {
    errorMm: roundTo(errorMm, 3),
    absErrorMm: roundTo(Math.abs(errorMm), 3),
    toleranceMm: roundTo(tolMicrons / 1000, 3),
    withinTolerance: Math.abs(diffMicrons) <= tolMicrons
  };
}

export function setPickHeight(session, newHeightMm) {
  const hg = session.heightGap;
  if (!hg) return { ok: false, reason: 'not_applicable' };
  hg.currentHeightMm = roundTo(clamp(Number(newHeightMm), hg.minHeightMm, hg.maxHeightMm), 3);
  const res = computeHeightError(hg.currentHeightMm, hg.targetHeightMm, hg.toleranceMm);
  hg.pickVerified = hg.blockVerified && res.withinTolerance;
  return { ok: true, currentHeightMm: hg.currentHeightMm, ...res };
}

export function adjustPickHeight(session, deltaMm) {
  const hg = session.heightGap;
  if (!hg) return { ok: false, reason: 'not_applicable' };
  return setPickHeight(session, hg.currentHeightMm + Number(deltaMm));
}

export function evaluateThicknessGauge(bladeMm, targetGapMm) {
  const bMicrons = toMicrons(bladeMm);
  const tMicrons = toMicrons(targetGapMm);
  if (bMicrons === tMicrons) return { status: 'just', matched: true, bladeMm: bMicrons / 1000 };
  if (bMicrons > tMicrons) return { status: 'tight', matched: false, bladeMm: bMicrons / 1000 };
  return { status: 'loose', matched: false, bladeMm: bMicrons / 1000 };
}

export function testThicknessGauge(session, bladeMm) {
  const hg = session.heightGap;
  if (!hg) return { ok: false, reason: 'not_applicable' };
  const res = evaluateThicknessGauge(bladeMm, hg.targetGapMm);
  hg.testedGapMm = res.bladeMm;
  hg.gapStatus = res.status;
  hg.gapVerified = res.matched;
  return { ok: true, ...res };
}

export function evaluateHeightGap(session) {
  const hg = session.heightGap;
  if (!hg) {
    return { applicable: false, passed: true, heightDefectRatePct: 0, gapDefectRatePct: 0 };
  }
  const h = computeHeightError(hg.currentHeightMm, hg.targetHeightMm, hg.toleranceMm);
  const excessMm = Math.max(0, h.absErrorMm - hg.toleranceMm);
  const heightDefectRatePct = h.withinTolerance ? 0 : roundTo(0.45 + excessMm * 28, 3);
  const gapDefectRatePct = hg.gapVerified ? 0 : 0.65;
  return {
    applicable: true,
    toleranceMm: hg.toleranceMm,
    blockVerified: hg.blockVerified,
    pickWithinTolerance: h.withinTolerance,
    errorMm: h.errorMm,
    gapVerified: hg.gapVerified,
    gapStatus: hg.gapStatus,
    passed: hg.blockVerified && h.withinTolerance && hg.gapVerified,
    heightDefectRatePct,
    gapDefectRatePct
  };
}

// ============================================================
// 工程4：コネクタテスト流し＆顕微鏡検査
// ============================================================
export function checkMicroscopeTap(session, tapX, tapY) {
  const machine = MACHINE_MAP[session.machineId];
  const { zoom, foundDefectIds } = session.inspect;
  let needHigherZoom = false;

  for (const defect of machine.defects) {
    if (foundDefectIds.includes(defect.id)) continue;
    const dx = tapX - defect.x;
    const dy = tapY - defect.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= defect.radius) {
      if (zoom < defect.minZoom) {
        needHigherZoom = true;
        continue;
      }
      foundDefectIds.push(defect.id);
      return {
        hit: true,
        defect,
        allFound: foundDefectIds.length >= machine.defects.length
      };
    }
  }
  return {
    hit: false,
    needHigherZoom,
    allFound: foundDefectIds.length >= machine.defects.length
  };
}

// ============================================================
// 工程5：原因調査＆精密研磨（表面粗さ＆削りすぎ公差オーバー＋納期ペナルティ）
// ============================================================
export function selectCauseForDefect(session, defectId, candidatePartId) {
  const machine = MACHINE_MAP[session.machineId];
  const defect = machine.defects.find(d => d.id === defectId);
  if (!defect) return { ok: false, correct: false };
  const correct = defect.correctCausePartId === candidatePartId;
  if (correct) {
    session.polish.causeMap[defectId] = candidatePartId;
  }
  const allVerified = machine.defects.every(d => session.polish.causeMap[d.id] === d.correctCausePartId);
  session.polish.causesVerified = allVerified;
  return { ok: true, correct, allVerified };
}

export function applyPolishStroke(session, spotId, toolId, intensity = 1) {
  const spot = session.polish.spots.find(s => s.id === spotId);
  const tool = TOOL_MAP[toolId];
  if (!spot || !tool?.polish) return { ok: false, reason: 'invalid_target_or_tool' };

  const spec = tool.polish;
  const power = clamp(Number(intensity) || 1, 0.3, 2.0);
  const affinity = spot.tags.some(t => spec.bestTags.includes(t)) ? 1.2 : 0.72;

  let raDrop = 0;
  if (spot.currentRa > spec.minRa) {
    const headroom = spot.currentRa - spec.minRa;
    raDrop = Math.min(headroom, spec.raDropBase * affinity * power * (0.45 + 0.55 * Math.min(1, headroom / 1.2)));
  }

  const overkillMultiplier = spot.currentRa <= spec.minRa + 0.15 ? spec.overcutRiskFactor : 1.0;
  const wearDeltaUm = spec.wearPerStrokeUm * power * overkillMultiplier;

  spot.currentRa = roundTo(Math.max(0.03, spot.currentRa - raDrop), 3);
  spot.wearUm = roundTo(spot.wearUm + wearDeltaUm, 2);

  if (spot.wearUm > spot.maxWearUm) {
    spot.status = 'overcut';
    session.polish.reOrderCount += 1;
    const penaltySec = session.reorderPenaltySec || REORDER_TIME_PENALTY_SEC;
    const penalty = applyTimePenalty(session, penaltySec);
    return {
      ok: true,
      status: 'overcut',
      currentRa: spot.currentRa,
      wearUm: spot.wearUm,
      maxWearUm: spot.maxWearUm,
      reOrderCount: session.polish.reOrderCount,
      timePenaltySec: penaltySec,
      clock: penalty.clock,
      justMissed: penalty.justMissed
    };
  }

  if (spot.currentRa <= spot.targetRa) {
    spot.status = 'mirror_ok';
  } else {
    spot.status = 'polishing';
  }

  return {
    ok: true,
    status: spot.status,
    raDrop: roundTo(raDrop, 3),
    wearDeltaUm: roundTo(wearDeltaUm, 2),
    currentRa: spot.currentRa,
    targetRa: spot.targetRa,
    wearUm: spot.wearUm,
    maxWearUm: spot.maxWearUm
  };
}

export function resetOvercutSpot(session, spotId) {
  const spot = session.polish.spots.find(s => s.id === spotId);
  if (!spot) return { ok: false };
  spot.currentRa = spot.initialRa;
  spot.wearUm = 0;
  spot.status = 'rough';
  return { ok: true, spot };
}

export function evaluatePolishing(session) {
  const spots = session.polish.spots;
  let totalScratchRatePct = 0;
  const spotReports = spots.map(s => {
    let ratePct = 0;
    if (s.status === 'overcut') {
      ratePct = 3.5;
    } else if (s.currentRa > s.targetRa) {
      const gap = s.currentRa - s.targetRa;
      ratePct = roundTo(0.45 + gap * 1.15, 3);
    }
    totalScratchRatePct += ratePct;
    return {
      id: s.id,
      name: s.name,
      currentRa: s.currentRa,
      targetRa: s.targetRa,
      wearUm: s.wearUm,
      maxWearUm: s.maxWearUm,
      passed: s.status === 'mirror_ok',
      defectRatePct: ratePct
    };
  });

  return {
    allPassed: spotReports.every(r => r.passed),
    completedCount: spotReports.filter(r => r.passed).length,
    totalSpots: spotReports.length,
    totalScratchRatePct: roundTo(totalScratchRatePct, 3),
    spotReports
  };
}

// ============================================================
// 工程6：画像検査（ギャップカメラ）ティーチング＆限度見本判定確認
// ============================================================
export function evaluateVision(session) {
  const v = session.vision;
  if (!v) {
    return {
      applicable: false,
      passed: true,
      lightStatus: 'ok',
      focusStatus: 'ok',
      opticsVerified: true,
      roiAligned: true,
      thresholdStatus: 'optimal',
      roiVerified: true,
      sampleVerified: true,
      statusLabel: '対象外',
      visionDefectRatePct: 0,
      defectLabel: null
    };
  }

  const lightStatus = v.lightLevel < v.lightMin
    ? 'dark'
    : v.lightLevel > v.lightMax
      ? 'overexposed'
      : 'ok';
  const focusStatus = v.focusLevel >= v.focusMin && v.focusLevel <= v.focusMax ? 'ok' : 'blur';
  const opticsVerified = lightStatus === 'ok' && focusStatus === 'ok';
  const roiAligned = Math.abs(v.roiOffset - v.targetRoi) <= v.roiTol;
  const thresholdStatus = v.threshold < v.thresholdMin
    ? 'loose'
    : v.threshold > v.thresholdMax
      ? 'strict'
      : 'optimal';
  const roiVerified = roiAligned && thresholdStatus === 'optimal';
  const passed = opticsVerified && roiVerified && v.sampleVerified;

  let visionDefectRatePct = 0;
  let defectLabel = null;
  let statusLabel = 'OK';

  if (!passed) {
    if (!opticsVerified || !roiAligned) {
      visionDefectRatePct = 1.1;
      defectLabel = '画像検査未調整（照明・ピント・ROIズレ）';
      statusLabel = '未調整';
    } else if (thresholdStatus === 'strict') {
      visionDefectRatePct = 1.35;
      defectLabel = '画像検査しきい値厳しすぎ（過検出・擬似不良）';
      statusLabel = '過検出注意';
    } else if (thresholdStatus === 'loose') {
      visionDefectRatePct = 1.5;
      defectLabel = '画像検査しきい値甘すぎ（不良見逃し流出）';
      statusLabel = '見逃し注意';
    } else if (!v.sampleVerified) {
      visionDefectRatePct = 0.35;
      defectLabel = '画像検査 限度見本テスト未実施';
      statusLabel = '見本未確認';
    }
  }

  return {
    applicable: true,
    passed,
    lightStatus,
    focusStatus,
    opticsVerified,
    roiAligned,
    thresholdStatus,
    roiVerified,
    sampleVerified: v.sampleVerified,
    statusLabel,
    visionDefectRatePct,
    defectLabel
  };
}

export function setVisionOptics(session, lightLevel = null, focusLevel = null) {
  const v = session.vision;
  if (!v) return { ok: false, reason: 'not_applicable' };
  if (lightLevel !== null) v.lightLevel = roundTo(clamp(Number(lightLevel), 0, 100), 0);
  if (focusLevel !== null) v.focusLevel = roundTo(clamp(Number(focusLevel), 0, 100), 0);
  // 設定変更時は見本テスト再確認を促す
  v.sampleVerified = false;
  v.lastSampleResult = null;
  return { ok: true, ...evaluateVision(session) };
}

export function setVisionRoiThreshold(session, roiOffset = null, threshold = null) {
  const v = session.vision;
  if (!v) return { ok: false, reason: 'not_applicable' };
  if (roiOffset !== null) v.roiOffset = roundTo(clamp(Number(roiOffset), 0, 100), 0);
  if (threshold !== null) v.threshold = roundTo(clamp(Number(threshold), 0, 100), 0);
  v.sampleVerified = false;
  v.lastSampleResult = null;
  return { ok: true, ...evaluateVision(session) };
}

export function runVisionSampleTest(session) {
  const v = session.vision;
  if (!v) return { ok: false, reason: 'not_applicable' };
  const ev = evaluateVision(session);
  v.sampleTested = true;

  let res;
  if (!ev.opticsVerified) {
    const reason = ev.lightStatus === 'dark'
      ? 'too_dark'
      : ev.lightStatus === 'overexposed'
        ? 'overexposed'
        : 'blur';
    res = { passed: false, okPassed: false, ngRejected: false, reason };
  } else if (!ev.roiAligned) {
    res = { passed: false, okPassed: true, ngRejected: false, reason: 'roi_off' };
  } else if (ev.thresholdStatus === 'loose') {
    // 甘すぎ：良品はOKだが不良見本も見逃してOK（流出）にしてしまう
    res = { passed: false, okPassed: true, ngRejected: false, reason: 'threshold_loose' };
  } else if (ev.thresholdStatus === 'strict') {
    // 厳しすぎ：不良は弾くが良品見本までNG（過検出）で弾いてしまう
    res = { passed: false, okPassed: false, ngRejected: true, reason: 'threshold_strict' };
  } else {
    res = { passed: true, okPassed: true, ngRejected: true, reason: 'pass' };
  }

  v.sampleVerified = res.passed;
  v.lastSampleResult = res;
  return { ok: true, ...res, summary: evaluateVision(session) };
}

// ============================================================
// 工程7：10,000個エンボス梱包シミュレーション＆号機別合格判定
// ============================================================
export function evaluateEmbossPass(defectCount, totalCount = EMBOSS_TARGET_COUNT, maxPassRatePct = MAX_PASS_DEFECT_RATE_PCT) {
  const count = Math.max(0, Math.round(Number(defectCount) || 0));
  const total = Math.max(1, Math.round(Number(totalCount) || EMBOSS_TARGET_COUNT));
  const limitPct = Math.max(0.01, Number(maxPassRatePct) || MAX_PASS_DEFECT_RATE_PCT);
  const ratePct = roundTo((count / total) * 100, 2);
  const maxAllowed = Math.floor(total * (limitPct / 100) + 1e-9);
  return {
    total,
    defectCount: count,
    defectRatePct: ratePct,
    maxPassDefectRatePct: roundTo(limitPct, 2),
    maxAllowedDefects: maxAllowed,
    passed: count <= maxAllowed
  };
}

export function computeRank(defectRatePct, elapsedSec, reOrderCount = 0, onTimeBonus = false, maxPassRatePct = MAX_PASS_DEFECT_RATE_PCT) {
  if (defectRatePct > maxPassRatePct + 1e-9) return 'NG';
  const ratio = defectRatePct / Math.max(0.1, maxPassRatePct);
  if (ratio <= 0.35 && reOrderCount === 0 && (onTimeBonus || elapsedSec <= 300)) return 'S';
  if (ratio <= 0.55 && reOrderCount <= 1) return 'A';
  if (ratio <= 0.80) return 'B';
  return 'C';
}

export function calculateDefectProfile(session) {
  const deg = evaluateDegrease(session);
  const asm = evaluateAssembly(session);
  const hg = evaluateHeightGap(session);
  const pol = evaluatePolishing(session);
  const vis = evaluateVision(session);

  const items = [];
  if (deg.oilDefectRatePct > 0) {
    items.push({
      id: 'oil',
      stepId: 'degrease',
      label: '防錆油・アイソゾール残留（脱脂不良）',
      ratePct: deg.oilDefectRatePct
    });
  }
  if (asm.assemblyDefectRatePct > 0) {
    items.push({
      id: 'assembly',
      stepId: 'assembly',
      label: 'ボルト締結トルク不良（搬送微振動）',
      ratePct: asm.assemblyDefectRatePct
    });
  }
  if (hg.applicable && hg.heightDefectRatePct > 0) {
    items.push({
      id: 'height',
      stepId: 'height_gap',
      label: `ピック基準高さ公差外れ（±${hg.toleranceMm.toFixed(3)}mm超過）`,
      ratePct: hg.heightDefectRatePct
    });
  }
  if (hg.applicable && hg.gapDefectRatePct > 0) {
    items.push({
      id: 'gap',
      stepId: 'height_gap',
      label: 'シック隙間確認不足（クリアランスズレ）',
      ratePct: hg.gapDefectRatePct
    });
  }
  for (const r of pol.spotReports) {
    if (r.defectRatePct > 0) {
      items.push({
        id: `polish_${r.id}`,
        stepId: 'polish',
        spotId: r.id,
        label: `${r.name} 研磨不足（Ra ${r.currentRa.toFixed(2)}μm）`,
        ratePct: r.defectRatePct
      });
    }
  }
  if (vis.applicable && vis.visionDefectRatePct > 0) {
    items.push({
      id: 'vision',
      stepId: 'vision',
      label: vis.defectLabel,
      ratePct: vis.visionDefectRatePct
    });
  }

  const baseProcessRatePct = 0.12;
  const totalRatePct = roundTo(
    baseProcessRatePct + items.reduce((s, item) => s + item.ratePct, 0),
    3
  );

  return {
    baseProcessRatePct,
    totalRatePct,
    items
  };
}

export function simulateEmbossRun(session, totalCount = EMBOSS_TARGET_COUNT, seed = session.seed) {
  const machine = MACHINE_MAP[session.machineId];
  const profile = calculateDefectProfile(session);
  const clock = evaluateShiftClock(session);
  const rng = mulberry32((seed ^ (session.polish.reOrderCount * 9973) ^ Math.round(profile.totalRatePct * 1000)) >>> 0);

  const breakdown = [];
  let defectCount = 0;

  const baseFactor = 0.72 + rng() * 0.56;
  const baseCount = Math.max(0, Math.round((totalCount * (profile.baseProcessRatePct / 100)) * baseFactor));
  defectCount += baseCount;
  breakdown.push({
    id: 'process_noise',
    stepId: null,
    label: '通常量産ばらつき（微細異物・成形公差）',
    count: baseCount,
    ratePct: roundTo((baseCount / totalCount) * 100, 2)
  });

  for (const item of profile.items) {
    const jitter = 0.92 + rng() * 0.16;
    const count = Math.max(1, Math.round((totalCount * (item.ratePct / 100)) * jitter));
    defectCount += count;
    breakdown.push({
      id: item.id,
      stepId: item.stepId,
      spotId: item.spotId || null,
      label: item.label,
      count,
      ratePct: roundTo((count / totalCount) * 100, 2)
    });
  }

  const maxPassRatePct = session.maxPassDefectRatePct || MAX_PASS_DEFECT_RATE_PCT;
  const verdict = evaluateEmbossPass(defectCount, totalCount, maxPassRatePct);
  const onTimeBonus = verdict.passed && clock.enabled && clock.status === 'regular';
  const rank = computeRank(verdict.defectRatePct, session.elapsedSec, session.polish.reOrderCount, onTimeBonus, maxPassRatePct);
  const returnStepIds = [...new Set(breakdown.filter(b => b.stepId && b.count > 0).map(b => b.stepId))];
  const isFinalTrial = Boolean(machine?.isFinalTrial);
  const graduated = isFinalTrial && verdict.passed;
  const masterTitle = graduated && onTimeBonus && verdict.defectRatePct <= 0.50
    ? '特級職人'
    : graduated
      ? '一人前エンジニア'
      : null;

  const result = {
    ...verdict,
    goodCount: totalCount - verdict.defectCount,
    rank,
    onTimeBonus,
    isFinalTrial,
    graduated,
    masterTitle,
    overtimeMinutes: clock.overtimeMinutes,
    shiftClockText: clock.clockText,
    shiftStatus: clock.status,
    reOrderCount: session.polish.reOrderCount,
    timePenaltySec: session.timePenaltySec,
    elapsedSec: Math.round(session.elapsedSec),
    breakdown,
    returnStepIds
  };
  session.lastEmbossResult = result;
  return result;
}
