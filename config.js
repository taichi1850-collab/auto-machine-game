// アプリケーション定数・バージョン設定（v0.8.0）
export const APP_VERSION = 'v0.8.0';
// v0.1.0〜v0.5.0 との localStorage 保存互換を維持
export const STORAGE_KEY = 'matsue_precision_auto_machine_v010';
export const DEFAULT_MUTED = true;
// ゲーム① ステージ選択UIに表示する厳選2ステージ（STAGE 1 研修機 / STAGE 5 最終試練）
export const PLAYABLE_MACHINE_IDS = Object.freeze(['miniflex_175_st_1', 'miniflex_ult_500_5']);

export const EMBOSS_TARGET_COUNT = 10000;
export const MAX_PASS_DEFECT_COUNT = 100; // 標準合格基準：10,000個中 100個以下（1.00%以下）
export const MAX_PASS_DEFECT_RATE_PCT = 1.0;

export const HEIGHT_TOLERANCE_MM = 0.01; // 標準公差：±0.010mm 以内
export const TORQUE_OPTIMAL_MIN = 68;
export const TORQUE_OPTIMAL_MAX = 86;

// 六角穴付ボルト規格（呼び径 × 首下長さmm）
export const BOLT_DIAMETERS = Object.freeze(['M2', 'M2.5', 'M3', 'M4', 'M5', 'M6']);
export const BOLT_DIAMETER_MM = Object.freeze({
  M2: 2.0,
  'M2.5': 2.5,
  M3: 3.0,
  M4: 4.0,
  M5: 5.0,
  M6: 6.0
});
export const BOLT_LENGTHS = Object.freeze([4, 6, 8, 10, 12]);

// 短納期＆残業タイムリミット設定（08:30→17:30 定時、17:30→22:00 残業）
export const SHIFT_START_MIN = 8 * 60 + 30;        // 08:30 (510分)
export const SHIFT_REGULAR_END_MIN = 17 * 60 + 30; // 17:30 (1050分)
export const SHIFT_DEADLINE_MIN = 22 * 60;         // 22:00 (1320分)
export const REORDER_TIME_PENALTY_SEC = 20;        // 標準削りすぎ再手配ロス（STAGE 5は25秒）

// 工程メタ定義（番号はステージごとの実工程順から動的に付与する）
export const STEP_META = Object.freeze({
  degrease: { id: 'degrease', short: '脱脂', title: 'アイソゾール洗浄＆脱脂' },
  assembly: { id: 'assembly', short: '組立', title: '設計図＆自動機組立' },
  height_gap: { id: 'height_gap', short: '高さ', title: '精密高さ＆隙間出し' },
  inspect: { id: 'inspect', short: '顕微鏡', title: '試運転＆顕微鏡検査' },
  polish: { id: 'polish', short: '研磨', title: '原因調査＆精密研磨' },
  vision: { id: 'vision', short: '画像', title: '画像検査（カメラ設定）' },
  emboss: { id: 'emboss', short: '梱包', title: '10,000個エンボス梱包' }
});

export const THICKNESS_GAUGE_BLADES = Object.freeze([0.01, 0.02, 0.03, 0.05, 0.08, 0.10, 0.20, 0.30]);
export const BLOCK_GAUGE_PIECES = Object.freeze([20.0, 10.0, 4.0, 2.0, 1.0, 0.5, 0.3, 0.1, 0.05]);
