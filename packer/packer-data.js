// ゲーム③「作業ゲーム」施設名・登場人物・家財アイテム・セリフ一元管理（v0.7.0）
// ※施設名・キャラクター・アイテム種別はすべて本ファイルで1か所管理

export const PACKER_LOCATIONS = Object.freeze({
  cityHall: {
    id: 'city_hall',
    name: '市役所（福祉事務所）',
    shortName: '市役所',
    signText: '市役所（福祉事務所）'
  },
  apartment: {
    id: 'apartment',
    name: '不在アパート',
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

// 家財・ゴミ種別（目安レンジのみ表示し、実重量はレンジ内ランダム生成・非公開）
export const PACKER_ITEM_TYPES = Object.freeze({
  bag: {
    type: 'bag',
    name: '可燃ゴミ袋',
    shortName: 'ゴミ袋',
    rangeLabel: '目安 8〜14kg',
    minKg: 8,
    maxKg: 14,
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
    colorHex: 0x8b5a2b,
    accentHex: 0x5c3a1a
  }
});

// アパート室内（x∈[-6.6, 6.6], z∈[-11.0, -2.0]）に散乱配置する14個の初期レイアウト
export const APARTMENT_ITEM_LAYOUT = Object.freeze([
  { id: 'item_01', type: 'bag', x: -2.4, z: -3.6 },
  { id: 'item_02', type: 'bag', x: 2.2, z: -3.6 },
  { id: 'item_03', type: 'cardboard', x: -4.4, z: -4.2 },
  { id: 'item_04', type: 'cardboard', x: 4.5, z: -4.4 },
  { id: 'item_05', type: 'bag', x: -0.6, z: -5.4 },
  { id: 'item_06', type: 'futon', x: -4.6, z: -6.8 },
  { id: 'item_07', type: 'futon', x: 0.4, z: -7.5 },
  { id: 'item_08', type: 'appliance', x: 4.6, z: -6.6 },
  { id: 'item_09', type: 'bag', x: 2.3, z: -5.6 },
  { id: 'item_10', type: 'cardboard', x: -2.5, z: -7.4 },
  { id: 'item_11', type: 'shelf', x: -4.8, z: -9.4 },
  { id: 'item_12', type: 'appliance', x: -1.4, z: -9.5 },
  { id: 'item_13', type: 'futon', x: 2.1, z: -9.3 },
  { id: 'item_14', type: 'shelf', x: 4.8, z: -9.4 }
]);

// 簡潔で全文が必ず1画面内に収まるセリフ辞書（省略記号「…」ゼロ）
export const PACKER_DIALOGUES = Object.freeze({
  phase1_start: {
    mood: 'neutral',
    text: '市役所から出発だ。道路を東へ走り、中央の不在アパート前の黄色枠へ停めよう。'
  },
  phase1_parked: {
    mood: 'smile',
    text: '不在アパートの駐車枠に停まった。降車して室内の家財を100〜150kg目安で積み込もう。'
  },
  phase1_left_bay: {
    mood: 'sweat',
    text: '駐車枠から外れた。もう一度アパート前の黄色枠へパッカー車を停め直そう。'
  },
  phase2_enter_room: {
    mood: 'neutral',
    text: '入口から室内へ入り家財をパッカー後部へ積もう。100kg未満は出発不可、150kg超過は過積載だ。'
  },
  phase2_picked: {
    mood: 'neutral',
    text: '持ち上げた。重さの感触を覚えつつパッカー後部へ運び、投入ボタンを押そう。'
  },
  phase2_loaded_light: {
    mood: 'neutral',
    text: 'パッカーで圧縮完了。車体はまだ軽い。100kg以上になるようもう少し運ぼう。'
  },
  phase2_loaded_mid: {
    mood: 'smile',
    text: 'ズッシリきた。100kgは超えた手応えだが150kgを超えると不動になる。見極めが大事だ。'
  },
  phase2_loaded_heavy: {
    mood: 'sweat',
    text: 'サスがかなり沈んで車体がきしんでいる！もう150kg限界スレスレだ、出発も検討しよう。'
  },
  phase2_under_quota: {
    mood: 'warn',
    text: 'まだ100kgに届いていない感触だ！最低100kg以上積まないと片付けノルマ未達で出発できない。'
  },
  phase3_drive_plant: {
    mood: 'neutral',
    text: '積込完了。積荷で車体が重くなっている。道路を東へ走り、エコクリーン松江へ向かおう。'
  },
  phase4_pit_approach: {
    mood: 'neutral',
    text: 'エコクリーン松江へ到着。北側の深い投入ピットへバックで車体後部を合わせ、荷台を上げて投入だ。'
  },
  phase4_pit_ready: {
    mood: 'smile',
    text: '後部がピット適正ゾーンに入った！角度も真っ直ぐだ。安全を確認して「荷台を上げて投入」しよう。'
  },
  phase4_too_far: {
    mood: 'sweat',
    text: 'まだピットに届かない。上空視点も使いながら、後部を北の黄色枠の奥までバックで寄せよう。'
  },
  phase4_dump_done: {
    mood: 'smile',
    text: 'ピットへ安全に排出完了！そのまま前方（南側）の銀色トラックスケールへ移動し重量を申告しよう。'
  },
  phase5_on_scale: {
    mood: 'neutral',
    text: 'トラックスケールに乗った。運んだ品目の重さを思い出し、誤差±10kg以内で総重量を申告しよう！'
  },
  gameover_overload: {
    mood: 'warn',
    text: '過積載（150kg超過）でサスが破損し車両が動かない！欲張りすぎた…。次は重さをよく見極めよう。'
  },
  gameover_pit_overrun: {
    mood: 'warn',
    text: 'あっ、車止めを越えてピットへ転落した！バックの寄せすぎは厳禁だ。上空視点で縁を確認しよう。'
  },
  gameover_pit_unsafe: {
    mood: 'warn',
    text: '斜めのまま荷台を上げて重心が崩れ、ピットへ転落した！車体を真っ直ぐ揃えてから投入しよう。'
  },
  gameover_weight_miss: {
    mood: 'warn',
    text: '計量誤差が±10kgを超えてしまい再検査になった…。運んだ家財の目安と車体の沈みを覚えておこう。'
  },
  clear_success: {
    mood: 'smile',
    text: '計量報告バッチリ合格！不在アパートの片付けからエコクリーン松江への搬入まで完璧に完了だ。'
  }
});
