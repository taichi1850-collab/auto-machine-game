// ゲーム②「メッキ廃液回収シミュレーター」データ一元管理モジュール
// ※社名・工場名・登場人物・タンク種別・セリフはすべて本ファイルで1か所管理

export const WASTE_COMPANY = Object.freeze({
  name: '三晃エコ環境株式会社',
  shortName: '三晃エコ環境',
  division: '産業廃棄物収集運搬課',
  vehicleName: '大型バキュームカー（8t吸引車）',
  plantName: '三晃エコ処理センター',
  manifestCode: 'JWNET-2026-SMN-0482'
});

export const CLIENT_FACTORY = Object.freeze({
  name: '松江精密工業株式会社',
  shortName: '松江精密工業',
  yardName: '東側メッキ廃液ヤード'
});

// 登場人物定義（※オガワは役職なし・一般担当）
export const CHARACTERS = Object.freeze({
  ogawa: {
    id: 'ogawa',
    name: 'オガワ',
    role: '担当（30歳）',
    company: WASTE_COMPANY.shortName,
    profile: '30歳・担当・メガネ・ふくよか体型（松江弁）'
  },
  adachi: {
    id: 'adachi',
    name: 'アダチ主任',
    role: '松江精密 立会者',
    company: CLIENT_FACTORY.shortName,
    profile: '50歳・高身長細身・メガネなし・作業着'
  }
});

// Phase 1：出庫前チェック＆積込装備（ヒアリング回答：保護具＋吸着マット＋カラーコーン＋120mm/100kg黒ホース）
export const DEPARTURE_CHECKS = Object.freeze([
  {
    id: 'ppe',
    shortName: '保護具',
    name: '耐薬品保護具（ヘルメット・耐薬品手袋・長靴）',
    desc: 'メッキ廃液は皮膚付着厳禁。メガネの上から飛散も警戒してフル装備。'
  },
  {
    id: 'mat',
    shortName: '吸着マット',
    name: '漏洩対策・吸着マット',
    desc: '継手からの滴下・万一の漏れを即吸収するための必携マット。'
  },
  {
    id: 'cones',
    shortName: 'カラーコーン',
    name: '安全区画カラーコーン＆バー',
    desc: '工場構内での安全区画を明示し、作業中の立入を防止する。'
  },
  {
    id: 'hose',
    shortName: '120mm黒ホース',
    name: '120mm黒吸引ホース（約100kg）＆カムロック継手',
    desc: '極太黒ホースとカムロック金具・盲キャップのパッキン割れを点検。'
  }
]);

// Phase 3：アダチ主任との立会確認3項目（ヒアリング回答 Q4 準拠）
export const WITNESS_CHECKS = Object.freeze([
  {
    id: 'manifest',
    shortName: '電子マニフェスト',
    name: '電子マニフェスト登録・品目確認',
    detail: `登録番号 ${WASTE_COMPANY.manifestCode}／品目：廃酸（酸性メッキ廃液）`
  },
  {
    id: 'volume',
    shortName: '予定量・残量',
    name: '回収予定量＆車載タンク残量確認',
    detail: '回収予定 1,800L ／ バキューム車空き容量 4,000L（積載OK）'
  },
  {
    id: 'cones',
    shortName: '安全区画',
    name: '駐車位置＆カラーコーン安全区画設置',
    detail: '東側ヤード指定枠へ停車確認、車両周囲へカラーコーン設置。'
  }
]);

// 廃液ヤードの3基タンク（混触厳禁ギミック：指定タンク以外は接続即ブロック）
export const WASTE_TANKS = Object.freeze([
  {
    id: 'tank_acid',
    code: 'T-01',
    name: '酸性メッキ廃液（ニッケル・硫酸系）',
    shortName: 'T-01 酸性メッキ',
    chemicalTag: '廃酸 pH 1.8',
    isTarget: true,
    volumeL: 1800,
    x: 4.4,
    z: -5.4,
    colorHex: 0x0ea5e9,
    badgeColor: '#38bdf8',
    hazardNote: '本日の回収対象。底にスラッジ（沈殿泥）が溜まっており泡立ちやすい。'
  },
  {
    id: 'tank_alkali',
    code: 'T-02',
    name: 'アルカリ脱脂廃液（強アルカリ）',
    shortName: 'T-02 アルカリ',
    chemicalTag: '廃アルカリ pH 12.6',
    isTarget: false,
    volumeL: 1400,
    x: 7.6,
    z: -5.4,
    colorHex: 0xf59e0b,
    badgeColor: '#f59e0b',
    hazardNote: '混触危険！酸性廃液と混ぜると急激な中和発熱・有害ミスト発生。'
  },
  {
    id: 'tank_chrome',
    code: 'T-03',
    name: 'クロム系メッキ廃液（特定有害）',
    shortName: 'T-03 クロム系',
    chemicalTag: '特管廃液 Cr6+',
    isTarget: false,
    volumeL: 950,
    x: 10.8,
    z: -5.4,
    colorHex: 0xef4444,
    badgeColor: '#ef4444',
    hazardNote: '混触・混合厳禁！専用分別回収のため本日の混載・吸引は絶対NG。'
  }
]);

export const TANK_MAP = Object.freeze(Object.fromEntries(WASTE_TANKS.map(t => [t.id, t])));

// セリフ定義（オガワ＝語尾「〜けん」・役職なし担当／アダチ主任＝落ち着いた現場立会者）
export const WASTE_DIALOGUES = Object.freeze({
  garage_start: {
    speaker: 'ogawa',
    mood: 'neutral',
    text: '今日も松江精密工業さんへメッキ廃液の回収に行くけん。出庫前に保護具と吸着マット、120mm黒ホースを確認しとくけんね。'
  },
  garage_ready: {
    speaker: 'ogawa',
    mood: 'smile',
    text: 'よし、吸着マットもカムロックもバッチリだけん！大型バキュームカー発進するけんね。'
  },
  drive_start: {
    speaker: 'ogawa',
    mood: 'neutral',
    text: '松江精密工業さんの構内に入ったけん。黄色の指定駐車枠へバキュームカーを停めてから降車するけんね。'
  },
  drive_parked: {
    speaker: 'ogawa',
    mood: 'smile',
    text: 'よし、指定枠にビシッと停まったけん！「降車する」を押してアダチ主任のところへ挨拶に行くけん。'
  },
  drive_not_parked: {
    speaker: 'ogawa',
    mood: 'sweat',
    text: 'まだ黄色い指定駐車枠に入ってないけん！もう少し枠の中まで車を入れてから降りるけんね。'
  },
  foot_walk_to_adachi: {
    speaker: 'ogawa',
    mood: 'neutral',
    text: '降車完了だけん。ヤード脇のアダチ主任のそばまで歩いて行って、回収タンクと書類を確認するけん。'
  },
  witness_ask_tank: {
    speaker: 'ogawa',
    mood: 'neutral',
    text: 'アダチ主任、お疲れ様です！三晃エコ環境のオガワですけん。今日は「どのタンクすいますか？」'
  },
  witness_adachi_reply: {
    speaker: 'adachi',
    mood: 'neutral',
    text: 'お疲れさん、オガワくん。今日は一番左の「T-01 酸性メッキ廃液（1,800L）」だ。隣のアルカリやクロムと絶対に混ぜないようにな。まず書類と区画を確認しよう。'
  },
  witness_done: {
    speaker: 'adachi',
    mood: 'approve',
    text: 'よし、電子マニフェスト・残量・カラーコーン区画すべてOKだ。廃液は皮膚につけないよう、吸着マットを敷いてからホースを繋いでくれ。'
  },
  connect_start: {
    speaker: 'ogawa',
    mood: 'neutral',
    text: 'まずは車体後部から120mm黒ホース（100kg）を持って、T-01の下に吸着マットを敷いてカムロックで繋ぐけんね。'
  },
  connect_mat_placed: {
    speaker: 'ogawa',
    mood: 'smile',
    text: 'よし、接続口の下に吸着マット敷いとくけんね。これで垂れても皮膚や地面につかんけん安心だわ。'
  },
  connect_hose_picked: {
    speaker: 'ogawa',
    mood: 'sweat',
    text: 'うおっ、この120mm黒ホース、100kgあるけん重いわ〜！足元見ながら T-01 酸性メッキタンクまで運ぶけんね。'
  },
  connect_wrong_tank: {
    speaker: 'adachi',
    mood: 'warn',
    text: 'おいオガワくん待て！そっちは別種廃液だ、混ぜたら混触危険でガスが出るぞ！一番左の「T-01 酸性メッキ廃液」へ繋いでくれ！'
  },
  connect_coupled: {
    speaker: 'ogawa',
    mood: 'neutral',
    text: 'T-01 へ差し込んだけん！あとはカムロックの左右レバーをカチッと締め込んで固定するけんね。'
  },
  connect_locked: {
    speaker: 'ogawa',
    mood: 'smile',
    text: 'カムロック左右ロック完了だけん！漏れもなさそうだわ。真空ポンプを回して吸引始めるけんね。'
  },
  suction_start: {
    speaker: 'ogawa',
    mood: 'neutral',
    text: 'ポンプ起動したけん！底のスラッジ詰まりと、泡立ちによるオーバーフローに気をつけてバルブ調整するけん。'
  },
  suction_clog: {
    speaker: 'ogawa',
    mood: 'sweat',
    text: 'うわっ、底に溜まったスラッジ（泥）が120mmホースに詰まったけん！ノズル揺すりか逆圧ブローで抜くけんね！'
  },
  suction_clog_cleared: {
    speaker: 'ogawa',
    mood: 'smile',
    text: 'ズボッと抜けたけん！流れが戻ったわ、このまま丁寧に吸うけんね。'
  },
  suction_foam_warn: {
    speaker: 'adachi',
    mood: 'warn',
    text: '泡が上がってきて満タン近いぞ！そのまま全開だとオーバーフローして飛び散る！バルブを絞ってくれ！'
  },
  suction_overflow: {
    speaker: 'adachi',
    mood: 'warn',
    text: '危ない、泡が吹きこぼれかけたぞ！皮膚につかないよう距離を取れ！バルブは絞ってゆっくり吸うんだ！'
  },
  suction_done: {
    speaker: 'ogawa',
    mood: 'smile',
    text: '1,800L きっちり吸い切ったけん！ここからがプロの腕の見せどころ、一滴もこぼさんようホースを片付けるけんね。'
  },
  cleanup_purged: {
    speaker: 'ogawa',
    mood: 'smile',
    text: '残液エア抜き＆持ち上げ水切りOKだけん！次はカムロック解除して盲キャップをはめるけんね。'
  },
  cleanup_capped: {
    speaker: 'ogawa',
    mood: 'neutral',
    text: '盲キャップ装着完了だけん！あとは重い100kgの黒ホースをバキューム車のラックへ綺麗に収納するけん。'
  },
  cleanup_stowed: {
    speaker: 'adachi',
    mood: 'approve',
    text: 'さすが三晃エコ環境のプロだな、一滴もこぼさず綺麗な片付けだ。処理場まで気をつけて帰ってくれ。'
  },
  result_perfect: {
    speaker: 'ogawa',
    mood: 'smile',
    text: '処理場へ無事帰還、計量・荷下ろし・電子マニフェスト完了報告まで完璧だけん！無事故ゼロ漏洩で気持ちいいわ〜！'
  },
  result_ok: {
    speaker: 'ogawa',
    mood: 'neutral',
    text: '処理場への荷下ろしと電子マニフェスト登録が終わったけん。次はヒヤリハットゼロを目指して完璧に決めるけんね。'
  },
  result_ng: {
    speaker: 'adachi',
    mood: 'warn',
    text: '混触ミスやオーバーフローは重大事故につながる。基本の「混ぜない・こぼさない・確認徹底」をもう一度やり直そう。'
  }
});
