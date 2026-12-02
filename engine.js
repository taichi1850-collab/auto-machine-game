// 純粋ゲームロジック（DOM非依存・単体テスト可能 / v0.2.0）
import {
  EMBOSS_TARGET_COUNT,
  HEIGHT_TOLERANCE_MM,
  MAX_PASS_DEFECT_COUNT,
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

export function createSession(machineId, seed = 20261202, { timerEnabled = true } = {}) {
  const machine = MACHINE_MAP[machineId];
  if (!machine || !machine.unlocked) {
    throw new Error(`Unknown or locked machine: ${machineId}`);
  }

  const degrease = {
    selectedTool: 'isosol', // 'isosol' | 'cloth'
    activePartIndex: 0,
    parts: machine.degreaseParts.map(p => ({
      id: p.id,
      name: p.name,
      material: p.material,
      requiredStrokes: p.requiredStrokes,
      sprayed: 0,     // 0..100 アイソゾール噴射量
      cleanliness: 0  // 0..100 ウエス拭き上げ完了率
    }))
  };

  const assembly = {
    activeUnitId: null,
    selectedUnitId: null,
    wrongAttempts: 0,
    units: machine.assemblyUnits.map(u => ({
      id: u.id,
      name: u.name,
      shortName: u.shortName,
      posIndex: u.posIndex,
      posLabel: u.posLabel,
      boltSpec: u.boltSpec,
      torqueSpec: u.torqueSpec,
      slotX: u.slotX,
      slotY: u.slotY,
      placed: false,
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
        targetGapMm: machine.heightGap.targetGapMm,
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

  return {
    machineId: machine.id,
    seed: seed >>> 0,
    steps: [...machine.steps],
    stepIndex: 0,
    timerEnabled: Boolean(timerEnabled),
    timeLimitSec: machine.timeLimitSec || 300,
    regularSec: machine.regularSec || 180,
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

export function applyTimePenalty(session, penaltySec = REORDER_TIME_PENALTY_SEC) {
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
// 工程1：パーツ入荷＆脱脂（2段階：アイソゾール噴射 → ウエス拭き上げ）
// ============================================================
export function sprayIsosol(session, partIndex, amount = 40) {
  const part = session.degrease.parts[partIndex];
  if (!part) return { ok: false, reason: 'invalid_part' };
  const before = part.sprayed;
  part.sprayed = roundTo(clamp(part.sprayed + clamp(Number(amount) || 35, 10, 100), 0, 100), 1);
  if (part.sprayed >= 95) part.sprayed = 100;
  return {
    ok: true,
    sprayed: part.sprayed,
    justSoaked: before < 100 && part.sprayed >= 100
  };
}

export function applyDegreaseStroke(session, partIndex, strokePower = 1, toolId = session.degrease.selectedTool) {
  const part = session.degrease.parts[partIndex];
  if (!part) return { ok: false, reason: 'invalid_part' };

  if (toolId === 'isosol') {
    const res = sprayIsosol(session, partIndex, 34 * clamp(strokePower, 0.4, 2.0));
    return {
      ok: true,
      action: 'spray',
      sprayed: res.sprayed,
      justSoaked: res.justSoaked,
      cleanliness: part.cleanliness,
      partDone: part.cleanliness >= 100,
      summary: evaluateDegrease(session)
    };
  }

  if (toolId === 'cloth') {
    if (part.sprayed < 60) {
      // 未噴射の乾拭きでは油膜がほぼ落ちず、最大22%頭打ち
      const tiny = Math.min(3.5, (100 / part.requiredStrokes) * 0.2 * clamp(strokePower, 0.3, 2.0));
      part.cleanliness = roundTo(Math.min(22, part.cleanliness + tiny), 1);
      return {
        ok: false,
        reason: 'needs_spray',
        needsSpray: true,
        sprayed: part.sprayed,
        cleanliness: part.cleanliness,
        summary: evaluateDegrease(session)
      };
    }
    const gain = (100 / part.requiredStrokes) * 1.15 * clamp(strokePower, 0.3, 2.2);
    part.cleanliness = roundTo(clamp(part.cleanliness + gain, 0, 100), 1);
    if (part.cleanliness >= 99) part.cleanliness = 100;
    return {
      ok: true,
      action: 'wipe',
      sprayed: part.sprayed,
      cleanliness: part.cleanliness,
      partDone: part.cleanliness >= 100,
      summary: evaluateDegrease(session)
    };
  }

  return { ok: false, reason: 'wrong_tool', cleanliness: part.cleanliness };
}

export function evaluateDegrease(session) {
  const parts = session.degrease.parts;
  const avg = parts.reduce((sum, p) => sum + p.cleanliness, 0) / Math.max(1, parts.length);
  const rate = roundTo(avg, 1);
  const residualPct = Math.max(0, 100 - rate);
  const oilDefectRatePct = residualPct <= 2 ? 0 : roundTo(residualPct * 0.035, 3);
  return {
    rate,
    allClean: parts.every(p => p.cleanliness >= 98),
    oilDefectRatePct
  };
}

// ============================================================
// 工程2：設計図＆自動機組み立て（業界標準7ユニット＋順序検証＋トルク締結）
// ============================================================
export function nextExpectedUnit(session) {
  return session.assembly.units.find(u => !u.placed) || null;
}

export function placeAssemblyUnit(session, unitId, targetPosIndex = null) {
  const unit = session.assembly.units.find(u => u.id === unitId);
  if (!unit) return { ok: false, reason: 'unknown_unit' };
  if (unit.placed) return { ok: true, alreadyPlaced: true, unit };

  const expected = nextExpectedUnit(session);
  // 設計図の取付順（POS-1→POS-2→…）および指定スロット一致チェック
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
  session.assembly.activeUnitId = unit.id;
  return { ok: true, unit };
}

export function evaluateTorque(torqueValue) {
  const t = clamp(Number(torqueValue) || 0, 0, 100);
  if (t >= TORQUE_OPTIMAL_MIN && t <= TORQUE_OPTIMAL_MAX) return 'optimal';
  return t < TORQUE_OPTIMAL_MIN ? 'under' : 'over';
}

export function tightenUnitBolt(session, unitId, torqueValue) {
  const unit = session.assembly.units.find(u => u.id === unitId);
  if (!unit) return { ok: false, reason: 'unknown_unit' };
  if (!unit.placed) return { ok: false, reason: 'not_placed' };
  const status = evaluateTorque(torqueValue);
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
  const allBolted = units.every(u => u.bolted);
  const badTorqueCount = units.filter(u => u.bolted && u.torqueStatus !== 'optimal').length;
  const unboltedCount = units.filter(u => !u.bolted).length;
  const assemblyDefectRatePct = roundTo(badTorqueCount * 0.42 + unboltedCount * 1.2, 3);
  return {
    allPlaced,
    allBolted,
    allOptimal: allBolted && badTorqueCount === 0,
    placedCount: units.filter(u => u.placed).length,
    boltedCount: units.filter(u => u.bolted).length,
    totalUnits: units.length,
    badTorqueCount,
    assemblyDefectRatePct
  };
}

// ============================================================
// 工程3：精密高さ＆隙間出し（ブロックゲージ・ピック・シック）
// ============================================================
export function evaluateBlockStack(selectedBlocks, targetHeightMm) {
  const sumMicrons = selectedBlocks.reduce((acc, mm) => acc + Math.round(Number(mm) * 1000), 0);
  const targetMicrons = Math.round(Number(targetHeightMm) * 1000);
  const sumMm = sumMicrons / 1000;
  const diffMm = (sumMicrons - targetMicrons) / 1000;
  return {
    sumMm: roundTo(sumMm, 3),
    diffMm: roundTo(diffMm, 3),
    matched: sumMicrons === targetMicrons
  };
}

export function setBlockGaugeStack(session, selectedBlocks) {
  const hg = session.heightGap;
  if (!hg) return { ok: false, reason: 'not_applicable' };
  hg.selectedBlocks = selectedBlocks.map(Number);
  const check = evaluateBlockStack(hg.selectedBlocks, hg.targetHeightMm);
  hg.blockVerified = check.matched;
  return { ok: true, ...check };
}

export function computeHeightError(currentHeightMm, targetHeightMm) {
  const diffMicrons = Math.round(Number(currentHeightMm) * 1000) - Math.round(Number(targetHeightMm) * 1000);
  const errorMm = diffMicrons / 1000;
  const tolMicrons = Math.round(HEIGHT_TOLERANCE_MM * 1000);
  return {
    errorMm: roundTo(errorMm, 3),
    absErrorMm: roundTo(Math.abs(errorMm), 3),
    withinTolerance: Math.abs(diffMicrons) <= tolMicrons
  };
}

export function setPickHeight(session, newHeightMm) {
  const hg = session.heightGap;
  if (!hg) return { ok: false, reason: 'not_applicable' };
  hg.currentHeightMm = roundTo(clamp(Number(newHeightMm), hg.minHeightMm, hg.maxHeightMm), 3);
  const res = computeHeightError(hg.currentHeightMm, hg.targetHeightMm);
  hg.pickVerified = hg.blockVerified && res.withinTolerance;
  return { ok: true, currentHeightMm: hg.currentHeightMm, ...res };
}

export function adjustPickHeight(session, deltaMm) {
  const hg = session.heightGap;
  if (!hg) return { ok: false, reason: 'not_applicable' };
  return setPickHeight(session, hg.currentHeightMm + Number(deltaMm));
}

export function evaluateThicknessGauge(bladeMm, targetGapMm) {
  const bMicrons = Math.round(Number(bladeMm) * 1000);
  const tMicrons = Math.round(Number(targetGapMm) * 1000);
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
  const h = computeHeightError(hg.currentHeightMm, hg.targetHeightMm);
  const excessMm = Math.max(0, h.absErrorMm - HEIGHT_TOLERANCE_MM);
  const heightDefectRatePct = h.withinTolerance ? 0 : roundTo(0.45 + excessMm * 28, 3);
  const gapDefectRatePct = hg.gapVerified ? 0 : 0.65;
  return {
    applicable: true,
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
// 工程5：原因調査＆精密研磨（表面粗さ＆削りすぎ公差オーバー＋納期-20秒）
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
    const penalty = applyTimePenalty(session, REORDER_TIME_PENALTY_SEC);
    return {
      ok: true,
      status: 'overcut',
      currentRa: spot.currentRa,
      wearUm: spot.wearUm,
      maxWearUm: spot.maxWearUm,
      reOrderCount: session.polish.reOrderCount,
      timePenaltySec: REORDER_TIME_PENALTY_SEC,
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
// 工程6：10,000個エンボス梱包シミュレーション＆1.00%以下合格判定
// ============================================================
export function evaluateEmbossPass(defectCount, totalCount = EMBOSS_TARGET_COUNT) {
  const count = Math.max(0, Math.round(Number(defectCount) || 0));
  const total = Math.max(1, Math.round(Number(totalCount) || EMBOSS_TARGET_COUNT));
  const ratePct = roundTo((count / total) * 100, 2);
  const maxAllowed = total === EMBOSS_TARGET_COUNT
    ? MAX_PASS_DEFECT_COUNT
    : Math.floor(total * 0.01);
  return {
    total,
    defectCount: count,
    defectRatePct: ratePct,
    maxAllowedDefects: maxAllowed,
    passed: count <= maxAllowed
  };
}

export function computeRank(defectRatePct, elapsedSec, reOrderCount = 0, onTimeBonus = false) {
  if (defectRatePct > 1.0) return 'NG';
  if (defectRatePct <= 0.25 && reOrderCount === 0 && (onTimeBonus || elapsedSec <= 300)) return 'S';
  if (defectRatePct <= 0.50 && reOrderCount <= 1) return 'A';
  if (defectRatePct <= 0.80) return 'B';
  return 'C';
}

export function calculateDefectProfile(session) {
  const deg = evaluateDegrease(session);
  const asm = evaluateAssembly(session);
  const hg = evaluateHeightGap(session);
  const pol = evaluatePolishing(session);

  const items = [];
  if (deg.oilDefectRatePct > 0) {
    items.push({
      id: 'oil',
      stepId: 'degrease',
      label: '防錆油の拭き残し（油シミ不良）',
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
      label: 'ピック基準高さ公差外れ（±0.010mm超過）',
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

  const verdict = evaluateEmbossPass(defectCount, totalCount);
  const onTimeBonus = verdict.passed && clock.enabled && clock.status === 'regular';
  const rank = computeRank(verdict.defectRatePct, session.elapsedSec, session.polish.reOrderCount, onTimeBonus);
  const returnStepIds = [...new Set(breakdown.filter(b => b.stepId && b.count > 0).map(b => b.stepId))];

  const result = {
    ...verdict,
    goodCount: totalCount - verdict.defectCount,
    rank,
    onTimeBonus,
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
