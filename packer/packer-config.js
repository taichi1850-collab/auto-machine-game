// ゲーム③「作業ゲーム」定数・松江風箱庭市街地3Dワールド座標設定（v0.8.0）
export const PACKER_APP_VERSION = 'v0.8.0';
export const PACKER_STORAGE_KEY = 'matsue_packer_work_v070';
export const PACKER_DEFAULT_MUTED = true;

export const PACKER_PHASES = Object.freeze([
  { id: 'drive_apt', short: '移動', title: '市役所から街を抜け不在アパートへ' },
  { id: 'cleanup_load', short: '片付', title: '不在アパート片付け＆パッカー積込' },
  { id: 'drive_plant', short: '運搬', title: '橋を渡りエコクリーン松江へ運搬' },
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

// 1枚シームレス松江風箱庭タウン境界（南西：市役所 / 北中央：不在アパート / 南東：エコクリーン松江）
export const PACKER_WORLD_BOUNDS = Object.freeze({
  minX: -44.0,
  maxX: 44.0,
  minZ: -38.0,
  maxZ: 38.0
});

// 道路網・運河・橋レイアウト（幅10mのゆとりある幹線道路で2本指運転しやすい）
export const TOWN_ROADS = Object.freeze({
  southAveZ: 21.0, // 市役所・商店街大通り（z ∈ [16, 26]）
  northStZ: -21.0, // 北側住宅街通り（z ∈ [-26, -16]）
  westAveX: -14.0, // 堀川西通り・西橋（x ∈ [-19, -9]）
  eastAveX: 18.0, // エコクリーン通り・東橋（x ∈ [13, 23]）
  roadWidth: 10.0,
  canalMinZ: -3.8,
  canalMaxZ: 3.8
});

// スタート地点：南西エリア 松江市役所（福祉事務所）駐車場前
export const TRUCK_START = Object.freeze({
  x: -32.0,
  z: 21.0,
  heading: 0 // 0 = 東(+X), PI/2 = 南(+Z), -PI/2 = 北(-Z)
});

// 北中央エリア：不在アパート駐車枠（屋根なし開放型アパート入口の正面）
export const APARTMENT_BAY = Object.freeze({
  cx: 0.0,
  cz: -21.2,
  halfW: 3.8,
  halfL: 2.6
});

// アパート室内領域（北側住宅街・入口ドア x ∈ [-1.7, 1.7] at z = -26.2）
export const APARTMENT_ROOM = Object.freeze({
  minX: -6.8,
  maxX: 6.8,
  minZ: -35.4,
  maxZ: -26.2,
  doorMinX: -1.7,
  doorMaxX: 1.7
});

// 南東エリア：エコクリーン松江 搬入ヤード・ゴミ投入ピット（北壁）・トラックスケール（南側）
export const ECO_YARD_BOUNDS = Object.freeze({
  minX: 24.0,
  maxX: 42.5,
  minZ: 11.5,
  maxZ: 33.5
});

export const DUMP_PIT = Object.freeze({
  minX: 29.4,
  maxX: 36.6,
  minZ: 6.5,
  maxZ: 11.5,
  brinkZ: 11.5,
  fallTriggerZ: 11.32,
  safeMinX: 29.9,
  safeMaxX: 36.1,
  safeNearZ: 13.45,
  nearZoneZ: 14.8,
  nearMinX: 28.5,
  nearMaxX: 37.5,
  minRearAlignSin: 0.78, // sin(heading) >= 0.78 -> 車頭が南向き、後部投入口が北ピットへ正対
  guideZoneCx: 33.0,
  guideZoneCz: 13.8,
  guideZoneHalfW: 3.2,
  guideZoneHalfL: 2.4
});

export const TRUCK_SCALE = Object.freeze({
  cx: 33.0,
  cz: 24.5,
  halfW: 3.4,
  halfL: 2.6
});

// 主要交差点の信号機位置
export const TRAFFIC_INTERSECTIONS = Object.freeze([
  { id: 'int_sw', x: -14.0, z: 21.0, label: '市役所東交差点' },
  { id: 'int_se', x: 18.0, z: 21.0, label: '清掃工場入口交差点' }
]);

// 幹線道路をゆっくり巡回する一般車（3台・時計回り/反時計回りループ）
export const NPC_CAR_ROUTES = Object.freeze([
  {
    id: 'npc_keitruck',
    kind: 'keitruck',
    colorHex: 0xf8fafc,
    speed: 3.7,
    waypoints: [
      { x: -11.4, z: 18.5 },
      { x: -11.4, z: -18.5 },
      { x: 15.4, z: -18.5 },
      { x: 15.4, z: 18.5 }
    ],
    startIdx: 0
  },
  {
    id: 'npc_sedan',
    kind: 'sedan',
    colorHex: 0x2563eb,
    speed: 4.1,
    waypoints: [
      { x: 20.6, z: -23.5 },
      { x: -16.6, z: -23.5 },
      { x: -16.6, z: 23.5 },
      { x: 20.6, z: 23.5 }
    ],
    startIdx: 1
  },
  {
    id: 'npc_van',
    kind: 'van',
    colorHex: 0x10b981,
    speed: 3.4,
    waypoints: [
      { x: 15.4, z: 18.5 },
      { x: -11.4, z: 18.5 },
      { x: -11.4, z: -18.5 },
      { x: 15.4, z: -18.5 }
    ],
    startIdx: 2
  }
]);

// 市街地の建物・運河障害物（すべての幹線道路幅10m・橋・ヤードの外側に厳密配置）
export const TOWN_BLOCKS = Object.freeze([
  { id: 'city_hall', kind: 'civic', minX: -41.0, maxX: -22.5, minZ: 6.5, maxZ: 15.0, height: 6.2 },
  { id: 'shop_street', kind: 'shop', minX: -7.2, maxX: 2.2, minZ: 6.2, maxZ: 14.4, height: 4.4 },
  { id: 'conv_store', kind: 'mart', minX: 3.6, maxX: 11.2, minZ: 6.8, maxZ: 14.4, height: 3.8 },
  { id: 'house_north_w', kind: 'house', minX: -7.0, maxX: 1.5, minZ: -14.2, maxZ: -6.4, height: 4.2 },
  { id: 'house_north_e', kind: 'house', minX: 3.2, maxX: 11.2, minZ: -14.2, maxZ: -6.4, height: 4.0 },
  { id: 'west_houses', kind: 'house', minX: -39.0, maxX: -21.5, minZ: -24.0, maxZ: -6.5, height: 4.5 },
  { id: 'south_park_bldg', kind: 'shop', minX: -38.0, maxX: -21.5, minZ: 28.0, maxZ: 35.0, height: 3.8 },
  { id: 'south_shops', kind: 'shop', minX: -7.2, maxX: 11.2, minZ: 28.0, maxZ: 35.0, height: 4.2 },
  { id: 'ne_houses', kind: 'house', minX: 25.5, maxX: 41.0, minZ: -24.5, maxZ: -6.8, height: 4.3 }
]);

// トラック用障害物（建物＋運河［橋以外］＋アパート全体＋清掃工場壁［ピット開口除く］）
export const TRUCK_OBSTACLES = Object.freeze([
  ...TOWN_BLOCKS,
  { id: 'canal_west', minX: -44.0, maxX: -19.6, minZ: -3.8, maxZ: 3.8 },
  { id: 'canal_center', minX: -8.4, maxX: 12.4, minZ: -3.8, maxZ: 3.8 },
  { id: 'canal_east', minX: 23.6, maxX: 44.0, minZ: -3.8, maxZ: 3.8 },
  { id: 'apartment_block', minX: -7.2, maxX: 7.2, minZ: -35.8, maxZ: -26.2 },
  { id: 'eco_west_wall', minX: 24.5, maxX: 29.1, minZ: 5.5, maxZ: 11.3 },
  { id: 'eco_east_wall', minX: 36.9, maxX: 42.5, minZ: 5.5, maxZ: 11.3 },
  { id: 'eco_north_wall', minX: 29.1, maxX: 36.9, minZ: 4.5, maxZ: 6.5 }
]);

// 徒歩プレイヤー用障害物（アパート入口 x ∈ [-1.7, 1.7] at z = -26.2 は通り抜け可能）
export const FOOT_OBSTACLES = Object.freeze([
  ...TOWN_BLOCKS,
  { id: 'canal_west', minX: -44.0, maxX: -19.6, minZ: -3.8, maxZ: 3.8 },
  { id: 'canal_center', minX: -8.4, maxX: 12.4, minZ: -3.8, maxZ: 3.8 },
  { id: 'canal_east', minX: 23.6, maxX: 44.0, minZ: -3.8, maxZ: 3.8 },
  { id: 'apt_wall_n', minX: -7.2, maxX: 7.2, minZ: -35.8, maxZ: -35.2 },
  { id: 'apt_wall_w', minX: -7.2, maxX: -6.6, minZ: -35.8, maxZ: -26.2 },
  { id: 'apt_wall_e', minX: 6.6, maxX: 7.2, minZ: -35.8, maxZ: -26.2 },
  { id: 'apt_wall_sl', minX: -7.2, maxX: -1.7, minZ: -26.8, maxZ: -26.2 },
  { id: 'apt_wall_sr', minX: 1.7, maxX: 7.2, minZ: -26.8, maxZ: -26.2 },
  { id: 'eco_pit_void', minX: 29.2, maxX: 36.8, minZ: 6.2, maxZ: 11.5 }
]);

// 自力徒歩でのアクション近接距離（ワープ一切なし）
export const PROXIMITY_RADIUS = Object.freeze({
  itemPickup: 2.3,
  truckRear: 3.2,
  truckDoor: 3.4
});

// 移動速度・車両物理パラメータ（積載＆？？？運搬の重み手応え強化）
export const PACKER_PHYSICS = Object.freeze({
  truckRearOffset: 2.35,
  truckFrontOffset: 2.25,
  truckRadius: 1.55,
  playerRadius: 0.45,
  walkSpeedEmpty: 5.6,
  walkSpeedHeavyMin: 2.45,
  walkSpeedMystery: 1.55,
  truckBaseAccel: 9.2,
  truckBaseMaxSpeed: 11.4,
  truckReverseMaxSpeed: 4.9
});
