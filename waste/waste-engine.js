// ゲーム②「メッキ廃液回収シミュレーター」純粋ロジック＆箱庭物理エンジン（DOM非依存）
import {
  ADACHI_POS,
  PARKING_BAY,
  PROXIMITY_RADIUS,
  SUCTION_CONFIG,
  TRUCK_START,
  WASTE_PHASES,
  WORLD_BOUNDS,
  WORLD_OBSTACLES
} from './waste-config.js';
import {
  DEPARTURE_CHECKS,
  TANK_MAP,
  WASTE_COMPANY,
  WASTE_TANKS,
  WITNESS_CHECKS
} from './waste-data.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function roundTo(v, digits = 2) {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

function circleHitsRect(x, z, r, rect) {
  const cx = clamp(x, rect.minX, rect.maxX);
  const cz = clamp(z, rect.minZ, rect.maxZ);
  return Math.hypot(x - cx, z - cz) < r;
}

function collidesWorld(x, z, radius) {
  if (
    x - radius < WORLD_BOUNDS.minX ||
    x + radius > WORLD_BOUNDS.maxX ||
    z - radius < WORLD_BOUNDS.minZ ||
    z + radius > WORLD_BOUNDS.maxZ
  ) {
    return true;
  }
  for (const obs of WORLD_OBSTACLES) {
    if (circleHitsRect(x, z, radius, obs)) return true;
  }
  return false;
}

export function getTruckRearPos(truck) {
  // heading=0 は東(+X)向きなので、後部ホース接続口は -cos(h), -sin(h) 方向 2.55m
  return {
    x: roundTo(truck.x - Math.cos(truck.heading) * 2.55, 2),
    z: roundTo(truck.z - Math.sin(truck.heading) * 2.55, 2)
  };
}

export function getTruckDoorPos(truck) {
  const sideAngle = truck.heading + Math.PI / 2;
  const candidates = [
    { x: truck.x + Math.cos(sideAngle) * 2.1, z: truck.z + Math.sin(sideAngle) * 2.1 },
    { x: truck.x - Math.cos(sideAngle) * 2.1, z: truck.z - Math.sin(sideAngle) * 2.1 },
    { x: truck.x, z: truck.z + 2.4 }
  ];
  for (const c of candidates) {
    if (!collidesWorld(c.x, c.z, 0.55)) {
      return { x: roundTo(c.x, 2), z: roundTo(c.z, 2) };
    }
  }
  return { x: clamp(truck.x, WORLD_BOUNDS.minX + 1, WORLD_BOUNDS.maxX - 1), z: clamp(truck.z + 2.2, WORLD_BOUNDS.minZ + 1, WORLD_BOUNDS.maxZ - 1) };
}

export function getTankFrontPos(tank) {
  return { x: tank.x, z: tank.z + 1.45 };
}

export function createWasteSession(seed = 2026) {
  const targetTank = WASTE_TANKS.find(t => t.isTarget) || WASTE_TANKS[0];
  return {
    seed: seed >>> 0,
    phaseIndex: 0, // 0:garage, 1:drive, 2:witness, 3:connect, 4:suction, 5:cleanup
    elapsedSec: 0,
    controlMode: 'truck', // 'truck' | 'foot'
    garage: {
      checked: Object.fromEntries(DEPARTURE_CHECKS.map(c => [c.id, false])),
      departed: false
    },
    truck: {
      x: TRUCK_START.x,
      z: TRUCK_START.z,
      heading: TRUCK_START.heading,
      speed: 0,
      steerAngle: 0,
      reversing: false,
      parkedInBay: false,
      backedIn: false
    },
    player: {
      x: TRUCK_START.x,
      z: TRUCK_START.z + 2.0,
      heading: -Math.PI / 2,
      walkCycle: 0,
      moving: false
    },
    witness: {
      talkedToAdachi: false,
      askedWhichTank: false,
      checks: Object.fromEntries(WITNESS_CHECKS.map(c => [c.id, false])),
      conesPlaced: false,
      completed: false
    },
    hose: {
      targetTankId: targetTank.id,
      matPlaced: false,
      carrying: false,
      connectedTankId: null,
      camlockLeft: false,
      camlockRight: false,
      fullyConnected: false
    },
    suction: {
      pumpRunning: false,
      valvePct: 45,
      collectedL: 0,
      targetVolumeL: SUCTION_CONFIG.targetVolumeL,
      flowLps: 0,
      vacuumKpa: 0,
      foamLevel: 10,
      foamSurge: false,
      clogged: false,
      clogClearProgress: 0,
      clogCount: 0,
      clogTriggersDone: [],
      foamTriggersDone: [],
      completed: false
    },
    cleanup: {
      airPurged: false,
      camlockCapped: false,
      hoseStowed: false,
      returnedToPlant: false
    },
    incidents: {
      mixMistakes: 0,
      overflowCount: 0,
      noMatAttempts: 0,
      spillDrops: 0
    },
    lastResult: null
  };
}

export function currentPhaseId(session) {
  return WASTE_PHASES[session.phaseIndex]?.id || 'garage';
}

// ============================================================
// Phase 1：出庫前点検（保護具・吸着マット・カラーコーン・120mm黒ホース）
// ============================================================
export function toggleDepartureCheck(session, itemId) {
  if (!(itemId in session.garage.checked)) return { ok: false, reason: 'unknown_item' };
  session.garage.checked[itemId] = !session.garage.checked[itemId];
  return {
    ok: true,
    checked: session.garage.checked[itemId],
    allChecked: isGarageReady(session)
  };
}

export function isGarageReady(session) {
  return DEPARTURE_CHECKS.every(c => session.garage.checked[c.id]);
}

export function departGarage(session) {
  if (!isGarageReady(session)) {
    return { ok: false, reason: 'incomplete_checks' };
  }
  session.garage.departed = true;
  session.phaseIndex = 1;
  session.controlMode = 'truck';
  return { ok: true };
}

// ============================================================
// Phase 2：ミニ箱庭3D 大型バキュームカー自力運転＆指定区画駐車
// ============================================================
export function isTruckParkedInBay(session) {
  const { x, z, speed } = session.truck;
  const inX = Math.abs(x - PARKING_BAY.cx) <= PARKING_BAY.halfW;
  const inZ = Math.abs(z - PARKING_BAY.cz) <= PARKING_BAY.halfL;
  const slow = Math.abs(speed) <= 1.3;
  const backedIn = Math.sin(session.truck.heading) > 0.35;
  return { inBay: inX && inZ, slow, parked: inX && inZ && slow, backedIn };
}

export function getDriveDialogueTransition(wasParked, isParked) {
  if (!wasParked && isParked) return 'drive_parked';
  if (wasParked && !isParked) return 'drive_left_bay';
  return null;
}

export function stepTruckDriving(session, input, dtSec = 0.016) {
  if (session.controlMode !== 'truck') return { ok: false, reason: 'not_in_truck' };
  const dt = clamp(Number(dtSec) || 0.016, 0.002, 0.08);
  session.elapsedSec += dt;

  const throttle = clamp(Number(input?.throttle) || 0, -1, 1);
  const steer = clamp(Number(input?.steer) || 0, -1, 1);
  const brake = Boolean(input?.brake);

  const t = session.truck;
  const accel = throttle > 0 ? 7.6 : throttle < 0 ? 5.8 : 0;
  if (brake) {
    t.speed *= Math.max(0, 1 - dt * 8.0);
    if (Math.abs(t.speed) < 0.08) t.speed = 0;
  } else if (throttle !== 0) {
    t.speed = clamp(t.speed + throttle * accel * dt, -4.6, 7.8);
  } else {
    t.speed *= Math.max(0, 1 - dt * 3.6);
    if (Math.abs(t.speed) < 0.05) t.speed = 0;
  }

  t.steerAngle = steer * 0.58;
  const turnSign = t.speed < -0.05 ? -1 : 1;
  const speedFactor = Math.min(1, Math.abs(t.speed) / 1.8);
  if (steer !== 0 && Math.abs(t.speed) > 0.05) {
    t.heading += steer * 2.25 * speedFactor * turnSign * dt;
  }
  t.reversing = t.speed < -0.15;

  const dx = Math.cos(t.heading) * t.speed * dt;
  const dz = Math.sin(t.heading) * t.speed * dt;
  const radius = 1.65;

  const nx = t.x + dx;
  const nz = t.z + dz;
  if (!collidesWorld(nx, nz, radius)) {
    t.x = nx;
    t.z = nz;
  } else if (!collidesWorld(nx, t.z, radius)) {
    t.x = nx;
    t.speed *= 0.65;
  } else if (!collidesWorld(t.x, nz, radius)) {
    t.z = nz;
    t.speed *= 0.65;
  } else {
    t.speed = 0;
  }

  const bay = isTruckParkedInBay(session);
  t.parkedInBay = bay.parked;
  t.backedIn = bay.backedIn;
  return { ok: true, ...bay, speed: t.speed };
}

export function toggleBoardTruck(session) {
  if (session.controlMode === 'truck') {
    const bay = isTruckParkedInBay(session);
    if (!bay.inBay) {
      return { ok: false, reason: 'not_in_bay' };
    }
    session.truck.speed = 0;
    session.truck.reversing = false;
    session.truck.parkedInBay = true;
    session.truck.backedIn = bay.backedIn;
    const door = getTruckDoorPos(session.truck);
    session.player.x = door.x;
    session.player.z = door.z;
    session.player.heading = Math.atan2(ADACHI_POS.z - door.z, ADACHI_POS.x - door.x);
    session.controlMode = 'foot';
    if (session.phaseIndex === 1) session.phaseIndex = 2;
    return { ok: true, mode: 'foot', backedIn: bay.backedIn };
  }

  if (session.hose.carrying || session.hose.connectedTankId) {
    return { ok: false, reason: 'hose_busy' };
  }
  const dist = Math.hypot(session.player.x - session.truck.x, session.player.z - session.truck.z);
  if (dist > 4.4) {
    return { ok: false, reason: 'too_far_from_truck' };
  }
  session.controlMode = 'truck';
  return { ok: true, mode: 'truck' };
}

// ============================================================
// Phase 3〜4：降車自力徒歩移動（100kgホース運搬中は歩行速度低下）＆厳格近接判定
// ============================================================
export function getActionProximity(session) {
  const p = session.player;
  const adachiDist = roundTo(Math.hypot(p.x - ADACHI_POS.x, p.z - ADACHI_POS.z), 2);
  const rear = getTruckRearPos(session.truck);
  const truckRearDist = roundTo(Math.hypot(p.x - rear.x, p.z - rear.z), 2);

  const tankDistances = {};
  let nearestTankId = null;
  let nearestTankDist = Infinity;
  for (const tk of WASTE_TANKS) {
    const fp = getTankFrontPos(tk);
    const d = roundTo(Math.hypot(p.x - fp.x, p.z - fp.z), 2);
    tankDistances[tk.id] = d;
    if (d < nearestTankDist) {
      nearestTankDist = d;
      nearestTankId = tk.id;
    }
  }
  const targetTankDist = tankDistances[session.hose.targetTankId] ?? Infinity;

  return {
    adachiDist,
    nearAdachi: adachiDist <= PROXIMITY_RADIUS.adachi,
    truckRearDist,
    nearTruckRear: truckRearDist <= PROXIMITY_RADIUS.truckRear,
    targetTankDist,
    nearTargetTank: targetTankDist <= PROXIMITY_RADIUS.tank,
    tankDistances,
    nearestTankId,
    nearestTankDist,
    nearAnyTank: nearestTankDist <= PROXIMITY_RADIUS.tank
  };
}

export function stepPlayerWalk(session, input, dtSec = 0.016) {
  if (session.controlMode !== 'foot') return { ok: false, reason: 'not_on_foot' };
  const dt = clamp(Number(dtSec) || 0.016, 0.002, 0.08);
  session.elapsedSec += dt;

  let ix = Number(input?.x) || 0;
  let iz = Number(input?.z) || 0;
  const mag = Math.hypot(ix, iz);
  const p = session.player;
  if (mag < 0.05) {
    p.moving = false;
    return { ok: true, moving: false, proximity: getActionProximity(session) };
  }
  ix /= Math.max(1, mag);
  iz /= Math.max(1, mag);

  const speed = session.hose.carrying
    ? SUCTION_CONFIG.walkSpeedCarryingHose
    : SUCTION_CONFIG.walkSpeedNormal;

  const nx = p.x + ix * speed * dt;
  const nz = p.z + iz * speed * dt;
  const r = 0.48;

  if (!collidesWorld(nx, nz, r)) {
    p.x = nx;
    p.z = nz;
  } else if (!collidesWorld(nx, p.z, r)) {
    p.x = nx;
  } else if (!collidesWorld(p.x, nz, r)) {
    p.z = nz;
  }

  p.heading = Math.atan2(iz, ix);
  p.walkCycle += dt * (session.hose.carrying ? 6.0 : 10.5);
  p.moving = true;
  return { ok: true, moving: true, speed, proximity: getActionProximity(session) };
}

export function getNearbyInteractable(session) {
  const prox = getActionProximity(session);
  const candidates = [];
  if (prox.nearAdachi) candidates.push({ type: 'adachi', id: 'adachi', dist: prox.adachiDist, label: 'アダチ主任と話す' });
  if (prox.nearTruckRear) candidates.push({ type: 'truck_rear', id: 'truck_rear', dist: prox.truckRearDist, label: 'バキューム車後部ホース' });
  for (const tk of WASTE_TANKS) {
    const d = prox.tankDistances[tk.id];
    if (d <= PROXIMITY_RADIUS.tank) {
      candidates.push({ type: 'tank', id: tk.id, dist: d, label: `${tk.shortName} 接続口` });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);
  return candidates[0] || null;
}

// ============================================================
// Phase 3：アダチ主任との立会確認（2.4m以内まで自力徒歩で合流必須）
// ============================================================
export function talkToAdachi(session) {
  if (session.controlMode !== 'foot') return { ok: false, reason: 'must_exit_truck' };
  const prox = getActionProximity(session);
  if (!prox.nearAdachi) {
    return { ok: false, reason: 'too_far_from_adachi', dist: prox.adachiDist };
  }
  session.witness.talkedToAdachi = true;
  session.witness.askedWhichTank = true;
  session.player.heading = Math.atan2(ADACHI_POS.z - session.player.z, ADACHI_POS.x - session.player.x);
  return {
    ok: true,
    targetTank: TANK_MAP[session.hose.targetTankId]
  };
}

export function confirmWitnessCheck(session, checkId) {
  if (!session.witness.talkedToAdachi) return { ok: false, reason: 'talk_first' };
  if (!(checkId in session.witness.checks)) return { ok: false, reason: 'unknown_check' };
  session.witness.checks[checkId] = true;
  if (checkId === 'cones') session.witness.conesPlaced = true;

  const allDone = WITNESS_CHECKS.every(c => session.witness.checks[c.id]);
  session.witness.completed = allDone;
  if (allDone && session.phaseIndex < 3) {
    session.phaseIndex = 3;
  }
  return { ok: true, allDone };
}

// ============================================================
// Phase 4：自力徒歩で吸着マット敷設 → 車後部で100kgホース持つ → タンク前で接続＆カムロック固定
// ============================================================
export function placeAbsorbentMat(session) {
  if (!session.witness.completed) return { ok: false, reason: 'witness_incomplete' };
  const prox = getActionProximity(session);
  if (!prox.nearTargetTank) {
    return { ok: false, reason: 'too_far_from_target', dist: prox.targetTankDist };
  }
  session.hose.matPlaced = true;
  return { ok: true };
}

export function pickupHeavyHose(session) {
  if (!session.witness.completed) return { ok: false, reason: 'witness_incomplete' };
  if (session.hose.connectedTankId) return { ok: false, reason: 'already_connected' };
  const prox = getActionProximity(session);
  if (!prox.nearTruckRear) {
    return { ok: false, reason: 'too_far_from_truck', dist: prox.truckRearDist };
  }
  session.hose.carrying = true;
  return { ok: true, weightKg: SUCTION_CONFIG.hoseWeightKg, diameterMm: SUCTION_CONFIG.hoseDiameterMm };
}

export function attemptTankConnect(session, tankId) {
  const tank = TANK_MAP[tankId];
  if (!tank) return { ok: false, reason: 'unknown_tank' };
  if (!session.witness.completed) return { ok: false, reason: 'witness_incomplete' };
  if (!session.hose.carrying) return { ok: false, reason: 'need_hose' };

  const prox = getActionProximity(session);
  const tankDist = prox.tankDistances[tank.id] ?? Infinity;
  if (tankDist > PROXIMITY_RADIUS.tank) {
    return { ok: false, reason: 'too_far_from_tank', tank, dist: tankDist };
  }

  // 混触厳禁チェック（指定以外のタンクへは即ブロック＆減点）
  if (tank.id !== session.hose.targetTankId) {
    session.incidents.mixMistakes += 1;
    return {
      ok: false,
      reason: 'mixing_hazard',
      tank,
      mixMistakes: session.incidents.mixMistakes
    };
  }

  // 吸着マット未敷設なら警告しつつ敷設を促す
  if (!session.hose.matPlaced) {
    session.incidents.noMatAttempts += 1;
    return {
      ok: false,
      reason: 'need_mat',
      noMatAttempts: session.incidents.noMatAttempts
    };
  }

  session.hose.carrying = false;
  session.hose.connectedTankId = tank.id;
  session.player.heading = -Math.PI / 2;
  return { ok: true, tank };
}

export function lockCamlockLever(session, side) {
  if (!session.hose.connectedTankId) return { ok: false, reason: 'not_connected' };
  if (side === 'left') session.hose.camlockLeft = true;
  else if (side === 'right') session.hose.camlockRight = true;
  else return { ok: false, reason: 'invalid_side' };

  const both = session.hose.camlockLeft && session.hose.camlockRight;
  session.hose.fullyConnected = both;
  if (both && session.phaseIndex < 4) {
    session.phaseIndex = 4;
  }
  return { ok: true, bothLocked: both };
}

// ============================================================
// Phase 5：メッキ廃液吸引（スラッジ詰まり解消＆泡立ちオーバーフロー制御）
// ============================================================
export function setSuctionPump(session, running) {
  if (!session.hose.fullyConnected) return { ok: false, reason: 'hose_not_locked' };
  if (session.suction.completed) return { ok: false, reason: 'already_done' };
  session.suction.pumpRunning = Boolean(running);
  return { ok: true, pumpRunning: session.suction.pumpRunning };
}

export function setSuctionValve(session, valvePct) {
  session.suction.valvePct = Math.round(clamp(Number(valvePct) || 0, 0, 100));
  return { ok: true, valvePct: session.suction.valvePct };
}

export function clearSludgeClog(session, method = 'shake') {
  const s = session.suction;
  if (!s.clogged) return { ok: false, reason: 'not_clogged' };
  const gain = method === 'reverse_blow' ? 55 : 38;
  s.clogClearProgress = Math.min(100, s.clogClearProgress + gain);
  if (s.clogClearProgress >= 100) {
    s.clogged = false;
    s.clogClearProgress = 0;
    return { ok: true, cleared: true };
  }
  return { ok: true, cleared: false, progress: s.clogClearProgress };
}

export function stepSuction(session, dtSec = 0.05) {
  const s = session.suction;
  const dt = clamp(Number(dtSec) || 0.05, 0.005, 0.25);
  session.elapsedSec += dt;

  if (!s.pumpRunning || s.completed) {
    s.flowLps = 0;
    s.vacuumKpa = Math.max(0, s.vacuumKpa - 45 * dt);
    s.foamLevel = Math.max(8, s.foamLevel - 18 * dt);
    return { ok: true, event: null, pct: (s.collectedL / s.targetVolumeL) * 100 };
  }

  let event = null;
  const pct = (s.collectedL / s.targetVolumeL) * 100;

  // スラッジ詰まり発生トリガー（38%・76%）
  for (const trig of SUCTION_CONFIG.clogTriggersPct) {
    if (!s.clogTriggersDone.includes(trig) && pct >= trig) {
      s.clogTriggersDone.push(trig);
      s.clogged = true;
      s.clogClearProgress = 0;
      s.clogCount += 1;
      event = 'clog_started';
      break;
    }
  }

  // 泡立ち＆満タン警戒トリガー（58%・88%）
  for (const trig of SUCTION_CONFIG.foamTriggersPct) {
    if (!s.foamTriggersDone.includes(trig) && pct >= trig) {
      s.foamTriggersDone.push(trig);
      s.foamSurge = true;
      s.foamLevel = Math.max(s.foamLevel, 58);
      if (!event) event = 'foam_surge';
      break;
    }
  }

  if (s.clogged) {
    s.flowLps = 0;
    s.vacuumKpa = Math.min(94, s.vacuumKpa + 35 * dt);
    s.foamLevel = Math.max(12, s.foamLevel - 10 * dt);
    return { ok: true, event, pct };
  }

  // 正常吸引
  const valveRatio = s.valvePct / 100;
  s.flowLps = roundTo(SUCTION_CONFIG.maxFlowLps * valveRatio, 1);
  s.vacuumKpa = roundTo(24 + valveRatio * 48, 1);
  s.collectedL = Math.min(s.targetVolumeL, roundTo(s.collectedL + s.flowLps * dt, 1));

  // 泡立ち挙動（泡立ち発生中または残量82%以上でバルブ > 58% だと急上昇）
  const nearFull = pct >= 82;
  if (s.foamSurge || nearFull) {
    if (s.valvePct > SUCTION_CONFIG.foamSafeValveMax) {
      const rate = (s.foamSurge ? 34 : 20) + (s.valvePct - SUCTION_CONFIG.foamSafeValveMax) * 0.75;
      s.foamLevel = Math.min(100, roundTo(s.foamLevel + rate * dt, 1));
    } else {
      s.foamLevel = Math.max(18, roundTo(s.foamLevel - 26 * dt, 1));
      if (s.foamLevel <= 32 && !nearFull) s.foamSurge = false;
    }
  } else {
    const targetFoam = 12 + valveRatio * 24;
    s.foamLevel = roundTo(s.foamLevel + (targetFoam - s.foamLevel) * Math.min(1, dt * 2.5), 1);
  }

  // オーバーフロー発生チェック
  if (s.foamLevel >= 100) {
    session.incidents.overflowCount += 1;
    session.incidents.spillDrops += 5;
    s.foamLevel = 52;
    s.valvePct = 30;
    event = 'overflow';
  }

  // 吸引完了チェック
  if (s.collectedL >= s.targetVolumeL) {
    s.collectedL = s.targetVolumeL;
    s.completed = true;
    s.pumpRunning = false;
    s.flowLps = 0;
    s.foamSurge = false;
    session.phaseIndex = 5;
    event = 'suction_complete';
  }

  return { ok: true, event, pct: roundTo((s.collectedL / s.targetVolumeL) * 100, 1) };
}

// ============================================================
// Phase 6：プロの腕の見せどころ「ホースの片付け」＆処理場帰還リザルト
// ============================================================
export function runAirPurgeDrain(session) {
  if (!session.suction.completed) return { ok: false, reason: 'suction_incomplete' };
  session.cleanup.airPurged = true;
  return { ok: true };
}

export function unlockCamlockAndCap(session) {
  if (!session.cleanup.airPurged) return { ok: false, reason: 'need_air_purge' };
  session.hose.camlockLeft = false;
  session.hose.camlockRight = false;
  session.hose.connectedTankId = null;
  session.hose.fullyConnected = false;
  session.hose.carrying = true; // 盲キャップ装着後、100kgホースを抱えて車載ラックへ運ぶ
  session.cleanup.camlockCapped = true;
  return { ok: true };
}

export function stowHeavyHose(session) {
  if (!session.cleanup.camlockCapped) return { ok: false, reason: 'need_cap_first' };
  session.hose.carrying = false;
  session.cleanup.hoseStowed = true;
  return { ok: true };
}

export function finishAndReturnToPlant(session) {
  if (!session.cleanup.hoseStowed) return { ok: false, reason: 'hose_not_stowed' };
  session.cleanup.returnedToPlant = true;

  const inc = session.incidents;
  let score = 100;
  score -= inc.mixMistakes * 25;
  score -= inc.overflowCount * 22;
  score -= inc.noMatAttempts * 8;
  if (!session.truck.backedIn) score -= 5;
  score = clamp(Math.round(score), 0, 100);

  const zeroAccident = inc.mixMistakes === 0 && inc.overflowCount === 0 && inc.spillDrops === 0;
  let rank = 'C';
  if (score >= 95 && zeroAccident) rank = 'S';
  else if (score >= 82) rank = 'A';
  else if (score >= 65) rank = 'B';
  else if (score < 45 || inc.mixMistakes >= 2 || inc.overflowCount >= 2) rank = 'NG';

  const result = {
    passed: rank !== 'NG',
    rank,
    score,
    zeroAccident,
    backedInBonus: session.truck.backedIn,
    collectedL: session.suction.collectedL,
    elapsedSec: Math.round(session.elapsedSec),
    manifestCode: WASTE_COMPANY.manifestCode,
    plantName: WASTE_COMPANY.plantName,
    incidents: { ...inc },
    clogCount: session.suction.clogCount
  };
  session.lastResult = result;
  return { ok: true, result };
}
