// ゲーム②「メッキ廃液回収シミュレーター」SVGキャラクター・HUD・安全2Dフォールバック描画（OS絵文字ゼロ）
import {
  ADACHI_POS,
  PARKING_BAY,
  SUCTION_CONFIG,
  WORLD_BOUNDS,
  WORLD_OBSTACLES
} from './waste-config.js';
import { WASTE_TANKS } from './waste-data.js';
import { getTruckRearPos, isTruckParkedInBay } from './waste-engine.js';

const ICONS = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4v-9Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  soundOn: '<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  soundOff: '<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  warn: '<path d="M12 4l9 15H3L12 4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4M12 16.8v.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  truck: '<rect x="2" y="8" width="12" height="8" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M14 10h5l3 3.5V16h-8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="6.5" cy="17.5" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="18" cy="17.5" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  walk: '<circle cx="12" cy="5.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 12l3-2.5 3 2.5M12 9.5V15l-3 5M12 15l3 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  helmet: '<path d="M4 14a8 8 0 0 1 16 0H4Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 14h18M12 6v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  mat: '<rect x="3" y="7" width="18" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7 10h10M7 14h10" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/>',
  cone: '<path d="M12 4l5 14H7L12 4ZM5 18h14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9.5 11h5" stroke="currentColor" stroke-width="1.6"/>',
  hose: '<path d="M5 7c0 6 14 4 14 10M3 7h4M17 17h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  camlock: '<rect x="7" y="7" width="10" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7 10L4 7M17 10l3-3M10 12h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  valve: '<circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="1.6"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 4V3h6v1M8 10h8M8 14h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  award: '<circle cx="12" cy="9" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 14l-1.5 7 5-2.5L17 21l-1.5-7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
};

export function wasteIconSvg(name, size = 15) {
  const body = ICONS[name] || ICONS.truck;
  return `<svg class="svg-ico" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${body}</svg>`;
}

// ============================================================
// 主人公「オガワ」（30歳・担当・メガネ・ふくよか六角せいじ風）SVGポートレート
// ============================================================
export function renderOgawaSvg(mood = 'neutral') {
  const accent = mood === 'smile' ? '#22c55e' : mood === 'sweat' ? '#f59e0b' : '#38bdf8';
  const mouth = mood === 'smile'
    ? '<path d="M37 64c5 5 17 5 22 0" fill="none" stroke="#1e293b" stroke-width="2.4" stroke-linecap="round"/>'
    : mood === 'sweat'
      ? '<path d="M39 66c4-3 14-3 18 0" fill="none" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>'
      : '<path d="M39 64c4 2 14 2 18 0" fill="none" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>';
  const sweatDrop = mood === 'sweat'
    ? '<path d="M74 36c3 5 4 8 0 11-4-3-3-6 0-11Z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.9"/>'
    : '';

  return `
  <svg class="char-svg" viewBox="0 0 96 96" width="50" height="50" role="img" aria-label="オガワ（担当・30歳）">
    <defs>
      <linearGradient id="ogBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#132920"/>
        <stop offset="100%" stop-color="#091318"/>
      </linearGradient>
      <linearGradient id="ogSkin" x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="#f2d2b6"/>
        <stop offset="100%" stop-color="#cfa27e"/>
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="94" height="94" rx="8" fill="url(#ogBg)" stroke="${accent}" stroke-width="1.7"/>
    <!-- しっかりしたふくよかな肩・三晃エコ環境 作業服 -->
    <path d="M4 95c4-18 14-24 27-26h34c13 2 23 8 27 26Z" fill="#164e3f" stroke="#4ade80" stroke-width="1.3"/>
    <path d="M30 69l18 14 18-14" fill="#0f2922" stroke="#86efac" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M48 82v13" stroke="#0b1f1a" stroke-width="1.6"/>
    <!-- ふくよかな顎・二重あご気味の丸顔輪郭（六角せいじ風） -->
    <ellipse cx="48" cy="54" rx="28" ry="23" fill="url(#ogSkin)" stroke="#473325" stroke-width="1.5"/>
    <!-- ほっぺの丸み＆二重あごライン -->
    <path d="M32 70c8 5 24 5 32 0" fill="none" stroke="#9a6e4c" stroke-width="1.4" stroke-linecap="round"/>
    <!-- 黄色い安全ヘルメット -->
    <path d="M18 39c2-18 14-26 30-26s28 8 30 26Z" fill="#eab308" stroke="#fef08a" stroke-width="1.5"/>
    <rect x="15" y="36" width="66" height="6" rx="3" fill="#ca8a04" stroke="#fef08a" stroke-width="1.1"/>
    <path d="M44 15h8v14h-8z" fill="#16a34a" opacity="0.85"/>
    <!-- ヘルメット下のもみあげ・短髪 -->
    <path d="M21 41v9M75 41v9" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>
    <!-- 特徴的な黒縁丸メガネ（レンズ反射付き） -->
    <rect x="25" y="45" width="19" height="13" rx="5" fill="rgba(224,242,254,0.28)" stroke="#0f172a" stroke-width="2.4"/>
    <rect x="52" y="45" width="19" height="13" rx="5" fill="rgba(224,242,254,0.28)" stroke="#0f172a" stroke-width="2.4"/>
    <path d="M44 51h8M21 50h4M71 50h4" stroke="#0f172a" stroke-width="2.2"/>
    <circle cx="34.5" cy="51.5" r="2.2" fill="#0f172a"/>
    <circle cx="61.5" cy="51.5" r="2.2" fill="#0f172a"/>
    <path d="M28 48l4 3M55 48l4 3" stroke="#ffffff" stroke-width="1.2" opacity="0.65" stroke-linecap="round"/>
    <!-- 太め眉＆丸い鼻 -->
    <path d="M27 43h14M55 43h14" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M48 52c-2 3-3 6 0 7 3 0 2-4 0-7Z" fill="#b7835d"/>
    ${mouth}
    ${sweatDrop}
  </svg>`;
}

// ============================================================
// 立会者「アダチ主任」（50歳・高身長細身・メガネなし・作業着）SVGポートレート
// ============================================================
export function renderAdachiSvg(mood = 'neutral') {
  const accent = mood === 'warn' ? '#ef4444' : mood === 'approve' ? '#22c55e' : '#38bdf8';
  const mouth = mood === 'warn'
    ? '<path d="M40 65c4-3 12-3 16 0" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>'
    : mood === 'approve'
      ? '<path d="M40 63c4 3 12 3 16-1" fill="none" stroke="#1e293b" stroke-width="2.1" stroke-linecap="round"/>'
      : '<path d="M41 64h14" fill="none" stroke="#1e293b" stroke-width="2.1" stroke-linecap="round"/>';

  return `
  <svg class="char-svg" viewBox="0 0 96 96" width="50" height="50" role="img" aria-label="アダチ主任（松江精密・50歳）">
    <defs>
      <linearGradient id="adBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#142336"/>
        <stop offset="100%" stop-color="#091019"/>
      </linearGradient>
      <linearGradient id="adSkin" x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="#e8c8ad"/>
        <stop offset="100%" stop-color="#be9574"/>
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="94" height="94" rx="8" fill="url(#adBg)" stroke="${accent}" stroke-width="1.7"/>
    <!-- 細身で引き締まった肩・松江精密工業 作業着（スチールブルー） -->
    <path d="M16 95l6-21 15-6h22l15 6 6 21Z" fill="#233952" stroke="#93c5fd" stroke-width="1.3"/>
    <path d="M35 68l13 15 13-15" fill="#132234" stroke="#cbd5e1" stroke-width="1.3"/>
    <rect x="61" y="79" width="9" height="6" rx="1" fill="#0f172a" stroke="#38bdf8" stroke-width="1"/>
    <!-- 細長い首＆シュッとした面長の輪郭（50歳・メガネなし） -->
    <rect x="42" y="61" width="12" height="12" fill="#b88f6f"/>
    <path d="M31 32h34v20c0 12-7 19-17 19s-17-7-17-19V32Z" fill="url(#adSkin)" stroke="#3e2d20" stroke-width="1.4"/>
    <!-- 50歳らしいロマンスグレー混じりの短髪 -->
    <path d="M29 36c0-15 8-22 19-22s19 7 19 22l-3-5c-9-4-23-4-32 0Z" fill="#273140"/>
    <path d="M30 33v7M66 33v7" stroke="#94a3b8" stroke-width="2.5" stroke-linecap="round"/>
    <!-- メガネなし・落ち着いた鋭い目元＆ほうれい線 -->
    <path d="M35 44l9 1.5M61 44l-9 1.5" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>
    <ellipse cx="39.5" cy="49" rx="3" ry="1.8" fill="#0f172a"/>
    <ellipse cx="56.5" cy="49" rx="3" ry="1.8" fill="#0f172a"/>
    <path d="M48 47l-1.5 9 3 1" fill="none" stroke="#6b4b34" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M37 57l-1.5 5M59 57l1.5 5" stroke="#8a654a" stroke-width="1" opacity="0.7"/>
    ${mouth}
  </svg>`;
}

export function fitWasteCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(200, Math.round(rect.width || canvas.clientWidth || 320));
  const height = Math.max(100, Math.round(rect.height || canvas.clientHeight || 160));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

function drawPill(ctx, x, y, text, color = '#e2e8f0', align = 'left') {
  ctx.save();
  ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  const tw = ctx.measureText(text).width;
  const padX = 6;
  const h = 17;
  const bx = align === 'right' ? x - tw - padX * 2 : align === 'center' ? x - tw / 2 - padX : x;
  ctx.fillStyle = 'rgba(7, 13, 21, 0.84)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, y - 12, tw + padX * 2, h, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(text, bx + padX, y);
  ctx.restore();
}

function drawMiniRadar(ctx, width, height, session) {
  const mw = Math.min(92, width * 0.25);
  const mh = Math.min(64, height * 0.36);
  const mx = width - mw - 8;
  const my = height - mh - 8;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 13, 21, 0.84)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 5);
  ctx.fill();
  ctx.stroke();

  const toRx = wx => mx + 5 + ((wx - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * (mw - 10);
  const toRz = wz => my + 5 + ((wz - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * (mh - 10);

  // 駐車枠
  const bx1 = toRx(PARKING_BAY.cx - PARKING_BAY.halfW);
  const bz1 = toRz(PARKING_BAY.cz - PARKING_BAY.halfL);
  const bw = toRx(PARKING_BAY.cx + PARKING_BAY.halfW) - bx1;
  const bh = toRz(PARKING_BAY.cz + PARKING_BAY.halfL) - bz1;
  ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1;
  ctx.fillRect(bx1, bz1, bw, bh);
  ctx.strokeRect(bx1, bz1, bw, bh);

  // 3タンク
  for (const tk of WASTE_TANKS) {
    ctx.fillStyle = tk.badgeColor;
    ctx.beginPath();
    ctx.arc(toRx(tk.x), toRz(tk.z), 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // アダチ主任
  ctx.fillStyle = '#93c5fd';
  ctx.beginPath();
  ctx.arc(toRx(ADACHI_POS.x), toRz(ADACHI_POS.z), 2.8, 0, Math.PI * 2);
  ctx.fill();

  // トラック
  const tx = toRx(session.truck.x);
  const tz = toRz(session.truck.z);
  ctx.save();
  ctx.translate(tx, tz);
  ctx.rotate(session.truck.heading);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(-5, -2.5, 10, 5);
  ctx.restore();

  // オガワ（降車中）
  if (session.controlMode === 'foot') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(toRx(session.player.x), toRz(session.player.z), 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawWasteHud(canvas, session, feedback = null, nowMs = 0) {
  const { ctx, width, height } = fitWasteCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  drawWasteOverlayCore(ctx, width, height, session, feedback, nowMs);
}

function drawWasteOverlayCore(ctx, width, height, session, feedback = null, nowMs = 0) {
  const phase = session.phaseIndex;
  const bay = isTruckParkedInBay(session);

  // 上部左ピル：現在モード
  let leftText = 'GARAGE CHECK';
  let leftCol = '#38bdf8';
  if (phase === 1) {
    leftText = session.truck.reversing ? 'REVERSE (R) バック中' : `DRIVE ${Math.abs(session.truck.speed * 3.6).toFixed(0)} km/h`;
    leftCol = session.truck.reversing ? '#f59e0b' : '#4ade80';
  } else if (phase === 2 || phase === 3) {
    leftText = session.controlMode === 'truck'
      ? 'TRUCK CAB'
      : session.hose.carrying
        ? 'ON FOOT [100kg黒ホース運搬]'
        : 'ON FOOT（オガワ徒歩）';
    leftCol = session.hose.carrying ? '#fbbf24' : '#38bdf8';
  } else if (phase === 4) {
    leftText = `SUCTION ${Math.round(session.suction.collectedL)} / ${session.suction.targetVolumeL} L`;
    leftCol = session.suction.clogged ? '#ef4444' : session.suction.foamSurge ? '#f59e0b' : '#22c55e';
  } else if (phase === 5) {
    leftText = 'CLEANUP 120mm黒ホース片付け';
    leftCol = '#4ade80';
  }
  drawPill(ctx, 8, 17, leftText, leftCol, 'left');

  // 上部右ピル：目標ステータス
  if (phase === 1) {
    const dist = Math.hypot(session.truck.x - PARKING_BAY.cx, session.truck.z - PARKING_BAY.cz);
    const rText = bay.parked
      ? (bay.backedIn ? '指定枠 OK (バック駐車)' : '指定枠 OK (降車可)')
      : `指定枠まで ${dist.toFixed(1)}m`;
    drawPill(ctx, width - 8, 17, rText, bay.parked ? '#22c55e' : '#facc15', 'right');
  } else if (phase === 2) {
    const distAdachi = Math.hypot(session.player.x - ADACHI_POS.x, session.player.z - ADACHI_POS.z);
    const rText = session.witness.talkedToAdachi ? '立会確認中 (T-01)' : `アダチ主任まで ${distAdachi.toFixed(1)}m`;
    drawPill(ctx, width - 8, 17, rText, session.witness.completed ? '#22c55e' : '#38bdf8', 'right');
  } else if (phase === 3) {
    const rText = session.hose.fullyConnected
      ? 'カムロック L/R 固定OK'
      : session.hose.connectedTankId
        ? 'カムロック締込待ち'
        : session.hose.matPlaced
          ? '吸着マット済 / T-01接続へ'
          : '吸着マット未敷設';
    drawPill(ctx, width - 8, 17, rText, session.hose.fullyConnected ? '#22c55e' : '#facc15', 'right');
  } else if (phase === 4) {
    const s = session.suction;
    drawPill(ctx, width - 8, 17, `負圧 ${Math.round(s.vacuumKpa)}kPa | 泡 ${Math.round(s.foamLevel)}%`, s.foamLevel > 75 ? '#ef4444' : '#38bdf8', 'right');
  }

  // 箱庭運転・徒歩フェーズではミニレーダーを右下表示
  if (phase >= 1 && phase <= 3) {
    drawMiniRadar(ctx, width, height, session);
  }

  // Phase 5 吸引中のゲージ＆緊急バナー
  if (phase === 4) {
    const s = session.suction;
    const barX = 10;
    const barW = width - 20;
    const barY = height - 22;
    ctx.fillStyle = 'rgba(7, 13, 21, 0.85)';
    ctx.beginPath();
    ctx.roundRect(barX - 4, barY - 18, barW + 8, 36, 5);
    ctx.fill();

    // 回収進捗バー
    const pct = Math.min(1, s.collectedL / s.targetVolumeL);
    ctx.fillStyle = '#0a121c';
    ctx.fillRect(barX, barY - 4, barW * 0.56, 8);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(barX, barY - 4, barW * 0.56 * pct, 8);

    // 泡レベルバー
    const fx = barX + barW * 0.60;
    const fw = barW * 0.40;
    ctx.fillStyle = '#0a121c';
    ctx.fillRect(fx, barY - 4, fw, 8);
    ctx.fillStyle = s.foamLevel >= 78 ? '#ef4444' : s.foamLevel >= 55 ? '#f59e0b' : '#38bdf8';
    ctx.fillRect(fx, barY - 4, fw * Math.min(1, s.foamLevel / 100), 8);

    ctx.font = '700 8.5px ui-monospace, monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.fillText(`VOL ${(pct * 100).toFixed(0)}% (${s.flowLps.toFixed(0)}L/s)`, barX, barY - 7);
    ctx.fillStyle = s.foamLevel >= 75 ? '#fca5a5' : '#94a3b8';
    ctx.fillText(`FOAM ${Math.round(s.foamLevel)}% [安全バルブ<=58%]`, fx, barY - 7);

    if (s.clogged) {
      const pulse = 0.65 + Math.sin(nowMs * 0.015) * 0.35;
      drawPill(ctx, width / 2, height * 0.46, `スラッジ詰まり発生！解消 ${s.clogClearProgress}%`, `rgba(254, 202, 202, ${pulse.toFixed(2)})`, 'center');
    } else if (s.foamSurge) {
      drawPill(ctx, width / 2, height * 0.46, '泡立ち警戒！バルブを58%以下へ絞れ！', '#fde047', 'center');
    }
  }

  // 混触危険／オーバーフロー等の赤警告フラッシュ
  if (feedback && feedback.age < 1) {
    const a = (1 - feedback.age) * 0.45;
    ctx.fillStyle = `rgba(239, 68, 68, ${a.toFixed(2)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, width - 4, height - 4);
    if (feedback.label) {
      drawPill(ctx, width / 2, height * 0.52, feedback.label, '#fecaca', 'center');
    }
  }
}

// ============================================================
// 安全 2D フォールバック描画（?mode=2d・WebGL不可環境用）
// ============================================================
export function drawWaste2DFallback(canvas, session, feedback = null, nowMs = 0) {
  const { ctx, width, height } = fitWasteCanvas(canvas);
  ctx.fillStyle = '#15202b';
  ctx.fillRect(0, 0, width, height);

  const pad = 12;
  const toX = wx => pad + ((wx - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * (width - pad * 2);
  const toY = wz => pad + ((wz - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * (height - pad * 2);

  // 工場建屋＆ヤードコンクリート
  for (const obs of WORLD_OBSTACLES) {
    const x1 = toX(obs.minX);
    const y1 = toY(obs.minZ);
    const w = toX(obs.maxX) - x1;
    const h = toY(obs.maxZ) - y1;
    ctx.fillStyle = obs.id === 'factory_main' ? '#243547' : '#1e2c3a';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.fillRect(x1, y1, w, h);
    ctx.strokeRect(x1, y1, w, h);
  }

  // 黄色指定駐車枠
  const bx1 = toX(PARKING_BAY.cx - PARKING_BAY.halfW);
  const by1 = toY(PARKING_BAY.cz - PARKING_BAY.halfL);
  const bw = toX(PARKING_BAY.cx + PARKING_BAY.halfW) - bx1;
  const bh = toY(PARKING_BAY.cz + PARKING_BAY.halfL) - by1;
  ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
  ctx.strokeStyle = '#facc15';
  ctx.setLineDash([5, 3]);
  ctx.fillRect(bx1, by1, bw, bh);
  ctx.strokeRect(bx1, by1, bw, bh);
  ctx.setLineDash([]);

  // 3基の廃液タンク
  for (const tk of WASTE_TANKS) {
    const cx = toX(tk.x);
    const cy = toY(tk.z);
    ctx.fillStyle = tk.badgeColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#091018';
    ctx.font = '700 8px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(tk.code, cx, cy + 3);
  }

  // 吸着マット
  if (session.hose.matPlaced) {
    const t1 = WASTE_TANKS[0];
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(toX(t1.x) - 10, toY(t1.z + 1.35) - 5, 20, 10);
  }

  // 大型バキュームカー
  const tx = toX(session.truck.x);
  const ty = toY(session.truck.z);
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(session.truck.heading);
  ctx.fillStyle = '#15803d';
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-18, -9, 24, 18);
  ctx.strokeRect(-18, -9, 24, 18);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(6, -8, 12, 16);
  ctx.restore();

  // 120mm黒ホース（運搬中・接続中）
  if (session.hose.carrying || session.hose.connectedTankId) {
    const rear = getTruckRearPos(session.truck);
    const endPos = session.hose.connectedTankId
      ? { x: WASTE_TANKS[0].x, z: WASTE_TANKS[0].z + 1.1 }
      : { x: session.player.x, z: session.player.z };
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(toX(rear.x), toY(rear.z));
    ctx.lineTo(toX(endPos.x), toY(endPos.z));
    ctx.stroke();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // アダチ主任（高身長細身）
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(toX(ADACHI_POS.x), toY(ADACHI_POS.z), 5.5, 0, Math.PI * 2);
  ctx.fill();

  // オガワ（ふくよか・黄色ヘルメット）
  if (session.controlMode === 'foot') {
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(toX(session.player.x), toY(session.player.z), 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawWasteOverlayCore(ctx, width, height, session, feedback, nowMs);
}
