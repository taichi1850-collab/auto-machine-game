// ゲーム③「作業ゲーム」純粋ゲームロジック＆1枚シームレス箱庭物理エンジン（DOM非依存・v0.7.0）
import {
  APARTMENT_BAY,
  DUMP_PIT,
  ECO_YARD_ENTRY_X,
  FOOT_OBSTACLES,
  PACKER_PHYSICS,
  PACKER_WORLD_BOUNDS,
  PROXIMITY_RADIUS,
  TRUCK_OBSTACLES,
  TRUCK_SCALE,
  TRUCK_START,
  WEIGHT_RULES
} from './packer-config.js';
import {
  APARTMENT_ITEM_LAYOUT,
  PACKER_ITEM_TYPES
} from './packer-data.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function roundTo(v, digits = 1) {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

// 決定論的PRNG（テスト再現性＆実プレイ多様性を両立）
function createRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circleHitsRect(x, z, r, rect) {
  const cx = clamp(x, rect.minX, rect.maxX);
  const cz = clamp(z, rect.minZ, rect.maxZ);
  return Math.hypot(x - cx, z - cz) < r;
}

function collidesObstacles(x, z, radius, obstacles) {
  if (
    x - radius < PACKER_WORLD_BOUNDS.minX ||
    x + radius > PACKER_WORLD_BOUNDS.maxX ||
    z - radius < PACKER_WORLD_BOUNDS.minZ ||
    z + radius > PACKER_WORLD_BOUNDS.maxZ
  ) {
    return true;
  }
  for (const obs of obstacles) {
    if (circleHitsRect(x, z, radius, obs)) return true;
  }
  return false;
}

export function getTruckRearPos(truck) {
  return {
    x: roundTo(truck.x - Math.cos(truck.heading) * PACKER_PHYSICS.truckRearOffset, 2),
    z: roundTo(truck.z - Math.sin(truck.heading) * PACKER_PHYSICS.truckRearOffset, 2)
  };
}

export function getTruckFrontPos(truck) {
  return {
    x: roundTo(truck.x + Math.cos(truck.heading) * PACKER_PHYSICS.truckFrontOffset, 2),
    z: roundTo(truck.z + Math.sin(truck.heading) * PACKER_PHYSICS.truckFrontOffset, 2)
  };
}

export function getTruckDoorPos(truck) {
  // アパート入口（北側 -Z）へ降りやすい側を優先選択
  const leftAngle = truck.heading - Math.PI / 2;
  const rightAngle = truck.heading + Math.PI / 2;
  const candidates = [
    { x: truck.x + Math.cos(leftAngle) * 2.15, z: truck.z + Math.sin(leftAngle) * 2.15 },
    { x: truck.x + Math.cos(rightAngle) * 2.15, z: truck.z + Math.sin(rightAngle) * 2.15 },
    { x: truck.x, z: truck.z - 2.3 },
    { x: truck.x, z: truck.z + 2.3 }
  ];
  for (const c of candidates) {
    if (!collidesObstacles(c.x, c.z, PACKER_PHYSICS.playerRadius + 0.1, FOOT_OBSTACLES)) {
      return { x: roundTo(c.x, 2), z: roundTo(c.z, 2) };
    }
  }
  return { x: roundTo(truck.x, 2), z: roundTo(truck.z + 2.2, 2) };
}

// 積載重量からサスペンション沈み込み比率（0.0〜1.0、150kg超過は1.35）と定性ヒントを算出
// ※正確な数値(kg)は一切返さないアナログ推測用ヘルパー
export function getSuspensionSagRatio(weightKg) {
  if (weightKg <= 0) return 0;
  if (weightKg > WEIGHT_RULES.maxSafeKg) return 1.35;
  return roundTo(clamp(weightKg / WEIGHT_RULES.maxSafeKg, 0, 1), 3);
}

export function getWeightFeelHint(weightKg) {
  if (weightKg <= 0) return { level: 'empty', label: '空車（100kg以上積込が必要）' };
  if (weightKg < 60) return { level: 'light', label: 'まだ軽い（サス余裕あり）' };
  if (weightKg < WEIGHT_RULES.minQuotaKg) return { level: 'mid_low', label: 'そこそこ重い（100kgまであと少しの感触）' };
  if (weightKg <= 125) return { level: 'quota_ok', label: 'ズッシリきた（100kg超えの手応え）' };
  if (weightKg <= 141) return { level: 'heavy', label: 'かなり重い！車高が明確に沈んでいる' };
  if (weightKg <= WEIGHT_RULES.maxSafeKg) return { level: 'critical', label: '限界スレスレ！サスが深く沈みきしむ…！' };
  return { level: 'overload', label: '過積載！サスペンション破損・走行不能' };
}

export function createPackerSession(seed = 2026) {
  const rng = createRng(seed);
  const items = APARTMENT_ITEM_LAYOUT.map(layout => {
    const def = PACKER_ITEM_TYPES[layout.type];
    const span = def.maxKg - def.minKg;
    // 整数kgでランダム生成（±10kg推測の納得感を高める）
    const weightKg = Math.round(def.minKg + rng() * span);
    return {
      id: layout.id,
      type: layout.type,
      name: def.name,
      shortName: def.shortName,
      rangeLabel: def.rangeLabel,
      minKg: def.minKg,
      maxKg: def.maxKg,
      weightKg,
      x: layout.x,
      z: layout.z,
      state: 'room' // 'room' | 'carried' | 'loaded'
    };
  });

  return {
    seed: seed >>> 0,
    phaseIndex: 0, // 0:drive_apt, 1:cleanup_load, 2:drive_plant, 3:pit_dump, 4:scale_guess
    elapsedSec: 0,
    controlMode: 'truck', // 'truck' | 'foot'
    truck: {
      x: TRUCK_START.x,
      z: TRUCK_START.z,
      heading: TRUCK_START.heading,
      speed: 0,
      steerAngle: 0,
      reversing: false,
      inAptBay: false,
      onScale: false,
      compactorAnim: 0, // 0..1 圧縮板動作
      dumpAnim: 0, // 0..1 荷台チルト排出
      fallAnim: 0, // 0..1 ピット転落演出
      fallSideways: false
    },
    player: {
      x: TRUCK_START.x,
      z: TRUCK_START.z - 2.2,
      heading: -Math.PI / 2,
      walkCycle: 0,
      moving: false
    },
    cargo: {
      items,
      carryingItemId: null,
      loadedWeightKg: 0, // ※内部実測値（通常プレイHUDへ絶対に出さない）
      loadedCount: 0,
      dumped: false,
      dumpedWeightKg: 0
    },
    scale: {
      guessKg: 120,
      submitted: false,
      diffKg: null,
      absDiffKg: null
    },
    gameOver: null, // null | { reason, title, detail, actualWeightKg, guessKg?, diffKg? }
    result: null // null | { passed, rank, title, actualWeightKg, guessKg, diffKg, absDiffKg, loadedCount, elapsedSec }
  };
}

// ============================================================
// 各種位置・状態判定ヘルパー
// ============================================================
export function isTruckInApartmentBay(session) {
  const { x, z, speed } = session.truck;
  const inX = Math.abs(x - APARTMENT_BAY.cx) <= APARTMENT_BAY.halfW;
  const inZ = Math.abs(z - APARTMENT_BAY.cz) <= APARTMENT_BAY.halfL;
  const slow = Math.abs(speed) <= 1.3;
  return { inBay: inX && inZ, slow, parked: inX && inZ && slow };
}

export function isTruckOnScale(session) {
  const { x, z, speed } = session.truck;
  const inX = Math.abs(x - TRUCK_SCALE.cx) <= TRUCK_SCALE.halfW;
  const inZ = Math.abs(z - TRUCK_SCALE.cz) <= TRUCK_SCALE.halfL;
  const slow = Math.abs(speed) <= 1.3;
  return { onScale: inX && inZ, slow, parked: inX && inZ && slow };
}

export function getBayDialogueTransition(wasParked, isParked) {
  if (!wasParked && isParked) return 'phase1_parked';
  if (wasParked && !isParked) return 'phase1_left_bay';
  return null;
}

export function evaluatePitAlignment(session) {
  const t = session.truck;
  const rear = getTruckRearPos(t);
  const front = getTruckFrontPos(t);

  // ピット縁踏み越え（バック行き過ぎ・または頭から突っ込み）
  const rearOverEdge =
    rear.x >= DUMP_PIT.minX &&
    rear.x <= DUMP_PIT.maxX &&
    rear.z < DUMP_PIT.fallTriggerZ;
  const frontOverEdge =
    front.x >= DUMP_PIT.minX &&
    front.x <= DUMP_PIT.maxX &&
    front.z < DUMP_PIT.fallTriggerZ;
  const overrun = rearOverEdge || frontOverEdge;

  const rearSin = Math.sin(t.heading);
  const alignedAngle = rearSin >= DUMP_PIT.minRearAlignSin;
  const inSafeX = rear.x >= DUMP_PIT.safeMinX && rear.x <= DUMP_PIT.safeMaxX;
  const inSafeZ = rear.z <= DUMP_PIT.safeNearZ && rear.z >= DUMP_PIT.fallTriggerZ;
  const nearPit =
    rear.z <= DUMP_PIT.nearZoneZ &&
    rear.x >= DUMP_PIT.nearMinX &&
    rear.x <= DUMP_PIT.nearMaxX;
  const slow = Math.abs(t.speed) <= 1.25;
  const distToSweetSpot = roundTo(
    Math.hypot(rear.x - DUMP_PIT.guideZoneCx, Math.max(0, rear.z - DUMP_PIT.safeNearZ)),
    2
  );

  return {
    rear,
    front,
    overrun,
    nearPit,
    alignedAngle,
    inSafeX,
    inSafeZ,
    slow,
    readyToDump: !overrun && alignedAngle && inSafeX && inSafeZ && slow,
    unsafeIfDumped: !overrun && nearPit && (!alignedAngle || !inSafeX),
    distToSweetSpot
  };
}

// ============================================================
// パッカー車自力運転物理（積載重量に応じて加速が重くなる）
// ============================================================
export function stepPackerDriving(session, input, dtSec = 0.016) {
  if (session.gameOver || session.result) return { ok: false, reason: 'ended' };
  if (session.controlMode !== 'truck') return { ok: false, reason: 'not_in_truck' };

  const dt = clamp(Number(dtSec) || 0.016, 0.002, 0.08);
  session.elapsedSec += dt;

  const t = session.truck;
  if (t.compactorAnim > 0) t.compactorAnim = Math.max(0, t.compactorAnim - dt * 0.9);

  const throttle = clamp(Number(input?.throttle) || 0, -1, 1);
  const steer = clamp(Number(input?.steer) || 0, -1, 1);
  const brake = Boolean(input?.brake);

  // 積載量による手応え差（重いほど加速が少し鈍り、サスペンション感が伝わる）
  const loadRatio = clamp(session.cargo.loadedWeightKg / WEIGHT_RULES.maxSafeKg, 0, 1);
  const weightPenalty = session.cargo.dumped ? 0 : loadRatio * 0.24;
  const maxFwd = PACKER_PHYSICS.truckBaseMaxSpeed * (1 - weightPenalty * 0.65);
  const accelFwd = PACKER_PHYSICS.truckBaseAccel * (1 - weightPenalty);
  const accelRev = 5.6 * (1 - weightPenalty * 0.5);

  if (brake) {
    t.speed *= Math.max(0, 1 - dt * 8.4);
    if (Math.abs(t.speed) < 0.08) t.speed = 0;
  } else if (throttle > 0) {
    t.speed = clamp(t.speed + throttle * accelFwd * dt, -PACKER_PHYSICS.truckReverseMaxSpeed, maxFwd);
  } else if (throttle < 0) {
    t.speed = clamp(t.speed + throttle * accelRev * dt, -PACKER_PHYSICS.truckReverseMaxSpeed, maxFwd);
  } else {
    t.speed *= Math.max(0, 1 - dt * 3.8);
    if (Math.abs(t.speed) < 0.05) t.speed = 0;
  }

  t.steerAngle = steer * 0.56;
  const turnSign = t.speed < -0.05 ? -1 : 1;
  const speedFactor = Math.min(1, Math.abs(t.speed) / 1.7);
  if (steer !== 0 && Math.abs(t.speed) > 0.05) {
    t.heading += steer * 2.2 * speedFactor * turnSign * dt;
  }
  t.reversing = t.speed < -0.15;

  const dx = Math.cos(t.heading) * t.speed * dt;
  const dz = Math.sin(t.heading) * t.speed * dt;
  const nx = t.x + dx;
  const nz = t.z + dz;

  if (!collidesObstacles(nx, nz, PACKER_PHYSICS.truckRadius, TRUCK_OBSTACLES)) {
    t.x = nx;
    t.z = nz;
  } else if (!collidesObstacles(nx, t.z, PACKER_PHYSICS.truckRadius, TRUCK_OBSTACLES)) {
    t.x = nx;
    t.speed *= 0.6;
  } else if (!collidesObstacles(t.x, nz, PACKER_PHYSICS.truckRadius, TRUCK_OBSTACLES)) {
    t.z = nz;
    t.speed *= 0.6;
  } else {
    t.speed = 0;
  }

  // エコクリーン松江ヤード入場で工程3 -> 工程4へ自動移行
  let enteredPlant = false;
  if (session.phaseIndex === 2 && t.x >= ECO_YARD_ENTRY_X) {
    session.phaseIndex = 3;
    enteredPlant = true;
  }

  const aptBay = isTruckInApartmentBay(session);
  t.inAptBay = aptBay.parked;

  const scaleCheck = isTruckOnScale(session);
  t.onScale = scaleCheck.parked;

  // ピット縁踏み越えによる転落ゲームオーバーチェック（エコクリーン松江ヤード内）
  const pit = evaluatePitAlignment(session);
  if (pit.overrun && (session.phaseIndex === 2 || session.phaseIndex === 3 || session.phaseIndex === 4)) {
    t.speed = 0;
    t.fallAnim = 0.05;
    t.fallSideways = false;
    session.gameOver = {
      reason: 'pit_fall_overrun',
      title: 'ピット転落・ゲームオーバー',
      detail: '停止ライン・車止めを越えてゴミ投入ピットへ転落してしまいました！バック時は上空視点で後部位置を確認しましょう。',
      actualWeightKg: roundTo(session.cargo.loadedWeightKg || session.cargo.dumpedWeightKg, 1)
    };
    return { ok: false, event: 'pit_fall_overrun', gameOver: session.gameOver, pit };
  }

  return {
    ok: true,
    enteredPlant,
    aptBay,
    scaleCheck,
    pit,
    speed: t.speed
  };
}

// ============================================================
// 乗降＆アパート出発（100kgノルマ未達チェック）
// ============================================================
export function togglePackerBoard(session) {
  if (session.gameOver || session.result) return { ok: false, reason: 'ended' };

  if (session.controlMode === 'truck') {
    if (session.phaseIndex === 0) {
      const bay = isTruckInApartmentBay(session);
      if (!bay.parked) {
        return { ok: false, reason: 'not_in_apt_bay' };
      }
      session.truck.speed = 0;
      session.truck.reversing = false;
      const door = getTruckDoorPos(session.truck);
      session.player.x = door.x;
      session.player.z = door.z;
      session.player.heading = -Math.PI / 2;
      session.controlMode = 'foot';
      session.phaseIndex = 1;
      return { ok: true, mode: 'foot' };
    }
    if (session.phaseIndex === 1) {
      session.truck.speed = 0;
      const door = getTruckDoorPos(session.truck);
      session.player.x = door.x;
      session.player.z = door.z;
      session.controlMode = 'foot';
      return { ok: true, mode: 'foot' };
    }
    return { ok: false, reason: 'cannot_exit_here' };
  }

  // 徒歩 -> パッカー車へ再乗車
  if (session.cargo.carryingItemId) {
    return { ok: false, reason: 'carrying_item' };
  }
  const prox = getFootProximity(session);
  if (!prox.nearTruckDoor && !prox.nearTruckRear) {
    return { ok: false, reason: 'too_far_from_truck' };
  }
  session.controlMode = 'truck';
  session.player.moving = false;
  return { ok: true, mode: 'truck' };
}

export function departApartmentToPlant(session) {
  if (session.gameOver || session.result) return { ok: false, reason: 'ended' };
  if (session.phaseIndex !== 1) return { ok: false, reason: 'wrong_phase' };
  if (session.cargo.carryingItemId) return { ok: false, reason: 'carrying_item' };

  // 徒歩状態なら近接確認して乗車させてから判定（ワープ禁止）
  if (session.controlMode === 'foot') {
    const prox = getFootProximity(session);
    if (!prox.nearTruckDoor && !prox.nearTruckRear) {
      return { ok: false, reason: 'too_far_from_truck' };
    }
  }

  if (session.cargo.loadedWeightKg < WEIGHT_RULES.minQuotaKg) {
    return { ok: false, reason: 'under_quota' };
  }

  session.controlMode = 'truck';
  session.player.moving = false;
  session.phaseIndex = 2;
  return { ok: true };
}

// ============================================================
// 工程2：自力徒歩移動・近接判定・家財拾得＆パッカー投入（過積載判定）
// ============================================================
export function getFootProximity(session) {
  const p = session.player;
  const rear = getTruckRearPos(session.truck);
  const door = getTruckDoorPos(session.truck);

  const truckRearDist = roundTo(Math.hypot(p.x - rear.x, p.z - rear.z), 2);
  const truckDoorDist = roundTo(Math.hypot(p.x - door.x, p.z - door.z), 2);

  let nearestItem = null;
  let nearestItemDist = Infinity;
  for (const item of session.cargo.items) {
    if (item.state !== 'room') continue;
    const d = Math.hypot(p.x - item.x, p.z - item.z);
    if (d < nearestItemDist) {
      nearestItemDist = d;
      nearestItem = item;
    }
  }
  nearestItemDist = nearestItem ? roundTo(nearestItemDist, 2) : Infinity;

  return {
    truckRearDist,
    truckDoorDist,
    nearTruckRear: truckRearDist <= PROXIMITY_RADIUS.truckRear,
    nearTruckDoor: truckDoorDist <= PROXIMITY_RADIUS.truckDoor,
    nearestItem,
    nearestItemDist,
    canPickupItem: Boolean(nearestItem) && !session.cargo.carryingItemId && nearestItemDist <= PROXIMITY_RADIUS.itemPickup
  };
}

export function getCarriedItem(session) {
  if (!session.cargo.carryingItemId) return null;
  return session.cargo.items.find(i => i.id === session.cargo.carryingItemId) || null;
}

export function stepPackerWalk(session, moveVec, dtSec = 0.016) {
  if (session.gameOver || session.result) return { ok: false, reason: 'ended' };
  if (session.controlMode !== 'foot') return { ok: false, reason: 'not_on_foot' };

  const dt = clamp(Number(dtSec) || 0.016, 0.002, 0.08);
  session.elapsedSec += dt;
  if (session.truck.compactorAnim > 0) {
    session.truck.compactorAnim = Math.max(0, session.truck.compactorAnim - dt * 0.9);
  }

  let ix = Number(moveVec?.x) || 0;
  let iz = Number(moveVec?.z) || 0;
  const len = Math.hypot(ix, iz);
  const carried = getCarriedItem(session);

  // 運搬中の実重量に応じて歩行速度がアナログに変化（重い品ほどハッキリ遅い）
  let speed = PACKER_PHYSICS.walkSpeedEmpty;
  if (carried) {
    const heaviness = clamp((carried.weightKg - 6) / 26, 0, 1);
    speed = roundTo(
      PACKER_PHYSICS.walkSpeedEmpty - heaviness * (PACKER_PHYSICS.walkSpeedEmpty - PACKER_PHYSICS.walkSpeedHeavyMin),
      2
    );
  }

  if (len < 0.05) {
    session.player.moving = false;
    return { ok: true, moving: false, speed };
  }

  ix /= len;
  iz /= len;
  const p = session.player;
  p.heading = Math.atan2(iz, ix);
  p.moving = true;
  p.walkCycle += dt * (carried ? 6.4 : 10.5);

  const nx = p.x + ix * speed * dt;
  const nz = p.z + iz * speed * dt;

  const hitsTruck = (x, z) => Math.hypot(x - session.truck.x, z - session.truck.z) < 1.85;

  if (!collidesObstacles(nx, nz, PACKER_PHYSICS.playerRadius, FOOT_OBSTACLES) && !hitsTruck(nx, nz)) {
    p.x = nx;
    p.z = nz;
  } else if (!collidesObstacles(nx, p.z, PACKER_PHYSICS.playerRadius, FOOT_OBSTACLES) && !hitsTruck(nx, p.z)) {
    p.x = nx;
  } else if (!collidesObstacles(p.x, nz, PACKER_PHYSICS.playerRadius, FOOT_OBSTACLES) && !hitsTruck(p.x, nz)) {
    p.z = nz;
  }

  return { ok: true, moving: true, speed };
}

export function pickupNearestItem(session) {
  if (session.gameOver || session.result) return { ok: false, reason: 'ended' };
  if (session.phaseIndex !== 1 || session.controlMode !== 'foot') return { ok: false, reason: 'wrong_mode' };
  if (session.cargo.carryingItemId) return { ok: false, reason: 'already_carrying' };

  const prox = getFootProximity(session);
  if (!prox.nearestItem || !prox.canPickupItem) {
    return { ok: false, reason: 'too_far_from_item', dist: prox.nearestItemDist };
  }
  prox.nearestItem.state = 'carried';
  session.cargo.carryingItemId = prox.nearestItem.id;
  return {
    ok: true,
    item: {
      id: prox.nearestItem.id,
      name: prox.nearestItem.name,
      shortName: prox.nearestItem.shortName,
      rangeLabel: prox.nearestItem.rangeLabel,
      type: prox.nearestItem.type
    }
  };
}

export function dropCarriedItem(session) {
  if (!session.cargo.carryingItemId || session.controlMode !== 'foot') return { ok: false, reason: 'not_carrying' };
  const item = getCarriedItem(session);
  if (!item) return { ok: false, reason: 'not_carrying' };
  item.state = 'room';
  item.x = roundTo(session.player.x, 2);
  item.z = roundTo(session.player.z, 2);
  session.cargo.carryingItemId = null;
  return { ok: true };
}

export function loadCarriedItemIntoPacker(session) {
  if (session.gameOver || session.result) return { ok: false, reason: 'ended' };
  if (session.phaseIndex !== 1 || session.controlMode !== 'foot') return { ok: false, reason: 'wrong_mode' };
  const item = getCarriedItem(session);
  if (!item) return { ok: false, reason: 'not_carrying' };

  const prox = getFootProximity(session);
  if (!prox.nearTruckRear) {
    return { ok: false, reason: 'too_far_from_rear', dist: prox.truckRearDist };
  }

  item.state = 'loaded';
  session.cargo.carryingItemId = null;
  session.cargo.loadedWeightKg = roundTo(session.cargo.loadedWeightKg + item.weightKg, 1);
  session.cargo.loadedCount += 1;
  session.truck.compactorAnim = 1.0;

  const feel = getWeightFeelHint(session.cargo.loadedWeightKg);

  // 150kg超過（> 150）の瞬間に過積載ゲームオーバー！
  if (session.cargo.loadedWeightKg > WEIGHT_RULES.maxSafeKg) {
    session.gameOver = {
      reason: 'overload',
      title: '過積載・ゲームオーバー（150kg超過）',
      detail: `積載合計が上限150kgを超えてサスペンションが破損・車両不動になりました！（実測積載：${session.cargo.loadedWeightKg}kg／積込 ${session.cargo.loadedCount}個）`,
      actualWeightKg: session.cargo.loadedWeightKg,
      loadedCount: session.cargo.loadedCount
    };
    return { ok: false, event: 'overload', gameOver: session.gameOver, feel };
  }

  return {
    ok: true,
    loadedCount: session.cargo.loadedCount,
    feel,
    sagRatio: getSuspensionSagRatio(session.cargo.loadedWeightKg)
  };
}

// ============================================================
// 工程4：投入ピット排出＆危険姿勢転落ゲームオーバー
// ============================================================
export function executePitDump(session) {
  if (session.gameOver || session.result) return { ok: false, reason: 'ended' };
  if (session.phaseIndex !== 3 || session.controlMode !== 'truck') return { ok: false, reason: 'wrong_phase' };
  if (session.cargo.dumped) return { ok: false, reason: 'already_dumped' };

  const pit = evaluatePitAlignment(session);
  if (pit.overrun) {
    session.truck.speed = 0;
    session.truck.fallAnim = 0.05;
    session.truck.fallSideways = false;
    session.gameOver = {
      reason: 'pit_fall_overrun',
      title: 'ピット転落・ゲームオーバー',
      detail: 'ピットの縁を踏み越えて転落しました！',
      actualWeightKg: roundTo(session.cargo.loadedWeightKg, 1)
    };
    return { ok: false, event: 'pit_fall_overrun', gameOver: session.gameOver };
  }

  if (pit.unsafeIfDumped) {
    session.truck.speed = 0;
    session.truck.dumpAnim = 0.5;
    session.truck.fallAnim = 0.05;
    session.truck.fallSideways = true;
    session.gameOver = {
      reason: 'pit_fall_unsafe_dump',
      title: 'ピット転落・ゲームオーバー（姿勢不良排出）',
      detail: '斜め・位置ズレの危険姿勢で荷台を上げたため重心が崩れ、ゴミ投入ピットへ転落してしまいました！車体後部を真っ直ぐピットへ揃えてから排出しましょう。',
      actualWeightKg: roundTo(session.cargo.loadedWeightKg, 1)
    };
    return { ok: false, event: 'pit_fall_unsafe_dump', gameOver: session.gameOver };
  }

  if (!pit.inSafeZ || !pit.inSafeX || !pit.alignedAngle) {
    return { ok: false, reason: 'too_far_from_pit', pit };
  }

  if (!pit.slow) {
    return { ok: false, reason: 'must_stop_first', pit };
  }

  session.truck.speed = 0;
  session.truck.dumpAnim = 1.0;
  session.cargo.dumped = true;
  session.cargo.dumpedWeightKg = roundTo(session.cargo.loadedWeightKg, 1);
  session.phaseIndex = 4;
  return { ok: true, event: 'dump_complete' };
}

// ============================================================
// 工程5：トラックスケール重量予想（±10kg ゲームオーバー／ランク評価）
// ============================================================
export function setWeightGuess(session, guessKg) {
  const v = clamp(Math.round(Number(guessKg) || 120), WEIGHT_RULES.guessMinKg, WEIGHT_RULES.guessMaxKg);
  session.scale.guessKg = v;
  return v;
}

export function submitWeightEstimate(session, guessKgOverride = null) {
  if (session.gameOver || session.result) return { ok: false, reason: 'ended' };
  if (session.phaseIndex !== 4 || !session.cargo.dumped) return { ok: false, reason: 'wrong_phase' };

  const sc = isTruckOnScale(session);
  if (!sc.parked) {
    return { ok: false, reason: 'not_on_scale' };
  }

  if (guessKgOverride !== null && guessKgOverride !== undefined) {
    setWeightGuess(session, guessKgOverride);
  }

  const guessKg = session.scale.guessKg;
  const actualWeightKg = roundTo(session.cargo.dumpedWeightKg, 1);
  const diffKg = roundTo(guessKg - actualWeightKg, 1);
  const absDiffKg = roundTo(Math.abs(diffKg), 1);

  session.scale.submitted = true;
  session.scale.diffKg = diffKg;
  session.scale.absDiffKg = absDiffKg;

  if (absDiffKg > WEIGHT_RULES.scaleToleranceKg) {
    const sign = diffKg > 0 ? `+${diffKg}` : `${diffKg}`;
    session.gameOver = {
      reason: 'weight_miss',
      title: '計量ミス・ゲームオーバー（誤差±10kg超え）',
      detail: `予想 ${guessKg}kg に対して実測は ${actualWeightKg}kg（誤差 ${sign}kg）でした。許容範囲 ±${WEIGHT_RULES.scaleToleranceKg}kg を外れたため再検査となります。`,
      actualWeightKg,
      guessKg,
      diffKg,
      absDiffKg,
      loadedCount: session.cargo.loadedCount
    };
    return { ok: false, event: 'weight_miss', gameOver: session.gameOver };
  }

  let rank = 'B';
  let title = '安全業務完了ケースワーカー';
  if (absDiffKg <= WEIGHT_RULES.rankSKg) {
    rank = 'S';
    title = '神計量・熟練ケースワーカー';
  } else if (absDiffKg <= WEIGHT_RULES.rankAKg) {
    rank = 'A';
    title = '優良ケースワーカー';
  }

  session.result = {
    passed: true,
    rank,
    title,
    actualWeightKg,
    guessKg,
    diffKg,
    absDiffKg,
    loadedCount: session.cargo.loadedCount,
    elapsedSec: Math.round(session.elapsedSec)
  };
  return { ok: true, event: 'clear', result: session.result };
}
