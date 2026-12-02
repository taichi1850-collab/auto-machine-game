// Canvas / SVG 描画モジュール（OS絵文字ゼロ・リアル工業ブループリント調）
import { HEIGHT_TOLERANCE_MM, TORQUE_OPTIMAL_MAX, TORQUE_OPTIMAL_MIN } from './config.js';

export function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(200, Math.round(rect.width || canvas.clientWidth || 320));
  const height = Math.max(120, Math.round(rect.height || canvas.clientHeight || 200));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

function drawBlueprintGrid(ctx, width, height, step = 20) {
  ctx.fillStyle = '#0c1520';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath();
  for (let x = 0; x <= width; x += step * 4) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += step * 4) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();
}

// ============================================================
// SVGアイコン定義（工具14種＋UIアイコン・完全SVG）
// ============================================================
const ICONS = {
  spray: '<path d="M9 7h5v3H9zM11 4h4v3h-4zM15 5l4-1M15 6l4 1M8 10h7l2 3v7H6v-7l2-3Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 15h5" stroke="currentColor" stroke-width="1.5"/>',
  wrench: '<path d="M7 19V7l4-3h8v4h-7v11H7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  bolt: '<polygon points="12,3 18,6.5 18,11.5 12,15 6,11.5 6,6.5" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="9" r="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M9 14v6h6v-6M9 17h6" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  blocks: '<rect x="3" y="14" width="18" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="5" y="9" width="14" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="8" y="4" width="8" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/>',
  dial: '<circle cx="12" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 11l3.5-3.5M12 18v3M9 21h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  feeler: '<path d="M5 18L15 4l3 2L8 20H5v-2Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 19l11-9 1 3-10 7" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  tweezers: '<path d="M4 19L15 4l1.8 1.4L8 19M9 20l10-12 1.2 1.2L11 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  microscope: '<path d="M11 4h4v7h-4zM13 11l2 4M7 16h10M5 20h14M15 9a5 5 0 0 1 1 9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  file: '<path d="M4 18l3 2 13-13-3-3L4 17v1Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 11l3 3M13 8l3 3" stroke="currentColor" stroke-width="1.4"/>',
  stone: '<polygon points="4,14 14,7 20,10 10,17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M4 14v3l6 3 10-7v-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  stick: '<path d="M4 18L18 4l2 2L6 20l-2-2Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M15 7l2 2" stroke="currentColor" stroke-width="1.6"/>',
  arkansas: '<rect x="3" y="8" width="18" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6 12h12M8 8v8" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/>',
  router: '<path d="M3 16l4-4 3 3-4 4-3-3ZM9 10l5-5 4 4-5 5M16 7l4-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  grinder: '<circle cx="6.5" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="17.5" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="10.5" y="9" width="3" height="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9 19h6M12 15v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  book: '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4V5Zm16 0h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6V5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  soundOn: '<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  soundOff: '<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  warn: '<path d="M12 4l9 15H3L12 4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4M12 16.8v.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8"/>'
};

export function iconSvg(name, size = 18) {
  const body = ICONS[name] || ICONS.wrench;
  return `<svg class="svg-ico" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${body}</svg>`;
}

// ============================================================
// ヒキチ先輩ポートレート（後ろ向き作業帽＋咥えタバコ＋強面・モノクロ工業調SVG）
// ============================================================
export function renderHikichiSvg(mood = 'neutral') {
  const accent =
    mood === 'angry' ? '#ef4444' :
    mood === 'glare' ? '#f59e0b' :
    mood === 'approve' ? '#22c55e' : '#38bdf8';

  // 表情パーツをムード別に切替
  const brows =
    mood === 'angry'
      ? '<path d="M27 37l10 4M55 37l-10 4" stroke="#e2e8f0" stroke-width="2.7" stroke-linecap="round"/>'
      : mood === 'glare'
        ? '<path d="M27 38l10 2.5M55 38l-10 2" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/>'
        : mood === 'approve' || mood === 'smirk'
          ? '<path d="M28 38l9-1.5M54 38l-9-1.5" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>'
          : '<path d="M28 38l9 1.5M54 38l-9 1.5" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>';

  const mouth =
    mood === 'angry'
      ? '<path d="M34 54q7-4 14 0" fill="none" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>'
      : mood === 'approve' || mood === 'smirk'
        ? '<path d="M34 53q8 3 14-2" fill="none" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/>'
        : '<path d="M35 53h12" fill="none" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/>';

  const ember = mood === 'angry' ? '#ef4444' : '#fb923c';

  return `
  <svg class="hikichi-svg" viewBox="0 0 84 84" width="60" height="60" role="img" aria-label="指導係 ヒキチ先輩（後ろ向き作業帽・喫煙）">
    <defs>
      <linearGradient id="hkBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#132030"/>
        <stop offset="100%" stop-color="#091019"/>
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="82" height="82" rx="8" fill="url(#hkBg)" stroke="${accent}" stroke-width="1.6"/>
    <!-- ブループリント背景罫線 -->
    <path d="M1 21h82M1 42h82M1 63h82M21 1v82M42 1v82M63 1v82" stroke="rgba(56,189,248,0.12)" stroke-width="0.7"/>
    <!-- 作業服の肩と襟 -->
    <path d="M11 82l5-16 14-5h24l14 5 5 16Z" fill="#1e293b" stroke="#64748b" stroke-width="1.4"/>
    <path d="M30 61l12 11 12-11" fill="none" stroke="#94a3b8" stroke-width="1.6"/>
    <path d="M42 72v10" stroke="#475569" stroke-width="1.5"/>
    <!-- 首 -->
    <rect x="35" y="55" width="14" height="10" rx="3" fill="#94a3b8"/>
    <!-- 後ろ向き作業帽のツバ（右側・後頭部方向へ大きく突き出す） -->
    <path d="M55 24c10 0 18 2 22 6-5 3-13 3-22 2Z" fill="#334155" stroke="#cbd5e1" stroke-width="1.4" stroke-linejoin="round"/>
    <!-- 作業帽クラウン（後ろ向きかぶり：額側にアジャスターの切り欠き＆ベルト） -->
    <path d="M21 31c1-13 10-19 21-19s19 6 20 19H21Z" fill="#273649" stroke="#cbd5e1" stroke-width="1.5"/>
    <!-- 額側の後ろ向き帽ストラップ開口部 -->
    <path d="M33 27a9 5 0 0 1 16 0" fill="#0f172a" stroke="#94a3b8" stroke-width="1.2"/>
    <rect x="36" y="25" width="10" height="3" rx="1" fill="#64748b"/>
    <!-- 強面の輪郭・顎・頬骨 -->
    <path d="M24 31h34v13c0 10-7 17-17 17s-17-7-17-17V31Z" fill="#cbd5e1" stroke="#334155" stroke-width="1.4"/>
    <!-- 頬の影と無精髭ライン -->
    <path d="M25 46l5 9 11 4 11-4 5-9" fill="none" stroke="#64748b" stroke-width="1.2" opacity="0.65"/>
    <path d="M29 50h3M50 50h3M34 57h14" stroke="#475569" stroke-width="1" stroke-dasharray="1.5 2"/>
    <!-- 鋭い目・眉 -->
    ${brows}
    <path d="M29 42h7l-1 2.2h-5Z" fill="#0f172a"/>
    <path d="M47 42h7l-1 2.2h-5Z" fill="#0f172a"/>
    <circle cx="33" cy="43" r="1" fill="${accent}"/>
    <circle cx="50" cy="43" r="1" fill="${accent}"/>
    <!-- 鼻筋 -->
    <path d="M41 41l-1 7 3 1" fill="none" stroke="#475569" stroke-width="1.4" stroke-linecap="round"/>
    <!-- 口 -->
    ${mouth}
    <!-- 咥えタバコ＆煙 -->
    <g class="hikichi-smoke">
      <path d="M46 54l16 3.5" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M46 54l4.5 1" stroke="#d97706" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="62.5" cy="57.7" r="1.7" fill="${ember}"/>
      <path d="M64 55c4-4 1-8 5-12 3-3 1-7 4-10" fill="none" stroke="rgba(226,232,240,0.52)" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M67 54c3-3 5-5 4-9" fill="none" stroke="rgba(148,163,184,0.38)" stroke-width="1.1" stroke-linecap="round"/>
    </g>
    <!-- コーナー基準マーク -->
    <path d="M5 10V5h5M79 10V5h-5M5 74v5h5M79 74v5h-5" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.8"/>
  </svg>`;
}

// ============================================================
// 工程1：脱脂キャンバス（防錆油の虹色/琥珀膜をアイソゾールで拭き取る）
// ============================================================
export function drawDegreaseCanvas(canvas, part, pointerTrail = []) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  const padX = Math.max(18, width * 0.08);
  const padY = Math.max(22, height * 0.14);
  const pw = width - padX * 2;
  const ph = height - padY * 2;

  // 金属パーツ本体（SKD11 / S50C 研磨鋼表現）
  const metalGrad = ctx.createLinearGradient(padX, padY, padX + pw, padY + ph);
  const shine = part.cleanliness / 100;
  metalGrad.addColorStop(0, shine > 0.8 ? '#8fa5ba' : '#4b5b6c');
  metalGrad.addColorStop(0.45, shine > 0.8 ? '#c7d5e2' : '#6c7e91');
  metalGrad.addColorStop(1, shine > 0.8 ? '#6e8398' : '#3a4857');
  ctx.fillStyle = metalGrad;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(padX, padY, pw, ph, 8);
  ctx.fill();
  ctx.stroke();

  // 機械加工のボルト穴・ガイド溝ディテール
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(padX + 12, padY + 12, pw - 24, ph - 24);
  const holes = [
    [padX + 24, padY + 24],
    [padX + pw - 24, padY + 24],
    [padX + 24, padY + ph - 24],
    [padX + pw - 24, padY + ph - 24]
  ];
  for (const [hx, hy] of holes) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 防錆油フィルム（cleanliness に応じて消える）
  const oilAlpha = Math.max(0, 1 - part.cleanliness / 100);
  if (oilAlpha > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(padX + 2, padY + 2, pw - 4, ph - 4, 6);
    ctx.clip();

    ctx.fillStyle = `rgba(180, 118, 22, ${0.42 * oilAlpha})`;
    ctx.fillRect(padX, padY, pw, ph);

    // 油溜まりスポット
    const blobs = [
      [0.28, 0.35, 0.24], [0.55, 0.52, 0.28], [0.74, 0.34, 0.21],
      [0.38, 0.72, 0.22], [0.68, 0.70, 0.20]
    ];
    for (const [bx, by, br] of blobs) {
      const gx = padX + pw * bx;
      const gy = padY + ph * by;
      const gr = Math.min(pw, ph) * br;
      const og = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
      og.addColorStop(0, `rgba(217, 119, 6, ${0.72 * oilAlpha})`);
      og.addColorStop(0.55, `rgba(120, 82, 18, ${0.48 * oilAlpha})`);
      og.addColorStop(1, 'rgba(120, 82, 18, 0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 完了時のクリーン光沢ハイライト
  if (part.cleanliness >= 98) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(padX + 2, padY + 2, pw - 4, ph - 4, 6);
    ctx.clip();
    const sheen = ctx.createLinearGradient(padX, padY, padX + pw, padY + ph);
    sheen.addColorStop(0.2, 'rgba(56, 189, 248, 0)');
    sheen.addColorStop(0.48, 'rgba(224, 242, 254, 0.35)');
    sheen.addColorStop(0.55, 'rgba(34, 197, 94, 0.22)');
    sheen.addColorStop(0.8, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(padX, padY, pw, ph);
    ctx.restore();
  }

  // アイソゾール拭き取り軌跡
  if (pointerTrail.length > 1) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pointerTrail.forEach((pt, i) => {
      const px = pt.x * width;
      const py = pt.y * height;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  // 寸法注記
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`PART: ${part.name} [${part.material}]`, padX, padY - 7);
  ctx.fillStyle = part.cleanliness >= 98 ? '#22c55e' : '#f59e0b';
  const statusTxt = part.cleanliness >= 98 ? 'DEGREASED 100%' : `OIL RESIDUE ${(100 - part.cleanliness).toFixed(0)}%`;
  ctx.fillText(statusTxt, padX, height - 7);
}

// ============================================================
// 工程2：自動機組み立てキャンバス（定盤図面＋ユニット＋トルクゲージ）
// ============================================================
export function drawAssemblyCanvas(canvas, assembly, torqueBarValue = 0, torqueRunning = false) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  // 定盤ベースプレート
  const bx = 14;
  const by = 22;
  const bw = width - 28;
  const bh = height - 72;
  ctx.fillStyle = 'rgba(17, 27, 39, 0.9)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 6);
  ctx.fill();
  ctx.stroke();

  // 搬送ライン中心線（破線）
  const lineY = by + bh * 0.52;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(bx + 10, lineY);
  ctx.lineTo(bx + bw - 10, lineY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 各ユニットスロット描画
  const units = assembly.units;
  const slotW = Math.min(82, (bw - 24) / units.length - 8);
  const slotH = Math.min(72, bh * 0.62);

  units.forEach(u => {
    const cx = bx + bw * u.slotX;
    const cy = lineY;
    const sx = cx - slotW / 2;
    const sy = cy - slotH / 2;
    const isActive = assembly.activeUnitId === u.id;

    ctx.save();
    if (u.placed) {
      ctx.fillStyle = u.bolted
        ? (u.torqueStatus === 'optimal' ? '#133227' : '#3a2216')
        : '#183047';
      ctx.strokeStyle = u.bolted
        ? (u.torqueStatus === 'optimal' ? '#22c55e' : '#f59e0b')
        : (isActive ? '#38bdf8' : '#64748b');
      ctx.lineWidth = isActive ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.roundRect(sx, sy, slotW, slotH, 5);
      ctx.fill();
      ctx.stroke();

      // ユニット内部機械ディテール
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 6, sy + 8, slotW - 12, slotH - 22);

      // 六角ボルト頭描画
      const boltX = cx;
      const boltY = sy + slotH - 8;
      ctx.fillStyle = u.bolted ? '#e2e8f0' : '#475569';
      ctx.beginPath();
      ctx.arc(boltX, boltY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = isActive ? '#38bdf8' : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = isActive ? 2 : 1.2;
      ctx.strokeRect(sx, sy, slotW, slotH);
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(u.label, cx, sy + 18);
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle = u.placed ? '#f1f5f9' : '#94a3b8';
    ctx.fillText(u.name, cx, sy + 34);

    if (u.bolted) {
      ctx.font = '700 9px ui-monospace, monospace';
      ctx.fillStyle = u.torqueStatus === 'optimal' ? '#22c55e' : '#f59e0b';
      const tag = u.torqueStatus === 'optimal' ? 'TORQUE OK' : u.torqueStatus === 'under' ? 'LOW' : 'OVER';
      ctx.fillText(tag, cx, sy + slotH - 16);
    }
    ctx.restore();
  });

  // 下部：PB六角レンチ トルク締結メーター
  const barX = 18;
  const barY = height - 34;
  const barW = width - 36;
  const barH = 18;

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 4);
  ctx.fill();
  ctx.stroke();

  // 適正緑ゾーン（68〜86%）
  const optX = barX + barW * (TORQUE_OPTIMAL_MIN / 100);
  const optW = barW * ((TORQUE_OPTIMAL_MAX - TORQUE_OPTIMAL_MIN) / 100);
  ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
  ctx.fillRect(optX, barY + 1, optW, barH - 2);
  ctx.strokeStyle = '#22c55e';
  ctx.strokeRect(optX, barY + 1, optW, barH - 2);

  // 締めすぎ赤ゾーン（86〜100%）
  const overX = barX + barW * (TORQUE_OPTIMAL_MAX / 100);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
  ctx.fillRect(overX, barY + 1, barW - (overX - barX) - 1, barH - 2);

  // トルク現在値針
  const curX = barX + barW * (Math.min(100, Math.max(0, torqueBarValue)) / 100);
  ctx.fillStyle = torqueRunning ? '#38bdf8' : '#e2e8f0';
  ctx.fillRect(curX - 2, barY - 3, 4, barH + 6);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 10px ui-monospace, monospace';
  ctx.fillText('PB HEX WRENCH TORQUE [OPTIMAL 68-86%]', barX, barY - 5);
}

// ============================================================
// 工程3：ピック（てこ式ダイヤルゲージ＋ブロックゲージ＋シック）キャンバス
// ============================================================
export function drawPickGaugeCanvas(canvas, heightGap, errorMm, withinTolerance) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  const splitX = width * 0.44;

  // 左側：ブロックゲージ積層＋ハイトゲージ柱＋ピック測定子
  const baseY = height - 18;
  ctx.fillStyle = '#334155';
  ctx.fillRect(14, baseY, splitX - 22, 8);

  // 選択中ブロックゲージを積む
  const blocks = heightGap.selectedBlocks || [];
  let curY = baseY;
  const maxStackH = height - 66;
  const sumMm = blocks.reduce((a, b) => a + b, 0);
  const scale = maxStackH / Math.max(28, heightGap.targetHeightMm + 4);
  blocks.forEach((mm, idx) => {
    const bh = Math.max(8, mm * scale);
    curY -= bh;
    ctx.fillStyle = idx % 2 === 0 ? '#64748b' : '#94a3b8';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.fillRect(24, curY, 44, bh);
    ctx.strokeRect(24, curY, 44, bh);
    if (bh >= 12) {
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${mm.toFixed(2)}`, 46, curY + bh * 0.72);
    }
  });

  // 目標高さ基準線
  const targetY = baseY - heightGap.targetHeightMm * scale;
  ctx.strokeStyle = heightGap.blockVerified ? '#22c55e' : '#38bdf8';
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(16, targetY);
  ctx.lineTo(splitX - 8, targetY);
  ctx.stroke();
  ctx.setLineDash([]);

  // ハイトゲージ支柱＆ピック測定子アーム
  const colX = splitX - 28;
  ctx.fillStyle = '#475569';
  ctx.fillRect(colX, 20, 8, baseY - 20);
  const probeY = Math.max(26, Math.min(baseY - 12, targetY - errorMm * 220));
  ctx.strokeStyle = withinTolerance ? '#22c55e' : '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(colX, probeY);
  ctx.lineTo(68, probeY + 6);
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(68, probeY + 6, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 10px ui-monospace, monospace';
  ctx.fillText(`REF: ${heightGap.targetHeightMm.toFixed(2)}mm`, 14, 16);
  ctx.fillStyle = heightGap.blockVerified ? '#22c55e' : '#f59e0b';
  ctx.fillText(`BLK: ${sumMm.toFixed(2)}mm`, 14, 29);

  // 右側：てこ式ダイヤルゲージ「ピック」精密文字盤
  const cx = splitX + (width - splitX) * 0.52;
  const cy = height * 0.5;
  const r = Math.min((width - splitX) * 0.42, height * 0.41);

  // 外ベゼル
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = withinTolerance ? '#22c55e' : '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 文字盤
  ctx.fillStyle = '#091019';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // ±0.01mm 緑許容ゾーン弧（上端 -PI/2 を0.00として ±0.10mm = ±135deg）
  const angleFor = mm => {
    const clamped = Math.max(-0.1, Math.min(0.1, mm));
    return -Math.PI / 2 + (clamped / 0.1) * (Math.PI * 0.78);
  };
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.55)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 8, angleFor(-HEIGHT_TOLERANCE_MM), angleFor(HEIGHT_TOLERANCE_MM));
  ctx.stroke();

  // 目盛り（0.01mm刻み）
  for (let i = -10; i <= 10; i++) {
    const mm = i * 0.01;
    const a = angleFor(mm);
    const major = i % 5 === 0;
    const inner = r - (major ? 14 : 9);
    ctx.strokeStyle = i === 0 ? '#22c55e' : major ? '#e2e8f0' : '#64748b';
    ctx.lineWidth = i === 0 ? 2 : major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
    ctx.stroke();
  }

  // 文字盤ラベル
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 9px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('0.01mm', cx, cy - r * 0.34);
  ctx.fillText('0', cx, cy - r + 24);

  // 針
  const needleAngle = angleFor(errorMm);
  ctx.strokeStyle = withinTolerance ? '#22c55e' : '#ef4444';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needleAngle) * (r * 0.18), cy - Math.sin(needleAngle) * (r * 0.18));
  ctx.lineTo(cx + Math.cos(needleAngle) * (r - 10), cy + Math.sin(needleAngle) * (r - 10));
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // デジタル誤差表示
  ctx.fillStyle = withinTolerance ? '#22c55e' : '#f59e0b';
  ctx.font = '700 12px ui-monospace, monospace';
  const sign = errorMm >= 0 ? '+' : '';
  ctx.fillText(`${sign}${errorMm.toFixed(3)} mm`, cx, cy + r * 0.45);
}

// ============================================================
// 工程4：実体顕微鏡キャンバス（FPCコネクタ・モールド＆金メッキ端子傷）
// ============================================================
export function drawMicroscopeCanvas(canvas, machine, inspect, nowMs = 0) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.fillStyle = '#070b11';
  ctx.fillRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.46;

  // 顕微鏡接眼レンズ内クリップ
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // 照明背景
  const light = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius);
  light.addColorStop(0, '#1e2c3d');
  light.addColorStop(1, '#0c131d');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  if (!inspect.connectorPicked) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ピンセットでコネクタをセットしてください', cx, cy);
  } else {
    const zoomScale = inspect.zoom === 80 ? 2.15 : inspect.zoom === 40 ? 1.45 : 1.0;
    const offsetX = (0.5 - inspect.viewX) * width * 0.7 * zoomScale;
    const offsetY = (0.5 - inspect.viewY) * height * 0.7 * zoomScale;

    ctx.save();
    ctx.translate(cx + offsetX, cy + offsetY);
    ctx.scale(zoomScale, zoomScale);
    ctx.translate(-cx, -cy);

    // FPCコネクタ本体（左半分：黒モールドハウジング、右半分：金メッキ端子列）
    const cw = width * 0.66;
    const ch = height * 0.44;
    const lx = cx - cw / 2;
    const ly = cy - ch / 2;

    // 樹脂ハウジング（黒色LCPモールド）
    const hGrad = ctx.createLinearGradient(lx, ly, lx, ly + ch);
    hGrad.addColorStop(0, '#333b48');
    hGrad.addColorStop(0.5, '#1d222b');
    hGrad.addColorStop(1, '#11151b');
    ctx.fillStyle = hGrad;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(lx, ly, cw * 0.56, ch, 4);
    ctx.fill();
    ctx.stroke();

    // モールドのロック爪・溝表現
    ctx.fillStyle = '#0b0f14';
    ctx.fillRect(lx + 10, ly + 8, cw * 0.46, 10);
    ctx.fillRect(lx + 10, ly + ch - 18, cw * 0.46, 10);

    // 金メッキ金属端子（等間隔ピン列）
    const pinCount = 8;
    const pinAreaX = lx + cw * 0.54;
    const pinAreaW = cw * 0.46;
    const pinGap = ch / (pinCount + 1);
    for (let i = 0; i < pinCount; i++) {
      const py = ly + pinGap * (i + 1) - 3.5;
      const pGrad = ctx.createLinearGradient(pinAreaX, py, pinAreaX + pinAreaW, py + 7);
      pGrad.addColorStop(0, '#d97706');
      pGrad.addColorStop(0.5, '#fde047');
      pGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = pGrad;
      ctx.fillRect(pinAreaX, py, pinAreaW, 6.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(pinAreaX, py, pinAreaW, 6.5);
    }

    // 不良傷の描画（倍率が高いほど鮮明に浮かび上がる）
    for (const defect of machine.defects) {
      const dx = defect.x * width;
      const dy = defect.y * height;
      const found = inspect.foundDefectIds.includes(defect.id);
      const visibility = inspect.zoom >= defect.minZoom ? 1.0 : 0.32;

      ctx.save();
      if (defect.partType === 'housing') {
        // 樹脂の白化擦り傷
        ctx.strokeStyle = `rgba(241, 245, 249, ${0.85 * visibility})`;
        ctx.lineWidth = inspect.zoom >= 40 ? 2.2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(dx - 16, dy - 7);
        ctx.lineTo(dx + 14, dy + 6);
        ctx.moveTo(dx - 12, dy - 2);
        ctx.lineTo(dx + 9, dy + 8);
        ctx.stroke();
      } else {
        // 金メッキ端子の鋭い線傷
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.9 * visibility})`;
        ctx.lineWidth = inspect.zoom >= 80 ? 1.8 : 0.8;
        ctx.beginPath();
        ctx.moveTo(dx - 11, dy - 3);
        ctx.lineTo(dx + 12, dy + 4);
        ctx.stroke();
        if (inspect.zoom >= 80) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(dx - 11, dy - 4.2);
          ctx.lineTo(dx + 12, dy + 2.8);
          ctx.stroke();
        }
      }

      if (found) {
        const pulse = 1 + Math.sin(nowMs * 0.006) * 0.08;
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dx, dy, 16 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  // レチクル（十字線＋同心円）
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - radius, cy);
  ctx.lineTo(cx + radius, cy);
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx, cy + radius);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  // 接眼外リング
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // 倍率＆スケールバー
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 11px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`MAG ${inspect.zoom}x`, 12, 18);
  const scaleUm = inspect.zoom === 80 ? '50um' : inspect.zoom === 40 ? '100um' : '200um';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(scaleUm, width - 54, height - 12);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width - 54, height - 6);
  ctx.lineTo(width - 14, height - 6);
  ctx.stroke();
}

// ============================================================
// 工程5：精密研磨キャンバス（表面粗さRa→鏡面変化＋火花＋公差ライン）
// ============================================================
export function drawPolishCanvas(canvas, spot, tool, strokePos = null, sparks = [], overcutFlash = 0) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  const px = 16;
  const py = 26;
  const pw = width - 32;
  const ph = height - 66;

  // 0（荒い）.. 1（鏡面）
  const mirrorRatio = Math.max(0, Math.min(1, 1 - (spot.currentRa - spot.targetRa) / Math.max(0.1, spot.initialRa - spot.targetRa)));

  // 金属表面ベース
  const surf = ctx.createLinearGradient(px, py, px + pw, py + ph);
  if (mirrorRatio >= 0.98) {
    surf.addColorStop(0, '#94a3b8');
    surf.addColorStop(0.35, '#f1f5f9');
    surf.addColorStop(0.55, '#bae6fd');
    surf.addColorStop(0.75, '#e2e8f0');
    surf.addColorStop(1, '#64748b');
  } else {
    surf.addColorStop(0, '#3e4c5c');
    surf.addColorStop(0.5, '#64748b');
    surf.addColorStop(1, '#2b3644');
  }
  ctx.fillStyle = surf;
  ctx.strokeStyle = spot.status === 'overcut' ? '#ef4444' : spot.status === 'mirror_ok' ? '#22c55e' : '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 7);
  ctx.fill();
  ctx.stroke();

  // 表面粗さに応じた切削条痕・バリ模様（Raが下がるほど滑らかに消える）
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px + 2, py + 2, pw - 4, ph - 4, 5);
  ctx.clip();

  const scratchCount = Math.round((1 - mirrorRatio) * 34);
  for (let i = 0; i < scratchCount; i++) {
    const sy = py + ((i * 29 + 11) % ph);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(15, 23, 42, 0.55)' : 'rgba(226, 232, 240, 0.28)';
    ctx.lineWidth = 0.8 + (1 - mirrorRatio) * 1.4;
    ctx.beginPath();
    ctx.moveTo(px + ((i * 17) % 40), sy);
    ctx.lineTo(px + pw - ((i * 23) % 40), sy + ((i % 2 === 0 ? 1 : -1) * (1 - mirrorRatio) * 8));
    ctx.stroke();
  }

  // 鏡面光沢反射帯
  if (mirrorRatio > 0.35) {
    const gloss = ctx.createLinearGradient(px, py, px + pw * 0.9, py + ph);
    gloss.addColorStop(0.25, 'rgba(255,255,255,0)');
    gloss.addColorStop(0.48, `rgba(255,255,255,${0.48 * mirrorRatio})`);
    gloss.addColorStop(0.54, `rgba(56,189,248,${0.25 * mirrorRatio})`);
    gloss.addColorStop(0.75, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.fillRect(px, py, pw, ph);
  }

  // 両頭グラインダー（緑のバフ／青棒）使用時のバフ光沢
  if (tool?.id === 'bench_grinder' && strokePos) {
    const gx = strokePos.x * width;
    const gy = strokePos.y * height;
    const buff = ctx.createRadialGradient(gx, gy, 4, gx, gy, 34);
    buff.addColorStop(0, 'rgba(34, 197, 94, 0.55)');
    buff.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.fillStyle = buff;
    ctx.beginPath();
    ctx.arc(gx, gy, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // 研磨火花・微細パーティクル
  for (const sp of sparks) {
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = Math.max(0, sp.life);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 工具先端インジケータ
  if (strokePos) {
    const tx = strokePos.x * width;
    const ty = strokePos.y * height;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.fill();
  }

  // 公差オーバー赤フラッシュ
  if (overcutFlash > 0) {
    ctx.fillStyle = `rgba(239, 68, 68, ${0.42 * overcutFlash})`;
    ctx.fillRect(px, py, pw, ph);
  }
  ctx.restore();

  // 下部：寸法削り量（公差リミットバー）
  const barX = 16;
  const barY = height - 22;
  const barW = width - 32;
  const barH = 12;
  const wearPct = Math.min(1, spot.wearUm / spot.maxWearUm);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = wearPct > 0.8 ? '#ef4444' : wearPct > 0.55 ? '#f59e0b' : '#38bdf8';
  ctx.fillRect(barX, barY, barW * wearPct, barH);
  ctx.strokeStyle = '#475569';
  ctx.strokeRect(barX, barY, barW, barH);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 10px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`Ra ${spot.currentRa.toFixed(2)}um -> TARGET <= ${spot.targetRa.toFixed(2)}um`, 16, 18);
  ctx.fillStyle = wearPct > 0.8 ? '#ef4444' : '#94a3b8';
  ctx.fillText(`STOCK REMOVED: ${spot.wearUm.toFixed(1)} / ${spot.maxWearUm.toFixed(1)} um`, 16, barY - 4);
}

// ============================================================
// 工程6：10,000個エンボス梱包高速搬送＆リール巻取アニメーション
// ============================================================
export function drawEmbossCanvas(canvas, progressCount, targetCount, defectCount, tapeOffset, lastPulse) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  const tapeY = height * 0.46;
  const tapeH = 44;
  const reelR = Math.min(44, height * 0.28);
  const reelX = width - reelR - 18;
  const reelY = tapeY + tapeH / 2;

  // エンボスキャリアテープ本体（左から右のリールへ高速送り）
  ctx.fillStyle = '#182230';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.fillRect(10, tapeY, reelX - 10, tapeH);
  ctx.strokeRect(10, tapeY, reelX - 10, tapeH);

  // スプロケット送り穴＆ポケット内FPCコネクタ
  const pitch = 34;
  const shift = tapeOffset % pitch;
  ctx.save();
  ctx.beginPath();
  ctx.rect(10, tapeY, reelX - 10, tapeH);
  ctx.clip();

  for (let x = 10 - pitch + shift; x < reelX + pitch; x += pitch) {
    // 上部スプロケット穴
    ctx.fillStyle = '#091019';
    ctx.beginPath();
    ctx.arc(x + pitch / 2, tapeY + 6, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // エンボスポケット
    ctx.fillStyle = '#0e1724';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.fillRect(x + 4, tapeY + 12, pitch - 8, 24);
    ctx.strokeRect(x + 4, tapeY + 12, pitch - 8, 24);

    // 収納コネクタ（モールド＋金端子）
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(x + 7, tapeY + 16, 11, 16);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + 18, tapeY + 18, 8, 12);
  }
  ctx.restore();

  // 光学検査レーザーヘッド（テープ中央）
  const sensorX = (reelX - 10) * 0.55;
  ctx.fillStyle = '#334155';
  ctx.fillRect(sensorX - 14, tapeY - 26, 28, 14);
  const beamColor = lastPulse === 'ng' ? '#ef4444' : '#22c55e';
  ctx.strokeStyle = beamColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sensorX, tapeY - 12);
  ctx.lineTo(sensorX, tapeY + tapeH);
  ctx.stroke();

  // 巻取リール（回転スポーク）
  const ratio = Math.min(1, progressCount / Math.max(1, targetCount));
  const woundR = reelR * (0.38 + 0.52 * ratio);
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(reelX, reelY, reelR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.beginPath();
  ctx.arc(reelX, reelY, woundR, 0, Math.PI * 2);
  ctx.fill();

  const angle = (tapeOffset * 0.08) % (Math.PI * 2);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = angle + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(reelX, reelY);
    ctx.lineTo(reelX + Math.cos(a) * (reelR - 4), reelY + Math.sin(a) * (reelR - 4));
    ctx.stroke();
  }
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(reelX, reelY, 5, 0, Math.PI * 2);
  ctx.fill();

  // 上部カウンターHUD
  const ratePct = progressCount > 0 ? (defectCount / progressCount) * 100 : 0;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`COUNT: ${String(progressCount).padStart(5, '0')} / ${targetCount.toLocaleString()}`, 12, 22);

  ctx.fillStyle = ratePct > 1.0 ? '#ef4444' : '#22c55e';
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`NG: ${defectCount} (${ratePct.toFixed(2)}%)  [LIMIT <= 1.00%]`, 12, height - 10);
}
