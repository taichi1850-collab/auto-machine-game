// アプリケーション定数・バージョン設定
export const APP_VERSION = 'v0.1.0';
export const STORAGE_KEY = 'matsue_precision_auto_machine_v010';

export const EMBOSS_TARGET_COUNT = 10000;
export const MAX_PASS_DEFECT_COUNT = 100; // 10,000個中 100個以下（1.00%以下）で出荷合格
export const MAX_PASS_DEFECT_RATE_PCT = 1.0;

export const HEIGHT_TOLERANCE_MM = 0.01; // ±0.01mm 以内で合格
export const TORQUE_OPTIMAL_MIN = 68;
export const TORQUE_OPTIMAL_MAX = 86;

export const STEP_META = Object.freeze({
  degrease: { id: 'degrease', short: '脱脂', title: '工程1：パーツ入荷＆脱脂' },
  assembly: { id: 'assembly', short: '組立', title: '工程2：自動機組み立て' },
  height_gap: { id: 'height_gap', short: '高さ・隙間', title: '工程3：精密高さ＆隙間出し' },
  inspect: { id: 'inspect', short: '顕微鏡', title: '工程4：試運転＆顕微鏡検査' },
  polish: { id: 'polish', short: '精密研磨', title: '工程5：原因調査＆精密研磨' },
  emboss: { id: 'emboss', short: '1万個梱包', title: '工程6：10,000個エンボス梱包' }
});

export const THICKNESS_GAUGE_BLADES = Object.freeze([0.01, 0.03, 0.05, 0.08, 0.10, 0.20, 0.30, 0.50]);
export const BLOCK_GAUGE_PIECES = Object.freeze([20.0, 10.0, 4.0, 2.0, 1.0, 0.5, 0.3, 0.1, 0.05]);
