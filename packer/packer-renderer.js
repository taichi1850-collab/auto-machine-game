// ゲーム③「作業ゲーム」SVGキャラクター・アイコン・HUDミニレーダー・2Dフォールバック描画（OS絵文字ゼロ）
import {
  APARTMENT_BAY,
  APARTMENT_ROOM,
  DUMP_PIT,
  PACKER_WORLD_BOUNDS,
  TRUCK_SCALE
} from './packer-config.js';
import { PACKER_ITEM_TYPES, PACKER_LOCATIONS } from './packer-data.js';
import {
  evaluatePitAlignment,
  getCarriedItem,
  getSuspensionSagRatio,
  getTruckRearPos,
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
    case 'warn':
      return `<svg ${s}><path d="M10.3 3.9L1.8 18.5A2 2 0 0 0 3.5 21.5h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><line x1="12" y1="9" x2="12" y2="14"/><circle cx="12" cy="17.5" r="0.8" fill="currentColor"/></svg>`;
    default:
      return `<svg ${s}><circle cx="12" cy="12" r="9"/></svg>`;
  }
}

// 主人公：福祉事務所ケースワーカー「サトウ」（市役所ネイビーベスト＋白シャツ＋ネームプレート＋軍手）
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
  ctx.fillStyle = 'rgba(9, 15, 23, 0.86)';
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + 7, y + 11.5);
}

// 3D画面オーバーレイ HUD（速度・状態バッジ・アナログ積載感触・右下3施設ミニレーダー）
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
      : `ON FOOT (徒歩)`;
  drawBadge(
    ctx,
    8,
    8,
    leftText,
    session.truck.reversing ? 'rgba(245, 158, 11, 0.7)' : 'rgba(56, 189, 248, 0.55)',
    session.truck.reversing ? '#fbbf24' : '#7dd3fc'
  );

  // 右上：フェーズ別状況ガイド（正確なkgは非表示）
  let rightText = '';
  let rightBorder = 'rgba(250, 204, 21, 0.65)';
  let rightColor = '#fde047';
  if (session.phaseIndex === 0) {
    const dist = Math.hypot(session.truck.x - APARTMENT_BAY.cx, session.truck.z - APARTMENT_BAY.cz);
    rightText = session.truck.inAptBay ? 'アパート枠 OK (降車可)' : `アパートまで ${dist.toFixed(0)}m`;
    if (session.truck.inAptBay) {
      rightBorder = 'rgba(34, 197, 94, 0.7)';
      rightColor = '#4ade80';
    }
  } else if (session.phaseIndex === 1) {
    const carried = getCarriedItem(session);
    const feel = getWeightFeelHint(session.cargo.loadedWeightKg);
    rightText = carried
      ? `運搬中: ${carried.shortName}(${carried.rangeLabel})`
      : `積込 ${session.cargo.loadedCount}個 / ${feel.level === 'critical' ? 'サス限界!' : feel.level === 'heavy' ? '車高沈下' : feel.level === 'quota_ok' ? 'ズッシリ' : '積込中'}`;
    if (feel.level === 'critical') {
      rightBorder = 'rgba(239, 68, 68, 0.8)';
      rightColor = '#fca5a5';
    } else if (feel.level === 'quota_ok' || feel.level === 'heavy') {
      rightBorder = 'rgba(34, 197, 94, 0.7)';
      rightColor = '#4ade80';
    }
  } else if (session.phaseIndex === 2) {
    const dist = Math.max(0, 24 - session.truck.x);
    rightText = `エコクリーン松江まで ${dist.toFixed(0)}m`;
  } else if (session.phaseIndex === 3) {
    const pit = evaluatePitAlignment(session);
    if (pit.readyToDump) {
      rightText = 'ピット適正位置 OK!';
      rightBorder = 'rgba(34, 197, 94, 0.8)';
      rightColor = '#4ade80';
    } else if (pit.unsafeIfDumped) {
      rightText = '危険: 車体角度ズレ!';
      rightBorder = 'rgba(239, 68, 68, 0.85)';
      rightColor = '#fca5a5';
    } else {
      rightText = `バックで北ピットへ (${pit.distToSweetSpot.toFixed(1)}m)`;
    }
  } else if (session.phaseIndex === 4) {
    rightText = session.truck.onScale ? '計量台 OK (重量申告)' : '南の銀色計量台へ移動';
    if (session.truck.onScale) {
      rightBorder = 'rgba(34, 197, 94, 0.8)';
      rightColor = '#4ade80';
    }
  }
  drawBadge(ctx, w - 8, 8, rightText, rightBorder, rightColor, true);

  // 左下：サスペンション沈み込みバー（アナログ感覚ゲージ・数値非表示）
  if (session.phaseIndex >= 1 && session.phaseIndex <= 3 && !session.cargo.dumped) {
    const sag = Math.min(1, getSuspensionSagRatio(session.cargo.loadedWeightKg));
    const bx = 8;
    const by = h - 38;
    const bw = 112;
    const bh = 30;
    drawRoundedRect(ctx, bx, by, bw, bh, 6);
    ctx.fillStyle = 'rgba(9, 15, 23, 0.82)';
    ctx.fill();
    ctx.strokeStyle = sag >= 0.9 ? 'rgba(239, 68, 68, 0.7)' : 'rgba(100, 145, 185, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '700 9px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('サス沈み(体感)', bx + 6, by + 4);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx + 6, by + 17, bw - 12, 7);
    ctx.fillStyle = sag >= 0.92 ? '#ef4444' : sag >= 0.66 ? '#22c55e' : '#f59e0b';
    ctx.fillRect(bx + 6, by + 17, (bw - 12) * sag, 7);
  }

  // 右下：3施設シームレスミニレーダー（市役所・不在アパート・エコクリーン松江）
  const mw = Math.min(138, w * 0.36);
  const mh = 54;
  const mx = w - mw - 8;
  const my = h - mh - 8;
  drawRoundedRect(ctx, mx, my, mw, mh, 7);
  ctx.fillStyle = 'rgba(8, 14, 22, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const mapX = wx =>
    mx + 5 + ((wx - PACKER_WORLD_BOUNDS.minX) / (PACKER_WORLD_BOUNDS.maxX - PACKER_WORLD_BOUNDS.minX)) * (mw - 10);
  const mapY = wz =>
    my + 5 + ((wz - PACKER_WORLD_BOUNDS.minZ) / (PACKER_WORLD_BOUNDS.maxZ - PACKER_WORLD_BOUNDS.minZ)) * (mh - 10);

  // 東西道路ライン
  ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.fillRect(mx + 5, mapY(1.2), mw - 10, mapY(9.0) - mapY(1.2));

  // 西：市役所
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.fillRect(mapX(-34), mapY(-13), mapX(-20.5) - mapX(-34), mapY(-5.2) - mapY(-13));

  // 中央：不在アパート室内＆駐車枠
  ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
  ctx.fillRect(mapX(APARTMENT_ROOM.minX), mapY(APARTMENT_ROOM.minZ), mapX(APARTMENT_ROOM.maxX) - mapX(APARTMENT_ROOM.minX), mapY(APARTMENT_ROOM.maxZ) - mapY(APARTMENT_ROOM.minZ));
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    mapX(APARTMENT_BAY.cx - APARTMENT_BAY.halfW),
    mapY(APARTMENT_BAY.cz - APARTMENT_BAY.halfL),
    mapX(APARTMENT_BAY.cx + APARTMENT_BAY.halfW) - mapX(APARTMENT_BAY.cx - APARTMENT_BAY.halfW),
    mapY(APARTMENT_BAY.cz + APARTMENT_BAY.halfL) - mapY(APARTMENT_BAY.cz - APARTMENT_BAY.halfL)
  );

  // 東：エコクリーン松江ピット（赤枠）＆計量台（緑枠）
  ctx.fillStyle = 'rgba(239, 68, 68, 0.65)';
  ctx.fillRect(mapX(DUMP_PIT.minX), mapY(DUMP_PIT.minZ), mapX(DUMP_PIT.maxX) - mapX(DUMP_PIT.minX), mapY(DUMP_PIT.maxZ) - mapY(DUMP_PIT.minZ));
  ctx.strokeStyle = '#22c55e';
  ctx.strokeRect(
    mapX(TRUCK_SCALE.cx - TRUCK_SCALE.halfW),
    mapY(TRUCK_SCALE.cz - TRUCK_SCALE.halfL),
    mapX(TRUCK_SCALE.cx + TRUCK_SCALE.halfW) - mapX(TRUCK_SCALE.cx - TRUCK_SCALE.halfW),
    mapY(TRUCK_SCALE.cz + TRUCK_SCALE.halfL) - mapY(TRUCK_SCALE.cz - TRUCK_SCALE.halfL)
  );

  // 施設略称ラベル
  ctx.font = '700 8px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('市役所', mapX(-27), my + 3);
  ctx.fillText('アパート', mapX(0), my + 3);
  ctx.fillText('工場', mapX(24), my + 3);

  // パッカー車ドット
  ctx.save();
  ctx.translate(mapX(session.truck.x), mapY(session.truck.z));
  ctx.rotate(session.truck.heading);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-4, -2.2, 8, 4.4);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(1.5, -2, 2.5, 4);
  ctx.restore();

  // 徒歩ケースワーカードット
  if (session.controlMode === 'foot') {
    ctx.beginPath();
    ctx.arc(mapX(session.player.x), mapY(session.player.z), 2.8, 0, Math.PI * 2);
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
    const by = 38;
    drawRoundedRect(ctx, bx, by, bw, 28, 7);
    ctx.fillStyle = feedback.tone === 'danger' ? 'rgba(127, 29, 29, 0.94)' : 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = feedback.tone === 'danger' ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(feedback.label, w / 2, by + 14.5, bw - 12);
    ctx.restore();
  }

  // 点滅矢印インジケータ（ピット縁接近警告）
  if (session.phaseIndex === 3 && !session.gameOver && !session.cargo.dumped) {
    const pit = evaluatePitAlignment(session);
    if (pit.unsafeIfDumped && Math.sin(nowMs * 0.015) > 0) {
      drawBadge(ctx, w / 2 - 78, h - 38, '角度ズレ！斜め排出は転落危険', '#ef4444', '#fecaca');
    }
  }
}

// WebGL不可・?mode=2d 向け 2Dトップダウン完全フォールバック描画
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

  // カメラ中心（追従）
  const focusX = session.controlMode === 'foot' ? session.player.x : session.truck.x;
  const focusZ = session.controlMode === 'foot' ? session.player.z : session.truck.z;
  const scale = Math.min(w, h) / 22;

  ctx.fillStyle = '#141c24';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2 - focusX * scale, h / 2 - focusZ * scale);

  // 東西道路
  ctx.fillStyle = '#242e38';
  ctx.fillRect(-36 * scale, 1.0 * scale, 72 * scale, 8.6 * scale);
  ctx.strokeStyle = '#facc15';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-34 * scale, 5.2 * scale);
  ctx.lineTo(34 * scale, 5.2 * scale);
  ctx.stroke();
  ctx.setLineDash([]);

  // 市役所
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(-34 * scale, -13.2 * scale, 13.5 * scale, 8 * scale);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '700 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(PACKER_LOCATIONS.cityHall.shortName, -27.2 * scale, -9 * scale);

  // アパート室内＆駐車枠
  ctx.fillStyle = '#33291e';
  ctx.fillRect(APARTMENT_ROOM.minX * scale, APARTMENT_ROOM.minZ * scale, (APARTMENT_ROOM.maxX - APARTMENT_ROOM.minX) * scale, (APARTMENT_ROOM.maxZ - APARTMENT_ROOM.minZ) * scale);
  ctx.strokeStyle = '#d6b485';
  ctx.lineWidth = 3;
  ctx.strokeRect(APARTMENT_ROOM.minX * scale, APARTMENT_ROOM.minZ * scale, (APARTMENT_ROOM.maxX - APARTMENT_ROOM.minX) * scale, (APARTMENT_ROOM.maxZ - APARTMENT_ROOM.minZ) * scale);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.strokeRect((APARTMENT_BAY.cx - APARTMENT_BAY.halfW) * scale, (APARTMENT_BAY.cz - APARTMENT_BAY.halfL) * scale, APARTMENT_BAY.halfW * 2 * scale, APARTMENT_BAY.halfL * 2 * scale);

  // 室内アイテム
  for (const item of session.cargo.items) {
    if (item.state !== 'room') continue;
    const def = PACKER_ITEM_TYPES[item.type];
    ctx.fillStyle = `#${def.colorHex.toString(16).padStart(6, '0')}`;
    ctx.beginPath();
    ctx.arc(item.x * scale, item.z * scale, 0.55 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // エコクリーン松江ピット＆計量台
  ctx.fillStyle = '#09090b';
  ctx.fillRect(DUMP_PIT.minX * scale, DUMP_PIT.minZ * scale, (DUMP_PIT.maxX - DUMP_PIT.minX) * scale, (DUMP_PIT.maxZ - DUMP_PIT.minZ) * scale);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(DUMP_PIT.minX * scale, DUMP_PIT.minZ * scale, (DUMP_PIT.maxX - DUMP_PIT.minX) * scale, (DUMP_PIT.maxZ - DUMP_PIT.minZ) * scale);

  ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
  ctx.fillRect(DUMP_PIT.safeMinX * scale, DUMP_PIT.brinkZ * scale, (DUMP_PIT.safeMaxX - DUMP_PIT.safeMinX) * scale, 3.0 * scale);

  ctx.fillStyle = '#475569';
  ctx.fillRect((TRUCK_SCALE.cx - TRUCK_SCALE.halfW) * scale, (TRUCK_SCALE.cz - TRUCK_SCALE.halfL) * scale, TRUCK_SCALE.halfW * 2 * scale, TRUCK_SCALE.halfL * 2 * scale);
  ctx.strokeStyle = '#22c55e';
  ctx.strokeRect((TRUCK_SCALE.cx - TRUCK_SCALE.halfW) * scale, (TRUCK_SCALE.cz - TRUCK_SCALE.halfL) * scale, TRUCK_SCALE.halfW * 2 * scale, TRUCK_SCALE.halfL * 2 * scale);

  // パッカー車
  ctx.save();
  ctx.translate(session.truck.x * scale, session.truck.z * scale);
  ctx.rotate(session.truck.heading);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-2.3 * scale, -1.1 * scale, 3.2 * scale, 2.2 * scale);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0.9 * scale, -1.0 * scale, 1.5 * scale, 2.0 * scale);
  ctx.restore();

  // 徒歩キャラ
  if (session.controlMode === 'foot') {
    ctx.beginPath();
    ctx.arc(session.player.x * scale, session.player.z * scale, 0.52 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
  }
  ctx.restore();

  // 上からHUDをそのまま重ねる
  const rear = getTruckRearPos(session.truck);
  void rear;
  drawPackerHud(canvas, session, feedback, nowMs);
}
