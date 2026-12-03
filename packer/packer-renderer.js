// ゲーム③「作業ゲーム」SVGキャラクター・アイコン・ミニGTA風スクエアレーダー・距離ソナー・昼間2Dフォールバック（OS絵文字ゼロ）
import {
  APARTMENT_BAY,
  APARTMENT_ROOM,
  DUMP_PIT,
  PACKER_WORLD_BOUNDS,
  TOWN_BLOCKS,
  TOWN_ROADS,
  TRAFFIC_INTERSECTIONS,
  TRUCK_SCALE
} from './packer-config.js';
import { PACKER_ITEM_TYPES, PACKER_LOCATIONS } from './packer-data.js';
import {
  evaluatePitAlignment,
  getCarriedItem,
  getSuspensionSagRatio,
  getWeightFeelHint
} from './packer-engine.js';

export function packerIconSvg(name, size = 15) {
  const s = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-ico" aria-hidden="true"`;
  switch (name) {
    case 'soundOn':
      return `<svg ${s}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.5a9 9 0 0 1 0 13"/></svg>`;
    case 'soundOff':
      return `<svg ${s}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;
    case 'truck':
      return `<svg ${s}><rect x="2" y="6" width="12" height="10" rx="1.5"/><path d="M14 9h5l3 4v3h-8Z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>`;
    case 'walk':
      return `<svg ${s}><circle cx="12" cy="5" r="2"/><path d="M9 20l2-6 3 2v4"/><path d="M9 11l3-2 3 3"/></svg>`;
    case 'box':
      return `<svg ${s}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9Z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>`;
    case 'dump':
      return `<svg ${s}><path d="M3 16l6-9h9l-4 9Z"/><path d="M14 19h7M17 15v6"/></svg>`;
    case 'scale':
      return `<svg ${s}><rect x="3" y="15" width="18" height="5" rx="1"/><path d="M12 15V7M8 9l4-2 4 2"/><circle cx="12" cy="11" r="2"/></svg>`;
    case 'horn':
      return `<svg ${s}><path d="M3 14v-4l11-4v12Z"/><path d="M14 10h3a2 2 0 0 1 0 4h-3"/><path d="M20 9a5 5 0 0 1 0 6"/></svg>`;
    default:
      return `<svg ${s}><circle cx="12" cy="12" r="9"/></svg>`;
  }
}

export function renderCaseworkerSvg(mood = 'neutral') {
  const brow =
    mood === 'warn'
      ? '<path d="M19 25l6 3M39 25l-6 3" stroke="#1e293b" stroke-width="2.1" stroke-linecap="round"/>'
      : mood === 'sweat'
        ? '<path d="M19 26l6-1M39 26l-6-1" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round"/>'
        : '<path d="M19 25h6M33 25h6" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round"/>';

  const mouth =
    mood === 'smile'
      ? '<path d="M24 37c2.4 3.2 7.6 3.2 10 0" stroke="#7c2d12" stroke-width="2.1" fill="none" stroke-linecap="round"/>'
      : mood === 'warn'
        ? '<ellipse cx="29" cy="38" rx="3.4" ry="2.6" fill="#7c2d12"/>'
        : mood === 'sweat'
          ? '<path d="M25 38c2-1.2 6-1.2 8 0" stroke="#7c2d12" stroke-width="2" fill="none" stroke-linecap="round"/>'
          : '<path d="M25 37.5h8" stroke="#7c2d12" stroke-width="2" stroke-linecap="round"/>';

  const sweatDrop =
    mood === 'sweat' || mood === 'warn'
      ? '<path d="M46 21c2 3.2 2.4 5.2 0 6.8-2.4-1.6-2-3.6 0-6.8Z" fill="#38bdf8"/>'
      : '';

  return `<svg viewBox="0 0 58 58" width="100%" height="100%" aria-hidden="true">
    <rect width="58" height="58" rx="8" fill="#131e2c"/>
    <path d="M8 58c2-12 10-16 21-16s19 4 21 16Z" fill="#1e3a5f"/>
    <path d="M22 42l7 10 7-10" fill="#e2e8f0"/>
    <rect x="33" y="47" width="9" height="5" rx="1" fill="#facc15"/>
    <rect x="25" y="38" width="8" height="6" rx="2" fill="#f1c59d"/>
    <circle cx="29" cy="28" r="13" fill="#f3caa4"/>
    <path d="M16 25c1-11 25-11 26 0-3-5-8-6-13-6s-10 1-13 6Z" fill="#1f2937"/>
    ${brow}
    <circle cx="23.5" cy="30" r="1.9" fill="#0f172a"/>
    <circle cx="34.5" cy="30" r="1.9" fill="#0f172a"/>
    ${mouth}
    ${sweatDrop}
  </svg>`;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBadge(ctx, x, y, text, borderColor, textColor, alignRight = false) {
  ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
  const tw = ctx.measureText(text).width;
  const bw = tw + 14;
  const bx = alignRight ? x - bw : x;
  drawRoundedRect(ctx, bx, y, bw, 22, 5);
  ctx.fillStyle = 'rgba(10, 18, 28, 0.88)';
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + 7, y + 11.5);
}

// 3D画面オーバーレイ HUD（ミニGTA風スクエアレーダー・ピット接近ソナー・アナログサス沈みバー）
// ※正確な現在積載kgは絶対に描画しない
export function drawPackerHud(canvas, session, feedback, nowMs) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(240, canvas.clientWidth || 360);
  const h = Math.max(160, canvas.clientHeight || 280);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // 左上：運転 / 徒歩 モード表示
  const kmh = Math.round(Math.abs(session.truck.speed) * 3.8);
  const leftText =
    session.controlMode === 'truck'
      ? `${session.truck.reversing ? 'REV' : 'DRIVE'} ${kmh} km/h`
      : 'ON FOOT (徒歩)';
  drawBadge(
    ctx,
    8,
    8,
    leftText,
    session.truck.reversing ? 'rgba(245, 158, 11, 0.85)' : 'rgba(56, 189, 248, 0.72)',
    session.truck.reversing ? '#fde68a' : '#e0f2fe'
  );

  // 右上：目的地＆状態バッジ（正確なkgは非表示）
  let rightText = '';
  let rightBorder = 'rgba(250, 204, 21, 0.8)';
  let rightColor = '#fef08a';
  if (session.phaseIndex === 0) {
    const dist = Math.hypot(session.truck.x - APARTMENT_BAY.cx, session.truck.z - APARTMENT_BAY.cz);
    rightText = session.truck.inAptBay ? 'アパート枠 OK (降車可)' : `アパートまで ${dist.toFixed(0)}m`;
    if (session.truck.inAptBay) {
      rightBorder = 'rgba(34, 197, 94, 0.85)';
      rightColor = '#86efac';
    }
  } else if (session.phaseIndex === 1) {
    const carried = getCarriedItem(session);
    const feel = getWeightFeelHint(session.cargo.loadedWeightKg);
    rightText = carried
      ? `運搬中: ${carried.shortName}(${carried.rangeLabel})`
      : `積込 ${session.cargo.loadedCount}個 / ${feel.level === 'critical' ? 'サス限界!' : feel.level === 'heavy' ? '車高沈下' : feel.level === 'quota_ok' ? 'ズッシリ' : '積込中'}`;
    if (feel.level === 'critical') {
      rightBorder = 'rgba(239, 68, 68, 0.9)';
      rightColor = '#fecaca';
    } else if (feel.level === 'quota_ok' || feel.level === 'heavy') {
      rightBorder = 'rgba(34, 197, 94, 0.85)';
      rightColor = '#86efac';
    }
  } else if (session.phaseIndex === 2) {
    const dist = Math.hypot(session.truck.x - 33.0, session.truck.z - 21.0);
    rightText = `エコクリーン松江まで ${dist.toFixed(0)}m`;
  } else if (session.phaseIndex === 3) {
    const pit = evaluatePitAlignment(session);
    if (pit.readyToDump) {
      rightText = 'ピット適正位置 OK!';
      rightBorder = 'rgba(34, 197, 94, 0.9)';
      rightColor = '#86efac';
    } else if (pit.unsafeIfDumped) {
      rightText = '危険: 車体角度ズレ!';
      rightBorder = 'rgba(239, 68, 68, 0.92)';
      rightColor = '#fecaca';
    } else {
      rightText = `北ピット縁まで ${pit.distToBrink.toFixed(1)}m`;
    }
  } else if (session.phaseIndex === 4) {
    rightText = session.truck.onScale ? '計量台 OK (重量申告)' : '南の銀色計量台へ移動';
    if (session.truck.onScale) {
      rightBorder = 'rgba(34, 197, 94, 0.9)';
      rightColor = '#86efac';
    }
  }
  drawBadge(ctx, w - 8, 8, rightText, rightBorder, rightColor, true);

  // 左下：工程4はピット接近アナログソナー、工程1〜3はサスペンション体感バー
  if (session.phaseIndex === 3 && !session.gameOver && !session.cargo.dumped) {
    const pit = evaluatePitAlignment(session);
    const bx = 8;
    const by = h - 46;
    const bw = 138;
    const bh = 38;
    const blinkOn = Math.sin(nowMs * 0.018) > 0;
    const zoneColor =
      pit.sonarZone === 'danger'
        ? blinkOn ? '#ef4444' : '#7f1d1d'
        : pit.sonarZone === 'best'
          ? '#a3e635'
          : pit.sonarZone === 'approach'
            ? '#22c55e'
            : '#38bdf8';
    const zoneLabel =
      pit.sonarZone === 'danger'
        ? pit.unsafeIfDumped ? '危険:斜め姿勢!' : '危険ギリギリ!停止'
        : pit.sonarZone === 'best'
          ? 'ベスト位置!投入OK'
          : pit.sonarZone === 'approach'
            ? '接近中 (ゆっくり)'
            : '遠 (バックで接近)';

    drawRoundedRect(ctx, bx, by, bw, bh, 6);
    ctx.fillStyle = 'rgba(10, 18, 28, 0.88)';
    ctx.fill();
    ctx.strokeStyle = zoneColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.font = '700 9.5px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`後部ソナー ${pit.distToBrink.toFixed(1)}m`, bx + 6, by + 4);

    // 4段階ソナーセグメント
    const closeness = Math.max(0, Math.min(1, 1 - pit.distToBrink / 6.5));
    const bars = 6;
    const segW = (bw - 12 - (bars - 1) * 3) / bars;
    for (let i = 0; i < bars; i++) {
      const lit = closeness >= (i + 0.3) / bars;
      ctx.fillStyle = lit ? zoneColor : '#1e293b';
      ctx.fillRect(bx + 6 + i * (segW + 3), by + 17, segW, 7);
    }

    ctx.font = '700 8.5px sans-serif';
    ctx.fillStyle = zoneColor;
    ctx.fillText(zoneLabel, bx + 6, by + 26);
  } else if (session.phaseIndex >= 1 && session.phaseIndex <= 3 && !session.cargo.dumped) {
    const sag = Math.min(1, getSuspensionSagRatio(session.cargo.loadedWeightKg));
    const bx = 8;
    const by = h - 38;
    const bw = 116;
    const bh = 30;
    drawRoundedRect(ctx, bx, by, bw, bh, 6);
    ctx.fillStyle = 'rgba(10, 18, 28, 0.86)';
    ctx.fill();
    ctx.strokeStyle = sag >= 0.9 ? 'rgba(239, 68, 68, 0.85)' : 'rgba(125, 211, 252, 0.5)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.font = '700 9px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('サス沈み(体感)', bx + 6, by + 4);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx + 6, by + 17, bw - 12, 7);
    ctx.fillStyle = sag >= 0.92 ? '#ef4444' : sag >= 0.66 ? '#22c55e' : '#f59e0b';
    ctx.fillRect(bx + 6, by + 17, (bw - 12) * sag, 7);
  }

  // 右下：ミニGTA風 松江市街地スクエアレーダー（道路網・運河・2橋・3施設・一般車・自車矢印・目的地パルス）
  const rSize = Math.min(92, Math.max(70, Math.round(Math.min(w, h) * 0.25)));
  const rx = w - rSize - 8;
  const ry = h - rSize - 8;
  drawRoundedRect(ctx, rx, ry, rSize, rSize, 8);
  ctx.fillStyle = 'rgba(12, 22, 34, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.62)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  const mapX = wx =>
    rx + 5 + ((wx - PACKER_WORLD_BOUNDS.minX) / (PACKER_WORLD_BOUNDS.maxX - PACKER_WORLD_BOUNDS.minX)) * (rSize - 10);
  const mapY = wz =>
    ry + 5 + ((wz - PACKER_WORLD_BOUNDS.minZ) / (PACKER_WORLD_BOUNDS.maxZ - PACKER_WORLD_BOUNDS.minZ)) * (rSize - 10);

  // 堀川風運河（水色帯）
  ctx.fillStyle = 'rgba(14, 165, 233, 0.45)';
  ctx.fillRect(rx + 4, mapY(TOWN_ROADS.canalMinZ), rSize - 8, mapY(TOWN_ROADS.canalMaxZ) - mapY(TOWN_ROADS.canalMinZ));

  // 4本の道路網＋2つの橋＋エコクリーンヤード
  ctx.fillStyle = 'rgba(148, 163, 184, 0.48)';
  ctx.fillRect(mapX(-38), mapY(16), mapX(24) - mapX(-38), mapY(26) - mapY(16)); // 南大通り
  ctx.fillRect(mapX(-19), mapY(-26), mapX(-9) - mapX(-19), mapY(26) - mapY(-26)); // 西通り＆西橋
  ctx.fillRect(mapX(-19), mapY(-26), mapX(23) - mapX(-19), mapY(-16) - mapY(-26)); // 北住宅街通り
  ctx.fillRect(mapX(13), mapY(-26), mapX(23) - mapX(13), mapY(26) - mapY(-26)); // 東通り＆東橋
  ctx.fillRect(mapX(23), mapY(11.5), mapX(42) - mapX(23), mapY(32) - mapY(11.5)); // 清掃工場ヤード

  // 3施設アイコン（市役所=青 / アパート=橙 / 工場ピット=赤＆計量台=緑）
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(mapX(-39), mapY(7), mapX(-23) - mapX(-39), mapY(15) - mapY(7));
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(mapX(APARTMENT_ROOM.minX), mapY(APARTMENT_ROOM.minZ), mapX(APARTMENT_ROOM.maxX) - mapX(APARTMENT_ROOM.minX), mapY(APARTMENT_ROOM.maxZ) - mapY(APARTMENT_ROOM.minZ));
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(mapX(DUMP_PIT.minX), mapY(DUMP_PIT.minZ), mapX(DUMP_PIT.maxX) - mapX(DUMP_PIT.minX), mapY(DUMP_PIT.maxZ) - mapY(DUMP_PIT.minZ));
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(mapX(TRUCK_SCALE.cx - 3.2), mapY(TRUCK_SCALE.cz - 2.4), mapX(TRUCK_SCALE.cx + 3.2) - mapX(TRUCK_SCALE.cx - 3.2), mapY(TRUCK_SCALE.cz + 2.4) - mapY(TRUCK_SCALE.cz - 2.4));

  // 現在の目的地パルスリング
  const dest =
    session.phaseIndex <= 1
      ? { x: APARTMENT_BAY.cx, z: APARTMENT_BAY.cz, color: '#facc15' }
      : session.phaseIndex <= 3
        ? { x: DUMP_PIT.guideZoneCx, z: DUMP_PIT.guideZoneCz, color: '#ef4444' }
        : { x: TRUCK_SCALE.cx, z: TRUCK_SCALE.cz, color: '#22c55e' };
  const pulseR = 3.5 + 2.2 * (0.5 + 0.5 * Math.sin(nowMs * 0.008));
  ctx.beginPath();
  ctx.arc(mapX(dest.x), mapY(dest.z), pulseR, 0, Math.PI * 2);
  ctx.strokeStyle = dest.color;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // パトロール一般車（小さな白ドット）
  ctx.fillStyle = '#e2e8f0';
  for (const npc of session.traffic.npcs) {
    ctx.beginPath();
    ctx.arc(mapX(npc.x), mapY(npc.z), 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 自車位置＆向き矢印
  ctx.save();
  ctx.translate(mapX(session.truck.x), mapY(session.truck.z));
  ctx.rotate(session.truck.heading);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(5.2, 0);
  ctx.lineTo(-3.6, -3.0);
  ctx.lineTo(-2.2, 0);
  ctx.lineTo(-3.6, 3.0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (session.controlMode === 'foot') {
    ctx.beginPath();
    ctx.arc(mapX(session.player.x), mapY(session.player.z), 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
  }

  // 一時警告・フィードバックバナー
  if (feedback && feedback.age < 1 && feedback.label) {
    const alpha = Math.min(1, (1 - feedback.age) * 2.2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 12px "Hiragino Sans", "Noto Sans JP", sans-serif';
    const tw = ctx.measureText(feedback.label).width;
    const bw = Math.min(w - 16, tw + 22);
    const bx = (w - bw) / 2;
    const by = 36;
    drawRoundedRect(ctx, bx, by, bw, 28, 7);
    ctx.fillStyle = feedback.tone === 'danger' ? 'rgba(153, 27, 27, 0.94)' : 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = feedback.tone === 'danger' ? '#fca5a5' : '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(feedback.label, w / 2, by + 14.5, bw - 12);
    ctx.restore();
  }
}

// WebGL不可・?mode=2d 向け 昼間松江タウン2Dトップダウン完全フォールバック描画
export function drawPacker2DFallback(canvas, session, feedback, nowMs) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(240, canvas.clientWidth || 360);
  const h = Math.max(160, canvas.clientHeight || 280);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const focusX = session.controlMode === 'foot' ? session.player.x : session.truck.x;
  const focusZ = session.controlMode === 'foot' ? session.player.z : session.truck.z;
  const scale = Math.min(w, h) / 28;

  // 明るい昼間の芝生ベース
  ctx.fillStyle = '#7cb369';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2 - focusX * scale, h / 2 - focusZ * scale);

  // 堀川風運河
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-44 * scale, TOWN_ROADS.canalMinZ * scale, 88 * scale, (TOWN_ROADS.canalMaxZ - TOWN_ROADS.canalMinZ) * scale);

  // 道路網＆2橋＆清掃工場ヤード
  ctx.fillStyle = '#475569';
  ctx.fillRect(-38 * scale, 16 * scale, 62 * scale, 10 * scale);
  ctx.fillRect(-19 * scale, -26 * scale, 10 * scale, 52 * scale);
  ctx.fillRect(-19 * scale, -26 * scale, 42 * scale, 10 * scale);
  ctx.fillRect(13 * scale, -26 * scale, 10 * scale, 52 * scale);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(23 * scale, 11.5 * scale, 19.5 * scale, 22 * scale);

  // 街ブロック建物
  for (const b of TOWN_BLOCKS) {
    ctx.fillStyle = b.kind === 'civic' ? '#1d4ed8' : b.kind === 'mart' ? '#0ea5e9' : '#d6c7b2';
    ctx.fillRect(b.minX * scale, b.minZ * scale, (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
  }

  // アパート室内＆駐車枠
  ctx.fillStyle = '#c8b496';
  ctx.fillRect(APARTMENT_ROOM.minX * scale, APARTMENT_ROOM.minZ * scale, (APARTMENT_ROOM.maxX - APARTMENT_ROOM.minX) * scale, (APARTMENT_ROOM.maxZ - APARTMENT_ROOM.minZ) * scale);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.strokeRect((APARTMENT_BAY.cx - APARTMENT_BAY.halfW) * scale, (APARTMENT_BAY.cz - APARTMENT_BAY.halfL) * scale, APARTMENT_BAY.halfW * 2 * scale, APARTMENT_BAY.halfL * 2 * scale);

  // 室内アイテム（？？？は濃い茶の六角シルエット）
  for (const item of session.cargo.items) {
    if (item.state !== 'room') continue;
    const def = PACKER_ITEM_TYPES[item.type];
    ctx.fillStyle = `#${def.colorHex.toString(16).padStart(6, '0')}`;
    if (item.isMystery) {
      ctx.fillRect((item.x - 0.8) * scale, (item.z - 0.35) * scale, 1.6 * scale, 0.7 * scale);
    } else {
      ctx.beginPath();
      ctx.arc(item.x * scale, item.z * scale, 0.55 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ピット＆計量台
  ctx.fillStyle = '#09090b';
  ctx.fillRect(DUMP_PIT.minX * scale, DUMP_PIT.minZ * scale, (DUMP_PIT.maxX - DUMP_PIT.minX) * scale, (DUMP_PIT.maxZ - DUMP_PIT.minZ) * scale);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect((TRUCK_SCALE.cx - TRUCK_SCALE.halfW) * scale, (TRUCK_SCALE.cz - TRUCK_SCALE.halfL) * scale, TRUCK_SCALE.halfW * 2 * scale, TRUCK_SCALE.halfL * 2 * scale);

  // 交差点信号
  for (const inter of TRAFFIC_INTERSECTIONS) {
    ctx.fillStyle = session.traffic.lightPhase.startsWith('ew') ? '#22c55e' : '#ef4444';
    ctx.beginPath();
    ctx.arc((inter.x + 5.5) * scale, (inter.z - 5.5) * scale, 0.55 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // 一般車
  for (const npc of session.traffic.npcs) {
    ctx.save();
    ctx.translate(npc.x * scale, npc.z * scale);
    ctx.rotate(npc.heading);
    ctx.fillStyle = `#${npc.colorHex.toString(16).padStart(6, '0')}`;
    ctx.fillRect(-1.5 * scale, -0.8 * scale, 3.0 * scale, 1.6 * scale);
    ctx.restore();
  }

  // パッカー車
  ctx.save();
  ctx.translate(session.truck.x * scale, session.truck.z * scale);
  ctx.rotate(session.truck.heading);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-2.3 * scale, -1.1 * scale, 3.2 * scale, 2.2 * scale);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0.9 * scale, -1.0 * scale, 1.5 * scale, 2.0 * scale);
  ctx.restore();

  if (session.controlMode === 'foot') {
    ctx.beginPath();
    ctx.arc(session.player.x * scale, session.player.z * scale, 0.52 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#1e3a5f';
    ctx.fill();
  }

  // 施設名ラベル
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(PACKER_LOCATIONS.cityHall.shortName, -31.5 * scale, 10.5 * scale);
  ctx.fillText(PACKER_LOCATIONS.apartment.shortName, 0, -36.5 * scale);
  ctx.fillText(PACKER_LOCATIONS.plant.shortName, 33 * scale, 5.5 * scale);
  ctx.restore();

  drawPackerHud(canvas, session, feedback, nowMs);
}
