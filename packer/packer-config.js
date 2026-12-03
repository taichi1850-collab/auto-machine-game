// ゲーム③「作業ゲーム」定数・1枚シームレス3Dワールド座標設定（v0.7.0）
export const PACKER_APP_VERSION = 'v0.7.0';
export const PACKER_STORAGE_KEY = 'matsue_packer_work_v070';
export const PACKER_DEFAULT_MUTED = true;

export const PACKER_PHASES = Object.freeze([
  { id: 'drive_apt', short: '移動', title: '市役所から不在アパートへ運転' },
  { id: 'cleanup_load', short: '片付', title: '不在アパート片付け＆パッカー積込' },
  { id: 'drive_plant', short: '運搬', title: 'エコクリーン松江へ運搬' },
  { id: 'pit_dump', short: '投入', title: '投入ピットへバック駐車＆排出' },
  { id: 'scale_guess', short: '計量', title: 'トラックスケール重量予想（±10kg）' }
]);

// ノルマ・過積載・計量ルール
export const WEIGHT_RULES = Object.freeze({
  minQuotaKg: 100,
  maxSafeKg: 150,
  scaleToleranceKg: 10,
  rankSKg: 3,
  rankAKg: 6,
  guessMinKg: 80,
  guessMaxKg: 160
});

// 1枚シームレス箱庭3Dワールド境界（西：市役所 / 中央：不在アパート / 東：エコクリーン松江）
export const PACKER_WORLD_BOUNDS = Object.freeze({
  minX: -36.0,
  maxX: 36.0,
  minZ: -14.0,
  maxZ: 14.0
});

// スタート地点：西エリア 市役所（福祉事務所）駐車場
export const TRUCK_START = Object.freeze({
  x: -27.5,
  z: 4.6,
  heading: 0 // 0 = 東(+X), PI/2 = 南(+Z), -PI/2 = 北(-Z)
});

// 中央エリア：不在アパート駐車枠（開放型アパート南入口の正面）
export const APARTMENT_BAY = Object.freeze({
  cx: 0.0,
  cz: 4.2,
  halfW: 3.6,
  halfL: 2.6
});

// アパート室内領域（屋根なし開放構造）
export const APARTMENT_ROOM = Object.freeze({
  minX: -6.6,
  maxX: 6.6,
  minZ: -11.0,
  maxZ: -2.0,
  doorMinX: -1.7,
  doorMaxX: 1.7
});

// 東エリア：エコクリーン松江 搬入ヤード・ゴミ投入ピット（北壁側）・トラックスケール（南側）
export const ECO_YARD_ENTRY_X = 14.0;

export const DUMP_PIT = Object.freeze({
  minX: 20.4,
  maxX: 27.6,
  minZ: -10.0,
  maxZ: -5.0,
  brinkZ: -5.0,
  fallTriggerZ: -5.18,
  safeMinX: 20.9,
  safeMaxX: 27.1,
  safeNearZ: -3.25,
  nearZoneZ: -2.1,
  nearMinX: 19.6,
  nearMaxX: 28.4,
  minRearAlignSin: 0.78, // sin(heading) >= 0.78 -> 車頭が南向き、後部投入口が北のピットへ正対
  guideZoneCx: 24.0,
  guideZoneCz: -2.0,
  guideZoneHalfW: 3.1,
  guideZoneHalfL: 2.4
});

export const TRUCK_SCALE = Object.freeze({
  cx: 24.0,
  cz: 6.2,
  halfW: 3.4,
  halfL: 2.5
});

// トラック用障害物（アパートは全体ブロック、ピット開口部は開けて落下判定させる）
export const TRUCK_OBSTACLES = Object.freeze([
  { id: 'city_hall', minX: -34.0, maxX: -20.5, minZ: -13.2, maxZ: -5.2 },
  { id: 'apartment_block', minX: -7.0, maxX: 7.0, minZ: -11.4, maxZ: -1.8 },
  { id: 'eco_west_wall', minX: 14.5, maxX: 20.1, minZ: -13.2, maxZ: -5.2 },
  { id: 'eco_east_wall', minX: 27.9, maxX: 35.0, minZ: -13.2, maxZ: -5.2 },
  { id: 'eco_north_wall', minX: 20.1, maxX: 27.9, minZ: -13.2, maxZ: -10.2 }
]);

// 徒歩プレイヤー用障害物（アパート入口 x∈[-1.7, 1.7] は通り抜け可能）
export const FOOT_OBSTACLES = Object.freeze([
  { id: 'city_hall', minX: -34.0, maxX: -20.5, minZ: -13.2, maxZ: -5.2 },
  { id: 'apt_wall_n', minX: -7.0, maxX: 7.0, minZ: -11.4, maxZ: -10.8 },
  { id: 'apt_wall_w', minX: -7.0, maxX: -6.4, minZ: -11.4, maxZ: -1.8 },
  { id: 'apt_wall_e', minX: 6.4, maxX: 7.0, minZ: -11.4, maxZ: -1.8 },
  { id: 'apt_wall_sl', minX: -7.0, maxX: -1.7, minZ: -2.4, maxZ: -1.8 },
  { id: 'apt_wall_sr', minX: 1.7, maxX: 7.0, minZ: -2.4, maxZ: -1.8 },
  { id: 'eco_west_wall', minX: 14.5, maxX: 20.1, minZ: -13.2, maxZ: -5.2 },
  { id: 'eco_east_wall', minX: 27.9, maxX: 35.0, minZ: -13.2, maxZ: -5.2 },
  { id: 'eco_pit_void', minX: 20.2, maxX: 27.8, minZ: -10.4, maxZ: -5.0 }
]);

// 自力徒歩でのアクション近接距離（ワープ一切なし）
export const PROXIMITY_RADIUS = Object.freeze({
  itemPickup: 2.25,
  truckRear: 3.15,
  truckDoor: 3.3
});

// 移動速度・車両物理パラメータ
export const PACKER_PHYSICS = Object.freeze({
  truckRearOffset: 2.35,
  truckFrontOffset: 2.25,
  truckRadius: 1.55,
  playerRadius: 0.45,
  walkSpeedEmpty: 5.6,
  walkSpeedHeavyMin: 2.5,
  truckBaseAccel: 8.6,
  truckBaseMaxSpeed: 10.4,
  truckReverseMaxSpeed: 4.8
});
