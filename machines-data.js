// 社名・製品名・工具14種・ステージ構成・ヒキチ先輩セリフの一元定義
// 将来の社名・号機名・工具名称の変更はこのファイルのみで完結する。

export const COMPANY = Object.freeze({
  name: '松江精密工業株式会社',
  division: 'コネクタ事業本部 製造一課 自動機組み立て係',
  protagonist: Object.freeze({
    age: 18,
    profile: '18歳・高卒・新入社員1年目',
    role: '自動機組み立て担当（見習い）'
  }),
  mentor: Object.freeze({
    id: 'hikichi',
    name: 'ヒキチ先輩',
    role: '指導係 / 自動機組立ベテラン',
    badge: '製造一課 指導係',
    profile: '高卒・元ヤンキー気質・喫煙者・作業帽は後ろ向き。口は荒いが手先と精度は工場随一。'
  })
});

export const TOOLS = Object.freeze([
  {
    id: 'isosol',
    name: 'アイソゾール',
    category: '洗浄',
    spec: '精密金属用 脱脂溶剤',
    desc: '入荷部品の防錆油を完全に落とす脱脂溶剤。拭き残すと後工程でコネクタ油シミ不良になる。',
    icon: 'spray'
  },
  {
    id: 'pb_hex',
    name: 'PB六角レンチ',
    category: '組立',
    spec: 'スイス製 精密六角棒スパナ',
    desc: 'ユニット固定用の高精度六角レンチ。指先の感覚で適正トルク帯にピタリと止める。',
    icon: 'wrench'
  },
  {
    id: 'hex_bolt',
    name: '六角ボルト',
    category: '組立',
    spec: 'M4 / M5 六角穴付ボルト',
    desc: '各ユニットを定盤ベースへ締結するボルト。緩みは振動ズレ、締めすぎはベース歪みを招く。',
    icon: 'bolt'
  },
  {
    id: 'block_gauge',
    name: 'ブロックゲージ',
    category: '測定',
    spec: '0級 鋼製ゲージブロック',
    desc: '複数のブロックをリンギングで積み上げ、ピックのゼロ点基準高さを厳密に作る。',
    icon: 'blocks'
  },
  {
    id: 'pick_gauge',
    name: 'ピック',
    category: '測定',
    spec: 'てこ式ダイヤルゲージ＋ハイトゲージ',
    desc: '1目盛り0.01mmの精密針で基準面との段差を読み取る。0.00mm（±0.01mm）が勝負。',
    icon: 'dial'
  },
  {
    id: 'thickness_gauge',
    name: 'シック',
    category: '測定',
    spec: 'シックネスゲージ 0.01〜0.50mm',
    desc: '極薄リーフをレール隙間に差し込み、引き抜き抵抗で正確なクリアランスを確認する。',
    icon: 'feeler'
  },
  {
    id: 'tweezers',
    name: 'ピンセット',
    category: '検査',
    spec: '非磁性 精密先細ピンセット',
    desc: '試運転で流したFPCコネクタを傷つけずに摘み上げ、顕微鏡ステージへ運ぶ。',
    icon: 'tweezers'
  },
  {
    id: 'microscope',
    name: '顕微鏡',
    category: '検査',
    spec: '実体顕微鏡 20x / 40x / 80x',
    desc: '肉眼では見えないモールド擦り傷やメッキ端子の極細線傷を拡大観察して特定する。',
    icon: 'microscope'
  },
  {
    id: 'diamond_file',
    name: 'ダイヤモンドヤスリ',
    category: '研磨（粗）',
    spec: '電着ダイヤ #400 / 粗削り用',
    desc: '大きなバリを素早く落とす。切削力が強いため、仕上げ域で使い続けると公差オーバーになる。',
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

export const MACHINES = Object.freeze([
  {
    id: 'miniflex_175_st_1',
    stageNumber: 1,
    code: 'MF-175-01',
    name: 'MINIFLEX 175-ST 1号機',
    subtitle: '研修機（ヒキチ先輩ナビ付き）',
    connectorSpec: '0.5mmピッチ FPCコネクタ（標準品）',
    difficulty: 'TRAINING',
    unlocked: true,
    guided: true,
    steps: ['degrease', 'assembly', 'inspect', 'polish', 'emboss'],
    degreaseParts: [
      { id: 'rail_entry_plate', name: '搬送レール入口ブロック', material: 'SKD11 焼入れ鋼', requiredStrokes: 14 },
      { id: 'base_guide', name: 'ガイド基準プレート', material: 'S50C 研磨仕上げ', requiredStrokes: 14 }
    ],
    assemblyUnits: [
      { id: 'feeder', name: 'パーツ供給部', slotX: 0.17, slotY: 0.36, bolts: 1, label: 'U1' },
      { id: 'rail', name: '搬送レール', slotX: 0.48, slotY: 0.36, bolts: 1, label: 'U2' },
      { id: 'emboss_unit', name: 'エンボス梱包部', slotX: 0.80, slotY: 0.36, bolts: 1, label: 'U3' }
    ],
    heightGap: null,
    defects: [
      {
        id: 'housing_burr',
        label: 'ハウジング側面 擦り傷',
        partType: 'housing',
        desc: 'モールド側面に鋭い一本の線傷。入口のエッジバリが当たっている。',
        x: 0.34,
        y: 0.44,
        radius: 0.13,
        minZoom: 40,
        correctCausePartId: 'rail_entry',
        guideHint: '顕微鏡を40x以上にして、黒いモールド左側の白い線傷をタップしろ。'
      }
    ],
    causeCandidates: [
      { id: 'rail_entry', name: '搬送レール入口エッジ', note: 'ワーク進入時の段差・微小バリ発生箇所' },
      { id: 'feeder_chute', name: '供給シュート底面', note: '振動送り面（今回は異常なし）' },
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
        guideNote: '最初はダイヤモンドヤスリでRa 1.2前後までバリを落とし、ファイバーストーンスティックに持ち替えてRa 0.25以下まで仕上げろ。'
      }
    ]
  },
  {
    id: 'miniflex_175_st_2',
    stageNumber: 2,
    code: 'MF-175-02',
    name: 'MINIFLEX 175-ST 2号機',
    subtitle: '実践機（全6工程・フル調整）',
    connectorSpec: '0.3mm狭ピッチ FPCコネクタ（金メッキ端子）',
    difficulty: 'PRODUCTION',
    unlocked: true,
    guided: false,
    steps: ['degrease', 'assembly', 'height_gap', 'inspect', 'polish', 'emboss'],
    degreaseParts: [
      { id: 'supply_base', name: '供給ユニットベース', material: 'S50C 研磨板', requiredStrokes: 15 },
      { id: 'transfer_rail', name: '精密搬送レール', material: 'SKD11 焼入れ鋼', requiredStrokes: 16 },
      { id: 'press_block', name: '圧入パンチホルダー', material: '超硬合金ラップ面', requiredStrokes: 15 }
    ],
    assemblyUnits: [
      { id: 'feeder', name: '供給部', slotX: 0.14, slotY: 0.36, bolts: 1, label: 'U1' },
      { id: 'rail', name: '搬送レール', slotX: 0.38, slotY: 0.36, bolts: 1, label: 'U2' },
      { id: 'press', name: '圧入部', slotX: 0.62, slotY: 0.36, bolts: 1, label: 'U3' },
      { id: 'emboss_unit', name: 'エンボス梱包部', slotX: 0.85, slotY: 0.36, bolts: 1, label: 'U4' }
    ],
    heightGap: {
      targetHeightMm: 24.35,
      initialHeightMm: 24.424,
      minHeightMm: 24.25,
      maxHeightMm: 24.45,
      targetGapMm: 0.05,
      specLabel: '圧入基準高さ 24.35mm（±0.01mm） / レール隙間 0.05mm'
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
        guideHint: 'モールド上側の擦れ跡を40x以上で観察して特定。'
      },
      {
        id: 'terminal_line_scratch',
        label: 'メッキ端子 鏡面線傷',
        partType: 'terminal',
        desc: '金メッキ端子に極細の引っ掻き傷。圧入パンチ側面の仕上げ不足。',
        x: 0.66,
        y: 0.56,
        radius: 0.11,
        minZoom: 80,
        correctCausePartId: 'press_punch',
        guideHint: '80xへ倍率を上げ、右側の金色端子上の極細線傷を特定。'
      }
    ],
    causeCandidates: [
      { id: 'guide_slide', name: 'ガイド摺動面', note: 'ハウジング上縁が滑走する精密平面' },
      { id: 'press_punch', name: '圧入パンチ側面', note: 'メッキ端子を押し込む曲面・側面エッジ' },
      { id: 'rail_entry', name: '搬送レール入口エッジ', note: '入口面取り部（2号機は加工済み）' },
      { id: 'tape_seal_head', name: 'トップテープ熱溶着ヘッド', note: '梱包後のカバーシール部' }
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
        guideNote: 'オイルストーンで平面の当たりを出し、アルカンサスストーンで削りすぎずにRa 0.14以下へ仕上げろ。'
      },
      {
        id: 'press_punch',
        defectId: 'terminal_line_scratch',
        name: '圧入パンチ側面',
        symptom: 'メッキ端子線傷の原因（曲面微細傷）',
        tags: ['curve', 'punch', 'mirror'],
        initialRa: 1.85,
        targetRa: 0.08,
        maxWearUm: 10.0,
        recommendedTools: ['router', 'bench_grinder'],
        guideNote: 'リューター（またはファイバーストーン）でR部の傷を落とし、最後は取り外して両頭グラインダー（緑のバフ／青棒）で鏡面（Ra 0.08以下）にしろ。'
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
    text: 'おう新人、ぼさっと突っ立ってんな。松江精密の自動機は0.01mmで泣く世界だ。まずは1号機から体で覚えろ。'
  },
  degrease_start: {
    mood: 'neutral',
    text: '入荷部品の防錆油はアイソゾールで根こそぎ落とせ。油が残ってりゃ出荷検査で一発アウトだぞ。'
  },
  degrease_wrong_tool: {
    mood: 'glare',
    text: '何持ってんだコラ！脱脂はアイソゾールを使えって教えただろ。'
  },
  degrease_good: {
    mood: 'approve',
    text: 'よし、キュッキュ鳴るくらい綺麗に落ちたな。こういう下ごしらえをサボる奴は一生二流だ。'
  },
  assembly_start: {
    mood: 'neutral',
    text: 'ベース図面の定位置にユニットを載せて、PB六角レンチと六角ボルトで締めろ。緑の適正トルク帯でピタッと止めろよ。'
  },
  assembly_torque_ok: {
    mood: 'smirk',
    text: 'おっ、手首の止め方が悪くねぇな。ガタもなく歪みもねぇ、上出来だ。'
  },
  assembly_torque_bad: {
    mood: 'angry',
    text: 'バカヤロウ！締めすぎても緩すぎても搬送が狂うんだよ。手加減ってもんを覚えろ！'
  },
  height_start: {
    mood: 'neutral',
    text: 'ブロックゲージで基準高さを積んで、ピックの針を0.00mm（±0.01mm）に追い込め。終わったらシックで隙間も測るぞ。'
  },
  height_blocks_ok: {
    mood: 'smirk',
    text: '基準ブロックの計算は合ってるな。次はピックを当てて微調整だ、息止めて追い込め。'
  },
  height_pick_ok: {
    mood: 'approve',
    text: 'ピタリ±0.01mm以内だな。よし、次はシックを隙間に通してクリアランスを確認しろ。'
  },
  height_gap_tight: {
    mood: 'glare',
    text: 'おい、厚すぎるシックを無理やり突っ込むな！レールに傷がつくだろ。薄い番手を選べ。'
  },
  height_gap_loose: {
    mood: 'neutral',
    text: 'スカスカだな。もう一段厚いシックで抵抗のあるドンピシャ番手を探せ。'
  },
  height_gap_ok: {
    mood: 'approve',
    text: 'スッと入って程よい引き抵抗…それが0.05mmの感触だ。忘れんなよ。'
  },
  inspect_start: {
    mood: 'neutral',
    text: 'テスト流ししたコネクタをピンセットで摘んで顕微鏡に乗せろ。倍率を上げてモールドもメッキ端子も見逃すな。'
  },
  inspect_found: {
    mood: 'smirk',
    text: 'よく見つけたな！その傷を放置して1万個流したら全数クレームだ。全部洗い出せ。'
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
    text: '原因が割れたら研磨だ。粗い砥石で削りすぎると公差オーバーで部品お釈迦だぞ。番手を落として鏡面に仕上げろ。'
  },
  polish_overcut: {
    mood: 'angry',
    text: 'ああっ、やりやがったな！！削りすぎて寸法公差オーバーだ！部品再手配して最初からやり直しだコラ！'
  },
  polish_spot_done: {
    mood: 'approve',
    text: 'おぉ…いい艶出てるじゃねぇか。爪も引っ掛からねぇ鏡面だ。その調子だぞ。'
  },
  emboss_ready: {
    mood: 'neutral',
    text: 'さぁ本番だ。10,000個エンボス梱包テスト回すぞ。不良率1.00%（100個）以下なら出荷合格だ。気合い入れろ！'
  },
  emboss_running: {
    mood: 'smirk',
    text: 'いい音で回ってやがるな…目を離すな、カウンタが10,000打つまで気が抜けねぇぞ。'
  },
  emboss_pass: {
    mood: 'approve',
    text: '……ふん、1.00%以下で出荷合格だ。よくやったな新人。一服したら次の号機も任せてやるよ。'
  },
  emboss_fail: {
    mood: 'angry',
    text: '1.00%超えたな、差し戻しだ！不良内訳をよく見て該当工程へ戻れ。妥協した機械は客先に出せねぇんだよ。'
  }
});
