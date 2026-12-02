// 社名・製品名・業界標準7ユニット・工具14種・ステージ構成・ヒキチ先輩セリフの一元定義
// 将来の名称変更はこの1ファイルだけで完結する。

export const COMPANY = Object.freeze({
  name: '松江精密工業株式会社',
  shortName: '松江精密工業',
  division: 'コネクタ事業本部 製造一課 自動機組み立て係',
  shortDivision: '製造一課 自動機組立係',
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
    boltSpec: 'M5 六角ボルト',
    torqueSpec: '68-86%',
    desc: '自動機全体の剛性を支える精密定盤＆架台ベース。すべての基準面になる。'
  },
  {
    id: 'feeder',
    name: 'パーツフィーダー',
    shortName: 'フィーダー',
    boltSpec: 'M4 六角ボルト',
    torqueSpec: '68-86%',
    desc: '螺旋トラック付き振動ボウルでモールド樹脂ハウジングを一定姿勢に整列供給する。'
  },
  {
    id: 'reel',
    name: 'リール',
    shortName: 'リール',
    boltSpec: 'M4 六角ボルト',
    torqueSpec: '68-86%',
    desc: 'フープ状に連なったメッキ加工金属端子を一定テンションで送り出す供給リール。'
  },
  {
    id: 'stitch',
    name: 'ステッチ',
    shortName: 'ステッチ',
    boltSpec: 'M4 六角ボルト',
    torqueSpec: '68-86%',
    desc: '金属端子をフープから切り離し、ハウジングの溝へ高速かつ正確に圧入する打込み部。'
  },
  {
    id: 'insert',
    name: 'インサート',
    shortName: 'インサート',
    boltSpec: 'M3 六角ボルト',
    torqueSpec: '68-86%',
    desc: 'ロック部品（アクチュエータ）や補強金具を精密シリンダーで挿入組付するユニット。'
  },
  {
    id: 'gap',
    name: 'ギャップ',
    shortName: 'ギャップ',
    boltSpec: 'M3 六角ボルト',
    torqueSpec: '68-86%',
    desc: 'カメラとリング照明で端子浮き・ピッチズレ・ギャップを全数画像検査するユニット。'
  },
  {
    id: 'emboss',
    name: 'エンボス',
    shortName: 'エンボス',
    boltSpec: 'M4 六角ボルト',
    torqueSpec: '68-86%',
    desc: '検査合格品をポケット付きエンボステープへ収納・熱圧着し、出荷リールへ巻き取る。'
  }
]);

export const UNIT_CATALOG_MAP = Object.freeze(Object.fromEntries(UNIT_CATALOG.map(u => [u.id, u])));

export const TOOLS = Object.freeze([
  {
    id: 'isosol',
    name: 'アイソゾール',
    shortName: 'アイソゾール',
    category: '洗浄',
    spec: '精密金属用 脱脂溶剤',
    desc: '入荷部品の防錆油へ噴射して油膜を浮かす脱脂溶剤。その後ウエスで完全に拭き取る。',
    icon: 'spray'
  },
  {
    id: 'pb_hex',
    name: 'PB六角レンチ',
    shortName: 'PB六角レンチ',
    category: '組立',
    spec: 'スイス製 精密六角棒スパナ',
    desc: 'ユニット固定用の高精度六角レンチ。長押し締付で適正トルク帯にピタリと止める。',
    icon: 'wrench'
  },
  {
    id: 'hex_bolt',
    name: '六角ボルト',
    shortName: '六角ボルト',
    category: '組立',
    spec: 'M3 / M4 / M5 六角穴付ボルト',
    desc: '各ユニットを定盤ベースへ締結するボルト。緩みは微振動、締めすぎはベース歪みを招く。',
    icon: 'bolt'
  },
  {
    id: 'block_gauge',
    name: 'ブロックゲージ',
    shortName: 'ブロック',
    category: '測定',
    spec: '0級 鋼製ゲージブロック',
    desc: '複数ブロックをリンギングで積み上げ、ピックのゼロ点基準高さを厳密に作る。',
    icon: 'blocks'
  },
  {
    id: 'pick_gauge',
    name: 'ピック',
    shortName: 'ピック',
    category: '測定',
    spec: 'てこ式ダイヤルゲージ＋ハイトゲージ',
    desc: '1目盛り0.01mmの精密針で基準面との段差を読み取る。0.000mm（±0.010mm）が勝負。',
    icon: 'dial'
  },
  {
    id: 'thickness_gauge',
    name: 'シック',
    shortName: 'シック',
    category: '測定',
    spec: 'シックネスゲージ 0.01〜0.50mm',
    desc: '極薄金属リーフをレール隙間に差し込み、引き抜き抵抗で正確なクリアランスを確認する。',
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

function buildMachineUnits(unitIds) {
  return unitIds.map((id, idx) => {
    const base = UNIT_CATALOG_MAP[id];
    const count = unitIds.length;
    const slotX = count === 1 ? 0.5 : 0.11 + (0.78 * idx) / (count - 1);
    return Object.freeze({
      ...base,
      posIndex: idx + 1,
      posLabel: `POS-${idx + 1}`,
      slotX,
      slotY: 0.46
    });
  });
}

export const MACHINES = Object.freeze([
  {
    id: 'miniflex_175_st_1',
    stageNumber: 1,
    code: 'MF-175-01',
    name: 'MINIFLEX 175-ST 1号機',
    subtitle: '研修機（4ユニット・先輩ナビ付き）',
    connectorSpec: '0.5mmピッチ FPCコネクタ（標準品）',
    difficulty: 'TRAINING',
    unlocked: true,
    guided: true,
    timeLimitSec: 240, // 150s定時 + 90s残業
    regularSec: 150,
    steps: ['degrease', 'assembly', 'inspect', 'polish', 'emboss'],
    degreaseParts: [
      { id: 'rail_entry_plate', name: 'フィーダー出口ブロック', material: 'SKD11 焼入れ鋼', requiredStrokes: 10 },
      { id: 'base_guide', name: 'ガイド基準プレート', material: 'S50C 研磨仕上げ', requiredStrokes: 10 }
    ],
    assemblyUnits: buildMachineUnits(['frame', 'feeder', 'stitch', 'emboss']),
    heightGap: null,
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
  {
    id: 'miniflex_175_st_2',
    stageNumber: 2,
    code: 'MF-175-02',
    name: 'MINIFLEX 175-ST 2号機',
    subtitle: '実践機（業界標準7ユニット・全6工程）',
    connectorSpec: '0.3mm狭ピッチ FPCコネクタ（金メッキ端子）',
    difficulty: 'PRODUCTION',
    unlocked: true,
    guided: false,
    timeLimitSec: 330, // 200s定時 + 130s残業
    regularSec: 200,
    steps: ['degrease', 'assembly', 'height_gap', 'inspect', 'polish', 'emboss'],
    degreaseParts: [
      { id: 'supply_base', name: '供給ユニットベース', material: 'S50C 研磨板', requiredStrokes: 10 },
      { id: 'transfer_rail', name: '精密搬送レール', material: 'SKD11 焼入れ鋼', requiredStrokes: 11 },
      { id: 'press_block', name: 'ステッチ圧入ホルダー', material: '超硬ラップ面', requiredStrokes: 10 }
    ],
    assemblyUnits: buildMachineUnits(['frame', 'feeder', 'reel', 'stitch', 'insert', 'gap', 'emboss']),
    heightGap: {
      targetHeightMm: 24.35,
      initialHeightMm: 24.424,
      minHeightMm: 24.25,
      maxHeightMm: 24.45,
      targetGapMm: 0.05,
      specLabel: '基準高さ 24.35mm（±0.010mm） / 隙間 0.05mm'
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
  {
    id: 'miniflex_210_pro_3',
    stageNumber: 3,
    code: 'MF-210-03',
    name: 'MINIFLEX 210-PRO 3号機',
    subtitle: '開発準備中（高速2列搬送・次期バージョン）',
    connectorSpec: '0.3mm 2列高速FPCコネクタ',
    difficulty: 'LOCKED',
    unlocked: false,
    steps: []
  },
  {
    id: 'highspeed_fpc_400_4',
    stageNumber: 4,
    code: 'HS-400-04',
    name: 'HIGH-SPEED FPC-400 4号機',
    subtitle: '開発準備中（画像検査連動・次期バージョン）',
    connectorSpec: '0.25mm 車載グレードFPCコネクタ',
    difficulty: 'LOCKED',
    unlocked: false,
    steps: []
  },
  {
    id: 'ultrapitch_02_5',
    stageNumber: 5,
    code: 'UP-020-05',
    name: 'ULTRA-PITCH 0.2MM 5号機',
    subtitle: '開発準備中（超狭ピッチ量産機・次期バージョン）',
    connectorSpec: '0.2mm 超狭ピッチ精密コネクタ',
    difficulty: 'LOCKED',
    unlocked: false,
    steps: []
  }
]);

export const MACHINE_MAP = Object.freeze(Object.fromEntries(MACHINES.map(m => [m.id, m])));

export const HIKICHI_LINES = Object.freeze({
  title: {
    mood: 'neutral',
    text: 'おう新人、ぼさっと突っ立ってんな。松江精密の自動機は0.01mmと納期が命だ。まずは1号機から体で覚えろ。'
  },
  degrease_start: {
    mood: 'neutral',
    text: '入荷部品の防錆油は、まずアイソゾールを吹き付けて浮かせてからウエスで拭き上げろ。油残しは即不良だぞ。'
  },
  degrease_sprayed: {
    mood: 'smirk',
    text: 'よし、油膜が浮いたな。ウエスに持ち替えて指でキュッキュと拭き上げろ！'
  },
  degrease_need_spray: {
    mood: 'glare',
    text: 'アイソゾール吹かずに乾拭きして油が落ちるかボケ！先に溶剤を吹き付けろ。'
  },
  degrease_good: {
    mood: 'approve',
    text: 'よし、ヘアラインが光るくらい綺麗に落ちたな。下ごしらえをサボる奴は一生二流だ。'
  },
  assembly_start: {
    mood: 'neutral',
    text: '「設計図（組図）」で順番とPOS位置を確認してユニットを載せろ。締付ボタン長押しでPB六角レンチを緑帯に止めろよ。'
  },
  assembly_wrong_order: {
    mood: 'angry',
    text: 'おい、設計図（組図）をよく見ろ！順番も位置も違ってんじゃねぇか！'
  },
  assembly_torque_ok: {
    mood: 'smirk',
    text: 'おっ、手首の止め方が悪くねぇな。ガタもなく歪みもねぇ、次のPOSへ行くぞ。'
  },
  assembly_torque_bad: {
    mood: 'angry',
    text: 'バカヤロウ！締めすぎても緩すぎても搬送が狂うんだよ。長押しを緑帯で離せ！'
  },
  height_start: {
    mood: 'neutral',
    text: '①ブロックで基準を積み、②ピックの針を0.000mm（±0.010mm）に追い込め。最後は③シックで隙間確認だ。'
  },
  height_blocks_ok: {
    mood: 'smirk',
    text: 'ブロックのリンギングは合ってるな。次は②ピックで針を0.000mmに追い込め。'
  },
  height_pick_ok: {
    mood: 'approve',
    text: 'ピタリ±0.010mm以内だな。よし、③シックを隙間に差し込んで感触を確かめろ。'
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
    text: 'スッと入ってちょうど良いシブい引き抜き感…それが0.05mmだ。忘れんなよ。'
  },
  inspect_start: {
    mood: 'neutral',
    text: '流れたコネクタをピンセットで摘んで顕微鏡に載せろ。40x・80xでモールドと金メッキ端子を隅まで見ろ。'
  },
  inspect_found: {
    mood: 'smirk',
    text: 'よく見つけたな！その傷を放置して1万個流したら全数クレームだ。残りも見逃すな。'
  },
  inspect_need_zoom: {
    mood: 'glare',
    text: '倍率が足りねぇよ。メッキの線傷は40xや80xまで上げなきゃ見えねぇぞ。'
  },
  polish_cause_wrong: {
    mood: 'angry',
    text: 'おい、傷の位置と構造をよく見ろ！そこじゃコネクタの傷付いた場所と当たらねぇだろ。'
  },
  polish_start: {
    mood: 'neutral',
    text: '原因が割れたら研磨だ。粗い工具で削りすぎると公差オーバーで部品再手配（-20秒）だぞ。番手を落として鏡面にしろ。'
  },
  polish_overcut: {
    mood: 'angry',
    text: 'ああっ、やりやがったな！！削りすぎて寸法公差オーバーだ！部品再手配で納期-20秒ロスだコラ！'
  },
  polish_spot_done: {
    mood: 'approve',
    text: 'おぉ…いい艶出てるじゃねぇか。爪も引っ掛からねぇ鏡面だ。その調子だぞ。'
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
    text: 'さぁ本番だ。10,000個エンボス梱包テスト回すぞ。不良率1.00%（100個）以下なら出荷合格だ。気合い入れろ！'
  },
  emboss_running: {
    mood: 'smirk',
    text: 'いい音で回ってやがるな…目を離すな、カウンタが10,000打つまで気が抜けねぇぞ。'
  },
  emboss_pass_ontime: {
    mood: 'approve',
    text: '……ふん、不良1.00%以下でしかも定時内出荷か。たいしたもんだ新人、今日は胸張って定時で帰れ！'
  },
  emboss_pass_overtime: {
    mood: 'approve',
    text: '……よし、残業にはなったが出荷便には間に合ったな。不良も1.00%以下、合格だ。一服して帰るぞ。'
  },
  emboss_fail: {
    mood: 'angry',
    text: '1.00%超えたな、差し戻しだ！不良内訳を見て該当工程へ戻れ。妥協した機械は客先に出せねぇんだよ。'
  }
});
