// ゲーム③「作業ゲーム」施設名・登場人物・家財アイテム（棺桶型？？？含む）・セリフ一元管理（v0.8.0）
// ※施設名・キャラクター・アイテム種別・特別称号はすべて本ファイルで1か所管理

export const PACKER_LOCATIONS = Object.freeze({
  cityHall: {
    id: 'city_hall',
    name: '松江市役所（福祉事務所）',
    shortName: '市役所',
    signText: '松江市役所（福祉事務所）'
  },
  apartment: {
    id: 'apartment',
    name: '不在アパート 102号室',
    shortName: 'アパート',
    signText: '不在アパート 102号室'
  },
  plant: {
    id: 'eco_clean',
    name: 'エコクリーン松江',
    shortName: 'エコクリーン松江',
    signText: 'エコクリーン松江 清掃工場'
  }
});

export const PACKER_CHARACTER = Object.freeze({
  id: 'sato',
  name: 'サトウ',
  role: '福祉ケースワーカー',
  org: PACKER_LOCATIONS.cityHall.name,
  profile: '市役所ベスト＆軍手装備・生活保護ケース担当'
});

export const MYSTERY_SPECIAL_TITLE = Object.freeze({
  badge: '見なかったことにした男',
  comment: 'あの細長い木箱「？？？」を迷わずパッカーで圧縮して業務を完遂したプロ根性（？）に敬意を表します。'
});

// 家財・ゴミ種別（目安レンジのみ表示し、実重量はレンジ内ランダム整数決定・非公開）
export const PACKER_ITEM_TYPES = Object.freeze({
  bag: {
    type: 'bag',
    name: '可燃ゴミ袋',
    shortName: 'ゴミ袋',
    rangeLabel: '目安 8〜14kg',
    minKg: 8,
    maxKg: 14,
    isMystery: false,
    colorHex: 0x38bdf8,
    accentHex: 0x0284c7
  },
  cardboard: {
    type: 'cardboard',
    name: '古紙・段ボール束',
    shortName: '段ボール束',
    rangeLabel: '目安 10〜16kg',
    minKg: 10,
    maxKg: 16,
    isMystery: false,
    colorHex: 0xd99b52,
    accentHex: 0x92400e
  },
  futon: {
    type: 'futon',
    name: '湿った古い布団',
    shortName: '古い布団',
    rangeLabel: '目安 15〜22kg',
    minKg: 15,
    maxKg: 22,
    isMystery: false,
    colorHex: 0x94a3b8,
    accentHex: 0x475569
  },
  appliance: {
    type: 'appliance',
    name: '壊れた小型家電',
    shortName: '壊れた家電',
    rangeLabel: '目安 18〜26kg',
    minKg: 18,
    maxKg: 26,
    isMystery: false,
    colorHex: 0x64748b,
    accentHex: 0xef4444
  },
  shelf: {
    type: 'shelf',
    name: '木製カラー棚',
    shortName: '木製棚',
    rangeLabel: '目安 22〜30kg',
    minKg: 22,
    maxKg: 30,
    isMystery: false,
    colorHex: 0x8b5a2b,
    accentHex: 0x5c3a1a
  },
  mystery: {
    type: 'mystery',
    name: '？？？',
    shortName: '？？？',
    rangeLabel: '目安 50〜70kg',
    minKg: 50,
    maxKg: 70,
    isMystery: true,
    colorHex: 0x4a2c1a,
    accentHex: 0xd4af37
  }
});

// 不在アパート102号室（x ∈ [-6.8, 6.8], z ∈ [-35.4, -26.2]）内の14個配置
// ※奥の畳隅（x = -4.6, z = -33.4）に必ず棺桶型「？？？」を1つ配置
export const APARTMENT_ITEM_LAYOUT = Object.freeze([
  { id: 'item_01', type: 'bag', x: -2.2, z: -27.8 },
  { id: 'item_02', type: 'bag', x: 2.1, z: -27.8 },
  { id: 'item_03', type: 'cardboard', x: -4.4, z: -28.6 },
  { id: 'item_04', type: 'cardboard', x: 4.5, z: -28.6 },
  { id: 'item_05', type: 'bag', x: -0.4, z: -29.6 },
  { id: 'item_06', type: 'futon', x: -4.6, z: -30.8 },
  { id: 'item_07', type: 'futon', x: 0.4, z: -31.5 },
  { id: 'item_08', type: 'appliance', x: 4.6, z: -30.8 },
  { id: 'item_09', type: 'bag', x: 2.3, z: -29.8 },
  { id: 'item_10', type: 'cardboard', x: -2.4, z: -31.4 },
  { id: 'item_mystery', type: 'mystery', x: -4.6, z: -33.4 },
  { id: 'item_12', type: 'appliance', x: -0.8, z: -33.6 },
  { id: 'item_13', type: 'futon', x: 2.2, z: -33.5 },
  { id: 'item_14', type: 'shelf', x: 4.8, z: -33.5 }
]);

// 簡潔で全文が必ず1画面内に収まるセリフ辞書（省略ゼロ）
export const PACKER_DIALOGUES = Object.freeze({
  phase1_start: {
    mood: 'neutral',
    text: '市役所から出発だ！交差点を北へ曲がり橋を渡って、北側住宅街の不在アパートを目指そう。'
  },
  phase1_parked: {
    mood: 'smile',
    text: '不在アパート前に停まった！降車して100〜150kg目安で部屋を片付けよう。'
  },
  phase1_left_bay: {
    mood: 'sweat',
    text: '駐車枠から外れた。もう一度アパート前の黄色枠へパッカー車を停め直そう。'
  },
  phase2_enter_room: {
    mood: 'neutral',
    text: '入口から室内へ入り家財を運ぼう。100kg未満は出発不可、150kg超過は過積載だ。'
  },
  phase2_picked: {
    mood: 'neutral',
    text: '持ち上げた。重さの感触を覚えつつパッカー後部へ運び、投入ボタンを押そう。'
  },
  phase2_picked_mystery: {
    mood: 'sweat',
    text: 'なんだこの細長い木箱……形がどう見ても……。尋常じゃなく重い！深く考えずパッカーへ運ぼう！'
  },
  phase2_loaded_light: {
    mood: 'neutral',
    text: 'パッカーで圧縮完了。車体はまだ軽い。100kg以上になるようもう少し運ぼう。'
  },
  phase2_loaded_mid: {
    mood: 'smile',
    text: 'ズッシリきた。100kgは超えた手応えだが150kg超過で不動になる。慎重に見極めよう。'
  },
  phase2_loaded_heavy: {
    mood: 'sweat',
    text: 'サスがかなり沈んで車体がきしんでいる！150kg限界スレスレだ、出発も検討しよう。'
  },
  phase2_loaded_mystery: {
    mood: 'sweat',
    text: 'パッカーで圧縮したぞ……見なかったことにしよう。サスが一気に沈んだ！'
  },
  phase2_under_quota: {
    mood: 'warn',
    text: 'まだ100kgに届いていない感触だ！最低100kg以上積まないと片付けノルマ未達で出発できない。'
  },
  phase3_drive_plant: {
    mood: 'neutral',
    text: '積込完了！積荷で車体が重くブレーキも伸びる。東の橋を渡りエコクリーン松江へ向かおう。'
  },
  phase4_pit_approach: {
    mood: 'neutral',
    text: 'エコクリーン松江へ到着！北の投入ピットへバックで後部を合わせ、距離ソナーを見ながら投入だ。'
  },
  phase4_pit_ready: {
    mood: 'smile',
    text: 'ソナー反応ベスト位置！角度も真っ直ぐだ。安全を確認して「荷台を上げて投入」しよう。'
  },
  phase4_too_far: {
    mood: 'sweat',
    text: 'まだピットに届かない。上空視点と距離ソナーを見ながら、北の黄色枠の奥へバックで寄せよう。'
  },
  phase4_dump_done: {
    mood: 'smile',
    text: 'ピットへ安全に排出完了！そのまま南側の銀色トラックスケールへ進み重量を申告しよう。'
  },
  phase5_on_scale: {
    mood: 'neutral',
    text: 'トラックスケールに乗った。運んだ品目の重さを思い出し、誤差±10kg以内で総重量を申告しよう！'
  },
  traffic_bump: {
    mood: 'warn',
    text: 'ヒヤリハット！一般車と接触してしまった。交差点は信号と周囲をよく見て安全運転で行こう！'
  },
  gameover_overload: {
    mood: 'warn',
    text: '過積載（150kg超過）でサスが破損し車両不動！欲張りすぎた…。次は重さをよく見極めよう。'
  },
  gameover_pit_overrun: {
    mood: 'warn',
    text: 'あっ、車止めを越えてピットへ転落した！バックの寄せすぎは厳禁だ。上空視点とソナーを使おう。'
  },
  gameover_pit_unsafe: {
    mood: 'warn',
    text: '斜めのまま荷台を上げて重心が崩れ、ピットへ転落した！真っ直ぐ揃えてから投入しよう。'
  },
  gameover_weight_miss: {
    mood: 'warn',
    text: '計量誤差が±10kgを超えてしまい再検査に…。運んだ家財の目安とサスの沈みを覚えておこう。'
  },
  clear_success: {
    mood: 'smile',
    text: '計量報告バッチリ合格！松江の街を走り抜け、片付けから搬入まで見事に完了だ。'
  },
  clear_mystery_success: {
    mood: 'smile',
    text: '計量報告バッチリ合格！あの「？？？」も含めて何事もなかったかのように業務完了だ！'
  }
});
