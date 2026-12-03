// ゲーム②「メッキ廃液回収シミュレーター」定数・箱庭3Dワールド座標設定（v0.8.0）
export const WASTE_APP_VERSION = 'v0.8.0';
export const WASTE_STORAGE_KEY = 'sanko_eco_waste_v060';
export const WASTE_DEFAULT_MUTED = true;

export const WASTE_PHASES = Object.freeze([
  { id: 'garage', short: '点検', title: '出庫前点検＆装備確認' },
  { id: 'drive', short: '運転', title: 'バキュームカー入場＆駐車' },
  { id: 'witness', short: '立会', title: '降車＆アダチ主任立会確認' },
  { id: 'connect', short: '接続', title: '120mm黒ホース＆カムロック接続' },
  { id: 'suction', short: '吸引', title: 'メッキ廃液 吸引＆トラブル制御' },
  { id: 'cleanup', short: '片付', title: 'ホース片付け＆処理場帰還' }
]);

// ミニ箱庭3Dワールド寸法（メートル単位・松江精密工業 東側廃液ヤード）
export const WORLD_BOUNDS = Object.freeze({
  minX: -14.5,
  maxX: 14.5,
  minZ: -11.5,
  maxZ: 10.5
});

// 建物・タンク等の静的障害物（AABB衝突判定用）
export const WORLD_OBSTACLES = Object.freeze([
  { id: 'factory_main', minX: -14.5, maxX: 1.4, minZ: -11.5, maxZ: -6.2 },
  { id: 'tank_yard_pad', minX: 2.4, maxX: 13.0, minZ: -8.6, maxZ: -4.2 }
]);

// 指定駐車区画（廃液ヤード正面・カラーコーン設置枠）
export const PARKING_BAY = Object.freeze({
  cx: 7.6,
  cz: 0.8,
  halfW: 2.9,
  halfL: 3.5
});

// 車両初期位置（西正門から東向きに入場）
export const TRUCK_START = Object.freeze({
  x: -9.6,
  z: 6.2,
  heading: 0 // 0 = +X（東向き）, PI/2 = +Z（南向き）, -PI/2 = -Z（北向き）
});

// アダチ主任の立ち位置（廃液ヤード脇の立会位置）
export const ADACHI_POS = Object.freeze({
  x: 2.3,
  z: -2.4
});

// 自力徒歩でのアクション実行可能距離（ワープなし・近接必須）
export const PROXIMITY_RADIUS = Object.freeze({
  adachi: 2.4,
  truckRear: 3.2,
  tank: 2.6
});

// 回収パラメータ（ヒアリング回答準拠：120mm / 100kg黒ホース・1,800L回収）
export const SUCTION_CONFIG = Object.freeze({
  targetVolumeL: 1800,
  truckCapacityL: 4000,
  hoseDiameterMm: 120,
  hoseWeightKg: 100,
  walkSpeedNormal: 4.5,
  walkSpeedCarryingHose: 2.35,
  maxFlowLps: 210,
  foamSafeValveMax: 58,
  clogTriggersPct: [38, 76],
  foamTriggersPct: [58, 88]
});
