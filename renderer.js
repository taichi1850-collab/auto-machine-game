// Canvas / SVG 描画モジュール（v0.2.0 プロ品質工業ブループリント・OS絵文字ゼロ）
import { HEIGHT_TOLERANCE_MM, TORQUE_OPTIMAL_MAX, TORQUE_OPTIMAL_MIN } from './config.js';

export function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(200, Math.round(rect.width || canvas.clientWidth || 320));
  const height = Math.max(105, Math.round(rect.height || canvas.clientHeight || 160));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

function drawBlueprintGrid(ctx, width, height, step = 18) {
  ctx.fillStyle = '#0a121c';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.065)';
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

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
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
  cloth: '<path d="M5 8c3-2 6 2 9 0s5-1 5 2v7c-3 2-6-2-9 0s-5 1-5-2V8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 12h7" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/>',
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
  blueprint: '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7 9h10M7 13h6M7 17h10M15 12v5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  clock: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7v5l3.5 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  help: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.6-2.5 2-2.5 3.5M12 17v.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  book: '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4V5Zm16 0h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6V5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  soundOn: '<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  soundOff: '<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  warn: '<path d="M12 4l9 15H3L12 4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4M12 16.8v.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8"/>'
};

export function iconSvg(name, size = 16) {
  const body = ICONS[name] || ICONS.wrench;
  return `<svg class="svg-ico" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${body}</svg>`;
}

// ============================================================
// ヒキチ先輩ポートレート v2（多層シェーディング硬派モノクロ工業イラスト調SVG）
// 後ろ向き作業帽のツバと陰影・鋭い目つき＆眉・無精ひげ・咥えタバコと煙・作業服の襟
// ============================================================
export function renderHikichiSvg(mood = 'neutral') {
  const accent =
    mood === 'angry' ? '#ef4444' :
    mood === 'glare' ? '#f59e0b' :
    mood === 'approve' ? '#22c55e' : '#38bdf8';

  const eyeSlant =
    mood === 'angry'
      ? { lb: 'M24 41l15 5', rb: 'M62 41l-15 5', le: 'M26 46l12 2.4-2 2.4-9-1.2Z', re: 'M60 46l-12 2.4 2 2.4 9-1.2Z' }
      : mood === 'glare'
        ? { lb: 'M24 42l15 3', rb: 'M62 42l-15 2.5', le: 'M26 46.5h12l-2 2.2h-9Z', re: 'M48 46.5h12l-1 2.2h-9Z' }
        : mood === 'approve' || mood === 'smirk'
          ? { lb: 'M25 42l13-1.5', rb: 'M61 42l-13-1.5', le: 'M27 46h11l-1.5 2.4h-8.5Z', re: 'M48 46h11l-1 2.4h-8.5Z' }
          : { lb: 'M25 42l14 1.8', rb: 'M61 42l-14 1.8', le: 'M27 46.2h11l-1.5 2.3h-8.5Z', re: 'M48 46.2h11l-1 2.3h-8.5Z' };

  const mouth =
    mood === 'angry'
      ? '<path d="M35 63c4-3 12-3 16 0" fill="#0b1118" stroke="#0f172a" stroke-width="2.2"/><path d="M37 62.5h12" stroke="#cbd5e1" stroke-width="1.2"/>'
      : mood === 'approve' || mood === 'smirk'
        ? '<path d="M35 62c5 2.5 11 1 16-2.5" fill="none" stroke="#0f172a" stroke-width="2.3" stroke-linecap="round"/>'
        : '<path d="M36 62c4 .5 9 0 14-1" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>';

  const ember = mood === 'angry' ? '#ff4d4f' : '#fb923c';

  return `
  <svg class="hikichi-svg" viewBox="0 0 96 96" width="52" height="52" role="img" aria-label="指導係 ヒキチ先輩">
    <defs>
      <linearGradient id="hkBg2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#172436"/>
        <stop offset="100%" stop-color="#080e16"/>
      </linearGradient>
      <linearGradient id="hkCap" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#3b4d63"/>
        <stop offset="55%" stop-color="#1f2d3e"/>
        <stop offset="100%" stop-color="#101824"/>
      </linearGradient>
      <linearGradient id="hkFace" x1="0.15" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#b8c4d1"/>
        <stop offset="52%" stop-color="#8b99a8"/>
        <stop offset="100%" stop-color="#536273"/>
      </linearGradient>
      <linearGradient id="hkJacket" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2b3a4c"/>
        <stop offset="100%" stop-color="#111a26"/>
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="94" height="94" rx="8" fill="url(#hkBg2)" stroke="${accent}" stroke-width="1.6"/>
    <!-- 細密ブループリントグリッド -->
    <path d="M1 24h94M1 48h94M1 72h94M24 1v94M48 1v94M72 1v94" stroke="rgba(56,189,248,0.09)" stroke-width="0.7"/>

    <!-- 作業服の肩・立体的な立て襟・ファスナーライン -->
    <path d="M8 95l7-20 17-7h24l17 7 7 20Z" fill="url(#hkJacket)" stroke="#64748b" stroke-width="1.3"/>
    <path d="M27 68l9 14 8-7 8 7 9-14" fill="#182332" stroke="#94a3b8" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M44 75v20" stroke="#475569" stroke-width="1.6"/>
    <path d="M16 83h11v6H16z" fill="none" stroke="#64748b" stroke-width="1"/>
    <path d="M63 82h10" stroke="${accent}" stroke-width="1.8" opacity="0.8"/>

    <!-- 首と喉元の影 -->
    <path d="M34 65h20v12l-10 6-10-6Z" fill="#64748b"/>
    <path d="M35 66c4 5 14 5 18 0v6c-5 4-13 4-18 0Z" fill="#1e293b" opacity="0.7"/>

    <!-- 後ろ向き作業帽のツバ（右後方へ力強く張り出す＋ステッチ陰影） -->
    <path d="M62 24c12-1 22 2 27 8-7 5-17 6-27 4l-2-6Z" fill="#162130" stroke="#cbd5e1" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M65 28c8 0 15 2 20 5" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="2 1.5"/>

    <!-- 後ろ向き作業帽クラウン（前額側にアジャスター開口とベルト） -->
    <path d="M19 34c1-16 12-23 26-23 15 0 24 8 24 23H19Z" fill="url(#hkCap)" stroke="#cbd5e1" stroke-width="1.5"/>
    <path d="M23 29c6-9 17-14 34-12" fill="none" stroke="rgba(226,232,240,0.22)" stroke-width="1.4"/>
    <!-- 額側の後ろ向きアジャスター穴＆バックル -->
    <path d="M33 32a11 7 0 0 1 20 0Z" fill="#0d1520" stroke="#94a3b8" stroke-width="1.2"/>
    <rect x="36" y="29" width="14" height="3.2" rx="1" fill="#475569" stroke="#cbd5e1" stroke-width="0.8"/>

    <!-- 耳・もみあげ -->
    <path d="M21 43c-3 1-3 9 1 11" fill="#7c8a99" stroke="#1e293b" stroke-width="1.3"/>
    <path d="M65 43c3 1 3 9-1 11" fill="#536273" stroke="#1e293b" stroke-width="1.3"/>

    <!-- 彫りの深い顔輪郭＆頬骨シェーディング -->
    <path d="M22 34h42v17c0 12-9 21-21 21s-21-9-21-21V34Z" fill="url(#hkFace)" stroke="#1e293b" stroke-width="1.5"/>
    <!-- 帽子の落とし影＆右頬の硬派な斜線シェード -->
    <path d="M22 34h42v7c-14-2-28-2-42 0Z" fill="#0f172a" opacity="0.45"/>
    <path d="M51 42h13v11c0 8-5 15-14 18 3-8 4-17 1-29Z" fill="#1e293b" opacity="0.42"/>
    <!-- 額からはみ出す鋭い前髪 -->
    <path d="M23 34l5 5 3-4 6 4 4-4 7 4 4-4 8 3 4-4Z" fill="#111827"/>

    <!-- 眉・鋭い眼窩＆瞳ハイライト -->
    <path d="${eyeSlant.lb}" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
    <path d="${eyeSlant.rb}" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
    <path d="${eyeSlant.le}" fill="#0b1118"/>
    <path d="${eyeSlant.re}" fill="#0b1118"/>
    <circle cx="33.5" cy="47.4" r="1.2" fill="${accent}"/>
    <circle cx="53.5" cy="47.4" r="1.2" fill="${accent}"/>

    <!-- 鼻筋・ほうれい線・無精ひげハッチング -->
    <path d="M43 44l-2 10 4 1.5" fill="none" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M31 53l-2 6M55 53l2 6" stroke="#334155" stroke-width="1" opacity="0.7"/>
    <path d="M28 60l2 3M32 64l1 3M37 67l1 2.5M43 68v2.5M49 67l-1 2.5M54 64l-1 3M57 60l-2 3" stroke="#1e293b" stroke-width="1.15" stroke-linecap="round" opacity="0.75"/>

    <!-- 口 -->
    ${mouth}

    <!-- 咥えタバコ＋火種＋多層立ち上り煙 -->
    <g>
      <path d="M49 62.5l22 5" stroke="#f8fafc" stroke-width="2.9" stroke-linecap="round"/>
      <path d="M49 62.5l6.5 1.5" stroke="#c27828" stroke-width="2.9" stroke-linecap="round"/>
      <circle cx="71.6" cy="67.7" r="2.1" fill="${ember}"/>
      <circle cx="71.6" cy="67.7" r="4.2" fill="${ember}" opacity="0.26"/>
      <path d="M74 64c5-5 1-10 6-15 4-4 1-9 5-13" fill="none" stroke="rgba(226,232,240,0.58)" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M78 63c3-4 6-7 4-12-1-3 2-6 5-9" fill="none" stroke="rgba(148,163,184,0.38)" stroke-width="1.2" stroke-linecap="round"/>
    </g>

    <!-- 計器風コーナーマーク -->
    <path d="M5 11V5h6M91 11V5h-6M5 85v6h6M91 85v6h-6" fill="none" stroke="${accent}" stroke-width="1.3" opacity="0.85"/>
  </svg>`;
}

// ============================================================
// 設計図（組図）オーバーレイSVG（工程2：POS-1〜POS-N の配置図）
// ============================================================
export function renderBlueprintSvg(machine) {
  const units = machine.assemblyUnits;
  const w = 520;
  const h = 210;
  const boxW = Math.min(64, (w - 44) / units.length - 6);
  const boxH = 66;
  const cy = 96;

  const unitBlocks = units.map((u, idx) => {
    const cx = 24 + ((w - 48) * (units.length === 1 ? 0.5 : idx / (units.length - 1)));
    const x = cx - boxW / 2;
    const y = cy - boxH / 2;
    const arrow = idx < units.length - 1
      ? `<path d="M${x + boxW + 2} ${cy}h${Math.max(4, ((w - 48) / (units.length - 1)) - boxW - 4)}" stroke="#38bdf8" stroke-width="1.4" stroke-dasharray="3 2"/>`
      : '';
    return `
      ${arrow}
      <g>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH}" rx="4" fill="#102033" stroke="#38bdf8" stroke-width="1.4"/>
        <text x="${cx.toFixed(1)}" y="${(y + 15).toFixed(1)}" text-anchor="middle" fill="#38bdf8" font-size="9" font-family="ui-monospace,monospace" font-weight="700">${u.posLabel}</text>
        <text x="${cx.toFixed(1)}" y="${(y + 34).toFixed(1)}" text-anchor="middle" fill="#f1f5f9" font-size="9.5" font-weight="700">${u.shortName}</text>
        <text x="${cx.toFixed(1)}" y="${(y + 52).toFixed(1)}" text-anchor="middle" fill="#94a3b8" font-size="8" font-family="ui-monospace,monospace">${u.boltSpec.split(' ')[0]}</text>
      </g>
    `;
  }).join('');

  return `
  <svg class="blueprint-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${machine.name} 組立設計図">
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="6" fill="#09131f" stroke="#29415a" stroke-width="1.5"/>
    <path d="M1 35h${w - 2}M1 165h${w - 2}" stroke="rgba(56,189,248,0.16)" stroke-width="1"/>
    <text x="12" y="22" fill="#38bdf8" font-size="11" font-family="ui-monospace,monospace" font-weight="700">DWG NO: ${machine.code}-ASM / ${machine.name} 組立順（左からPOS-1→POS-${units.length}）</text>
    <!-- 定盤ベース枠 -->
    <rect x="12" y="48" width="${w - 24}" height="104" rx="5" fill="none" stroke="rgba(56,189,248,0.35)" stroke-dasharray="5 3"/>
    ${unitBlocks}
    <text x="12" y="185" fill="#94a3b8" font-size="10" font-family="ui-monospace,monospace">TORQUE SPEC: PB HEX WRENCH 68-86% (OPTIMAL)  |  FLOW: LEFT -> RIGHT</text>
    <text x="12" y="200" fill="#cbd5e1" font-size="9.5">取付順序：POS-1 から順に選択して配置し、長押し締付で適正トルク帯に固定すること。</text>
  </svg>`;
}

// ============================================================
// 工程1：脱脂キャンバス（SKD11焼入れ鋼ヘアライン＋C面取り＋ザグリ穴＋油膜＋ミスト＋ウエス）
// ============================================================
export function drawDegreaseCanvas(canvas, part, selectedTool, pointerPos = null, trail = []) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  const padX = Math.max(16, width * 0.07);
  const padY = Math.max(20, height * 0.13);
  const pw = width - padX * 2;
  const ph = height - padY * 2;
  const chamfer = 11;

  // 金属パーツ外周（45度 C面取り八角形ポリゴン）
  const metalPath = () => {
    ctx.beginPath();
    ctx.moveTo(padX + chamfer, padY);
    ctx.lineTo(padX + pw - chamfer, padY);
    ctx.lineTo(padX + pw, padY + chamfer);
    ctx.lineTo(padX + pw, padY + ph - chamfer);
    ctx.lineTo(padX + pw - chamfer, padY + ph);
    ctx.lineTo(padX + chamfer, padY + ph);
    ctx.lineTo(padX, padY + ph - chamfer);
    ctx.lineTo(padX, padY + chamfer);
    ctx.closePath();
  };

  // ドロップシャドウ
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  const cleanRatio = part.cleanliness / 100;
  const steelGrad = ctx.createLinearGradient(padX, padY, padX + pw, padY + ph);
  steelGrad.addColorStop(0, cleanRatio > 0.7 ? '#8ca0b5' : '#556575');
  steelGrad.addColorStop(0.35, cleanRatio > 0.7 ? '#cfdbe6' : '#778899');
  steelGrad.addColorStop(0.65, cleanRatio > 0.7 ? '#99aec2' : '#5b6c7d');
  steelGrad.addColorStop(1, cleanRatio > 0.7 ? '#6d8196' : '#404e5d');
  ctx.fillStyle = steelGrad;
  metalPath();
  ctx.fill();
  ctx.restore();

  // C面取りエッジハイライト
  ctx.save();
  metalPath();
  ctx.clip();

  // 水平ヘアライン（平面研削目）
  for (let y = padY + 2; y < padY + ph; y += 2.5) {
    ctx.strokeStyle = y % 5 < 2.5 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(padX + pw, y);
    ctx.stroke();
  }

  // 中央精密ガイド溝（段付き加工）
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.fillRect(padX + 18, padY + ph * 0.42, pw - 36, ph * 0.16);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(padX + 18, padY + ph * 0.42, pw - 36, ph * 0.16);

  // ザグリ穴（4隅の立体ボルト穴）
  const holes = [
    [padX + 24, padY + 22],
    [padX + pw - 24, padY + 22],
    [padX + 24, padY + ph - 22],
    [padX + pw - 24, padY + ph - 22]
  ];
  for (const [hx, hy] of holes) {
    // ザグリ外周（立体陰影）
    const cg = ctx.createRadialGradient(hx - 2, hy - 2, 2, hx, hy, 10);
    cg.addColorStop(0, '#334155');
    cg.addColorStop(0.75, '#64748b');
    cg.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(hx, hy, 9.5, 0, Math.PI * 2);
    ctx.fill();
    // 貫通下穴
    ctx.fillStyle = '#090f17';
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(226,232,240,0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // ヌメっとした防錆油膜（cleanliness で減衰、sprayed で青白く浮き上がる）
  const oilAlpha = Math.max(0, 1 - cleanRatio);
  if (oilAlpha > 0.01) {
    const floated = part.sprayed / 100;
    const oilGrad = ctx.createLinearGradient(padX, padY, padX + pw, padY + ph);
    oilGrad.addColorStop(0, `rgba(146, 88, 18, ${0.42 * oilAlpha})`);
    oilGrad.addColorStop(0.35, `rgba(194, 130, 32, ${0.35 * oilAlpha})`);
    oilGrad.addColorStop(0.65, `rgba(120, 74, 24, ${0.46 * oilAlpha})`);
    oilGrad.addColorStop(1, `rgba(82, 54, 18, ${0.38 * oilAlpha})`);
    ctx.fillStyle = oilGrad;
    ctx.fillRect(padX, padY, pw, ph);

    // 虹色・艶めく油膜ハイライト筋
    ctx.strokeStyle = floated > 0.5
      ? `rgba(125, 211, 252, ${0.38 * oilAlpha})`
      : `rgba(251, 191, 36, ${0.30 * oilAlpha})`;
    ctx.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(padX + pw * (0.14 + i * 0.28), padY + 8);
      ctx.quadraticCurveTo(padX + pw * (0.28 + i * 0.25), padY + ph * 0.52, padX + pw * (0.18 + i * 0.28), padY + ph - 8);
      ctx.stroke();
    }
  }

  // アイソゾール噴射ミスト滴（sprayed > 0 かつ拭き終わる前）
  if (part.sprayed > 5 && oilAlpha > 0.05) {
    const dropCount = Math.round((part.sprayed / 100) * 26);
    for (let i = 0; i < dropCount; i++) {
      const dx = padX + 14 + ((i * 53 + 17) % Math.max(20, pw - 28));
      const dy = padY + 12 + ((i * 37 + 11) % Math.max(20, ph - 24));
      ctx.fillStyle = `rgba(186, 230, 253, ${0.55 * oilAlpha})`;
      ctx.beginPath();
      ctx.arc(dx, dy, 1.8 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 拭き取り軌跡
  if (trail.length > 1) {
    ctx.strokeStyle = selectedTool === 'isosol'
      ? 'rgba(56, 189, 248, 0.35)'
      : 'rgba(241, 245, 249, 0.45)';
    ctx.lineWidth = selectedTool === 'isosol' ? 18 : 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    trail.forEach((pt, idx) => {
      const tx = pt.x * width;
      const ty = pt.y * height;
      if (idx === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    });
    ctx.stroke();
  }

  // 脱脂完了時の清浄金属シマー
  if (part.cleanliness >= 98) {
    const sheen = ctx.createLinearGradient(padX, padY, padX + pw, padY + ph);
    sheen.addColorStop(0.25, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(224,242,254,0.38)');
    sheen.addColorStop(0.58, 'rgba(34,197,94,0.18)');
    sheen.addColorStop(0.8, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(padX, padY, pw, ph);
  }
  ctx.restore();

  // C面取り輪郭線
  ctx.strokeStyle = part.cleanliness >= 98 ? '#22c55e' : '#94a3b8';
  ctx.lineWidth = 1.8;
  metalPath();
  ctx.stroke();

  // 指／マウスに追従する工具（スプレー霧 or 折り畳みウエス）
  if (pointerPos) {
    const px = pointerPos.x * width;
    const py = pointerPos.y * height;
    ctx.save();
    if (selectedTool === 'isosol') {
      const mist = ctx.createRadialGradient(px, py, 3, px, py, 34);
      mist.addColorStop(0, 'rgba(186, 230, 253, 0.65)');
      mist.addColorStop(0.6, 'rgba(56, 189, 248, 0.25)');
      mist.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = mist;
      ctx.beginPath();
      ctx.arc(px, py, 34, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // クリーンルーム用ウエス布（折りたたみ立体表現）
      ctx.translate(px, py);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-22, -13, 44, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(100,116,139,0.45)';
      ctx.beginPath();
      ctx.moveTo(-16, -4);
      ctx.lineTo(16, -4);
      ctx.moveTo(-14, 5);
      ctx.lineTo(14, 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 上下計器テキスト
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${part.name} [${part.material}]`, padX, padY - 6);
  ctx.fillStyle = part.cleanliness >= 98 ? '#22c55e' : part.sprayed >= 60 ? '#38bdf8' : '#f59e0b';
  const status = part.cleanliness >= 98
    ? 'CLEAN 100% (OK)'
    : `MIST ${Math.round(part.sprayed)}%  |  WIPE ${Math.round(part.cleanliness)}%`;
  ctx.fillText(status, padX, height - 6);
}

// ============================================================
// 工程2：業界標準7ユニット精密機械図面＋PB六角レンチ回転締付キャンバス
// ============================================================
function drawUnitSilhouette(ctx, id, cx, cy, w, h, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 1.4;
  const hw = w * 0.42;
  const hh = h * 0.34;

  if (id === 'frame') {
    // 剛性架台フレーム（天板＋左右脚＋アジャスタ）
    ctx.strokeRect(cx - hw, cy - hh * 0.7, hw * 2, hh * 0.45);
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.75, cy - hh * 0.25);
    ctx.lineTo(cx - hw * 0.75, cy + hh * 0.9);
    ctx.moveTo(cx + hw * 0.75, cy - hh * 0.25);
    ctx.lineTo(cx + hw * 0.75, cy + hh * 0.9);
    ctx.moveTo(cx - hw * 0.75, cy + hh * 0.35);
    ctx.lineTo(cx + hw * 0.75, cy + hh * 0.35);
    ctx.stroke();
  } else if (id === 'feeder') {
    // パーツフィーダー：螺旋トラック付き丸振動ボウル＋直進出口
    const r = Math.min(hw, hh) * 0.95;
    ctx.beginPath();
    ctx.arc(cx - 2, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 螺旋トラック
    ctx.beginPath();
    ctx.arc(cx - 2, cy, r * 0.62, 0.3, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 2, cy, r * 0.28, 0.8, Math.PI * 2);
    ctx.stroke();
    // 出口シュート
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.5, cy - r * 0.5);
    ctx.lineTo(cx + hw + 2, cy - r * 0.5);
    ctx.stroke();
  } else if (id === 'reel') {
    // リール：フープ金属巻リール（スポーク＋金端子帯）
    const r = Math.min(hw, hh) * 0.95;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 2);
      ctx.lineTo(cx + Math.cos(a) * r, cy - 2 + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.3, cy + r * 0.75);
    ctx.lineTo(cx + hw + 2, cy + r * 0.75);
    ctx.stroke();
  } else if (id === 'stitch') {
    // ステッチ：垂直プレスヘッド＋圧入パンチ
    ctx.strokeRect(cx - hw * 0.7, cy - hh, hw * 1.4, hh * 0.85);
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh * 0.15);
    ctx.lineTo(cx, cy + hh * 0.75);
    ctx.moveTo(cx - hw * 0.5, cy + hh * 0.85);
    ctx.lineTo(cx + hw * 0.5, cy + hh * 0.85);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(cx - 3, cy + hh * 0.2, 6, hh * 0.45);
  } else if (id === 'insert') {
    // インサート：エアシリンダー＋挿入グリッパー爪
    ctx.strokeRect(cx - hw * 0.55, cy - hh * 0.95, hw * 1.1, hh * 0.8);
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh * 0.15);
    ctx.lineTo(cx, cy + hh * 0.45);
    ctx.moveTo(cx - 6, cy + hh * 0.45);
    ctx.lineTo(cx - 6, cy + hh * 0.9);
    ctx.moveTo(cx + 6, cy + hh * 0.45);
    ctx.lineTo(cx + 6, cy + hh * 0.9);
    ctx.stroke();
  } else if (id === 'gap') {
    // ギャップ：カメラ本体＋リング照明＋検査光
    ctx.strokeRect(cx - hw * 0.45, cy - hh * 0.95, hw * 0.9, hh * 0.65);
    ctx.beginPath();
    ctx.ellipse(cx, cy - hh * 0.1, hw * 0.65, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.5, cy + 2);
    ctx.lineTo(cx - hw * 0.2, cy + hh * 0.9);
    ctx.moveTo(cx + hw * 0.5, cy + 2);
    ctx.lineTo(cx + hw * 0.2, cy + hh * 0.9);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // エンボス：ポケット付きテープ＋巻取リール
    const r = Math.min(hw, hh) * 0.72;
    ctx.strokeRect(cx - hw, cy + 2, hw * 1.15, hh * 0.65);
    ctx.beginPath();
    ctx.arc(cx + hw * 0.48, cy - 1, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawAssemblyCanvas(canvas, assembly, expectedUnit, guided, torqueValue, torqueRunning, wrenchAngle) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  const bx = 10;
  const by = 18;
  const bw = width - 20;
  const bh = height - 62;

  // 定盤ベース
  ctx.fillStyle = 'rgba(14, 24, 36, 0.92)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 6);
  ctx.fill();
  ctx.stroke();

  const lineY = by + bh * 0.52;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(bx + 8, lineY);
  ctx.lineTo(bx + bw - 8, lineY);
  ctx.stroke();
  ctx.setLineDash([]);

  const units = assembly.units;
  const slotW = Math.min(68, (bw - 14) / units.length - 4);
  const slotH = Math.min(66, bh * 0.72);

  units.forEach(u => {
    const cx = bx + bw * u.slotX;
    const cy = lineY;
    const sx = cx - slotW / 2;
    const sy = cy - slotH / 2;
    const isActive = assembly.activeUnitId === u.id;
    const isGuidedNext = guided && expectedUnit?.id === u.id;

    ctx.save();
    if (u.placed) {
      ctx.fillStyle = u.bolted
        ? (u.torqueStatus === 'optimal' ? 'rgba(20, 62, 44, 0.85)' : 'rgba(72, 39, 20, 0.85)')
        : 'rgba(22, 49, 76, 0.9)';
      ctx.strokeStyle = u.bolted
        ? (u.torqueStatus === 'optimal' ? '#22c55e' : '#f59e0b')
        : (isActive ? '#38bdf8' : '#64748b');
      ctx.lineWidth = isActive ? 2 : 1.3;
      ctx.beginPath();
      ctx.roundRect(sx, sy, slotW, slotH, 4);
      ctx.fill();
      ctx.stroke();
      drawUnitSilhouette(ctx, u.id, cx, cy + 1, slotW, slotH, u.bolted && u.torqueStatus === 'optimal' ? '#86efac' : '#e2e8f0');
    } else {
      ctx.fillStyle = isGuidedNext ? 'rgba(56, 189, 248, 0.12)' : 'rgba(10, 18, 28, 0.65)';
      ctx.strokeStyle = isGuidedNext ? '#38bdf8' : 'rgba(100, 116, 139, 0.45)';
      ctx.lineWidth = isGuidedNext ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.roundRect(sx, sy, slotW, slotH, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isGuidedNext ? '#7dd3fc' : '#64748b';
      ctx.font = '700 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(u.posLabel, cx, cy + 3);
    }

    // POSラベル（上部）
    ctx.textAlign = 'center';
    ctx.font = '700 8.5px ui-monospace, monospace';
    ctx.fillStyle = u.placed ? '#93c5fd' : '#64748b';
    ctx.fillText(u.posLabel, cx, sy - 3);

    // 締結ステータス（下部）
    if (u.placed) {
      ctx.font = '700 8px ui-monospace, monospace';
      ctx.fillStyle = u.bolted ? (u.torqueStatus === 'optimal' ? '#22c55e' : '#f59e0b') : '#38bdf8';
      ctx.fillText(
        u.bolted ? (u.torqueStatus === 'optimal' ? 'OK' : u.torqueStatus === 'under' ? 'LOW' : 'OVER') : 'BOLT',
        cx,
        sy + slotH + 9
      );
    }
    ctx.restore();
  });

  // PB六角レンチ回転＆ボルト沈み込みインセット（配置済みアクティブユニット選択時）
  const activeUnit = units.find(u => u.id === assembly.activeUnitId && u.placed);
  if (activeUnit) {
    const wx = width - 42;
    const wy = by + 26;
    const sink = Math.min(1, torqueValue / 100) * 5;
    ctx.save();
    ctx.fillStyle = 'rgba(9, 16, 25, 0.88)';
    ctx.strokeStyle = torqueRunning ? '#38bdf8' : '#334155';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(wx, wy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 六角ボルト頭（締めるほど中心へ沈み込む表現）
    ctx.translate(wx, wy + sink * 0.35);
    ctx.rotate(wrenchAngle);
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const r = 9 - sink * 0.25;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // PB六角レンチ（スイス製クロームL型バー）
    ctx.strokeStyle = torqueRunning ? '#38bdf8' : '#cbd5e1';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(15, -7);
    ctx.stroke();
    ctx.restore();
  }

  // 下部トルクバー
  const barX = 14;
  const barY = height - 26;
  const barW = width - 28;
  const barH = 15;
  ctx.fillStyle = '#091019';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 4);
  ctx.fill();
  ctx.stroke();

  const optX = barX + barW * (TORQUE_OPTIMAL_MIN / 100);
  const optW = barW * ((TORQUE_OPTIMAL_MAX - TORQUE_OPTIMAL_MIN) / 100);
  ctx.fillStyle = 'rgba(34, 197, 94, 0.34)';
  ctx.fillRect(optX, barY + 1, optW, barH - 2);
  ctx.strokeStyle = '#22c55e';
  ctx.strokeRect(optX, barY + 1, optW, barH - 2);

  const overX = barX + barW * (TORQUE_OPTIMAL_MAX / 100);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.26)';
  ctx.fillRect(overX, barY + 1, barW - (overX - barX) - 1, barH - 2);

  const curX = barX + barW * (Math.min(100, Math.max(0, torqueValue)) / 100);
  ctx.fillStyle = torqueRunning ? '#38bdf8' : '#f1f5f9';
  ctx.fillRect(curX - 2, barY - 2, 4, barH + 4);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 9.5px ui-monospace, monospace';
  ctx.fillText(`PB HEX TORQUE [OK: 68-86%]  ${Math.round(torqueValue)}%`, barX, barY - 4);
}

// ============================================================
// 工程3：ブロックゲージ＋ピック（滑らか慣性針）＋シック（リーフ差込アニメ）
// ============================================================
export function drawPickGaugeCanvas(canvas, heightGap, displayErrorMm, withinTolerance, gapAnim = 0) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  const splitX = width * 0.45;
  const activeTab = heightGap.activeTab || 'block';

  if (activeTab === 'gap') {
    // 左側：レール隙間断面＆シック（金属リーフ差込アニメーション）
    const railX = 16;
    const railW = splitX - 28;
    const topY = height * 0.24;
    const gapPx = 18;
    const botY = topY + 26 + gapPx;

    // 上部ガイドレール
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4;
    ctx.fillRect(railX, topY, railW, 26);
    ctx.strokeRect(railX, topY, railW, 26);

    // 下部基準ベース
    ctx.fillStyle = '#334155';
    ctx.fillRect(railX, botY, railW, 24);
    ctx.strokeRect(railX, botY, railW, 24);

    // 隙間寸法線
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 9.5px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`RAIL GAP TARGET: ${heightGap.targetGapMm.toFixed(2)}mm`, railX, topY - 6);

    // 金属リーフ（シック）の差込アニメ
    if (heightGap.testedGapMm !== null) {
      const status = heightGap.gapStatus;
      const leafH = status === 'tight' ? gapPx + 5 : status === 'just' ? gapPx - 2 : Math.max(4, gapPx * 0.45);
      const slide = Math.min(1, gapAnim);
      const maxInsert = status === 'tight' ? railW * 0.28 : railW * 0.88;
      const leafX = railX - 16 + maxInsert * slide;
      const leafY = topY + 26 + (gapPx - leafH) / 2;

      const leafGrad = ctx.createLinearGradient(leafX, leafY, leafX + 46, leafY + leafH);
      leafGrad.addColorStop(0, '#94a3b8');
      leafGrad.addColorStop(0.5, '#f8fafc');
      leafGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = leafGrad;
      ctx.strokeStyle = status === 'just' ? '#22c55e' : status === 'tight' ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.fillRect(leafX, leafY, 52, leafH);
      ctx.strokeRect(leafX, leafY, 52, leafH);

      ctx.fillStyle = status === 'just' ? '#22c55e' : status === 'tight' ? '#ef4444' : '#f59e0b';
      ctx.font = '700 9.5px ui-monospace, monospace';
      const msg = status === 'just' ? 'JUST FIT (シブい引き抜き感 OK)' : status === 'tight' ? 'BLOCKED (引っ掛かり NG)' : 'LOOSE (スカスカ)';
      ctx.fillText(msg, railX, botY + 38);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = '600 9.5px system-ui, sans-serif';
      ctx.fillText('下のシック番手を選んで差込テスト', railX, botY + 38);
    }
  } else {
    // 左側：定盤＋リンギング積層ブロックゲージ＋ハイトゲージ＆ピック測定子
    const baseY = height - 14;
    ctx.fillStyle = '#334155';
    ctx.fillRect(12, baseY, splitX - 20, 7);

    const blocks = heightGap.selectedBlocks || [];
    let curY = baseY;
    const maxStackH = height - 52;
    const sumMm = blocks.reduce((a, b) => a + b, 0);
    const scale = maxStackH / Math.max(28, heightGap.targetHeightMm + 4);
    blocks.forEach((mm, idx) => {
      const bh = Math.max(7, mm * scale);
      curY -= bh;
      const bg = ctx.createLinearGradient(22, curY, 66, curY);
      bg.addColorStop(0, idx % 2 === 0 ? '#64748b' : '#7c8fa3');
      bg.addColorStop(0.5, '#dce6f0');
      bg.addColorStop(1, '#475569');
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 0.9;
      ctx.fillRect(22, curY, 44, bh);
      ctx.strokeRect(22, curY, 44, bh);
      if (bh >= 11) {
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 8.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(mm.toFixed(2), 44, curY + bh * 0.75);
      }
    });

    const targetY = baseY - heightGap.targetHeightMm * scale;
    ctx.strokeStyle = heightGap.blockVerified ? '#22c55e' : '#38bdf8';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(14, targetY);
    ctx.lineTo(splitX - 10, targetY);
    ctx.stroke();
    ctx.setLineDash([]);

    // ハイトゲージ支柱＋ピック測定子
    const colX = splitX - 24;
    ctx.fillStyle = '#475569';
    ctx.fillRect(colX, 18, 7, baseY - 18);
    const probeY = Math.max(22, Math.min(baseY - 10, targetY - displayErrorMm * 200));
    ctx.strokeStyle = withinTolerance ? '#22c55e' : '#f59e0b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(colX, probeY);
    ctx.lineTo(66, probeY + 5);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(66, probeY + 5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 9.5px ui-monospace, monospace';
    ctx.fillText(`REF: ${heightGap.targetHeightMm.toFixed(2)}mm`, 12, 14);
    ctx.fillStyle = heightGap.blockVerified ? '#22c55e' : '#f59e0b';
    ctx.fillText(`BLK: ${sumMm.toFixed(2)}mm`, 12, 26);
  }

  // 右側：てこ式ダイヤルゲージ「ピック」精密文字盤（常時表示）
  const cx = splitX + (width - splitX) * 0.53;
  const cy = height * 0.51;
  const r = Math.min((width - splitX) * 0.43, height * 0.43);

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = withinTolerance ? '#22c55e' : '#38bdf8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#080e16';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  const angleFor = mm => {
    const clamped = Math.max(-0.1, Math.min(0.1, mm));
    return -Math.PI / 2 + (clamped / 0.1) * (Math.PI * 0.78);
  };
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, angleFor(-HEIGHT_TOLERANCE_MM), angleFor(HEIGHT_TOLERANCE_MM));
  ctx.stroke();

  for (let i = -10; i <= 10; i++) {
    const a = angleFor(i * 0.01);
    const major = i % 5 === 0;
    const inner = r - (major ? 12 : 8);
    ctx.strokeStyle = i === 0 ? '#22c55e' : major ? '#e2e8f0' : '#64748b';
    ctx.lineWidth = i === 0 ? 2 : major ? 1.4 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
    ctx.stroke();
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('0.01mm', cx, cy - r * 0.34);

  const needleAngle = angleFor(displayErrorMm);
  ctx.strokeStyle = withinTolerance ? '#22c55e' : '#ef4444';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needleAngle) * (r * 0.18), cy - Math.sin(needleAngle) * (r * 0.18));
  ctx.lineTo(cx + Math.cos(needleAngle) * (r - 9), cy + Math.sin(needleAngle) * (r - 9));
  ctx.stroke();

  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = withinTolerance ? '#22c55e' : '#f59e0b';
  ctx.font = '700 11px ui-monospace, monospace';
  const sign = displayErrorMm >= 0 ? '+' : '';
  ctx.fillText(`${sign}${displayErrorMm.toFixed(3)}mm`, cx, cy + r * 0.47);
}

// ============================================================
// 工程4：実体顕微鏡キャンバス（ピンセット採取アニメ＋立体モールド＆10本金メッキ端子）
// ============================================================
export function drawMicroscopeCanvas(canvas, machine, inspect, nowMs = 0, pickAnim = 1) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.fillStyle = '#060a10';
  ctx.fillRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.46;

  if (!inspect.connectorPicked) {
    // テスト流し中：搬送レールを流れるFPCコネクタと待機ピンセット
    drawBlueprintGrid(ctx, width, height, 18);
    const ry = cy - 18;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.fillRect(14, ry, width - 28, 36);
    ctx.strokeRect(14, ry, width - 28, 36);

    const flow = (nowMs * 0.06) % 72;
    for (let x = -40 + flow; x < width + 40; x += 72) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(x, ry + 8, 22, 20);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 22, ry + 11, 14, 14);
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('試運転コネクタ流動中 — ピンセットで採取して顕微鏡へ', cx, height - 14);
    return;
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  const light = ctx.createRadialGradient(cx, cy, radius * 0.08, cx, cy, radius);
  light.addColorStop(0, '#223247');
  light.addColorStop(0.75, '#121c29');
  light.addColorStop(1, '#080e16');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  const zoomScale = inspect.zoom === 80 ? 2.15 : inspect.zoom === 40 ? 1.45 : 1.0;
  const offsetX = (0.5 - inspect.viewX) * width * 0.7 * zoomScale;
  const offsetY = (0.5 - inspect.viewY) * height * 0.7 * zoomScale;
  const dropY = (1 - Math.min(1, pickAnim)) * -32;

  ctx.save();
  ctx.translate(cx + offsetX, cy + offsetY + dropY);
  ctx.scale(zoomScale, zoomScale);
  ctx.translate(-cx, -cy);

  const cw = width * 0.68;
  const ch = height * 0.48;
  const lx = cx - cw / 2;
  const ly = cy - ch / 2;
  const housingW = cw * 0.56;

  // 黒色LCP樹脂モールドハウジング（立体ベベル・リブ・アクチュエータ溝）
  const hGrad = ctx.createLinearGradient(lx, ly, lx, ly + ch);
  hGrad.addColorStop(0, '#3a4352');
  hGrad.addColorStop(0.18, '#232a35');
  hGrad.addColorStop(0.82, '#141922');
  hGrad.addColorStop(1, '#0b0e14');
  ctx.fillStyle = hGrad;
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(lx, ly, housingW, ch, 4);
  ctx.fill();
  ctx.stroke();

  // ハウジング成形リブ＆ロック爪凹部
  ctx.fillStyle = '#0c1018';
  ctx.fillRect(lx + 8, ly + 7, housingW - 18, 9);
  ctx.fillRect(lx + 8, ly + ch - 16, housingW - 18, 9);
  ctx.fillStyle = '#2d3748';
  ctx.fillRect(lx + 12, ly + 20, housingW - 24, ch - 40);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(lx + 12, ly + 20, housingW - 24, ch - 40);
  // ハウジング側面のスリット群
  for (let i = 0; i < 6; i++) {
    const sy = ly + 24 + i * ((ch - 48) / 5);
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.7)';
    ctx.beginPath();
    ctx.moveTo(lx + housingW - 16, sy);
    ctx.lineTo(lx + housingW, sy);
    ctx.stroke();
  }

  // 等間隔に並ぶ金メッキ金属端子（10本・立体リード＆ハイライト）
  const pinCount = 10;
  const pinAreaX = lx + housingW - 2;
  const pinAreaW = cw - housingW + 2;
  const pinStep = (ch - 14) / pinCount;
  for (let i = 0; i < pinCount; i++) {
    const py = ly + 7 + i * pinStep + 1;
    const ph = Math.max(3.6, pinStep * 0.56);
    const pGrad = ctx.createLinearGradient(pinAreaX, py, pinAreaX, py + ph);
    pGrad.addColorStop(0, '#fef08a');
    pGrad.addColorStop(0.35, '#eab308');
    pGrad.addColorStop(0.75, '#b45309');
    pGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = pGrad;
    ctx.fillRect(pinAreaX, py, pinAreaW, ph);
    // 端子先端の曲げ加工（ガルウィング）陰影
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fillRect(pinAreaX + pinAreaW * 0.68, py + 0.6, pinAreaW * 0.22, ph * 0.35);
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.6)';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(pinAreaX, py, pinAreaW, ph);
  }

  // 不良傷の精密描画
  for (const defect of machine.defects) {
    const dx = defect.x * width;
    const dy = defect.y * height;
    const found = inspect.foundDefectIds.includes(defect.id);
    const vis = inspect.zoom >= defect.minZoom ? 1.0 : 0.34;

    ctx.save();
    if (defect.partType === 'housing') {
      ctx.strokeStyle = `rgba(241, 245, 249, ${0.88 * vis})`;
      ctx.lineWidth = inspect.zoom >= 40 ? 2.1 : 1.0;
      ctx.beginPath();
      ctx.moveTo(dx - 16, dy - 6);
      ctx.lineTo(dx + 14, dy + 6);
      ctx.moveTo(dx - 11, dy - 1);
      ctx.lineTo(dx + 9, dy + 8);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.92 * vis})`;
      ctx.lineWidth = inspect.zoom >= 80 ? 1.7 : 0.8;
      ctx.beginPath();
      ctx.moveTo(dx - 12, dy - 3);
      ctx.lineTo(dx + 13, dy + 4);
      ctx.stroke();
      if (inspect.zoom >= 80) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(dx - 12, dy - 4);
        ctx.lineTo(dx + 13, dy + 3);
        ctx.stroke();
      }
    }

    if (found) {
      const pulse = 1 + Math.sin(nowMs * 0.006) * 0.08;
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy, 15 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ピンセット採取直後のリリース演出（pickAnim < 1 の間のみ）
  if (pickAnim < 0.95) {
    const open = pickAnim * 16;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + 55, cy - 55);
    ctx.lineTo(cx + 4 + open, cy - 4);
    ctx.moveTo(cx + 62, cy - 48);
    ctx.lineTo(cx + 4 + open, cy + 8 + open * 0.5);
    ctx.stroke();
  }

  ctx.restore();

  // 光学レチクル
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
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

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 10.5px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`MAG ${inspect.zoom}x`, 10, 16);
  const scaleUm = inspect.zoom === 80 ? '50um' : inspect.zoom === 40 ? '100um' : '200um';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(scaleUm, width - 48, height - 10);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(width - 48, height - 5);
  ctx.lineTo(width - 12, height - 5);
  ctx.stroke();
}

// ============================================================
// 工程5：精密研磨キャンバス（選択中工具の実描画追従＋鏡面変化＋火花／青棒ツヤ）
// ============================================================
function drawActivePolishTool(ctx, toolId, x, y, nowMs) {
  ctx.save();
  ctx.translate(x, y);

  if (toolId === 'diamond_file') {
    ctx.rotate(-0.42);
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-4, -34, 8, 36);
    ctx.strokeRect(-4, -34, 8, 36);
    ctx.strokeStyle = '#334155';
    for (let i = -30; i < 0; i += 6) {
      ctx.beginPath();
      ctx.moveTo(-4, i);
      ctx.lineTo(4, i + 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-5, 2, 10, 18);
  } else if (toolId === 'oil_stone') {
    ctx.rotate(-0.18);
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-22, -10, 44, 20, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.fillRect(-18, -6, 36, 5);
  } else if (toolId === 'fiber_stone') {
    ctx.rotate(-0.55);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#fed7aa';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-3.2, -32, 6.4, 34);
    ctx.strokeRect(-3.2, -32, 6.4, 34);
  } else if (toolId === 'arkansas_stone') {
    ctx.rotate(-0.14);
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-20, -9, 40, 18, 3);
    ctx.fill();
    ctx.stroke();
  } else if (toolId === 'router') {
    ctx.rotate(-0.5);
    // 高速回転ビット＆モーションリング
    const spin = (nowMs * 0.03) % (Math.PI * 2);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, spin, spin + Math.PI * 1.3);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(-4, 6, 8, 26);
    ctx.strokeStyle = '#38bdf8';
    ctx.strokeRect(-4, 6, 8, 26);
  } else if (toolId === 'bench_grinder') {
    // 高速回転する緑のバフ盤＋青棒ツヤ
    const spin = (nowMs * 0.025) % (Math.PI * 2);
    const buffGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
    buffGrad.addColorStop(0, 'rgba(34, 197, 94, 0.9)');
    buffGrad.addColorStop(0.65, 'rgba(22, 163, 74, 0.65)');
    buffGrad.addColorStop(1, 'rgba(74, 222, 128, 0.1)');
    ctx.fillStyle = buffGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
      ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.stroke();
    }
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPolishCanvas(canvas, spot, tool, strokePos = null, sparks = [], overcutFlash = 0, nowMs = 0) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  const px = 14;
  const py = 22;
  const pw = width - 28;
  const ph = height - 56;

  const mirrorRatio = Math.max(0, Math.min(1, 1 - (spot.currentRa - spot.targetRa) / Math.max(0.1, spot.initialRa - spot.targetRa)));

  const surf = ctx.createLinearGradient(px, py, px + pw, py + ph);
  if (mirrorRatio >= 0.98) {
    surf.addColorStop(0, '#94a3b8');
    surf.addColorStop(0.32, '#f8fafc');
    surf.addColorStop(0.54, '#bae6fd');
    surf.addColorStop(0.76, '#e2e8f0');
    surf.addColorStop(1, '#64748b');
  } else {
    surf.addColorStop(0, '#3a4858');
    surf.addColorStop(0.5, '#64748b');
    surf.addColorStop(1, '#283340');
  }
  ctx.fillStyle = surf;
  ctx.strokeStyle = spot.status === 'overcut' ? '#ef4444' : spot.status === 'mirror_ok' ? '#22c55e' : '#38bdf8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 6);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px + 2, py + 2, pw - 4, ph - 4, 4);
  ctx.clip();

  const scratchCount = Math.round((1 - mirrorRatio) * 32);
  for (let i = 0; i < scratchCount; i++) {
    const sy = py + ((i * 27 + 9) % ph);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(15, 23, 42, 0.52)' : 'rgba(226, 232, 240, 0.28)';
    ctx.lineWidth = 0.8 + (1 - mirrorRatio) * 1.3;
    ctx.beginPath();
    ctx.moveTo(px + ((i * 19) % 36), sy);
    ctx.lineTo(px + pw - ((i * 23) % 36), sy + ((i % 2 === 0 ? 1 : -1) * (1 - mirrorRatio) * 7));
    ctx.stroke();
  }

  if (mirrorRatio > 0.3) {
    const gloss = ctx.createLinearGradient(px, py, px + pw * 0.9, py + ph);
    gloss.addColorStop(0.24, 'rgba(255,255,255,0)');
    gloss.addColorStop(0.48, `rgba(255,255,255,${0.52 * mirrorRatio})`);
    gloss.addColorStop(0.55, `rgba(56,189,248,${0.26 * mirrorRatio})`);
    gloss.addColorStop(0.76, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.fillRect(px, py, pw, ph);
  }

  for (const sp of sparks) {
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = Math.max(0, sp.life);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (strokePos && tool) {
    drawActivePolishTool(ctx, tool.id, strokePos.x * width, strokePos.y * height, nowMs);
  }

  if (overcutFlash > 0) {
    ctx.fillStyle = `rgba(239, 68, 68, ${0.42 * overcutFlash})`;
    ctx.fillRect(px, py, pw, ph);
  }
  ctx.restore();

  // 下部：寸法削り量（公差リミットバー）
  const barX = 14;
  const barY = height - 18;
  const barW = width - 28;
  const barH = 10;
  const wearPct = Math.min(1, spot.wearUm / spot.maxWearUm);

  ctx.fillStyle = '#091019';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = wearPct > 0.8 ? '#ef4444' : wearPct > 0.55 ? '#f59e0b' : '#38bdf8';
  ctx.fillRect(barX, barY, barW * wearPct, barH);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(barX, barY, barW, barH);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 9.5px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`Ra ${spot.currentRa.toFixed(2)}um -> TARGET <= ${spot.targetRa.toFixed(2)}um`, 14, 15);
  ctx.fillStyle = wearPct > 0.8 ? '#ef4444' : '#94a3b8';
  ctx.fillText(`STOCK REMOVED: ${spot.wearUm.toFixed(1)} / ${spot.maxWearUm.toFixed(1)} um`, 14, barY - 3);
}

// ============================================================
// 工程6：10,000個エンボス梱包高速搬送＆リール巻取
// ============================================================
export function drawEmbossCanvas(canvas, progressCount, targetCount, defectCount, tapeOffset, lastPulse) {
  const { ctx, width, height } = fitCanvas(canvas);
  drawBlueprintGrid(ctx, width, height, 18);

  const tapeY = height * 0.44;
  const tapeH = 42;
  const reelR = Math.min(40, height * 0.28);
  const reelX = width - reelR - 16;
  const reelY = tapeY + tapeH / 2;

  ctx.fillStyle = '#182230';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.4;
  ctx.fillRect(10, tapeY, reelX - 10, tapeH);
  ctx.strokeRect(10, tapeY, reelX - 10, tapeH);

  const pitch = 32;
  const shift = tapeOffset % pitch;
  ctx.save();
  ctx.beginPath();
  ctx.rect(10, tapeY, reelX - 10, tapeH);
  ctx.clip();

  for (let x = 10 - pitch + shift; x < reelX + pitch; x += pitch) {
    ctx.fillStyle = '#091019';
    ctx.beginPath();
    ctx.arc(x + pitch / 2, tapeY + 6, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0d1622';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.fillRect(x + 4, tapeY + 12, pitch - 8, 22);
    ctx.strokeRect(x + 4, tapeY + 12, pitch - 8, 22);

    ctx.fillStyle = '#1f2937';
    ctx.fillRect(x + 7, tapeY + 15, 10, 16);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + 17, tapeY + 17, 7, 12);
  }
  ctx.restore();

  const sensorX = (reelX - 10) * 0.55;
  ctx.fillStyle = '#334155';
  ctx.fillRect(sensorX - 13, tapeY - 22, 26, 12);
  ctx.strokeStyle = lastPulse === 'ng' ? '#ef4444' : '#22c55e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sensorX, tapeY - 10);
  ctx.lineTo(sensorX, tapeY + tapeH);
  ctx.stroke();

  const ratio = Math.min(1, progressCount / Math.max(1, targetCount));
  const woundR = reelR * (0.36 + 0.54 * ratio);
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.2;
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
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const a = angle + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(reelX, reelY);
    ctx.lineTo(reelX + Math.cos(a) * (reelR - 4), reelY + Math.sin(a) * (reelR - 4));
    ctx.stroke();
  }
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(reelX, reelY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const ratePct = progressCount > 0 ? (defectCount / progressCount) * 100 : 0;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`COUNT: ${String(progressCount).padStart(5, '0')} / ${targetCount.toLocaleString()}`, 10, 20);
  ctx.fillStyle = ratePct > 1.0 ? '#ef4444' : '#22c55e';
  ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`NG: ${defectCount} (${ratePct.toFixed(2)}%)  [LIMIT <= 1.00%]`, 10, height - 9);
}

// ============================================================
// v0.3.0 3Dワークベンチ重ね合わせ用 透過2D計器HUDヘルパー群
// （WebGL 3Dキャンバス上に高精細ダイヤル・レチクル・数値バーを重ね描画）
// ============================================================
function drawHudPill(ctx, x, y, text, color = '#e2e8f0', font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace', align = 'left') {
  ctx.save();
  ctx.font = font;
  const tw = ctx.measureText(text).width;
  const padX = 6;
  const boxW = tw + padX * 2;
  const boxH = 17;
  const bx = align === 'right' ? x - boxW : align === 'center' ? x - boxW / 2 : x;
  const by = y - 12;
  ctx.fillStyle = 'rgba(7, 13, 21, 0.78)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(text, bx + padX, y);
  ctx.restore();
}

export function drawDegreaseHud(canvas, part, selectedTool, pointerPos = null) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);

  drawHudPill(ctx, 8, 17, `${part.name} [${part.material}]`, '#e2e8f0');
  drawHudPill(ctx, width - 8, 17, '3D WORKBENCH', '#38bdf8', '700 9px ui-monospace, monospace', 'right');

  const statusColor = part.cleanliness >= 98 ? '#22c55e' : part.sprayed >= 60 ? '#38bdf8' : '#f59e0b';
  const status = part.cleanliness >= 98
    ? 'CLEAN 100% (OK)'
    : `MIST ${Math.round(part.sprayed)}%  |  WIPE ${Math.round(part.cleanliness)}%`;
  drawHudPill(ctx, 8, height - 7, status, statusColor);

  if (pointerPos && selectedTool === 'isosol') {
    const px = pointerPos.x * width;
    const py = pointerPos.y * height;
    const mist = ctx.createRadialGradient(px, py, 2, px, py, 28);
    mist.addColorStop(0, 'rgba(186, 230, 253, 0.55)');
    mist.addColorStop(0.6, 'rgba(56, 189, 248, 0.2)');
    mist.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.arc(px, py, 28, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawAssemblyHud(canvas, assembly, torqueValue, torqueRunning) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);

  // 上部コンパクト進捗ドット（POS-1..N の状態）
  const units = assembly.units;
  const pillW = Math.min(40, (width - 20) / units.length - 3);
  const startX = 10;
  units.forEach((u, idx) => {
    const px = startX + idx * (pillW + 3);
    const py = 6;
    const isActive = assembly.activeUnitId === u.id;
    ctx.fillStyle = u.bolted
      ? (u.torqueStatus === 'optimal' ? 'rgba(20, 83, 45, 0.82)' : 'rgba(120, 53, 15, 0.82)')
      : u.placed
        ? 'rgba(14, 60, 96, 0.84)'
        : 'rgba(9, 15, 24, 0.72)';
    ctx.strokeStyle = isActive
      ? '#38bdf8'
      : u.bolted
        ? (u.torqueStatus === 'optimal' ? '#22c55e' : '#f59e0b')
        : 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = isActive ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, 15, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = u.bolted ? '#e2e8f0' : u.placed ? '#7dd3fc' : '#64748b';
    ctx.font = '700 8px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`P${idx + 1}`, px + pillW / 2, py + 10.5);
  });

  // 下部トルクバー（透過パネル付き）
  const barX = 12;
  const barY = height - 22;
  const barW = width - 24;
  const barH = 14;
  ctx.fillStyle = 'rgba(7, 13, 21, 0.8)';
  ctx.beginPath();
  ctx.roundRect(barX - 4, barY - 16, barW + 8, barH + 20, 5);
  ctx.fill();

  ctx.fillStyle = '#091019';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 4);
  ctx.fill();
  ctx.stroke();

  const optX = barX + barW * (TORQUE_OPTIMAL_MIN / 100);
  const optW = barW * ((TORQUE_OPTIMAL_MAX - TORQUE_OPTIMAL_MIN) / 100);
  ctx.fillStyle = 'rgba(34, 197, 94, 0.36)';
  ctx.fillRect(optX, barY + 1, optW, barH - 2);
  ctx.strokeStyle = '#22c55e';
  ctx.strokeRect(optX, barY + 1, optW, barH - 2);

  const overX = barX + barW * (TORQUE_OPTIMAL_MAX / 100);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
  ctx.fillRect(overX, barY + 1, barW - (overX - barX) - 1, barH - 2);

  const curX = barX + barW * (Math.min(100, Math.max(0, torqueValue)) / 100);
  ctx.fillStyle = torqueRunning ? '#38bdf8' : '#f1f5f9';
  ctx.fillRect(curX - 2, barY - 2, 4, barH + 4);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 9.5px ui-monospace, monospace';
  ctx.fillText(`PB HEX TORQUE [OK: 68-86%]  ${Math.round(torqueValue)}%`, barX, barY - 4);
}

export function drawPickDialHud(canvas, heightGap, displayErrorMm, withinTolerance) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);

  const activeTab = heightGap.activeTab || 'block';
  const sumMm = (heightGap.selectedBlocks || []).reduce((a, b) => a + b, 0);

  if (activeTab === 'gap') {
    drawHudPill(ctx, 8, 17, `RAIL GAP: ${heightGap.targetGapMm.toFixed(2)}mm`, '#e2e8f0');
    const st = heightGap.gapStatus;
    const msg = heightGap.testedGapMm === null
      ? 'シック番手を選択'
      : st === 'just'
        ? 'JUST FIT (OK)'
        : st === 'tight'
          ? 'BLOCKED (NG)'
          : 'LOOSE (スカスカ)';
    const col = st === 'just' ? '#22c55e' : st === 'tight' ? '#ef4444' : '#f59e0b';
    drawHudPill(ctx, 8, height - 7, msg, col);
  } else {
    drawHudPill(ctx, 8, 17, `REF ${heightGap.targetHeightMm.toFixed(2)}mm`, '#cbd5e1');
    drawHudPill(ctx, 8, 37, `BLK ${sumMm.toFixed(2)}mm`, heightGap.blockVerified ? '#22c55e' : '#f59e0b');
  }

  // 右側：てこ式ダイヤルゲージ「ピック」精密文字盤（透過オーバレイ）
  const r = Math.min(width * 0.22, height * 0.43);
  const cx = width - r - 12;
  const cy = height * 0.51;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = withinTolerance ? '#22c55e' : '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(8, 14, 22, 0.94)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  const angleFor = mm => {
    const clamped = Math.max(-0.1, Math.min(0.1, mm));
    return -Math.PI / 2 + (clamped / 0.1) * (Math.PI * 0.78);
  };
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.58)';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6.5, angleFor(-HEIGHT_TOLERANCE_MM), angleFor(HEIGHT_TOLERANCE_MM));
  ctx.stroke();

  for (let i = -10; i <= 10; i++) {
    const a = angleFor(i * 0.01);
    const major = i % 5 === 0;
    const inner = r - (major ? 11 : 7.5);
    ctx.strokeStyle = i === 0 ? '#22c55e' : major ? '#e2e8f0' : '#64748b';
    ctx.lineWidth = i === 0 ? 2 : major ? 1.3 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
    ctx.stroke();
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 8px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('0.01mm', cx, cy - r * 0.34);

  const needleAngle = angleFor(displayErrorMm);
  ctx.strokeStyle = withinTolerance ? '#22c55e' : '#ef4444';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needleAngle) * (r * 0.18), cy - Math.sin(needleAngle) * (r * 0.18));
  ctx.lineTo(cx + Math.cos(needleAngle) * (r - 8), cy + Math.sin(needleAngle) * (r - 8));
  ctx.stroke();

  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = withinTolerance ? '#22c55e' : '#f59e0b';
  ctx.font = '700 10.5px ui-monospace, monospace';
  const sign = displayErrorMm >= 0 ? '+' : '';
  ctx.fillText(`${sign}${displayErrorMm.toFixed(3)}mm`, cx, cy + r * 0.48);
}

export function drawMicroscopeHud(canvas, machine, inspect, nowMs = 0) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);

  if (!inspect.connectorPicked) {
    drawHudPill(ctx, 8, 17, '3D CONVEYOR LINE', '#38bdf8');
    drawHudPill(ctx, width / 2, height - 8, 'ピンセットで採取して顕微鏡へ', '#e2e8f0', '700 10px system-ui, sans-serif', 'center');
    return;
  }

  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.46;

  // 接眼レンズ外周のダークマスク（中央円内は3Dコネクタが透過表示）
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.arc(cx, cy, radius, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(5, 9, 15, 0.92)';
  ctx.fill('evenodd');
  ctx.restore();

  // 接眼レンズ内：エンジン判定座標と完全一致する傷マーク＆発見ロックオンリング
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  const zoomScale = inspect.zoom === 80 ? 2.15 : inspect.zoom === 40 ? 1.45 : 1.0;
  const offsetX = (0.5 - inspect.viewX) * width * 0.7 * zoomScale;
  const offsetY = (0.5 - inspect.viewY) * height * 0.7 * zoomScale;

  ctx.save();
  ctx.translate(cx + offsetX, cy + offsetY);
  ctx.scale(zoomScale, zoomScale);
  ctx.translate(-cx, -cy);

  for (const defect of machine.defects) {
    const dx = defect.x * width;
    const dy = defect.y * height;
    const found = inspect.foundDefectIds.includes(defect.id);
    const vis = inspect.zoom >= defect.minZoom ? 1.0 : 0.38;

    ctx.save();
    if (defect.partType === 'housing') {
      ctx.strokeStyle = `rgba(241, 245, 249, ${0.92 * vis})`;
      ctx.lineWidth = inspect.zoom >= 40 ? 2.2 : 1.1;
      ctx.beginPath();
      ctx.moveTo(dx - 15, dy - 5);
      ctx.lineTo(dx + 14, dy + 6);
      ctx.moveTo(dx - 10, dy);
      ctx.lineTo(dx + 9, dy + 8);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.95 * vis})`;
      ctx.lineWidth = inspect.zoom >= 80 ? 1.8 : 0.9;
      ctx.beginPath();
      ctx.moveTo(dx - 12, dy - 3);
      ctx.lineTo(dx + 13, dy + 4);
      ctx.stroke();
      if (inspect.zoom >= 80) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(dx - 12, dy - 4);
        ctx.lineTo(dx + 13, dy + 3);
        ctx.stroke();
      }
    }

    if (found) {
      const pulse = 1 + Math.sin(nowMs * 0.006) * 0.08;
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(dx, dy, 15 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  // 光学レチクル十字線
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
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

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  drawHudPill(ctx, 8, 17, `MAG ${inspect.zoom}x`, '#38bdf8');
  const scaleUm = inspect.zoom === 80 ? '50um' : inspect.zoom === 40 ? '100um' : '200um';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 10px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(scaleUm, width - 10, height - 10);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(width - 46, height - 5);
  ctx.lineTo(width - 10, height - 5);
  ctx.stroke();
}

export function drawPolishHud(canvas, spot, overcutFlash = 0) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);

  const raCol = spot.status === 'mirror_ok' ? '#22c55e' : spot.status === 'overcut' ? '#ef4444' : '#e2e8f0';
  drawHudPill(ctx, 8, 17, `Ra ${spot.currentRa.toFixed(2)}um -> <= ${spot.targetRa.toFixed(2)}um`, raCol);

  const barX = 12;
  const barY = height - 16;
  const barW = width - 24;
  const barH = 9;
  const wearPct = Math.min(1, spot.wearUm / spot.maxWearUm);

  ctx.fillStyle = 'rgba(7, 13, 21, 0.8)';
  ctx.beginPath();
  ctx.roundRect(barX - 4, barY - 15, barW + 8, barH + 19, 5);
  ctx.fill();

  ctx.fillStyle = '#091019';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = wearPct > 0.8 ? '#ef4444' : wearPct > 0.55 ? '#f59e0b' : '#38bdf8';
  ctx.fillRect(barX, barY, barW * wearPct, barH);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(barX, barY, barW, barH);

  ctx.fillStyle = wearPct > 0.8 ? '#ef4444' : '#cbd5e1';
  ctx.font = '700 9px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`STOCK REMOVED: ${spot.wearUm.toFixed(1)} / ${spot.maxWearUm.toFixed(1)} um`, barX, barY - 3);

  if (overcutFlash > 0) {
    ctx.fillStyle = `rgba(239, 68, 68, ${0.32 * overcutFlash})`;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, width - 4, height - 4);
  }
}

export function drawEmbossHud(canvas, progressCount, targetCount, defectCount) {
  const { ctx, width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);

  const ratePct = progressCount > 0 ? (defectCount / progressCount) * 100 : 0;
  drawHudPill(ctx, 8, 17, `COUNT: ${String(progressCount).padStart(5, '0')} / ${targetCount.toLocaleString()}`, '#f1f5f9', '700 11px ui-monospace, SFMono-Regular, Menlo, monospace');
  drawHudPill(ctx, 8, height - 7, `NG: ${defectCount} (${ratePct.toFixed(2)}%)  [LIMIT <= 1.00%]`, ratePct > 1.0 ? '#ef4444' : '#22c55e', '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace');
}

