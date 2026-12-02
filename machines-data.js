// 社名・製品名・業界標準7ユニット・工具14種・全5号機ステージ（全7工程対応）・ヒキチ先輩セリフの一元定義（v0.5.0）
// 将来の社名・号機名変更はこの1ファイルだけで完結する。

export const COMPANY = Object.freeze({
  name: '松江精密工業株式会社',
  shortName: '松江精密工業',
  division: 'コネクタ事業本部 製造一課 自動機組み立て係',
  shortDivision: '製造一課・組立係',
  protagonist: Object.freeze({
    age: 18,
    profile: '18歳・高卒・新入社員1年目',
    role: '自動機組み立て担当（見習い）'
  }),
  mentor: Object.freeze({
    id: 'hikichi',
    name: 'ヒキチ先輩',
    role: '指導係 / 自動機組立ベテラン',
    badge: '指導係',
    profile: '高卒・元ヤン気質・喫煙者・作業帽は後ろ向き。口は荒いが手先と精度は工場随一。'
  })
});

// 業界標準7ユニット定義（設計図＆工具図鑑のユニットタブ共通マスター）
export const UNIT_CATALOG = Object.freeze([
  {
    id: 'frame',
    name: 'フレーム',
    shortName: 'フレーム',
    boltSpec: 'M6×12',
    torqueSpec: '68-86%',
    desc: '自動機全体の剛性を支える精密定盤＆架台ベース。すべての基準面になる。'
  },
  {
    id: 'feeder',
    name: 'パーツフィーダー',
    shortName: 'フィーダー',
    boltSpec: 'M4×10',
    torqueSpec: '68-86%',
    desc: '螺旋トラック付き振動ボウルでモールド樹脂ハウジングを一定姿勢に整列供給する。'
  },
  {
    id: 'reel',
    name: 'リール',
    shortName: 'リール',
    boltSpec: 'M4×8',
    torqueSpec: '68-86%',
    desc: 'フープ状に連なったメッキ加工金属端子を一定テンションで送り出す供給リール。'
  },
  {
    id: 'stitch',
    name: 'ステッチ',
    shortName: 'ステッチ',
    boltSpec: 'M5×10',
    torqueSpec: '68-86%',
    desc: '金属端子をフープから切り離し、ハウジングの溝へ高速かつ正確に圧入する打込み部。'
  },
  {
    id: 'insert',
    name: 'インサート',
    shortName: 'インサート',
    boltSpec: 'M3×8',
    torqueSpec: '68-86%',
    desc: 'ロック部品（アクチュエータ）や補強金具を精密シリンダーで挿入組付するユニット。'
  },
  {
    id: 'gap',
    name: 'ギャップ',
    shortName: 'ギャップ',
    boltSpec: 'M2.5×6',
    torqueSpec: '68-86%',
    desc: 'カメラとリング照明で端子浮き・ピッチズレ・ギャップを全数画像検査するユニット。'
  },
  {
    id: 'emboss',
    name: 'エンボス',
    shortName: 'エンボス',
    boltSpec: 'M4×8',
    torqueSpec: '68-86%',
    desc: '検査合格品をポケット付きエンボステープへ収納・熱圧着し、出荷リールへ巻き取る。'
  }
]);

export const UNIT_CATALOG_MAP = Object.freeze(Object.fromEntries(UNIT_CATALOG.map(u => [u.id, u])));

export const TOOLS = Object.freeze([
  {
    id: 'isosol',
    name: 'アイソゾール（アルミ缶洗浄＆エアガン）',
    shortName: 'アイソゾール',
    category: '洗浄',
    spec: 'アルミ洗浄バット浸漬 → ブラシ洗浄 → エアガン乾燥',
    desc: '小さいアルミ缶に満たしたアイソゾールへ入荷部品を浸し、液中でブラシ洗いしてボルト穴の防錆油まで落とす。仕上げは引き上げてエアガンで一滴残らず乾燥させる。',
    icon: 'spray'
  },
  {
    id: 'pb_hex',
    name: 'PB六角レンチ',
    shortName: 'PB六角レンチ',
    category: '組立',
    spec: 'スイス製 精密六角棒スパナ（M2〜M6対応）',
    desc: 'ユニット固定用の高精度六角レンチ。適切な径×長さのボルトをセット後、長押し締付で適正トルク帯にピタリと止める。',
    icon: 'wrench'
  },
  {
    id: 'hex_bolt',
    name: '六角ボルト（M2〜M6）',
    shortName: '六角ボルト',
    category: '組立',
    spec: '呼び径 M2〜M6 × 首下長さ 4〜12mm',
    desc: '各ユニットを定盤ベースへ締結する六角穴付ボルト。径や長さを誤ると空回り・底突き・締結不良を起こすため、穴と設計図の見極めが必須。',
    icon: 'bolt'
  },
  {
    id: 'block_gauge',
    name: 'ブロックゲージ',
    shortName: 'ブロック',
    category: '測定',
    spec: '0級 鋼製ゲージブロック（各サイズ1個組）',
    desc: 'セット内の各サイズ1個ずつをリンギングで積み上げ、ピックのゼロ点基準高さを厳密に作る。',
    icon: 'blocks'
  },
  {
    id: 'pick_gauge',
    name: 'ピック',
    shortName: 'ピック',
    category: '測定',
    spec: 'てこ式ダイヤルゲージ＋ハイトゲージ',
    desc: '1目盛り0.01mmの精密針で基準面との段差を読み取る。号機ごとの公差（±0.010〜±0.005mm）内へ追い込む。',
    icon: 'dial'
  },
  {
    id: 'thickness_gauge',
    name: 'シック',
    shortName: 'シック',
    category: '測定',
    spec: 'シックネスゲージ 0.01〜0.30mm',
    desc: '極薄金属リーフをレール隙間に差し込み、シブい引き抜き抵抗で正確なクリアランスを確認する。',
    icon: 'feeler'
  },
  {
    id: 'tweezers',
    name: 'ピンセット',
    shortName: 'ピンセット',
    category: '検査',
    spec: '非磁性 精密先細ピンセット',
    desc: '試運転で流したFPCコネクタを傷つけずに摘み上げ、顕微鏡ステージへ運ぶ。',
    icon: 'tweezers'
  },
  {
    id: 'microscope',
    name: '顕微鏡',
    shortName: '顕微鏡',
    category: '検査',
    spec: '実体顕微鏡 20x / 40x / 80x',
    desc: '肉眼では見えないモールド擦り傷や金メッキ端子の極細線傷を拡大観察して特定する。',
    icon: 'microscope'
  },
  {
    id: 'diamond_file',
    name: 'ダイヤモンドヤスリ',
    shortName: 'ダイヤヤスリ',
    category: '研磨（粗）',
    spec: '電着ダイヤ #400 / 粗削り用',
    desc: '大きなバリを素早く落とす。切削力が強いため仕上げ域で使い続けると公差オーバーになる。',
    icon: 'file',
    polish: {
      tier: 'coarse',
      raDropBase: 0.72,
      minRa: 0.95,
      wearPerStrokeUm: 2.6,
      overcutRiskFactor: 1.65,
      bestTags: ['edge', 'burr']
    }
  },
  {
    id: 'oil_stone',
    name: 'オイルストーン',
    shortName: 'オイルストーン',
    category: '研磨（中）',
    spec: '油砥石 #1000 / 平面当たり出し',
    desc: '摺動面のうねりや中程度の傷を平らに整える中仕上げ砥石。平面精度を保ちやすい。',
    icon: 'stone',
    polish: {
      tier: 'medium',
      raDropBase: 0.42,
      minRa: 0.35,
      wearPerStrokeUm: 1.15,
      overcutRiskFactor: 1.0,
      bestTags: ['flat', 'slide']
    }
  },
  {
    id: 'fiber_stone',
    name: 'ファイバーストーンスティック',
    shortName: 'ファイバー砥石',
    category: '研磨（細溝）',
    spec: 'セラミック繊維砥石 #1200',
    desc: '狭い溝や搬送レール入口の細部に入り込む棒状砥石。バリ取り後のエッジ仕上げに最適。',
    icon: 'stick',
    polish: {
      tier: 'fine_slot',
      raDropBase: 0.36,
      minRa: 0.16,
      wearPerStrokeUm: 0.65,
      overcutRiskFactor: 0.75,
      bestTags: ['edge', 'burr', 'slot']
    }
  },
  {
    id: 'arkansas_stone',
    name: 'アルカンサスストーン',
    shortName: 'アルカンサス',
    category: '研磨（超精密）',
    spec: '天然ハード砥石 #3000相当',
    desc: '削りすぎを抑えながら面粗さを極限まで整える超精密手仕上げ用砥石。',
    icon: 'arkansas',
    polish: {
      tier: 'ultra',
      raDropBase: 0.24,
      minRa: 0.08,
      wearPerStrokeUm: 0.28,
      overcutRiskFactor: 0.35,
      bestTags: ['flat', 'slide', 'edge']
    }
  },
  {
    id: 'router',
    name: 'リューター',
    shortName: 'リューター',
    category: '研磨（電動）',
    spec: '高速マイクログラインダー',
    desc: '曲面や微細R部の素早い仕上げに使う電動工具。当てすぎると一気に寸法が飛ぶので慎重に。',
    icon: 'router',
    polish: {
      tier: 'power_curve',
      raDropBase: 0.48,
      minRa: 0.20,
      wearPerStrokeUm: 1.35,
      overcutRiskFactor: 1.25,
      bestTags: ['curve', 'punch', 'slot']
    }
  },
  {
    id: 'bench_grinder',
    name: '両頭グラインダー（緑のバフ／青棒）',
    shortName: '緑バフ・青棒',
    category: '研磨（鏡面）',
    spec: 'パーツ取り外し鏡面バフ仕上げ',
    desc: '部品を外して青棒を付けた緑バフで磨き上げる最終鏡面工程。メッキ端子への傷を根絶する。',
    icon: 'grinder',
    polish: {
      tier: 'mirror',
      raDropBase: 0.28,
      minRa: 0.04,
      wearPerStrokeUm: 0.22,
      overcutRiskFactor: 0.25,
      bestTags: ['punch', 'slide', 'curve', 'mirror']
    }
  }
]);

export const TOOL_MAP = Object.freeze(Object.fromEntries(TOOLS.map(t => [t.id, t])));
export const POLISH_TOOLS = Object.freeze(TOOLS.filter(t => Boolean(t.polish)));

function buildMachineUnits(unitConfigs, torqueMin = 68, torqueMax = 86) {
  const count = unitConfigs.length;
  return unitConfigs.map((cfg, idx) => {
    const id = typeof cfg === 'string' ? cfg : cfg.id;
    const base = UNIT_CATALOG_MAP[id];
    const boltDiameter = cfg.boltDiameter || 'M4';
    const boltLength = cfg.boltLength || 8;
    const boltSpec = `${boltDiameter}×${boltLength}`;
    const slotX = count === 1 ? 0.5 : 0.11 + (0.78 * idx) / (count - 1);
    return Object.freeze({
      ...base,
      boltDiameter,
      boltLength,
      boltSpec,
      torqueSpec: `${torqueMin}-${torqueMax}%`,
      posIndex: idx + 1,
      posLabel: `POS-${idx + 1}`,
      slotX,
      slotY: 0.46
    });
  });
}

export const MACHINES = Object.freeze([
  // ============================================================
  // STAGE 1：研修機（4ユニット・ギャップカメラ非搭載・全5工程）
  // ============================================================
  {
    id: 'miniflex_175_st_1',
    stageNumber: 1,
    code: 'MF-175-01',
    name: 'MINIFLEX 175-ST 1号機',
    subtitle: '研修機（4ユニット・全5工程・先輩ナビ付き）',
    connectorSpec: '0.5mmピッチ FPCコネクタ（標準品）',
    difficulty: 'TRAINING',
    difficultyRank: '推奨 1',
    unlocked: true,
    guided: true,
    isFinalTrial: false,
    timeLimitSec: 240,
    regularSec: 150,
    torqueOptimalMin: 68,
    torqueOptimalMax: 86,
    reorderPenaltySec: 20,
    maxPassDefectRatePct: 1.0,
    steps: ['degrease', 'assembly', 'inspect', 'polish', 'emboss'],
    degreaseParts: [
      { id: 'rail_entry_plate', name: 'フィーダー出口ブロック', shortName: '出口ブロック', material: 'SKD11 焼入れ鋼', requiredBrushStrokes: 5 },
      { id: 'base_guide', name: 'ガイド基準プレート', shortName: 'ガイド板', material: 'S50C 研磨仕上げ', requiredBrushStrokes: 5 }
    ],
    assemblyUnits: buildMachineUnits([
      { id: 'frame', boltDiameter: 'M6', boltLength: 12 },
      { id: 'feeder', boltDiameter: 'M4', boltLength: 10 },
      { id: 'stitch', boltDiameter: 'M4', boltLength: 8 },
      { id: 'emboss', boltDiameter: 'M3', boltLength: 8 }
    ], 68, 86),
    heightGap: null,
    vision: null,
    defects: [
      {
        id: 'housing_burr',
        label: 'ハウジング側面 擦り傷',
        partType: 'housing',
        desc: 'モールド側面に鋭い一本の線傷。搬送レール入口のエッジバリが当たっている。',
        x: 0.34,
        y: 0.44,
        radius: 0.13,
        minZoom: 40,
        correctCausePartId: 'rail_entry',
        guideHint: '40x以上に拡大し、黒モールド左側の白い線傷をタップしろ。'
      }
    ],
    causeCandidates: [
      { id: 'rail_entry', name: '搬送レール入口エッジ', note: 'ワーク進入時の段差・微小バリ発生箇所' },
      { id: 'feeder_chute', name: 'フィーダー底面', note: '振動送り面（今回は異常なし）' },
      { id: 'reel_roller', name: 'エンボス巻取ローラー', note: 'テープ送り部（コネクタ側面には非接触）' }
    ],
    polishSpots: [
      {
        id: 'rail_entry',
        defectId: 'housing_burr',
        name: '搬送レール入口エッジ',
        shortName: '入口エッジ',
        partShape: 'rail',
        symptom: '入口の微小バリによるモールド擦り傷',
        tags: ['edge', 'burr'],
        initialRa: 3.0,
        targetRa: 0.25,
        maxWearUm: 18.0,
        recommendedTools: ['diamond_file', 'fiber_stone'],
        guideNote: 'ダイヤヤスリでRa 1.2前後までバリを落とし、ファイバー砥石に持ち替えてRa 0.25以下へ仕上げろ。'
      }
    ]
  },

  // ============================================================
  // STAGE 2：実践機（業界標準7ユニット・全7工程）
  // ============================================================
  {
    id: 'miniflex_175_st_2',
    stageNumber: 2,
    code: 'MF-175-02',
    name: 'MINIFLEX 175-ST 2号機',
    subtitle: '実践機（7ユニット・全7工程・合格1.00%以下）',
    connectorSpec: '0.3mm狭ピッチ FPCコネクタ（金メッキ端子）',
    difficulty: 'PRODUCTION',
    difficultyRank: '推奨 2',
    unlocked: true,
    guided: false,
    isFinalTrial: false,
    timeLimitSec: 365,
    regularSec: 225,
    torqueOptimalMin: 68,
    torqueOptimalMax: 86,
    reorderPenaltySec: 20,
    maxPassDefectRatePct: 1.0,
    steps: ['degrease', 'assembly', 'height_gap', 'inspect', 'polish', 'vision', 'emboss'],
    degreaseParts: [
      { id: 'supply_base', name: '供給ユニットベース', shortName: '供給ベース', material: 'S50C 研磨板', requiredBrushStrokes: 5 },
      { id: 'transfer_rail', name: '精密搬送レール', shortName: '搬送レール', material: 'SKD11 焼入れ鋼', requiredBrushStrokes: 5 },
      { id: 'press_block', name: 'ステッチ圧入ホルダー', shortName: '圧入ホルダ', material: '超硬ラップ面', requiredBrushStrokes: 5 }
    ],
    assemblyUnits: buildMachineUnits([
      { id: 'frame', boltDiameter: 'M6', boltLength: 12 },
      { id: 'feeder', boltDiameter: 'M4', boltLength: 10 },
      { id: 'reel', boltDiameter: 'M4', boltLength: 8 },
      { id: 'stitch', boltDiameter: 'M5', boltLength: 10 },
      { id: 'insert', boltDiameter: 'M3', boltLength: 8 },
      { id: 'gap', boltDiameter: 'M2.5', boltLength: 6 },
      { id: 'emboss', boltDiameter: 'M4', boltLength: 8 }
    ], 68, 86),
    heightGap: {
      targetHeightMm: 24.35,
      initialHeightMm: 24.424,
      minHeightMm: 24.25,
      maxHeightMm: 24.45,
      toleranceMm: 0.01,
      targetGapMm: 0.05,
      blockPieces: [20.0, 10.0, 4.0, 2.0, 1.0, 0.5, 0.3, 0.1, 0.05],
      specLabel: '基準高さ 24.35mm（±0.010mm） / 隙間 0.05mm'
    },
    vision: {
      initialLight: 22,
      lightMin: 48,
      lightMax: 74,
      initialFocus: 26,
      focusMin: 60,
      focusMax: 84,
      initialRoi: 22,
      targetRoi: 50,
      roiTol: 8,
      initialThreshold: 25,
      thresholdMin: 45,
      thresholdMax: 65,
      specLabel: '0.3mm端子ギャップ検査（リング照明・ROI中央）'
    },
    defects: [
      {
        id: 'housing_guide_rub',
        label: 'ハウジング上縁 擦れ白化',
        partType: 'housing',
        desc: '樹脂モールド上縁に細かい擦れ跡。ガイド摺動面の面粗さが荒い。',
        x: 0.31,
        y: 0.34,
        radius: 0.12,
        minZoom: 40,
        correctCausePartId: 'guide_slide',
        guideHint: 'モールド上側の白化擦れを40x以上で特定。'
      },
      {
        id: 'terminal_line_scratch',
        label: 'メッキ端子 鏡面線傷',
        partType: 'terminal',
        desc: '金メッキ端子に極細の引っ掻き傷。ステッチ圧入パンチ側面の仕上げ不足。',
        x: 0.66,
        y: 0.56,
        radius: 0.11,
        minZoom: 80,
        correctCausePartId: 'press_punch',
        guideHint: '80xで右側の金メッキ端子上の極細線傷を特定。'
      }
    ],
    causeCandidates: [
      { id: 'guide_slide', name: 'ガイド摺動面', note: 'ハウジング上縁が滑走する精密平面' },
      { id: 'press_punch', name: 'ステッチパンチ側面', note: 'メッキ端子を押し込む曲面・側面エッジ' },
      { id: 'rail_entry', name: '搬送レール入口エッジ', note: '入口面取り部（2号機は加工済み）' },
      { id: 'tape_seal_head', name: 'エンボス熱圧着ヘッド', note: '梱包後のカバーシール部' }
    ],
    polishSpots: [
      {
        id: 'guide_slide',
        defectId: 'housing_guide_rub',
        name: 'ガイド摺動面',
        shortName: 'ガイド面',
        partShape: 'guide',
        symptom: 'モールド上縁の擦れ白化原因（平面荒れ）',
        tags: ['flat', 'slide'],
        initialRa: 2.1,
        targetRa: 0.14,
        maxWearUm: 12.0,
        recommendedTools: ['oil_stone', 'arkansas_stone'],
        guideNote: 'オイルストーンで平面の当たりを出し、アルカンサスで削りすぎずにRa 0.14以下へ仕上げろ。'
      },
      {
        id: 'press_punch',
        defectId: 'terminal_line_scratch',
        name: 'ステッチパンチ側面',
        shortName: 'パンチ側面',
        partShape: 'die',
        symptom: 'メッキ端子線傷の原因（曲面微細傷）',
        tags: ['curve', 'punch', 'mirror'],
        initialRa: 1.85,
        targetRa: 0.08,
        maxWearUm: 10.0,
        recommendedTools: ['router', 'bench_grinder'],
        guideNote: 'リューターでR部の傷を落とし、最後は取り外して緑バフ・青棒（両頭グラインダー）でRa 0.08以下の鏡面にしろ。'
      }
    ]
  },

  // ============================================================
  // STAGE 3：狭ピッチ機（MINIFLEX 0.5-NP 3号機・全7工程）
  // ============================================================
  {
    id: 'miniflex_05_np_3',
    stageNumber: 3,
    code: 'MF-05NP-03',
    name: 'MINIFLEX 0.5-NP 3号機',
    subtitle: '狭ピッチ機（全7工程・±0.008mm・合格0.80%以下）',
    connectorSpec: '0.25mm狭ピッチ FPCコネクタ（高密度端子）',
    difficulty: 'NARROW PITCH',
    difficultyRank: '推奨 3',
    unlocked: true,
    guided: false,
    isFinalTrial: false,
    timeLimitSec: 400,
    regularSec: 240,
    torqueOptimalMin: 68,
    torqueOptimalMax: 86,
    reorderPenaltySec: 20,
    maxPassDefectRatePct: 0.8,
    steps: ['degrease', 'assembly', 'height_gap', 'inspect', 'polish', 'vision', 'emboss'],
    degreaseParts: [
      { id: 'np_rail_base', name: '狭ピッチ基準レール', shortName: '基準レール', material: 'SKD11 焼入れ鋼', requiredBrushStrokes: 5 },
      { id: 'np_guide_block', name: 'サイドガイドブロック', shortName: '側ガイド', material: 'S50C 研磨仕上げ', requiredBrushStrokes: 5 },
      { id: 'np_punch_holder', name: '精密圧入ホルダー', shortName: '圧入ホルダ', material: '超硬ラップ面', requiredBrushStrokes: 5 }
    ],
    assemblyUnits: buildMachineUnits([
      { id: 'frame', boltDiameter: 'M6', boltLength: 12 },
      { id: 'reel', boltDiameter: 'M4', boltLength: 10 },
      { id: 'feeder', boltDiameter: 'M4', boltLength: 8 },
      { id: 'stitch', boltDiameter: 'M5', boltLength: 12 },
      { id: 'gap', boltDiameter: 'M2.5', boltLength: 8 },
      { id: 'insert', boltDiameter: 'M3', boltLength: 6 },
      { id: 'emboss', boltDiameter: 'M3', boltLength: 8 }
    ], 68, 86),
    heightGap: {
      targetHeightMm: 18.42,
      initialHeightMm: 18.488,
      minHeightMm: 18.32,
      maxHeightMm: 18.52,
      toleranceMm: 0.008,
      targetGapMm: 0.03,
      blockPieces: [10.0, 5.0, 3.0, 2.0, 1.0, 0.4, 0.2, 0.1, 0.02],
      specLabel: '基準高さ 18.42mm（±0.008mm） / 隙間 0.03mm'
    },
    vision: {
      initialLight: 88,
      lightMin: 50,
      lightMax: 70,
      initialFocus: 30,
      focusMin: 64,
      focusMax: 84,
      initialRoi: 76,
      targetRoi: 50,
      roiTol: 7,
      initialThreshold: 82,
      thresholdMin: 47,
      thresholdMax: 63,
      specLabel: '0.25mm狭ピッチ端子浮き検査（白飛び注意）'
    },
    defects: [
      {
        id: 'np_guide_rub',
        label: 'モールド下縁 ガイド擦れ傷',
        partType: 'housing',
        desc: '狭ピッチ用サイドガイドとの擦れによる樹脂傷。',
        x: 0.35,
        y: 0.62,
        radius: 0.11,
        minZoom: 40,
        correctCausePartId: 'np_side_guide',
        guideHint: '40x以上でモールド下側の白化擦れを特定。'
      },
      {
        id: 'np_micro_terminal_scratch',
        label: '極細メッキ端子 線傷（80x必須）',
        partType: 'terminal',
        desc: '80x高倍率でのみ視認できる狭ピッチ端子先端の極細傷。',
        x: 0.68,
        y: 0.41,
        radius: 0.1,
        minZoom: 80,
        correctCausePartId: 'np_punch_tip',
        guideHint: '80xまで拡大して右上側の金メッキ端子線傷を特定。'
      }
    ],
    causeCandidates: [
      { id: 'np_side_guide', name: '狭ピッチ サイドガイド面', note: 'モールド下縁を誘導する精密ガイド面' },
      { id: 'np_punch_tip', name: '狭ピッチ圧入パンチ先端', note: '高密度端子を圧入する微細曲面エッジ' },
      { id: 'np_reel_arm', name: 'リールテンションアーム', note: 'フープ張力調整部（端子側面は非接触）' },
      { id: 'np_tape_track', name: 'エンボスポケットガイド', note: '梱包後のテープ送りレール' }
    ],
    polishSpots: [
      {
        id: 'np_side_guide',
        defectId: 'np_guide_rub',
        name: '狭ピッチ サイドガイド面',
        shortName: 'ガイド面',
        partShape: 'guide',
        symptom: 'モールド下縁擦れの原因（微細うねり）',
        tags: ['flat', 'slide'],
        initialRa: 2.0,
        targetRa: 0.12,
        maxWearUm: 11.0,
        recommendedTools: ['oil_stone', 'arkansas_stone'],
        guideNote: 'オイルストーンで当たりを整えた後、アルカンサスでRa 0.12以下へ追い込め。'
      },
      {
        id: 'np_punch_tip',
        defectId: 'np_micro_terminal_scratch',
        name: '狭ピッチ圧入パンチ先端',
        shortName: 'パンチ先端',
        partShape: 'die',
        symptom: '極細メッキ線傷の原因（先端R部の傷）',
        tags: ['curve', 'punch', 'mirror'],
        initialRa: 1.75,
        targetRa: 0.07,
        maxWearUm: 9.5,
        recommendedTools: ['fiber_stone', 'bench_grinder'],
        guideNote: 'ファイバー砥石で細部の傷を落とし、緑バフ・青棒でRa 0.07以下の鏡面へ仕上げろ。'
      }
    ]
  },

  // ============================================================
  // STAGE 4：高速量産・複合トラブル機（MINIFLEX HS-400 4号機・全7工程）
  // ============================================================
  {
    id: 'miniflex_hs_400_4',
    stageNumber: 4,
    code: 'MF-HS400-04',
    name: 'MINIFLEX HS-400 4号機',
    subtitle: '高速量産機（全7工程・3か所傷・合格0.70%以下）',
    connectorSpec: '0.25mm 車載グレード高速FPCコネクタ',
    difficulty: 'HIGH SPEED',
    difficultyRank: '推奨 4',
    unlocked: true,
    guided: false,
    isFinalTrial: false,
    timeLimitSec: 430,
    regularSec: 250,
    torqueOptimalMin: 71,
    torqueOptimalMax: 84,
    reorderPenaltySec: 20,
    maxPassDefectRatePct: 0.7,
    steps: ['degrease', 'assembly', 'height_gap', 'inspect', 'polish', 'vision', 'emboss'],
    degreaseParts: [
      { id: 'hs_block', name: 'ブロック', shortName: 'ブロック', material: 'SKD11 焼入れ鋼', requiredBrushStrokes: 5 },
      { id: 'hs_guide_plate', name: 'ガイドプレート', shortName: 'ガイド板', material: 'S50C 研磨仕上げ', requiredBrushStrokes: 5 },
      { id: 'hs_insert_chute', name: 'インサートシュート', shortName: 'シュート', material: '超硬ラップ面', requiredBrushStrokes: 5 }
    ],
    assemblyUnits: buildMachineUnits([
      { id: 'frame', boltDiameter: 'M6', boltLength: 12 },
      { id: 'feeder', boltDiameter: 'M4', boltLength: 10 },
      { id: 'reel', boltDiameter: 'M3', boltLength: 10 },
      { id: 'insert', boltDiameter: 'M2.5', boltLength: 6 },
      { id: 'stitch', boltDiameter: 'M5', boltLength: 10 },
      { id: 'gap', boltDiameter: 'M2', boltLength: 4 },
      { id: 'emboss', boltDiameter: 'M4', boltLength: 8 }
    ], 71, 84),
    heightGap: {
      targetHeightMm: 27.64,
      initialHeightMm: 27.716,
      minHeightMm: 27.54,
      maxHeightMm: 27.74,
      toleranceMm: 0.006,
      targetGapMm: 0.02,
      blockPieces: [20.0, 5.0, 2.0, 1.0, 0.5, 0.1, 0.05, 0.04, 0.02],
      specLabel: '基準高さ 27.64mm（±0.006mm） / 隙間 0.02mm'
    },
    vision: {
      initialLight: 20,
      lightMin: 52,
      lightMax: 68,
      initialFocus: 24,
      focusMin: 66,
      focusMax: 84,
      initialRoi: 18,
      targetRoi: 50,
      roiTol: 6,
      initialThreshold: 22,
      thresholdMin: 48,
      thresholdMax: 62,
      specLabel: '車載グレード高速全数ギャップ判定（狭しきい値帯）'
    },
    defects: [
      {
        id: 'hs_housing_chip',
        label: 'ハウジング角 欠け傷',
        partType: 'housing',
        desc: '高速搬送入口のバリに接触したモールド角の欠け傷。',
        x: 0.28,
        y: 0.36,
        radius: 0.11,
        minZoom: 40,
        correctCausePartId: 'hs_entry_edge',
        guideHint: '40x以上でモールド左上の欠け傷を特定。'
      },
      {
        id: 'hs_terminal_scratch',
        label: 'メッキ端子 高速線傷',
        partType: 'terminal',
        desc: '高速圧入パンチ側面の微細傷による金メッキ擦過。',
        x: 0.67,
        y: 0.58,
        radius: 0.1,
        minZoom: 80,
        correctCausePartId: 'hs_punch_wall',
        guideHint: '80xで金メッキ端子下側の極細線傷を特定。'
      },
      {
        id: 'hs_lock_rub',
        label: 'ロック部 摺動擦れ',
        partType: 'housing',
        desc: 'インサート挿入爪の面粗さ不足によるロック爪擦れ。',
        x: 0.43,
        y: 0.61,
        radius: 0.11,
        minZoom: 40,
        correctCausePartId: 'hs_insert_jaw',
        guideHint: '40x以上でモールド中央下寄りのロック部擦れを特定。'
      }
    ],
    causeCandidates: [
      { id: 'hs_entry_edge', name: '高速搬送 入口エッジ', note: 'モールド角が最初に入るバリ発生部' },
      { id: 'hs_punch_wall', name: '高速ステッチパンチ側面', note: 'メッキ端子へ直接触れる曲面側壁' },
      { id: 'hs_insert_jaw', name: 'インサート挿入ガイド爪', note: 'ロック部品挿入時に摺動する細溝面' },
      { id: 'hs_camera_mount', name: 'ギャップカメラ取付座', note: '光学検査フレーム（ワーク非接触）' }
    ],
    polishSpots: [
      {
        id: 'hs_entry_edge',
        defectId: 'hs_housing_chip',
        name: '高速搬送 入口エッジ',
        shortName: '入口エッジ',
        partShape: 'rail',
        symptom: 'ハウジング角欠けの原因（粗バリ）',
        tags: ['edge', 'burr'],
        initialRa: 2.8,
        targetRa: 0.18,
        maxWearUm: 13.0,
        recommendedTools: ['diamond_file', 'fiber_stone'],
        guideNote: 'ダイヤヤスリで粗バリを落とし、ファイバー砥石でエッジをRa 0.18以下へ整えろ。'
      },
      {
        id: 'hs_punch_wall',
        defectId: 'hs_terminal_scratch',
        name: '高速ステッチパンチ側面',
        shortName: 'パンチ側面',
        partShape: 'die',
        symptom: 'メッキ端子線傷の原因（曲面微細傷）',
        tags: ['curve', 'punch', 'mirror'],
        initialRa: 1.8,
        targetRa: 0.07,
        maxWearUm: 9.5,
        recommendedTools: ['router', 'bench_grinder'],
        guideNote: 'リューターでR部を均し、緑バフ・青棒でRa 0.07以下の鏡面まで磨け。'
      },
      {
        id: 'hs_insert_jaw',
        defectId: 'hs_lock_rub',
        name: 'インサート挿入ガイド爪',
        shortName: 'ガイド爪',
        partShape: 'guide',
        symptom: 'ロック部擦れの原因（細溝の面荒れ）',
        tags: ['flat', 'slide'],
        initialRa: 1.9,
        targetRa: 0.11,
        maxWearUm: 10.5,
        recommendedTools: ['oil_stone', 'arkansas_stone'],
        guideNote: 'オイルストーンで平面を出し、アルカンサスでRa 0.11以下へ仕上げろ。'
      }
    ]
  },

  // ============================================================
  // STAGE 5：最終試練・超狭ピッチ量産機（MINIFLEX ULT-500 5号機・全7工程）
  // ============================================================
  {
    id: 'miniflex_ult_500_5',
    stageNumber: 5,
    code: 'MF-ULT500-05',
    name: 'MINIFLEX ULT-500 5号機',
    subtitle: '最終試練（全7工程・±0.005mm・合格0.50%以下）',
    connectorSpec: '0.2mm 超狭ピッチ精密量産FPCコネクタ',
    difficulty: 'FINAL TRIAL',
    difficultyRank: '最終試練',
    unlocked: true,
    guided: false,
    isFinalTrial: true,
    timeLimitSec: 460,
    regularSec: 260,
    torqueOptimalMin: 72,
    torqueOptimalMax: 83,
    reorderPenaltySec: 25,
    maxPassDefectRatePct: 0.5,
    steps: ['degrease', 'assembly', 'height_gap', 'inspect', 'polish', 'vision', 'emboss'],
    degreaseParts: [
      { id: 'ult_base', name: '超精密基準ベース', shortName: '基準ベース', material: 'SKD11 サブゼロ処理', requiredBrushStrokes: 6 },
      { id: 'ult_rail', name: '0.2mm狭ピッチレール', shortName: '狭レール', material: '超硬合金ラップ', requiredBrushStrokes: 6 },
      { id: 'ult_die', name: 'ステッチ超硬ダイ', shortName: '超硬ダイ', material: '超硬鏡面仕上げ', requiredBrushStrokes: 6 }
    ],
    assemblyUnits: buildMachineUnits([
      { id: 'frame', boltDiameter: 'M6', boltLength: 12 },
      { id: 'reel', boltDiameter: 'M5', boltLength: 10 },
      { id: 'feeder', boltDiameter: 'M4', boltLength: 8 },
      { id: 'insert', boltDiameter: 'M2.5', boltLength: 6 },
      { id: 'stitch', boltDiameter: 'M3', boltLength: 10 },
      { id: 'gap', boltDiameter: 'M2', boltLength: 4 },
      { id: 'emboss', boltDiameter: 'M3', boltLength: 8 }
    ], 72, 83),
    heightGap: {
      targetHeightMm: 31.73,
      initialHeightMm: 31.812,
      minHeightMm: 31.63,
      maxHeightMm: 31.83,
      toleranceMm: 0.005,
      targetGapMm: 0.02,
      blockPieces: [20.0, 10.0, 1.0, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01],
      specLabel: '基準高さ 31.73mm（±0.005mm） / 隙間 0.02mm'
    },
    vision: {
      initialLight: 92,
      lightMin: 54,
      lightMax: 68,
      initialFocus: 20,
      focusMin: 68,
      focusMax: 84,
      initialRoi: 82,
      targetRoi: 50,
      roiTol: 5,
      initialThreshold: 86,
      thresholdMin: 50,
      thresholdMax: 60,
      specLabel: '0.2mm超狭ピッチ高精細ギャップ判定（極狭しきい値）'
    },
    defects: [
      {
        id: 'ult_edge_scuff',
        label: 'ハウジング導入部 微細擦れ',
        partType: 'housing',
        desc: '0.2mm超狭ピッチ導入部の極微バリによるモールド擦れ。',
        x: 0.29,
        y: 0.42,
        radius: 0.1,
        minZoom: 40,
        correctCausePartId: 'ult_entry_slot',
        guideHint: '40x以上でモールド左縁の擦れを特定。'
      },
      {
        id: 'ult_micro_pin_a',
        label: '金メッキ端子 極微線傷（80x必須）',
        partType: 'terminal',
        desc: '80x超高倍率でのみ見える金メッキ端子中段の極微線傷。',
        x: 0.69,
        y: 0.44,
        radius: 0.095,
        minZoom: 80,
        correctCausePartId: 'ult_stitch_die',
        guideHint: '80xまで拡大して右上側の極微線傷を特定。'
      },
      {
        id: 'ult_lock_micro_rub',
        label: 'アクチュエータ溝 微細傷（80x必須）',
        partType: 'terminal',
        desc: '超狭ピッチ端子根元の干渉傷。80xで慎重に探索が必要。',
        x: 0.62,
        y: 0.64,
        radius: 0.095,
        minZoom: 80,
        correctCausePartId: 'ult_insert_guide',
        guideHint: '80xで端子下寄りの微細傷を特定。'
      }
    ],
    causeCandidates: [
      { id: 'ult_entry_slot', name: '0.2mm導入スリットエッジ', note: 'ハウジング進入時の極微バリ箇所' },
      { id: 'ult_stitch_die', name: 'ステッチ超硬ダイ側面', note: '金メッキ端子へ接触する超硬圧入面' },
      { id: 'ult_insert_guide', name: 'アクチュエータ精密ガイド', note: '端子根元とロック部を位置決めする細溝' },
      { id: 'ult_emboss_heat', name: 'エンボスヒートシーラー', note: '梱包封止部（コネクタ端子へは非接触）' }
    ],
    polishSpots: [
      {
        id: 'ult_entry_slot',
        defectId: 'ult_edge_scuff',
        name: '0.2mm導入スリットエッジ',
        shortName: '導入溝',
        partShape: 'rail',
        symptom: '導入部擦れの原因（極微バリ・厳格公差）',
        tags: ['edge', 'burr', 'slot'],
        initialRa: 2.3,
        targetRa: 0.12,
        maxWearUm: 9.0,
        recommendedTools: ['fiber_stone', 'arkansas_stone'],
        guideNote: '公差幅が狭い！ファイバー砥石で丁寧に落とし、アルカンサスでRa 0.12以下へ仕上げろ。'
      },
      {
        id: 'ult_stitch_die',
        defectId: 'ult_micro_pin_a',
        name: 'ステッチ超硬ダイ側面',
        shortName: '超硬ダイ面',
        partShape: 'die',
        symptom: '金メッキ極微線傷の原因（鏡面必須）',
        tags: ['curve', 'punch', 'mirror'],
        initialRa: 1.6,
        targetRa: 0.06,
        maxWearUm: 8.0,
        recommendedTools: ['arkansas_stone', 'bench_grinder'],
        guideNote: '削りすぎは-25秒ロスだ！アルカンサスと緑バフ・青棒でRa 0.06以下の完全鏡面へ。'
      },
      {
        id: 'ult_insert_guide',
        defectId: 'ult_lock_micro_rub',
        name: 'アクチュエータ精密ガイド',
        shortName: '精密ガイド',
        partShape: 'guide',
        symptom: '端子根元微細傷の原因（細溝摺動面）',
        tags: ['flat', 'slide', 'mirror'],
        initialRa: 1.65,
        targetRa: 0.08,
        maxWearUm: 8.5,
        recommendedTools: ['oil_stone', 'arkansas_stone', 'bench_grinder'],
        guideNote: 'オイルストーンで軽く当たりを取ったら、すぐアルカンサスか緑バフへ切り替えてRa 0.08以下へ。'
      }
    ]
  }
]);

export const MACHINE_MAP = Object.freeze(Object.fromEntries(MACHINES.map(m => [m.id, m])));

export const HIKICHI_LINES = Object.freeze({
  title: {
    mood: 'neutral',
    text: 'おう新人、ぼさっと突っ立ってんな。松江精密の自動機は0.01mmと納期が命だ。1号機から5号機まで体で叩き込め。'
  },
  degrease_start: {
    mood: 'neutral',
    text: '入荷パーツはアルミ缶のアイソゾールに浸して、ブラシで穴の油まで落とせ。最後はエアガンで一滴残らず飛ばせよ。'
  },
  degrease_dipped: {
    mood: 'smirk',
    text: 'よし、液に沈んだな。そのまま缶の中を指で3〜4往復ブラシ洗いしてボルト穴の油まで溶かし出せ！'
  },
  degrease_brushed: {
    mood: 'smirk',
    text: '油は抜けたな！引き上げたパーツにエアガンを当てて、アイソゾールを一滴残らず吹き飛ばせ！'
  },
  degrease_need_dip: {
    mood: 'glare',
    text: '乾いたまま擦ってどうすんだ！まずは①アルミ缶のアイソゾールへパーツを浸せ。'
  },
  degrease_need_brush: {
    mood: 'glare',
    text: 'まだ油が残ってんぞ！先に②液中でブラシ洗浄を100%にしてからエアガンで乾かせ。'
  },
  degrease_good: {
    mood: 'approve',
    text: 'よし、一滴も残らずヘアラインが光ってるな。下ごしらえをサボる奴は一生二流だ。'
  },
  assembly_start: {
    mood: 'neutral',
    text: '「設計図（組図）」でPOS順と指定ボルト（径×長さ）を確認しろ。ユニットを置いたら穴に合うボルトを選んでPB六角で締めろ。'
  },
  assembly_select_bolt: {
    mood: 'neutral',
    text: 'よし載ったな。穴の径と深さ・組図を見て、合う六角ボルト（径×長さ）を選んで長押しで本締めしろ。'
  },
  assembly_wrong_order: {
    mood: 'angry',
    text: 'おい、設計図（組図）をよく見ろ！順番も位置も違ってんじゃねぇか！'
  },
  bolt_too_thick: {
    mood: 'angry',
    text: '太すぎて穴に入らねぇぞ！穴径と組図を見直せ！'
  },
  bolt_too_thin: {
    mood: 'glare',
    text: 'スカスカでネジ山が噛まねぇぞ！ワンサイズ上げろ！'
  },
  bolt_too_long: {
    mood: 'angry',
    text: '長すぎて底突きしてるぞ！タップ潰す気か！'
  },
  bolt_too_short: {
    mood: 'glare',
    text: '短すぎてネジ山が掛からねぇ！稼働振動で即緩むぞ！'
  },
  assembly_torque_ok: {
    mood: 'smirk',
    text: 'おっ、ボルト選定も手首の止め方も悪くねぇな。ガタもなく歪みもねぇ、次のPOSへ行くぞ。'
  },
  assembly_torque_bad: {
    mood: 'angry',
    text: 'バカヤロウ！締めすぎても緩すぎても搬送が狂うんだよ。長押しを緑帯で離せ！'
  },
  height_start: {
    mood: 'neutral',
    text: '①ブロックは各サイズ1個ずつで基準を積み、②ピックの針を0.000mmへ追い込め。最後は③シックで隙間確認だ。'
  },
  height_blocks_ok: {
    mood: 'smirk',
    text: 'ブロックのリンギングはピタリだな。次は②ピックで針を公差内へ追い込め。'
  },
  height_pick_ok: {
    mood: 'approve',
    text: '公差内にピタリと収まったな。よし、③シックを隙間に差し込んで感触を確かめろ。'
  },
  height_gap_tight: {
    mood: 'glare',
    text: '引っ掛かって入らねぇだろ！厚いシックを無理に突っ込むな、レールに傷がつくぞ。'
  },
  height_gap_loose: {
    mood: 'neutral',
    text: 'スカスカだな。もう一段厚いシックでシブい引き抜き感の番手を探せ。'
  },
  height_gap_ok: {
    mood: 'approve',
    text: 'スッと入ってちょうど良いシブい引き抜き感…その感触を指先に覚え込ませろ。'
  },
  inspect_start: {
    mood: 'neutral',
    text: '流れたコネクタをピンセットで摘んで顕微鏡に載せろ。40x・80xでモールドと金メッキ端子を隅まで見ろ。'
  },
  inspect_found: {
    mood: 'smirk',
    text: 'よく見つけたな！その傷を放置して1万個流したら全数クレームだ。残りも見逃すな。'
  },
  inspect_all_found: {
    mood: 'approve',
    text: 'よし、全部見つけたな！原因の部品を特定して、鏡面まで磨き上げろ。'
  },
  inspect_need_zoom: {
    mood: 'glare',
    text: '倍率が足りねぇよ。メッキの極細線傷は40xや80xまで上げなきゃ見えねぇぞ。'
  },
  polish_cause_wrong: {
    mood: 'angry',
    text: 'おい、傷の位置と構造をよく見ろ！そこじゃコネクタの傷付いた場所と当たらねぇだろ。'
  },
  polish_start: {
    mood: 'neutral',
    text: 'バイス固定で手仕上げ研磨だ。バリと加工目を落として鏡面にしろ。最後は緑バフ・青棒の両頭グラインダーも使えよ。'
  },
  polish_overcut: {
    mood: 'angry',
    text: 'ああっ、やりやがったな！！削りすぎて寸法公差オーバーだ！部品再手配で納期ロスだコラ！'
  },
  polish_spot_done: {
    mood: 'approve',
    text: 'おぉ…いい艶出てるじゃねぇか。爪も引っ掛からねぇ鏡面だ。その調子だぞ。'
  },
  vision_start: {
    mood: 'neutral',
    text: '最後はギャップカメラの画像検査ティーチングだ。①照明・ピント → ②検査枠・しきい値 → ③限度見本テストの順に決めろ。'
  },
  vision_optics_ok: {
    mood: 'smirk',
    text: 'よし、金メッキの白飛びも影潰れもねぇクッキリ映像だ。次は②検査枠(ROI)としきい値を合わせろ。'
  },
  vision_roi_ok: {
    mood: 'smirk',
    text: 'ROI位置としきい値が入ったな。③限度見本テストで良品＝OK・不良＝NGになるか確かめろ。'
  },
  vision_too_dark: {
    mood: 'glare',
    text: '暗すぎて端子の影が潰れてんぞ！リング照明の光量を上げろ。'
  },
  vision_overexposed: {
    mood: 'glare',
    text: '明るすぎて金メッキが白飛びしてんじゃねぇか！照明を少し絞れ。'
  },
  vision_blur: {
    mood: 'glare',
    text: 'ピンボケでエッジが読めねぇぞ！ピントをクッキリ合わせろ。'
  },
  vision_roi_off: {
    mood: 'angry',
    text: '検査枠(ROI)が端子ギャップからズレてるぞ！緑の枠を中央の端子列へ合わせろ。'
  },
  vision_threshold_loose: {
    mood: 'angry',
    text: '甘すぎて不良見本が素通りしたぞ！しきい値を上げて不良を確実に弾け！'
  },
  vision_threshold_strict: {
    mood: 'angry',
    text: '厳しすぎて良品まで弾いてんぞ（過検出）！そのまま流すと1万個テストでNG率が跳ね上がるぞ！'
  },
  vision_sample_pass: {
    mood: 'approve',
    text: 'よし、良品＝OK・不良＝NGでピタリ判別できたな！これで10,000個エンボス梱包へ進めるぞ。'
  },
  overtime_enter: {
    mood: 'angry',
    text: 'おい、17:30回ったぞ！定時オーバー、残業突入だ！22:00の出荷便に間に合わせろ、手を止めんな！'
  },
  delivery_missed: {
    mood: 'angry',
    text: '22:00だ…出荷便が出ちまったぞ！いくら綺麗に組んでも納期を落としたらプロ失格だ。段取りを見直せ！'
  },
  emboss_ready: {
    mood: 'neutral',
    text: 'さぁ本番だ。10,000個エンボス梱包テスト回すぞ。合格基準以下でピタリと通せ、気合い入れろ！'
  },
  emboss_running: {
    mood: 'smirk',
    text: 'いい音で回ってやがるな…目を離すな、カウンタが10,000打つまで気が抜けねぇぞ。'
  },
  emboss_running_ng: {
    mood: 'angry',
    text: 'おい！NGが跳ね上がってるぞ！研磨か高さ調整、それとも画像検査の過検出か！？'
  },
  emboss_pass_ontime: {
    mood: 'approve',
    text: '……ふん、合格基準クリアでしかも定時内出荷か。たいしたもんだ新人、今日は胸張って定時で帰れ！'
  },
  emboss_pass_overtime: {
    mood: 'approve',
    text: '……よし、残業にはなったが出荷便には間に合ったな。品質基準クリア、合格だ。一服して帰るぞ。'
  },
  emboss_fail: {
    mood: 'angry',
    text: '合格ラインを超えたな、差し戻しだ！不良内訳を見て該当工程へ戻れ。妥協した機械は客先に出せねぇんだよ。'
  },
  stage5_graduation: {
    mood: 'approve',
    text: '……5号機を0.50%以下で通しやがったか。もう俺が教えることはねぇ。今日で1年目卒業、胸を張って一人前の自動機組立エンジニアを名乗れ！'
  },
  stage5_graduation_master: {
    mood: 'approve',
    text: '……5号機を定時内かつ0.50%以下で出荷だと！？化け物かよお前……認めざるを得ねぇな。「特級職人」だ。松江精密の看板を背負ってけ！'
  }
});
