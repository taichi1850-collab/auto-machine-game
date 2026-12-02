// 純粋ゲームロジック（DOM非依存・単体テスト可能）
import {
  EMBOSS_TARGET_COUNT,
  HEIGHT_TOLERANCE_MM,
  MAX_PASS_DEFECT_COUNT,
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

export function createSession(machineId, seed = 20261202) {
  const machine = MACHINE_MAP[machineId];
  if (!machine || !machine.unlocked) {
    throw new Error(`Unknown or locked machine: ${machineId}`);
  }

  const degrease = {
    selectedTool: 'isosol',
    activePartIndex: 0,
    parts: machine.degreaseParts.map(p => ({
      id: p.id,
      name: p.name,
      material: p.material,
      requiredStrokes: p.requiredStrokes,
      cleanliness: 0 // 0..100
    }))
  };

  const assembly = {
    activeUnitId: machine.assemblyUnits[0]?.id || null,
    units: machine.assemblyUnits.map(u => ({
      id: u.id,
      name: u.name,
      label: u.label,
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
// 工程1：パーツ入荷＆脱脂
// ============================================================
export function applyDegreaseStroke(session, partIndex, strokePower = 1, toolId = session.degrease.selectedTool) {
  const part = session.degrease.parts[partIndex];
  if (!part) return { ok: false, reason: 'invalid_part' };
  if (toolId !== 'isosol') {
    return { ok: false, reason: 'wrong_tool', cleanliness: part.cleanliness };
  }
  const gain = (100 / part.requiredStrokes) * clamp(strokePower, 0.25, 2.5);
  part.cleanliness = roundTo(clamp(part.cleanliness + gain, 0, 100), 1);
  if (part.cleanliness >= 99.5) part.cleanliness = 100;
  return {
    ok: true,
    cleanliness: part.cleanliness,
    partDone: part.cleanliness >= 100,
    summary: evaluateDegrease(session)
  };
}

export function evaluateDegrease(session) {
  const parts = session.degrease.parts;
  const avg = parts.reduce((sum, p) => sum + p.cleanliness, 0) / Math.max(1, parts.length);
  const rate = roundTo(avg, 1);
  const residualPct = Math.max(0, 100 - rate);
  // 脱脂95%以上で油シミ不良0、未脱脂があるほど油シミ不良率が上昇
  const oilDefectRatePct = residualPct <= 2 ? 0 : roundTo(residualPct * 0.035, 3);
  return {
    rate,
    allClean: parts.every(p => p.cleanliness >= 98),
    oilDefectRatePct
  };
}

// ============================================================
// 工程2：自動機組み立て（ユニット配置＋トルク締結）
// ============================================================
export function placeAssemblyUnit(session, unitId) {
  const unit = session.assembly.units.find(u => u.id === unitId);
  if (!unit) return { ok: false, reason: 'unknown_unit' };
  unit.placed = true;
  session.assembly.activeUnitId = unitId;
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
// 工程5：原因調査＆精密研磨（表面粗さ＆削りすぎ公差オーバー）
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

  // 現在の粗さがその工具の到達下限に近づくほど面粗さ改善は鈍り、粗い工具は寸法削りすぎリスクが増す
  let raDrop = 0;
  if (spot.currentRa > spec.minRa) {
    const headroom = spot.currentRa - spec.minRa;
    raDrop = Math.min(headroom, spec.raDropBase * affinity * power * (0.45 + 0.55 * Math.min(1, headroom / 1.2)));
  }

  // 粗い工具で既に滑らかな面を擦り続けると、削り量（wearUm）が大きく跳ね上がる
  const overkillMultiplier = spot.currentRa <= spec.minRa + 0.15 ? spec.overcutRiskFactor : 1.0;
  const wearDeltaUm = spec.wearPerStrokeUm * power * overkillMultiplier;

  spot.currentRa = roundTo(Math.max(0.03, spot.currentRa - raDrop), 3);
  spot.wearUm = roundTo(spot.wearUm + wearDeltaUm, 2);

  if (spot.wearUm > spot.maxWearUm) {
    spot.status = 'overcut';
    session.polish.reOrderCount += 1;
    return {
      ok: true,
      status: 'overcut',
      currentRa: spot.currentRa,
      wearUm: spot.wearUm,
      maxWearUm: spot.maxWearUm,
      reOrderCount: session.polish.reOrderCount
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
  // 10,000個時は 100個以下（1.00%以下）が合格、101個以上（1.01%以上）が不合格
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

export function computeRank(defectRatePct, elapsedSec, reOrderCount = 0) {
  if (defectRatePct > 1.0) return 'NG';
  if (defectRatePct <= 0.2 && reOrderCount === 0 && elapsedSec <= 300) return 'S';
  if (defectRatePct <= 0.45 && reOrderCount <= 1) return 'A';
  if (defectRatePct <= 0.8) return 'B';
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
      label: 'ピック基準高さ公差外れ（±0.01mm超過）',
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

  // 全て適正仕上げでも量産1万個における極微細な工程ばらつき（0.08%〜0.18%）を計上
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
  const rng = mulberry32((seed ^ (session.polish.reOrderCount * 9973) ^ Math.round(profile.totalRatePct * 1000)) >>> 0);

  const breakdown = [];
  let defectCount = 0;

  // 基礎工程ばらつき（8〜18個 / 10,000個）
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
  const rank = computeRank(verdict.defectRatePct, session.elapsedSec, session.polish.reOrderCount);
  const returnStepIds = [...new Set(breakdown.filter(b => b.stepId && b.count > 0).map(b => b.stepId))];

  const result = {
    ...verdict,
    goodCount: totalCount - verdict.defectCount,
    rank,
    reOrderCount: session.polish.reOrderCount,
    elapsedSec: session.elapsedSec,
    breakdown,
    returnStepIds
  };
  session.lastEmbossResult = result;
  return result;
}
