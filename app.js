// 自動機組み立てゲーム v0.5.0 メインコントローラ
// 3Dクリーンルーム作業台（精密バイス＆両頭グラインダー・画像検査カメラ・全5号機・デフォルト消音）
import {
  APP_VERSION,
  BOLT_DIAMETERS,
  BOLT_LENGTHS,
  DEFAULT_MUTED,
  EMBOSS_TARGET_COUNT,
  PLAYABLE_MACHINE_IDS,
  STEP_META,
  STORAGE_KEY,
  THICKNESS_GAUGE_BLADES
} from './config.js';
import {
  COMPANY,
  HIKICHI_LINES,
  MACHINES,
  MACHINE_MAP,
  POLISH_TOOLS,
  TOOLS,
  TOOL_MAP,
  UNIT_CATALOG
} from './machines-data.js';
import {
  adjustPickHeight,
  applyAirBlow,
  applyBrushStroke,
  applyPolishStroke,
  checkMicroscopeTap,
  computeHeightError,
  createSession,
  dipPartInIsosol,
  evaluateAssembly,
  evaluateDegrease,
  evaluateHeightGap,
  evaluatePolishing,
  evaluateShiftClock,
  evaluateVision,
  nextExpectedUnit,
  placeAssemblyUnit,
  resetOvercutSpot,
  runVisionSampleTest,
  selectCauseForDefect,
  selectUnitBolt,
  setBlockGaugeStack,
  setPickHeight,
  setVisionOptics,
  setVisionRoiThreshold,
  simulateEmbossRun,
  testThicknessGauge,
  tickWorkTime,
  tightenUnitBolt,
  toggleBlockGauge,
  validateUnitBolt
} from './engine.js';
import {
  drawAssemblyCanvas,
  drawAssemblyHud,
  drawDegreaseCanvas,
  drawDegreaseHud,
  drawEmbossCanvas,
  drawEmbossHud,
  drawMicroscopeCanvas,
  drawMicroscopeHud,
  drawPickDialHud,
  drawPickGaugeCanvas,
  drawPolishCanvas,
  drawPolishHud,
  drawVisionCanvas,
  drawVisionHud,
  iconSvg,
  renderBlueprintSvg,
  renderHikichiSvg
} from './renderer.js';
import { createWorkbench3D } from './renderer-3d.js';
import { createAudio } from './audio.js';

const $ = id => document.getElementById(id);
const toMicrons = mm => Math.round(Number(mm) * 1000);

function loadStorage() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      mute: raw.mute === undefined ? DEFAULT_MUTED : Boolean(raw.mute),
      timerEnabled: raw.timerEnabled !== false,
      records: raw.records && typeof raw.records === 'object' ? raw.records : {}
    };
  } catch {
    return { mute: DEFAULT_MUTED, timerEnabled: true, records: {} };
  }
}

function saveStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // プライベートブラウジング等では無視
  }
}

const store = loadStorage();
const audio = createAudio(store.mute);

let wb3d = null;
let session = null;
let screen = 'title';
let rafId = 0;
let timerInterval = 0;
let lastTickMs = 0;
let activeRefTab = 'tools';

function mountStage3D(canvas) {
  const frame = canvas?.parentElement;
  if (wb3d && wb3d.available && frame) {
    wb3d.mountInto(frame);
    frame.dataset.renderMode = '3d';
    return true;
  }
  if (frame) frame.dataset.renderMode = '2d';
  return false;
}

const anim = {
  degreasePos: null,
  airBlowing: false,
  dipRippleAge: 1,
  torqueRunning: false,
  torqueValue: 0,
  torqueDir: 1,
  wrenchAngle: 0,
  lastTorqueTick: 0,
  boltFeedback: null, // { reason, age }
  pickDisplayError: 0,
  gapSlideProgress: 1,
  microPickAnim: 1,
  polishPos: null,
  sparks: [],
  overcutFlash: 0,
  embossRunning: false,
  embossResult: null,
  embossStartMs: 0,
  embossCount: 0,
  embossDefects: 0,
  embossTapeOffset: 0,
  embossPulse: 'ok',
  embossNgWarned: false,
  lastTickBucket: -1,
  visionSampleMode: 'live',
  visionSampleTimer: 0
};

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function setMentor(keyOrObj, overrideText = null) {
  const entry = typeof keyOrObj === 'string' ? HIKICHI_LINES[keyOrObj] : keyOrObj;
  if (!entry) return;
  const mood = entry.mood || 'neutral';
  const text = overrideText || entry.text;
  $('mentorBar').dataset.mood = mood;
  $('mentorPortrait').innerHTML = renderHikichiSvg(mood);
  $('mentorSpeech').textContent = text;
}

function updateMuteUi() {
  const muted = audio.isMuted();
  const btn = $('btnMute');
  btn.setAttribute('aria-pressed', String(muted));
  btn.dataset.muted = String(muted);
  btn.innerHTML = `${iconSvg(muted ? 'soundOff' : 'soundOn', 13)}<span>${muted ? '消音中' : '音ON'}</span>`;
}

function updateTimerToggleUi() {
  const on = store.timerEnabled;
  $('btnTimerOn').classList.toggle('active', on);
  $('btnTimerOn').setAttribute('aria-pressed', String(on));
  $('btnTimerOff').classList.toggle('active', !on);
  $('btnTimerOff').setAttribute('aria-pressed', String(!on));
}

function setScreen(next) {
  screen = next;
  $('app').dataset.screen = next;
  $('screenTitle').hidden = next !== 'title';
  $('screenWork').hidden = next !== 'work';
  $('screenResult').hidden = next !== 'result';
  $('btnBackTitle').hidden = next === 'title';
}

function stopRaf() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

function stopLoops() {
  stopRaf();
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = 0;
  }
  if (anim.visionSampleTimer) {
    clearTimeout(anim.visionSampleTimer);
    anim.visionSampleTimer = 0;
  }
  anim.visionSampleMode = 'live';
  anim.torqueRunning = false;
  anim.airBlowing = false;
  anim.embossRunning = false;
}

function isTimerPaused() {
  return (
    screen !== 'work' ||
    !session ||
    $('refModal').open ||
    $('blueprintModal').open ||
    anim.embossRunning
  );
}

function updateShiftClockUi() {
  if (!session) return;
  const clk = evaluateShiftClock(session);
  const el = $('shiftClock');
  el.dataset.status = clk.status;
  $('shiftBadge').textContent = clk.label;
  $('shiftTimeText').textContent = clk.clockText;
  $('shiftRemText').textContent = clk.enabled ? formatTime(clk.remainingSec) : formatTime(session.elapsedSec);
}

function showDeliveryMissedScreen() {
  stopLoops();
  setScreen('result');
  audio.failBuzzer();
  setMentor('delivery_missed');

  const machine = MACHINE_MAP[session.machineId];
  const card = $('resultCard');
  card.innerHTML = `
    <div class="verdict-banner fail">
      <div class="hero-eyebrow">${machine.code} / ${machine.name}</div>
      <h2>納期遅延 — DELIVERY MISSED</h2>
      <p class="hero-meta">22:00 最終出荷便の締切を超過しました（再手配ペナルティ ${session.polish.reOrderCount}回 / -${session.timePenaltySec}秒）</p>
    </div>
    <div class="result-stats">
      <div class="stat-tile"><small>最終現場時刻</small><strong style="color:var(--red)">22:00（締切超過）</strong></div>
      <div class="stat-tile"><small>評価ランク</small><strong style="color:var(--red)">RANK NG</strong></div>
      <div class="stat-tile"><small>到達工程</small><strong>工程${session.stepIndex + 1} / ${session.steps.length}</strong></div>
      <div class="stat-tile"><small>再手配ロス</small><strong>${session.polish.reOrderCount}回 (-${session.timePenaltySec}秒)</strong></div>
    </div>
    <div class="breakdown-wrap">
      <div class="sub-panel-head"><span>現場振り返り</span><span class="kpi-chip ng">納期未達</span></div>
      <ul class="breakdown-list">
        <li><span>設計図（組図）確認中はタイマーが自動停止します。迷ったら先に確認して手戻りを防ぎましょう。</span></li>
        <li><span>研磨の削りすぎ再手配は -${session.reorderPenaltySec}秒 の大きな納期ロスになります。早めの砥石切替が鍵です。</span></li>
      </ul>
    </div>
    <div class="result-actions">
      <button type="button" class="primary-btn" id="btnMissedRetry">同じ号機にリトライ</button>
      <button type="button" class="chip-btn" id="btnMissedTitle" style="min-height:40px;justify-content:center">号機選択へ戻る</button>
    </div>
  `;
  $('btnMissedRetry').addEventListener('click', () => startMachine(session.machineId));
  $('btnMissedTitle').addEventListener('click', renderTitleScreen);
}

function renderTitleScreen() {
  stopLoops();
  session = null;
  setScreen('title');
  updateTimerToggleUi();
  setMentor('title');

  const grid = $('machineGrid');
  const playableMachines = MACHINES.filter(m => PLAYABLE_MACHINE_IDS.includes(m.id));
  grid.innerHTML = playableMachines.map(m => {
    const rec = store.records[m.id];
    const diffClass = m.isFinalTrial
      ? 'final'
      : m.difficulty === 'HIGH SPEED' || m.difficulty === 'NARROW PITCH'
        ? 'hard'
        : m.difficulty === 'PRODUCTION'
          ? 'prod'
          : '';
    const limitLabel = `合格 <= ${m.maxPassDefectRatePct.toFixed(2)}%`;
    const recordHtml = rec
      ? `<div class="machine-record"><span>BEST ${rec.bestDefectRate.toFixed(2)}% / RANK ${rec.bestRank}</span><span>${formatTime(rec.bestTimeSec)} / ${limitLabel}</span></div>`
      : `<div class="machine-record"><span>未出荷 / 全${m.steps.length}工程</span><span>${limitLabel} / 定時${Math.floor(m.regularSec / 60)}m+残業</span></div>`;

    return `
      <article class="machine-card unlocked ${m.isFinalTrial ? 'final-trial' : ''}" data-machine-card="${m.id}">
        <div class="machine-top">
          <span class="mono-code">${m.code} / ${m.difficultyRank}</span>
          <div class="machine-badges">
            ${rec ? '<span class="badge-diff cleared">CLEAR</span>' : ''}
            <span class="badge-diff ${diffClass}">${m.difficulty}</span>
          </div>
        </div>
        <h2>STAGE ${m.stageNumber}：${m.name}</h2>
        <p class="machine-desc">${m.subtitle}</p>
        ${recordHtml}
        <button class="primary-btn ${m.isFinalTrial ? 'warn' : ''}" type="button" data-start-machine="${m.id}">
          ${iconSvg(m.isFinalTrial ? 'award' : 'wrench', 14)}<span>${m.stageNumber}号機 作業開始</span>
        </button>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-start-machine]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      startMachine(btn.dataset.startMachine);
    });
  });
}

function startMachine(machineId) {
  stopLoops();
  session = createSession(machineId, Date.now() >>> 0, { timerEnabled: store.timerEnabled });
  session.startedAtMs = performance.now();
  lastTickMs = performance.now();

  const machine = MACHINE_MAP[machineId];
  $('workMachineCode').textContent = machine.code;
  $('workMachineName').textContent = machine.name;
  setScreen('work');
  updateShiftClockUi();

  timerInterval = setInterval(() => {
    const now = performance.now();
    const dt = (now - lastTickMs) / 1000;
    lastTickMs = now;
    if (isTimerPaused()) return;
    const res = tickWorkTime(session, Math.min(1.0, dt));
    updateShiftClockUi();
    if (res.justEnteredOvertime) {
      audio.overtimeBell();
      setMentor('overtime_enter');
    }
    if (res.justMissed) {
      showDeliveryMissedScreen();
    }
  }, 250);

  openStep(0);
}

function isStepComplete(stepId) {
  if (!session) return false;
  if (stepId === 'degrease') return evaluateDegrease(session).allClean;
  if (stepId === 'assembly') return evaluateAssembly(session).allOptimal;
  if (stepId === 'height_gap') return evaluateHeightGap(session).passed;
  if (stepId === 'inspect') {
    const machine = MACHINE_MAP[session.machineId];
    return session.inspect.foundDefectIds.length >= machine.defects.length;
  }
  if (stepId === 'polish') return evaluatePolishing(session).allPassed;
  if (stepId === 'vision') return evaluateVision(session).passed;
  if (stepId === 'emboss') return Boolean(session.lastEmbossResult?.passed);
  return false;
}

function renderStepRail() {
  const rail = $('stepRail');
  rail.innerHTML = session.steps.map((stepId, idx) => {
    const meta = STEP_META[stepId];
    const active = idx === session.stepIndex;
    const done = isStepComplete(stepId);
    return `<button type="button" class="step-pill ${active ? 'active' : ''} ${done ? 'done' : ''}" data-jump-step="${idx}">${idx + 1}.${meta.short}</button>`;
  }).join('');

  rail.querySelectorAll('[data-jump-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (anim.embossRunning) return;
      openStep(Number(btn.dataset.jumpStep));
    });
  });
}

function stepHeadingText(stepId) {
  return `工程${session.stepIndex + 1}：${STEP_META[stepId].title}`;
}

function openStep(index) {
  stopRaf();
  if (anim.visionSampleTimer) {
    clearTimeout(anim.visionSampleTimer);
    anim.visionSampleTimer = 0;
  }
  anim.visionSampleMode = 'live';
  anim.torqueRunning = false;
  anim.airBlowing = false;
  anim.embossRunning = false;
  anim.degreasePos = null;
  anim.boltFeedback = null;
  anim.sparks = [];
  anim.polishPos = null;

  session.stepIndex = Math.max(0, Math.min(session.steps.length - 1, index));
  renderStepRail();

  const stepId = session.steps[session.stepIndex];
  if (stepId === 'degrease') renderDegreaseStep();
  else if (stepId === 'assembly') renderAssemblyStep();
  else if (stepId === 'height_gap') renderHeightGapStep();
  else if (stepId === 'inspect') renderInspectStep();
  else if (stepId === 'polish') renderPolishStep();
  else if (stepId === 'vision') renderVisionStep();
  else if (stepId === 'emboss') renderEmbossStep();
}

function goNextStep() {
  if (session.stepIndex + 1 < session.steps.length) {
    openStep(session.stepIndex + 1);
  }
}

// ============================================================
// 工程1：アイソゾール洗浄＆脱脂（実務3段階：①アルミ缶浸漬 → ②液中ブラシ洗い → ③エアガン乾燥）
// ============================================================
function renderDegreaseStep() {
  stopRaf();
  anim.airBlowing = false;
  const deg = session.degrease;
  const part = deg.parts[deg.activePartIndex];
  const summary = evaluateDegrease(session);
  const ws = $('stageWorkspace');

  if (summary.rate === 0 && !part.dipped) setMentor('degrease_start');

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('degrease')}</h2>
      <span class="kpi-chip ${summary.allClean ? 'ok' : 'warn'}" id="degKpi">完了 ${summary.doneCount}/${summary.totalParts} (${summary.rate.toFixed(0)}%)</span>
    </div>
    <div class="control-row ${deg.parts.length === 3 ? 'cols-3' : ''}">
      ${deg.parts.map((p, idx) => `
        <button type="button" class="tool-btn ${idx === deg.activePartIndex ? 'active' : ''} ${p.stage === 'done' ? 'done' : ''}" data-part-idx="${idx}" title="${p.name}">
          ${iconSvg(p.stage === 'done' ? 'check' : 'vat', 13)}
          <span>${p.shortName || p.name} ${Math.round(p.cleanliness)}%</span>
        </button>
      `).join('')}
    </div>
    <div class="canvas-frame">
      <canvas id="degCanvas" aria-label="アルミ缶アイソゾール脱脂ワークベンチ"></canvas>
    </div>
    <div class="step-controls">
      <div class="control-row cols-3">
        <button type="button" class="tool-btn ${part.stage === 'dip' ? 'active' : ''} ${part.dipped ? 'done' : ''}" id="btnDegDip">
          ${iconSvg('vat', 14)}<span>①浸漬${part.dipped ? '済' : ''}</span>
        </button>
        <button type="button" class="tool-btn ${part.stage === 'brush' ? 'active' : ''} ${part.brushProgress >= 100 ? 'done' : ''}" id="btnDegBrush">
          ${iconSvg('brush', 14)}<span id="degBrushLabel">②ブラシ ${Math.round(part.brushProgress)}%</span>
        </button>
        <button type="button" class="tool-btn ${part.stage === 'air' ? 'active' : ''} ${part.dryProgress >= 100 ? 'done' : ''}" id="btnDegAir">
          ${iconSvg('airgun', 14)}<span id="degAirLabel">③エア ${Math.round(part.dryProgress)}%</span>
        </button>
      </div>
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${summary.allClean ? 'success' : 'warn'}" id="btnDegNext">
        <span>${summary.allClean ? '全パーツ脱脂完了 — 組立工程へ進む' : `脱脂未完 (${summary.doneCount}/${summary.totalParts}) — そのまま次へ`}</span>
      </button>
    </div>
  `;

  const canvas = $('degCanvas');
  const use3D = mountStage3D(canvas);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  const syncUi = () => {
    const p = session.degrease.parts[session.degrease.activePartIndex];
    const s = evaluateDegrease(session);
    const kpi = $('degKpi');
    if (kpi) {
      kpi.textContent = `完了 ${s.doneCount}/${s.totalParts} (${s.rate.toFixed(0)}%)`;
      kpi.className = `kpi-chip ${s.allClean ? 'ok' : 'warn'}`;
    }
    ws.querySelectorAll('[data-part-idx]').forEach(btn => {
      const idx = Number(btn.dataset.partIdx);
      const item = session.degrease.parts[idx];
      btn.classList.toggle('done', item.stage === 'done');
      btn.querySelector('span').textContent = `${item.shortName || item.name} ${Math.round(item.cleanliness)}%`;
    });
    const dipBtn = $('btnDegDip');
    const brushBtn = $('btnDegBrush');
    const airBtn = $('btnDegAir');
    if (dipBtn) {
      dipBtn.classList.toggle('active', p.stage === 'dip');
      dipBtn.classList.toggle('done', p.dipped);
      dipBtn.querySelector('span').textContent = `①浸漬${p.dipped ? '済' : ''}`;
    }
    if (brushBtn) {
      brushBtn.classList.toggle('active', p.stage === 'brush');
      brushBtn.classList.toggle('done', p.brushProgress >= 100);
      $('degBrushLabel').textContent = `②ブラシ ${Math.round(p.brushProgress)}%`;
    }
    if (airBtn) {
      airBtn.classList.toggle('active', p.stage === 'air');
      airBtn.classList.toggle('done', p.dryProgress >= 100);
      $('degAirLabel').textContent = `③エア ${Math.round(p.dryProgress)}%`;
    }
    const nextBtn = $('btnDegNext');
    if (nextBtn) {
      nextBtn.className = `primary-btn ${s.allClean ? 'success' : 'warn'}`;
      nextBtn.querySelector('span').textContent = s.allClean
        ? '全パーツ脱脂完了 — 組立工程へ進む'
        : `脱脂未完 (${s.doneCount}/${s.totalParts}) — そのまま次へ`;
    }
    renderStepRail();
  };

  let wasAllClean = summary.allClean;

  const triggerDip = () => {
    const p = session.degrease.parts[session.degrease.activePartIndex];
    if (p.dipped) return;
    dipPartInIsosol(session, session.degrease.activePartIndex);
    anim.dipRippleAge = 0;
    audio.dipLiquid();
    setMentor('degrease_dipped');
    syncUi();
  };

  const triggerAirPulse = amount => {
    const res = applyAirBlow(session, session.degrease.activePartIndex, amount);
    if (!res.ok) {
      if (res.reason === 'needs_dip') setMentor('degrease_need_dip');
      else if (res.reason === 'needs_brush') setMentor('degrease_need_brush');
      audio.boltTorqueBad();
      anim.airBlowing = false;
      return;
    }
    audio.airBlow();
    if (res.justDried) {
      anim.airBlowing = false;
      audio.boltTorqueOk();
      if (!wasAllClean && res.summary.allClean) {
        wasAllClean = true;
        setMentor('degrease_good');
      } else {
        const nextIdx = session.degrease.parts.findIndex(item => item.stage !== 'done');
        if (nextIdx >= 0 && nextIdx !== session.degrease.activePartIndex) {
          session.degrease.activePartIndex = nextIdx;
          setMentor('degrease_start');
          renderDegreaseStep();
          return;
        }
      }
    }
    syncUi();
  };

  let lastFrameMs = performance.now();
  function loop(now) {
    if (screen !== 'work' || session.steps[session.stepIndex] !== 'degrease') return;
    const dtSec = Math.min(0.08, Math.max(0.004, (now - lastFrameMs) / 1000));
    lastFrameMs = now;
    if (anim.dipRippleAge < 1) anim.dipRippleAge = Math.min(1, anim.dipRippleAge + dtSec * 1.4);

    const p = session.degrease.parts[session.degrease.activePartIndex];
    if (anim.airBlowing && p.stage === 'air') {
      triggerAirPulse(95 * dtSec);
    }

    if (use3D) {
      wb3d.renderDegrease(p, anim.degreasePos, anim.airBlowing, anim.dipRippleAge, now);
      drawDegreaseHud(canvas, p);
    } else {
      drawDegreaseCanvas(canvas, p, anim.degreasePos, anim.airBlowing);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  let dragging = false;
  let lastPt = null;

  canvas.addEventListener('pointerdown', ev => {
    audio.unlock();
    const p = session.degrease.parts[session.degrease.activePartIndex];
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
    anim.degreasePos = { x, y };

    if (p.stage === 'dip') {
      triggerDip();
      return;
    }
    if (p.stage === 'air') {
      anim.airBlowing = true;
      canvas.setPointerCapture(ev.pointerId);
      triggerAirPulse(26);
      return;
    }
    if (p.stage === 'brush') {
      dragging = true;
      lastPt = { x, y };
      canvas.setPointerCapture(ev.pointerId);
      const res = applyBrushStroke(session, session.degrease.activePartIndex, 0.55);
      if (res.ok) {
        audio.brushScrub();
        if (res.justBrushed) setMentor('degrease_brushed');
        syncUi();
      }
    }
  });

  canvas.addEventListener('pointermove', ev => {
    const p = session.degrease.parts[session.degrease.activePartIndex];
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
    if (dragging && p.stage === 'brush') {
      anim.degreasePos = { x, y };
      const dist = lastPt ? Math.hypot(x - lastPt.x, y - lastPt.y) : 0;
      if (dist < 0.045) return;
      lastPt = { x, y };
      const res = applyBrushStroke(session, session.degrease.activePartIndex, Math.min(1.6, dist * 4.8));
      if (res.ok) {
        audio.brushScrub();
        if (res.justBrushed) {
          dragging = false;
          audio.boltTorqueOk();
          setMentor('degrease_brushed');
        }
        syncUi();
      }
    }
  });

  const endPointer = () => {
    dragging = false;
    lastPt = null;
    anim.degreasePos = null;
    anim.airBlowing = false;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  $('btnDegDip').addEventListener('click', () => {
    audio.unlock();
    triggerDip();
  });

  $('btnDegBrush').addEventListener('click', () => {
    audio.unlock();
    const p = session.degrease.parts[session.degrease.activePartIndex];
    if (!p.dipped) {
      setMentor('degrease_need_dip');
      audio.boltTorqueBad();
      return;
    }
    if (p.stage === 'brush') {
      const res = applyBrushStroke(session, session.degrease.activePartIndex, 1.15);
      if (res.ok) {
        audio.brushScrub();
        if (res.justBrushed) {
          audio.boltTorqueOk();
          setMentor('degrease_brushed');
        }
        syncUi();
      }
    }
  });

  const airBtn = $('btnDegAir');
  airBtn.addEventListener('contextmenu', e => e.preventDefault());
  airBtn.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    audio.unlock();
    const p = session.degrease.parts[session.degrease.activePartIndex];
    if (p.stage !== 'air') {
      triggerAirPulse(0);
      return;
    }
    airBtn.setPointerCapture(ev.pointerId);
    anim.airBlowing = true;
    triggerAirPulse(32);
  });
  const stopAir = () => { anim.airBlowing = false; };
  airBtn.addEventListener('pointerup', stopAir);
  airBtn.addEventListener('pointercancel', stopAir);
  airBtn.addEventListener('click', () => {
    const p = session.degrease.parts[session.degrease.activePartIndex];
    if (p.stage === 'air') triggerAirPulse(34);
  });

  ws.querySelectorAll('[data-part-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      session.degrease.activePartIndex = Number(btn.dataset.partIdx);
      renderDegreaseStep();
    });
  });

  $('btnDegNext').addEventListener('click', goNextStep);
}

// ============================================================
// 工程2：設計図＆自動機組み立て（配置 → 六角ボルト径×長さ選定 → PB六角レンチ本締め）
// ============================================================
function openBlueprintModal() {
  const machine = MACHINE_MAP[session.machineId];
  $('bpTitle').textContent = `${machine.name} 組立設計図（組図）`;
  $('bpBody').innerHTML = `
    ${renderBlueprintSvg(machine)}
    <div class="bp-list">
      ${machine.assemblyUnits.map(u => `
        <div class="bp-row">
          <div><span class="mono-code">${u.posLabel}</span> <strong>${u.name}</strong></div>
          <div style="color:var(--gold);font-family:var(--mono);font-weight:700">ボルト ${u.boltSpec} / トルク ${u.torqueSpec}</div>
        </div>
      `).join('')}
    </div>
  `;
  $('blueprintModal').showModal();
}

function renderAssemblyStep() {
  stopRaf();
  const machine = MACHINE_MAP[session.machineId];
  const asm = session.assembly;
  const summary = evaluateAssembly(session);
  const expected = nextExpectedUnit(session);
  const activeUnit = asm.units.find(u => u.id === asm.activeUnitId && u.placed) ||
    asm.units.find(u => u.placed && (!u.bolted || !u.boltMatched || u.torqueStatus !== 'optimal')) ||
    null;

  if (summary.placedCount === 0) setMentor('assembly_start');

  // 2号機以降はユニット選択チップ順をシャッフル表示して設計図を読む楽しさを演出
  const chipUnits = machine.guided
    ? asm.units
    : [...asm.units].sort((a, b) => ((a.posIndex * 5) % 7) - ((b.posIndex * 5) % 7));

  const ws = $('stageWorkspace');
  const needsBolt = Boolean(activeUnit && (!activeUnit.bolted || !activeUnit.boltMatched || activeUnit.torqueStatus !== 'optimal'));
  const selectedBoltSpec = activeUnit ? `${activeUnit.selectedDiameter}×${activeUnit.selectedLength}` : '';

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('assembly')}</h2>
      <div class="row-inline">
        <button type="button" class="chip-btn" id="btnOpenBlueprint" style="border-color:var(--cyan);color:var(--cyan)">
          ${iconSvg('blueprint', 13)}<span>設計図（組図）</span>
        </button>
        <span class="kpi-chip ${summary.allOptimal ? 'ok' : 'warn'}" id="asmKpi">完了 ${summary.completedCount}/${summary.totalUnits}</span>
      </div>
    </div>
    <div class="canvas-frame">
      <canvas id="asmCanvas" aria-label="自動機3D組立＆六角ボルト径×長さ選定ワークベンチ"></canvas>
    </div>
    <div class="step-controls">
      <div class="mini-guide">
        <span>${
          needsBolt
            ? `${activeUnit.posLabel} ${activeUnit.name}：径×長さを選び長押し締付（選択中 ${selectedBoltSpec}${machine.guided ? ` / 指定 ${activeUnit.boltSpec}` : ''}）`
            : expected
              ? (machine.guided
                  ? `次の配置：${expected.posLabel}「${expected.name}」を選択してセット`
                  : `次の配置：${expected.posLabel}（設計図を見て正しいユニットを選択）`)
              : '全ユニット締結完了！次工程へ進めます。'
        }</span>
      </div>
      ${needsBolt ? `
        <div class="bolt-picker" aria-label="六角ボルト径×長さ選定">
          <div class="bolt-row">
            <span class="bolt-row-label">径</span>
            <div class="bolt-btn-group cols-6">
              ${BOLT_DIAMETERS.map(d => `
                <button type="button" class="bolt-btn ${activeUnit.selectedDiameter === d ? 'active' : ''}" data-bolt-dia="${d}">${d}</button>
              `).join('')}
            </div>
          </div>
          <div class="bolt-row">
            <span class="bolt-row-label">長さ</span>
            <div class="bolt-btn-group cols-5">
              ${BOLT_LENGTHS.map(len => `
                <button type="button" class="bolt-btn ${activeUnit.selectedLength === len ? 'active' : ''}" data-bolt-len="${len}">${len}mm</button>
              `).join('')}
            </div>
          </div>
        </div>
      ` : `
        <div class="unit-chip-grid">
          ${chipUnits.map(u => {
            const isDone = u.placed && u.boltMatched && u.bolted && u.torqueStatus === 'optimal';
            const cls = isDone
              ? 'done'
              : u.bolted
                ? 'warn'
                : u.placed
                  ? 'active'
                  : (machine.guided && expected?.id === u.id ? 'active' : '');
            const icon = isDone ? 'check' : u.placed ? 'bolt' : 'wrench';
            return `<button type="button" class="unit-chip ${cls}" data-unit-chip="${u.id}">${iconSvg(icon, 12)}<span>${u.shortName}</span></button>`;
          }).join('')}
        </div>
      `}
    </div>
    <div class="footer-cta">
      ${needsBolt ? `
        <button type="button" class="primary-btn" id="btnHoldTighten">
          ${iconSvg('wrench', 15)}<span id="holdTightenLabel">長押し締付（${selectedBoltSpec} / 緑帯 ${session.torqueOptimalMin}-${session.torqueOptimalMax}%）</span>
        </button>
      ` : `
        <button type="button" class="primary-btn ${summary.allOptimal ? 'success' : summary.allBolted ? 'warn' : ''}" id="btnAsmNext" ${!summary.allBolted ? 'disabled' : ''}>
          <span>${summary.allOptimal ? '全ユニット締結完了 — 次工程へ' : summary.allBolted ? 'トルク不良あり — そのまま次へ' : '設計図どおりにユニットを配置・締結'}</span>
        </button>
      `}
    </div>
  `;

  const canvas = $('asmCanvas');
  const use3D = mountStage3D(canvas);
  anim.torqueRunning = false;
  anim.torqueValue = activeUnit?.bolted ? activeUnit.torque : 6;
  anim.torqueDir = 1;
  anim.wrenchAngle = 0;

  let lastFrameMs = performance.now();
  function loop(now) {
    if (screen !== 'work' || session.steps[session.stepIndex] !== 'assembly') return;
    const dtSec = Math.min(0.08, Math.max(0.004, (now - lastFrameMs) / 1000));
    lastFrameMs = now;

    if (anim.boltFeedback && anim.boltFeedback.age < 1) {
      anim.boltFeedback.age = Math.min(1, anim.boltFeedback.age + dtSec * 1.15);
    }

    if (anim.torqueRunning) {
      const ratePerSec = anim.torqueValue > 62 ? 55 : 86;
      anim.torqueValue += anim.torqueDir * ratePerSec * dtSec;
      anim.wrenchAngle += 8.4 * dtSec * anim.torqueDir;
      if (anim.torqueValue >= 100) {
        anim.torqueValue = 100;
        anim.torqueDir = -1;
      } else if (anim.torqueValue <= 6) {
        anim.torqueValue = 6;
        anim.torqueDir = 1;
      }
      if (now - anim.lastTorqueTick > 95) {
        anim.lastTorqueTick = now;
        audio.boltTurnTick(anim.torqueValue / 100);
      }
    }

    if (use3D) {
      wb3d.renderAssembly(
        session.assembly,
        expected,
        machine.guided,
        anim.torqueValue,
        anim.torqueRunning,
        anim.wrenchAngle,
        anim.boltFeedback,
        now
      );
      drawAssemblyHud(
        canvas,
        session.assembly,
        anim.torqueValue,
        anim.torqueRunning,
        machine.guided,
        session.torqueOptimalMin,
        session.torqueOptimalMax,
        anim.boltFeedback
      );
    } else {
      drawAssemblyCanvas(
        canvas,
        session.assembly,
        expected,
        machine.guided,
        anim.torqueValue,
        anim.torqueRunning,
        anim.wrenchAngle,
        session.torqueOptimalMin,
        session.torqueOptimalMax
      );
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  $('btnOpenBlueprint').addEventListener('click', () => {
    audio.unlock();
    openBlueprintModal();
  });

  ws.querySelectorAll('[data-unit-chip]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      const uid = btn.dataset.unitChip;
      const target = session.assembly.units.find(u => u.id === uid);
      if (!target) return;
      if (target.placed) {
        session.assembly.activeUnitId = uid;
        anim.boltFeedback = null;
        renderAssemblyStep();
        return;
      }
      const res = placeAssemblyUnit(session, uid);
      if (!res.ok && res.reason === 'wrong_order') {
        audio.boltTorqueBad();
        setMentor('assembly_wrong_order', `おい、設計図（組図）をよく見ろ！次は ${res.expectedPos} だろ！`);
        return;
      }
      anim.boltFeedback = null;
      audio.boltPlace();
      setMentor('assembly_select_bolt');
      renderAssemblyStep();
    });
  });

  ws.querySelectorAll('[data-bolt-dia]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      selectUnitBolt(session, activeUnit.id, btn.dataset.boltDia, null);
      anim.boltFeedback = null;
      audio.dialTick();
      renderAssemblyStep();
    });
  });

  ws.querySelectorAll('[data-bolt-len]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      selectUnitBolt(session, activeUnit.id, null, Number(btn.dataset.boltLen));
      anim.boltFeedback = null;
      audio.dialTick();
      renderAssemblyStep();
    });
  });

  const holdBtn = $('btnHoldTighten');
  if (holdBtn) {
    holdBtn.addEventListener('contextmenu', e => e.preventDefault());
    const startHold = ev => {
      ev.preventDefault();
      audio.unlock();
      if (anim.torqueRunning) return;
      const check = validateUnitBolt(session, activeUnit.id);
      if (!check.ok) {
        anim.boltFeedback = { reason: check.reason, age: 0 };
        audio.boltReject(check.reason);
        setMentor(`bolt_${check.reason}`);
        return;
      }
      anim.boltFeedback = null;
      anim.torqueRunning = true;
      anim.torqueValue = 8;
      anim.torqueDir = 1;
      $('holdTightenLabel').textContent = `締付中… 緑帯(${session.torqueOptimalMin}-${session.torqueOptimalMax}%)で離せ！`;
    };
    const finishHold = () => {
      if (!anim.torqueRunning) return;
      anim.torqueRunning = false;
      const res = tightenUnitBolt(session, activeUnit.id, anim.torqueValue);
      if (res.ok && res.status === 'optimal') {
        audio.boltTorqueOk();
        setMentor('assembly_torque_ok');
        session.assembly.activeUnitId = null;
      } else {
        audio.boltTorqueBad();
        setMentor('assembly_torque_bad');
      }
      renderAssemblyStep();
    };
    holdBtn.addEventListener('pointerdown', ev => {
      try { holdBtn.setPointerCapture(ev.pointerId); } catch {}
      startHold(ev);
    });
    holdBtn.addEventListener('pointerup', finishHold);
    holdBtn.addEventListener('pointercancel', finishHold);
    holdBtn.addEventListener('keydown', ev => {
      if (ev.key === ' ' || ev.key === 'Enter') startHold(ev);
    });
    holdBtn.addEventListener('keyup', ev => {
      if (ev.key === ' ' || ev.key === 'Enter') finishHold();
    });
  }

  const nextBtn = $('btnAsmNext');
  if (nextBtn) nextBtn.addEventListener('click', goNextStep);
}

// ============================================================
// 工程3：精密高さ＆隙間出し（ブロック各1回＆着脱トグル＋号機別公差＋シック）
// ============================================================
function renderHeightGapStep() {
  stopRaf();
  const hg = session.heightGap;
  const evalHg = evaluateHeightGap(session);
  const err = computeHeightError(hg.currentHeightMm, hg.targetHeightMm, hg.toleranceMm);
  const blockSum = hg.selectedBlocks.reduce((a, b) => a + b, 0);
  const ws = $('stageWorkspace');

  if (!hg.blockVerified && hg.selectedBlocks.length === 0) setMentor('height_start');

  const tab = hg.activeTab || 'block';
  const usedSet = new Set(hg.selectedBlocks.map(toMicrons));
  let subPanelHtml = '';

  if (tab === 'block') {
    subPanelHtml = `
      <div class="sub-panel">
        <div class="sub-panel-head">
          <span>目標 ${hg.targetHeightMm.toFixed(2)}mm（各1個・再タップで外す）</span>
          <span class="kpi-chip ${hg.blockVerified ? 'ok' : 'warn'}">${blockSum.toFixed(2)}mm</span>
        </div>
        <div class="block-grid">
          ${hg.availableBlocks.map(mm => {
            const isUsed = usedSet.has(toMicrons(mm));
            return `<button type="button" class="${isUsed ? 'used' : ''}" aria-pressed="${isUsed}" data-toggle-block="${mm}">${mm.toFixed(2)}</button>`;
          }).join('')}
          <button type="button" id="btnResetBlocks">クリア</button>
        </div>
      </div>
    `;
  } else if (tab === 'pick') {
    subPanelHtml = `
      <div class="sub-panel">
        <div class="sub-panel-head">
          <span>針を 0.000mm（±${hg.toleranceMm.toFixed(3)}mm）へ追い込め</span>
          <span class="kpi-chip ${err.withinTolerance ? 'ok' : 'ng'}">${err.withinTolerance ? '公差OK' : '公差外'}</span>
        </div>
        <div class="slider-row">
          <span class="mono-code">-0.10</span>
          <input id="pickSlider" type="range" min="${hg.minHeightMm}" max="${hg.maxHeightMm}" step="0.001" value="${hg.currentHeightMm}" ${!hg.blockVerified ? 'disabled' : ''}>
          <span class="mono-code">+0.10</span>
        </div>
        <div class="nudge-row">
          <button type="button" data-nudge="-0.01" ${!hg.blockVerified ? 'disabled' : ''}>-0.010</button>
          <button type="button" data-nudge="-0.002" ${!hg.blockVerified ? 'disabled' : ''}>-0.002</button>
          <button type="button" data-nudge="0.002" ${!hg.blockVerified ? 'disabled' : ''}>+0.002</button>
          <button type="button" data-nudge="0.01" ${!hg.blockVerified ? 'disabled' : ''}>+0.010</button>
        </div>
      </div>
    `;
  } else {
    subPanelHtml = `
      <div class="sub-panel">
        <div class="sub-panel-head">
          <span>レール隙間（基準 ${hg.targetGapMm.toFixed(2)}mm）へ差込確認</span>
          <span class="kpi-chip ${hg.gapVerified ? 'ok' : hg.gapStatus === 'tight' ? 'ng' : 'warn'}">
            ${hg.gapVerified ? `JUST ${hg.testedGapMm.toFixed(2)}mm` : hg.gapStatus === 'tight' ? '入らない' : hg.gapStatus === 'loose' ? 'スカスカ' : '未測定'}
          </span>
        </div>
        <div class="blade-grid">
          ${THICKNESS_GAUGE_BLADES.map(b => `
            <button type="button" class="${hg.testedGapMm === b ? (hg.gapVerified ? 'done' : 'active') : ''}" data-blade="${b}">${b.toFixed(2)}mm</button>
          `).join('')}
        </div>
      </div>
    `;
  }

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('height_gap')}</h2>
      <span class="kpi-chip ${evalHg.passed ? 'ok' : 'warn'}" id="hgKpi">${evalHg.passed ? '高さ・隙間 OK' : `±${hg.toleranceMm.toFixed(3)} / ${hg.targetGapMm.toFixed(2)}`}</span>
    </div>
    <div class="canvas-frame compact">
      <canvas id="pickCanvas" aria-label="ブロックゲージ・ピック・シック精密計器"></canvas>
    </div>
    <div class="step-controls">
      <div class="sub-tabs" role="tablist">
        <button type="button" class="sub-tab ${tab === 'block' ? 'active' : ''} ${hg.blockVerified ? 'done' : ''}" data-hg-tab="block">①ブロック${hg.blockVerified ? ' OK' : ''}</button>
        <button type="button" class="sub-tab ${tab === 'pick' ? 'active' : ''} ${hg.pickVerified ? 'done' : ''}" data-hg-tab="pick">②ピック${hg.pickVerified ? ' OK' : ''}</button>
        <button type="button" class="sub-tab ${tab === 'gap' ? 'active' : ''} ${hg.gapVerified ? 'done' : ''}" data-hg-tab="gap">③シック${hg.gapVerified ? ' OK' : ''}</button>
      </div>
      ${subPanelHtml}
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${evalHg.passed ? 'success' : 'warn'}" id="btnHgNext">
        <span>${evalHg.passed ? '高さ・隙間出し完了 — 顕微鏡検査へ' : '未完了項目あり — そのまま次へ'}</span>
      </button>
    </div>
  `;

  const canvas = $('pickCanvas');
  const use3D = mountStage3D(canvas);
  function loop(now) {
    if (screen !== 'work' || session.steps[session.stepIndex] !== 'height_gap') return;
    const curErr = computeHeightError(session.heightGap.currentHeightMm, session.heightGap.targetHeightMm, session.heightGap.toleranceMm);
    anim.pickDisplayError += (curErr.errorMm - anim.pickDisplayError) * 0.24;
    if (Math.abs(curErr.errorMm - anim.pickDisplayError) < 0.0002) anim.pickDisplayError = curErr.errorMm;
    if (anim.gapSlideProgress < 1) anim.gapSlideProgress = Math.min(1, anim.gapSlideProgress + 0.09);
    if (use3D) {
      wb3d.renderHeightGap(session.heightGap, anim.pickDisplayError, anim.gapSlideProgress, now);
      drawPickDialHud(canvas, session.heightGap, anim.pickDisplayError, curErr.withinTolerance);
    } else {
      drawPickGaugeCanvas(canvas, session.heightGap, anim.pickDisplayError, curErr.withinTolerance, anim.gapSlideProgress);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  ws.querySelectorAll('[data-hg-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      session.heightGap.activeTab = btn.dataset.hgTab;
      renderHeightGapStep();
    });
  });

  ws.querySelectorAll('[data-toggle-block]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.blockClink();
      const res = toggleBlockGauge(session, Number(btn.dataset.toggleBlock));
      if (res.matched) {
        audio.boltTorqueOk();
        setMentor('height_blocks_ok');
        session.heightGap.activeTab = 'pick';
      }
      renderHeightGapStep();
    });
  });

  const resetBtn = $('btnResetBlocks');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      setBlockGaugeStack(session, []);
      renderHeightGapStep();
    });
  }

  const slider = $('pickSlider');
  if (slider) {
    slider.addEventListener('input', () => {
      audio.unlock();
      const res = setPickHeight(session, Number(slider.value));
      audio.dialTick();
      if (res.withinTolerance) setMentor('height_pick_ok');
      const chip = ws.querySelector('.sub-panel .kpi-chip');
      if (chip) {
        chip.textContent = res.withinTolerance ? '公差OK' : '公差外';
        chip.className = `kpi-chip ${res.withinTolerance ? 'ok' : 'ng'}`;
      }
      const ev = evaluateHeightGap(session);
      $('hgKpi').textContent = ev.passed ? '高さ・隙間 OK' : `±${hg.toleranceMm.toFixed(3)} / ${hg.targetGapMm.toFixed(2)}`;
      $('hgKpi').className = `kpi-chip ${ev.passed ? 'ok' : 'warn'}`;
      renderStepRail();
    });
    slider.addEventListener('change', () => {
      if (session.heightGap.pickVerified && !session.heightGap.gapVerified) {
        session.heightGap.activeTab = 'gap';
      }
      renderHeightGapStep();
    });
  }

  ws.querySelectorAll('[data-nudge]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      const res = adjustPickHeight(session, Number(btn.dataset.nudge));
      audio.dialTick();
      if (res.withinTolerance) {
        audio.boltTorqueOk();
        setMentor('height_pick_ok');
      }
      renderHeightGapStep();
    });
  });

  ws.querySelectorAll('[data-blade]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      anim.gapSlideProgress = 0;
      const res = testThicknessGauge(session, Number(btn.dataset.blade));
      audio.gaugeSlide(res.status);
      if (res.status === 'just') setMentor('height_gap_ok');
      else if (res.status === 'tight') setMentor('height_gap_tight');
      else setMentor('height_gap_loose');
      renderHeightGapStep();
    });
  });

  $('btnHgNext').addEventListener('click', goNextStep);
}

// ============================================================
// 工程4：コネクタテスト流し＆顕微鏡検査（全傷特定時セリフ切替対応）
// ============================================================
function renderInspectStep() {
  stopRaf();
  const machine = MACHINE_MAP[session.machineId];
  const ins = session.inspect;
  const allFound = ins.foundDefectIds.length >= machine.defects.length;
  const ws = $('stageWorkspace');

  if (!ins.connectorPicked) setMentor('inspect_start');

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('inspect')}</h2>
      <span class="kpi-chip ${allFound ? 'ok' : 'warn'}" id="insKpi">傷特定 ${ins.foundDefectIds.length}/${machine.defects.length}</span>
    </div>
    <div class="canvas-frame">
      <canvas id="microCanvas" aria-label="実体顕微鏡観察ビュー"></canvas>
    </div>
    <div class="step-controls">
      <div class="row-inline">
        <button type="button" class="primary-btn ${ins.connectorPicked ? 'success' : ''}" id="btnPickConnector" style="flex:1">
          ${iconSvg('tweezers', 14)}<span>${ins.connectorPicked ? '採取済' : 'ピンセットで採取'}</span>
        </button>
        ${[20, 40, 80].map(z => `
          <button type="button" class="chip-btn" style="min-height:36px;${ins.zoom === z ? 'border-color:var(--cyan);color:var(--cyan);' : ''}" data-zoom="${z}" ${!ins.connectorPicked ? 'disabled' : ''}>${z}x</button>
        `).join('')}
        <button type="button" class="chip-btn" id="btnCenterView" style="min-height:36px" ${!ins.connectorPicked ? 'disabled' : ''}>中央</button>
      </div>
      <div class="control-row ${machine.defects.length === 3 ? 'cols-3' : ''}">
        ${machine.defects.map((d, idx) => {
          const ok = ins.foundDefectIds.includes(d.id);
          return `<div class="kpi-chip ${ok ? 'ok' : ''}" style="text-align:center;overflow:hidden;text-overflow:ellipsis">${ok ? `済:${d.label}` : `傷${idx + 1}:未特定`}</div>`;
        }).join('')}
      </div>
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${allFound ? 'success' : ''}" id="btnInsNext" ${!allFound ? 'disabled' : ''}>
        <span>${allFound ? '傷を全て特定 — 原因調査＆精密研磨へ' : `顕微鏡で残りの傷を特定 (${ins.foundDefectIds.length}/${machine.defects.length})`}</span>
      </button>
    </div>
  `;

  const canvas = $('microCanvas');
  const use3D = mountStage3D(canvas);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  function loop(now) {
    if (screen !== 'work' || session.steps[session.stepIndex] !== 'inspect') return;
    if (anim.microPickAnim < 1) anim.microPickAnim = Math.min(1, anim.microPickAnim + 0.08);
    if (use3D) {
      wb3d.renderInspect(session.inspect, anim.microPickAnim, now);
      drawMicroscopeHud(canvas, machine, session.inspect, now);
    } else {
      drawMicroscopeCanvas(canvas, machine, session.inspect, now, anim.microPickAnim);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  let downPt = null;
  let moved = false;

  canvas.addEventListener('pointerdown', ev => {
    if (!session.inspect.connectorPicked) return;
    audio.unlock();
    downPt = { x: ev.clientX, y: ev.clientY, vx: session.inspect.viewX, vy: session.inspect.viewY };
    moved = false;
    canvas.setPointerCapture(ev.pointerId);
  });

  canvas.addEventListener('pointermove', ev => {
    if (!downPt) return;
    const dx = ev.clientX - downPt.x;
    const dy = ev.clientY - downPt.y;
    if (Math.hypot(dx, dy) > 6) moved = true;
    if (!moved) return;
    const rect = canvas.getBoundingClientRect();
    const zoomScale = session.inspect.zoom === 80 ? 2.15 : session.inspect.zoom === 40 ? 1.45 : 1.0;
    session.inspect.viewX = Math.max(0.15, Math.min(0.85, downPt.vx - dx / (rect.width * 0.7 * zoomScale)));
    session.inspect.viewY = Math.max(0.15, Math.min(0.85, downPt.vy - dy / (rect.height * 0.7 * zoomScale)));
  });

  canvas.addEventListener('pointerup', ev => {
    if (!downPt) return;
    const wasTap = !moved;
    downPt = null;
    if (!wasTap) return;

    const rect = canvas.getBoundingClientRect();
    const px = ev.clientX - rect.left;
    const py = ev.clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const zoomScale = session.inspect.zoom === 80 ? 2.15 : session.inspect.zoom === 40 ? 1.45 : 1.0;
    const offsetX = (0.5 - session.inspect.viewX) * rect.width * 0.7 * zoomScale;
    const offsetY = (0.5 - session.inspect.viewY) * rect.height * 0.7 * zoomScale;
    const worldX = (px - cx - offsetX) / zoomScale + cx;
    const worldY = (py - cy - offsetY) / zoomScale + cy;

    const res = checkMicroscopeTap(session, worldX / rect.width, worldY / rect.height);
    if (res.hit) {
      audio.defectFound();
      setMentor(res.allFound ? 'inspect_all_found' : 'inspect_found');
      renderInspectStep();
    } else if (res.needHigherZoom) {
      audio.microscopeClick();
      setMentor('inspect_need_zoom');
    } else {
      audio.microscopeClick();
    }
  });

  $('btnPickConnector').addEventListener('click', () => {
    audio.unlock();
    session.inspect.connectorPicked = true;
    anim.microPickAnim = 0;
    audio.microscopeClick();
    renderInspectStep();
  });

  ws.querySelectorAll('[data-zoom]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      session.inspect.zoom = Number(btn.dataset.zoom);
      audio.microscopeClick();
      renderInspectStep();
    });
  });

  $('btnCenterView').addEventListener('click', () => {
    session.inspect.viewX = 0.5;
    session.inspect.viewY = 0.5;
  });

  $('btnInsNext').addEventListener('click', goNextStep);
}

// ============================================================
// 工程5：原因調査＆精密研磨（最大3か所同時傷＆3×2工具グリッド）
// ============================================================
function renderPolishStep() {
  stopRaf();
  const machine = MACHINE_MAP[session.machineId];
  const pol = session.polish;
  const ws = $('stageWorkspace');

  if (!pol.causesVerified) {
    ws.innerHTML = `
      <div class="step-title-row">
        <h2>${stepHeadingText('polish')}（原因特定）</h2>
        <span class="kpi-chip warn">原因箇所を選択</span>
      </div>
      <div class="step-controls" style="flex:1 1 0">
        ${machine.defects.map(d => {
          const solved = pol.causeMap[d.id] === d.correctCausePartId;
          return `
            <div class="sub-panel">
              <div class="sub-panel-head">
                <span>${d.label}</span>
                <span class="kpi-chip ${solved ? 'ok' : 'warn'}">${solved ? '特定済' : '未特定'}</span>
              </div>
              <div class="control-row">
                ${machine.causeCandidates.map(c => `
                  <button type="button" class="tool-btn ${pol.causeMap[d.id] === c.id ? 'done' : ''}" data-cause-defect="${d.id}" data-cause-part="${c.id}" ${solved ? 'disabled' : ''}>
                    ${iconSvg(solved && c.id === d.correctCausePartId ? 'check' : 'wrench', 13)}
                    <span>${c.name}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    ws.querySelectorAll('[data-cause-defect]').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.unlock();
        const res = selectCauseForDefect(session, btn.dataset.causeDefect, btn.dataset.causePart);
        if (res.correct) {
          audio.defectFound();
          setMentor(res.allVerified ? 'polish_start' : 'inspect_found');
          renderPolishStep();
        } else {
          audio.overcutAlarm();
          setMentor('polish_cause_wrong');
        }
      });
    });
    return;
  }

  const spot = pol.spots.find(s => s.id === pol.activeSpotId) || pol.spots[0];
  const tool = TOOL_MAP[pol.selectedToolId] || POLISH_TOOLS[0];
  const evalPol = evaluatePolishing(session);
  const showHint = machine.guided || pol.hintShownIds.includes(spot.id);
  const nextStepId = session.steps[session.stepIndex + 1];
  const nextStepLabel = nextStepId === 'vision' ? '画像検査カメラ設定へ' : '10,000個梱包テストへ';

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('polish')}</h2>
      <div class="row-inline">
        ${!machine.guided ? `<button type="button" class="chip-btn" id="btnAskMentor" style="border-color:var(--amber);color:var(--amber)">${iconSvg('help', 12)}<span>先輩に聞く</span></button>` : ''}
        <span class="kpi-chip ${evalPol.allPassed ? 'ok' : 'warn'}" id="polKpi">${evalPol.allPassed ? '鏡面完了' : `${evalPol.completedCount}/${evalPol.totalSpots}`}</span>
      </div>
    </div>
    ${pol.spots.length > 1 ? `
      <div class="control-row ${pol.spots.length === 3 ? 'cols-3' : ''}">
        ${pol.spots.map(s => `
          <button type="button" class="tool-btn ${s.id === spot.id ? 'active' : ''} ${s.status === 'mirror_ok' ? 'done' : ''}" data-spot-id="${s.id}" title="${s.name}">
            ${iconSvg(s.status === 'mirror_ok' ? 'check' : 'stone', 13)}
            <span>${s.shortName || s.name} (${s.currentRa.toFixed(2)})</span>
          </button>
        `).join('')}
      </div>
    ` : ''}
    <div class="canvas-frame compact">
      <canvas id="polishCanvas" aria-label="精密研磨キャンバス"></canvas>
    </div>
    <div class="step-controls">
      <p class="mini-guide">
        <span>${showHint ? spot.guideNote : `対象：${spot.name} — ${spot.symptom}`}</span>
      </p>
      ${spot.status === 'overcut' ? `
        <button type="button" class="primary-btn danger" id="btnReorderPart">
          ${iconSvg('warn', 15)}<span>公差オーバー(-${session.reorderPenaltySec}秒)！再手配パーツをセット</span>
        </button>
      ` : `
        <div class="polish-tool-grid">
          ${POLISH_TOOLS.map(t => `
            <button type="button" class="tool-btn ${t.id === tool.id ? 'active' : ''}" data-polish-tool="${t.id}" title="${t.name}">
              ${iconSvg(t.icon, 13)}
              <span>${t.shortName}</span>
            </button>
          `).join('')}
        </div>
      `}
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${evalPol.allPassed ? 'success' : 'warn'}" id="btnPolNext">
        <span>${evalPol.allPassed ? `鏡面研磨完了 — ${nextStepLabel}` : `未完了あり (${evalPol.completedCount}/${evalPol.totalSpots}) — そのまま次へ`}</span>
      </button>
    </div>
  `;

  const canvas = $('polishCanvas');
  const use3D = mountStage3D(canvas);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  function loop(now) {
    if (screen !== 'work' || session.steps[session.stepIndex] !== 'polish') return;
    for (let i = anim.sparks.length - 1; i >= 0; i--) {
      const sp = anim.sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= 0.06;
      if (sp.life <= 0) anim.sparks.splice(i, 1);
    }
    if (anim.overcutFlash > 0) anim.overcutFlash = Math.max(0, anim.overcutFlash - 0.05);
    const activeSpot = session.polish.spots.find(s => s.id === session.polish.activeSpotId) || session.polish.spots[0];
    const activeTool = TOOL_MAP[session.polish.selectedToolId];
    if (use3D) {
      wb3d.renderPolish(activeSpot, activeTool, anim.polishPos, anim.overcutFlash, now);
      drawPolishHud(canvas, activeSpot, anim.overcutFlash, activeTool);
    } else {
      drawPolishCanvas(canvas, activeSpot, activeTool, anim.polishPos, anim.sparks, anim.overcutFlash, now);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  let rubbing = false;
  let lastPt = null;

  function doRub(ev) {
    const activeSpot = session.polish.spots.find(s => s.id === session.polish.activeSpotId) || session.polish.spots[0];
    if (activeSpot.status === 'overcut') return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
    anim.polishPos = { x, y };

    const dist = lastPt ? Math.hypot(x - lastPt.x, y - lastPt.y) : 0;
    if (lastPt && dist < 0.09) return;
    lastPt = { x, y };
    if (dist === 0) return;

    const prevStatus = activeSpot.status;
    const res = applyPolishStroke(session, activeSpot.id, session.polish.selectedToolId, Math.min(0.95, dist * 1.8));
    audio.polishStroke(session.polish.selectedToolId);
    if (use3D) wb3d.emitPolishSparks(x, y, session.polish.selectedToolId);

    const sparkColor = session.polish.selectedToolId === 'bench_grinder'
      ? '#4ade80'
      : session.polish.selectedToolId === 'diamond_file' || session.polish.selectedToolId === 'router'
        ? '#fbbf24'
        : '#bae6fd';
    for (let i = 0; i < 4; i++) {
      anim.sparks.push({
        x: x * rect.width,
        y: y * rect.height,
        vx: (Math.random() - 0.5) * 4.5,
        vy: (Math.random() - 0.7) * 3.5,
        size: 1.5 + Math.random() * 1.8,
        color: sparkColor,
        life: 1
      });
    }

    if (res.status === 'overcut') {
      anim.overcutFlash = 1;
      rubbing = false;
      audio.overcutAlarm();
      updateShiftClockUi();
      if (res.justMissed) {
        showDeliveryMissedScreen();
        return;
      }
      setMentor('polish_overcut', `ああっ、やりやがったな！！削りすぎて公差オーバーだ！部品再手配で納期-${res.timePenaltySec}秒ロスだコラ！`);
      renderPolishStep();
      return;
    }

    if (prevStatus !== 'mirror_ok' && res.status === 'mirror_ok') {
      audio.boltTorqueOk();
      setMentor('polish_spot_done');
      renderPolishStep();
      return;
    }

    const evPol = evaluatePolishing(session);
    const kpi = $('polKpi');
    if (kpi) {
      kpi.textContent = evPol.allPassed ? '鏡面完了' : `Ra ${activeSpot.currentRa.toFixed(2)}`;
      kpi.className = `kpi-chip ${evPol.allPassed ? 'ok' : 'warn'}`;
    }
    ws.querySelectorAll('[data-spot-id]').forEach(b => {
      const sp = session.polish.spots.find(s => s.id === b.dataset.spotId);
      if (sp) b.querySelector('span').textContent = `${sp.shortName || sp.name} (${sp.currentRa.toFixed(2)})`;
    });
    renderStepRail();
  }

  canvas.addEventListener('pointerdown', ev => {
    audio.unlock();
    rubbing = true;
    const rect = canvas.getBoundingClientRect();
    lastPt = {
      x: Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height))
    };
    anim.polishPos = lastPt;
    try { canvas.setPointerCapture(ev.pointerId); } catch {}
  });
  canvas.addEventListener('pointermove', ev => {
    if (!rubbing) return;
    doRub(ev);
  });
  const stopRub = () => {
    rubbing = false;
    lastPt = null;
    anim.polishPos = null;
  };
  canvas.addEventListener('pointerup', stopRub);
  canvas.addEventListener('pointercancel', stopRub);

  const askBtn = $('btnAskMentor');
  if (askBtn) {
    askBtn.addEventListener('click', () => {
      if (!session.polish.hintShownIds.includes(spot.id)) {
        session.polish.hintShownIds.push(spot.id);
      }
      setMentor({ mood: 'smirk', text: spot.guideNote });
      renderPolishStep();
    });
  }

  ws.querySelectorAll('[data-spot-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      session.polish.activeSpotId = btn.dataset.spotId;
      renderPolishStep();
    });
  });

  ws.querySelectorAll('[data-polish-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      session.polish.selectedToolId = btn.dataset.polishTool;
      renderPolishStep();
    });
  });

  const reorderBtn = $('btnReorderPart');
  if (reorderBtn) {
    reorderBtn.addEventListener('click', () => {
      resetOvercutSpot(session, spot.id);
      setMentor('polish_start');
      renderPolishStep();
    });
  }

  $('btnPolNext').addEventListener('click', goNextStep);
}

// ============================================================
// 工程6：画像検査（ギャップカメラ）ティーチング＆限度見本判定確認（2〜5号機）
// ============================================================
function renderVisionStep() {
  stopRaf();
  const v = session.vision;
  if (!v) {
    goNextStep();
    return;
  }
  const ev = evaluateVision(session);
  const ws = $('stageWorkspace');
  const tab = v.activeTab || 'optics';

  if (!v.sampleTested && !ev.opticsVerified && tab === 'optics') {
    setMentor('vision_start');
  }

  const lightCls = ev.lightStatus === 'ok' ? 'ok' : 'warn';
  const focusCls = ev.focusStatus === 'ok' ? 'ok' : 'warn';
  const roiCls = ev.roiAligned ? 'ok' : 'warn';
  const thrCls = ev.thresholdStatus === 'optimal' ? 'ok' : 'warn';

  let subPanelHtml = '';
  if (tab === 'optics') {
    subPanelHtml = `
      <div class="sub-panel">
        <div class="sub-panel-head">
          <span>リング照明・ピント調整（白飛び・暗すぎ厳禁）</span>
          <span class="kpi-chip ${ev.opticsVerified ? 'ok' : 'warn'}" id="visOptChip">${ev.opticsVerified ? '光学 OK' : '調整中'}</span>
        </div>
        <div class="vision-slider-grid">
          <div class="vision-slider-row">
            <span class="vision-slider-label">照明</span>
            <input id="visLightSlider" type="range" min="0" max="100" step="1" value="${v.lightLevel}" aria-label="リング照明輝度">
            <span class="vision-val ${lightCls}" id="visLightVal">${v.lightLevel}%</span>
          </div>
          <div class="vision-slider-row">
            <span class="vision-slider-label">ピント</span>
            <input id="visFocusSlider" type="range" min="0" max="100" step="1" value="${v.focusLevel}" aria-label="カメラピント">
            <span class="vision-val ${focusCls}" id="visFocusVal">${v.focusLevel}%</span>
          </div>
        </div>
      </div>
    `;
  } else if (tab === 'roi') {
    subPanelHtml = `
      <div class="sub-panel">
        <div class="sub-panel-head">
          <span>検査枠（ROI）位置合わせ＆しきい値設定</span>
          <span class="kpi-chip ${ev.roiVerified ? 'ok' : 'warn'}" id="visRoiChip">${ev.roiVerified ? 'ROI/閾値 OK' : '調整中'}</span>
        </div>
        <div class="vision-slider-grid">
          <div class="vision-slider-row">
            <span class="vision-slider-label">ROI枠</span>
            <input id="visRoiSlider" type="range" min="0" max="100" step="1" value="${v.roiOffset}" aria-label="ROI検査枠位置">
            <span class="vision-val ${roiCls}" id="visRoiVal">${v.roiOffset}</span>
          </div>
          <div class="vision-slider-row">
            <span class="vision-slider-label">しきい値</span>
            <input id="visThrSlider" type="range" min="0" max="100" step="1" value="${v.threshold}" aria-label="判定しきい値">
            <span class="vision-val ${thrCls}" id="visThrVal">${v.threshold}</span>
          </div>
        </div>
      </div>
    `;
  } else {
    const last = v.lastSampleResult;
    const okChipCls = !last ? '' : last.okPassed ? 'ok' : 'ng';
    const ngChipCls = !last ? '' : last.ngRejected ? 'ok' : 'ng';
    const okText = !last ? '良品見本：未検査' : last.okPassed ? '良品見本：OK通過' : '良品見本：過検出NG!';
    const ngText = !last ? '不良見本：未検査' : last.ngRejected ? '不良見本：NG排除' : '不良見本：見逃し流出!';
    subPanelHtml = `
      <div class="sub-panel">
        <div class="sub-panel-head">
          <span>限度見本テスト（${v.specLabel}）</span>
          <span class="kpi-chip ${v.sampleVerified ? 'ok' : last ? 'ng' : 'warn'}" id="visSampleChip">${v.sampleVerified ? '見本合格' : last ? '再調整要' : '未実施'}</span>
        </div>
        <div class="sample-verdict-row">
          <div class="kpi-chip ${okChipCls}" style="text-align:center">${okText}</div>
          <div class="kpi-chip ${ngChipCls}" style="text-align:center">${ngText}</div>
        </div>
        <button type="button" class="primary-btn ${v.sampleVerified ? 'success' : ''}" id="btnRunVisionSample" style="min-height:34px">
          ${iconSvg('camera', 14)}<span>限度見本テスト実行（良品＋不良）</span>
        </button>
      </div>
    `;
  }

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('vision')}</h2>
      <span class="kpi-chip ${ev.passed ? 'ok' : 'warn'}" id="visKpi">${ev.passed ? 'カメラ設定 OK' : ev.statusLabel}</span>
    </div>
    <div class="canvas-frame compact">
      <canvas id="visionCanvas" aria-label="ギャップカメラ画像検査モニター"></canvas>
    </div>
    <div class="step-controls">
      <div class="sub-tabs" role="tablist">
        <button type="button" class="sub-tab ${tab === 'optics' ? 'active' : ''} ${ev.opticsVerified ? 'done' : ''}" data-vis-tab="optics">①照明・ピント${ev.opticsVerified ? ' OK' : ''}</button>
        <button type="button" class="sub-tab ${tab === 'roi' ? 'active' : ''} ${ev.roiVerified ? 'done' : ''}" data-vis-tab="roi">②枠・しきい値${ev.roiVerified ? ' OK' : ''}</button>
        <button type="button" class="sub-tab ${tab === 'sample' ? 'active' : ''} ${v.sampleVerified ? 'done' : ''}" data-vis-tab="sample">③見本テスト${v.sampleVerified ? ' OK' : ''}</button>
      </div>
      ${subPanelHtml}
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${ev.passed ? 'success' : 'warn'}" id="btnVisNext">
        <span>${ev.passed ? '画像検査OK — 10,000個梱包テストへ' : `未確認あり（${ev.statusLabel}）— そのまま次へ`}</span>
      </button>
    </div>
  `;

  const canvas = $('visionCanvas');
  const use3D = mountStage3D(canvas);

  function loop(now) {
    if (screen !== 'work' || session.steps[session.stepIndex] !== 'vision') return;
    const curEval = evaluateVision(session);
    if (use3D) {
      wb3d.renderVision(session.vision, anim.visionSampleMode, now);
      drawVisionHud(canvas, session.vision, curEval, anim.visionSampleMode, now);
    } else {
      drawVisionCanvas(canvas, session.vision, curEval, anim.visionSampleMode, now);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  const syncVisionBadges = () => {
    const cur = evaluateVision(session);
    const kpi = $('visKpi');
    if (kpi) {
      kpi.textContent = cur.passed ? 'カメラ設定 OK' : cur.statusLabel;
      kpi.className = `kpi-chip ${cur.passed ? 'ok' : 'warn'}`;
    }
    const optTab = ws.querySelector('[data-vis-tab="optics"]');
    if (optTab) {
      optTab.classList.toggle('done', cur.opticsVerified);
      optTab.textContent = `①照明・ピント${cur.opticsVerified ? ' OK' : ''}`;
    }
    const roiTab = ws.querySelector('[data-vis-tab="roi"]');
    if (roiTab) {
      roiTab.classList.toggle('done', cur.roiVerified);
      roiTab.textContent = `②枠・しきい値${cur.roiVerified ? ' OK' : ''}`;
    }
    const sampleTab = ws.querySelector('[data-vis-tab="sample"]');
    if (sampleTab) {
      sampleTab.classList.toggle('done', cur.sampleVerified);
      sampleTab.textContent = `③見本テスト${cur.sampleVerified ? ' OK' : ''}`;
    }
    const nextBtn = $('btnVisNext');
    if (nextBtn) {
      nextBtn.className = `primary-btn ${cur.passed ? 'success' : 'warn'}`;
      nextBtn.querySelector('span').textContent = cur.passed
        ? '画像検査OK — 10,000個梱包テストへ'
        : `未確認あり（${cur.statusLabel}）— そのまま次へ`;
    }
    renderStepRail();
    return cur;
  };

  ws.querySelectorAll('[data-vis-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      session.vision.activeTab = btn.dataset.visTab;
      anim.visionSampleMode = 'live';
      renderVisionStep();
    });
  });

  const lightSlider = $('visLightSlider');
  const focusSlider = $('visFocusSlider');
  if (lightSlider && focusSlider) {
    const onOpticsInput = () => {
      audio.unlock();
      const res = setVisionOptics(session, Number(lightSlider.value), Number(focusSlider.value));
      audio.dialTick();
      const lv = $('visLightVal');
      const fv = $('visFocusVal');
      const oc = $('visOptChip');
      if (lv) {
        lv.textContent = `${session.vision.lightLevel}%`;
        lv.className = `vision-val ${res.lightStatus === 'ok' ? 'ok' : 'warn'}`;
      }
      if (fv) {
        fv.textContent = `${session.vision.focusLevel}%`;
        fv.className = `vision-val ${res.focusStatus === 'ok' ? 'ok' : 'warn'}`;
      }
      if (oc) {
        oc.textContent = res.opticsVerified ? '光学 OK' : '調整中';
        oc.className = `kpi-chip ${res.opticsVerified ? 'ok' : 'warn'}`;
      }
      syncVisionBadges();
    };
    const onOpticsChange = () => {
      const cur = evaluateVision(session);
      if (cur.lightStatus === 'dark') setMentor('vision_too_dark');
      else if (cur.lightStatus === 'overexposed') setMentor('vision_overexposed');
      else if (cur.focusStatus !== 'ok') setMentor('vision_blur');
      else {
        audio.boltTorqueOk();
        setMentor('vision_optics_ok');
      }
    };
    lightSlider.addEventListener('input', onOpticsInput);
    focusSlider.addEventListener('input', onOpticsInput);
    lightSlider.addEventListener('change', onOpticsChange);
    focusSlider.addEventListener('change', onOpticsChange);
  }

  const roiSlider = $('visRoiSlider');
  const thrSlider = $('visThrSlider');
  if (roiSlider && thrSlider) {
    const onRoiInput = () => {
      audio.unlock();
      const res = setVisionRoiThreshold(session, Number(roiSlider.value), Number(thrSlider.value));
      audio.dialTick();
      const rv = $('visRoiVal');
      const tv = $('visThrVal');
      const rc = $('visRoiChip');
      if (rv) {
        rv.textContent = String(session.vision.roiOffset);
        rv.className = `vision-val ${res.roiAligned ? 'ok' : 'warn'}`;
      }
      if (tv) {
        tv.textContent = String(session.vision.threshold);
        tv.className = `vision-val ${res.thresholdStatus === 'optimal' ? 'ok' : 'warn'}`;
      }
      if (rc) {
        rc.textContent = res.roiVerified ? 'ROI/閾値 OK' : '調整中';
        rc.className = `kpi-chip ${res.roiVerified ? 'ok' : 'warn'}`;
      }
      syncVisionBadges();
    };
    const onRoiChange = () => {
      const cur = evaluateVision(session);
      if (!cur.roiAligned) setMentor('vision_roi_off');
      else if (cur.thresholdStatus === 'loose') setMentor('vision_threshold_loose');
      else if (cur.thresholdStatus === 'strict') setMentor('vision_threshold_strict');
      else {
        audio.boltTorqueOk();
        setMentor('vision_roi_ok');
      }
    };
    roiSlider.addEventListener('input', onRoiInput);
    thrSlider.addEventListener('input', onRoiInput);
    roiSlider.addEventListener('change', onRoiChange);
    thrSlider.addEventListener('change', onRoiChange);
  }

  const sampleBtn = $('btnRunVisionSample');
  if (sampleBtn) {
    sampleBtn.addEventListener('click', () => {
      audio.unlock();
      if (anim.visionSampleTimer) {
        clearTimeout(anim.visionSampleTimer);
        anim.visionSampleTimer = 0;
      }
      const res = runVisionSampleTest(session);
      anim.visionSampleMode = 'bad';
      anim.visionSampleTimer = setTimeout(() => {
        anim.visionSampleMode = res.passed ? 'good' : 'bad';
      }, 900);

      if (res.passed) {
        audio.boltTorqueOk();
        setMentor('vision_sample_pass');
      } else {
        audio.boltTorqueBad();
        setMentor(`vision_${res.reason}`);
      }
      renderVisionStep();
    });
  }

  $('btnVisNext').addEventListener('click', goNextStep);
}

// ============================================================
// 工程7：10,000個エンボス梱包チャレンジ（稼働中ボタン連動＋NG超過リアルタイム警告）
// ============================================================
function renderEmbossStep() {
  stopRaf();
  const machine = MACHINE_MAP[session.machineId];
  const limitPct = session.maxPassDefectRatePct;
  const maxAllowed = Math.floor(EMBOSS_TARGET_COUNT * (limitPct / 100) + 1e-9);
  setMentor('emboss_ready', `さぁ本番だ。10,000個エンボス梱包テスト回すぞ。不良率${limitPct.toFixed(2)}%（${maxAllowed}個）以下なら出荷合格だ。気合い入れろ！`);

  const ws = $('stageWorkspace');
  const deg = evaluateDegrease(session);
  const asm = evaluateAssembly(session);
  const hg = evaluateHeightGap(session);
  const pol = evaluatePolishing(session);
  const vis = evaluateVision(session);
  const unitIds = machine.assemblyUnits.map(u => u.id);

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('emboss')}</h2>
      <span class="kpi-chip" id="embossStatusChip">合格基準 ${limitPct.toFixed(2)}%以下</span>
    </div>
    <div class="canvas-frame">
      <canvas id="embossCanvas" aria-label="10,000個エンボス梱包ライン"></canvas>
    </div>
    <div class="step-controls">
      <div class="meter-box">
        <div class="meter-head">
          <span>エンボス梱包進捗</span>
          <span id="embossCountText">00,000 / 10,000個</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" id="embossBar" style="width:0%"></div>
        </div>
      </div>
      <div class="emboss-kpi-grid">
        <div class="kpi-chip ${deg.allClean ? 'ok' : 'warn'}">脱脂 ${deg.rate.toFixed(0)}%</div>
        <div class="kpi-chip ${asm.allOptimal ? 'ok' : 'warn'}">締結 ${asm.completedCount}/${asm.totalUnits}</div>
        ${hg.applicable ? `<div class="kpi-chip ${hg.passed ? 'ok' : 'warn'}">高さ ${hg.passed ? 'OK' : '要注意'}</div>` : ''}
        <div class="kpi-chip ${pol.allPassed ? 'ok' : 'warn'}">研磨 ${pol.allPassed ? '鏡面OK' : `${pol.completedCount}/${pol.totalSpots}`}</div>
        ${vis.applicable ? `<div class="kpi-chip ${vis.passed ? 'ok' : 'warn'}" id="embossVisionKpi">画像 ${vis.passed ? 'OK' : vis.statusLabel}</div>` : ''}
      </div>
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn" id="btnRunEmboss">
        <span>10,000個エンボス梱包テスト稼働スタート</span>
      </button>
    </div>
  `;

  const canvas = $('embossCanvas');
  const use3D = mountStage3D(canvas);
  anim.embossRunning = false;
  anim.embossCount = 0;
  anim.embossDefects = 0;
  anim.embossTapeOffset = 0;
  anim.embossPulse = 'ok';
  anim.embossNgWarned = false;

  const drawFrame = now => {
    if (use3D) {
      wb3d.renderEmboss(anim.embossCount, EMBOSS_TARGET_COUNT, anim.embossTapeOffset, anim.embossPulse, anim.embossRunning, now, unitIds);
      drawEmbossHud(canvas, anim.embossCount, EMBOSS_TARGET_COUNT, anim.embossDefects, limitPct);
    } else {
      drawEmbossCanvas(canvas, anim.embossCount, EMBOSS_TARGET_COUNT, anim.embossDefects, anim.embossTapeOffset, anim.embossPulse, limitPct);
    }
  };

  if (use3D) {
    const idleLoop = now => {
      if (screen !== 'work' || session.steps[session.stepIndex] !== 'emboss' || anim.embossRunning) return;
      anim.embossTapeOffset += 0.35;
      drawFrame(now);
      rafId = requestAnimationFrame(idleLoop);
    };
    rafId = requestAnimationFrame(idleLoop);
  } else {
    drawFrame(performance.now());
  }

  $('btnRunEmboss').addEventListener('click', () => {
    if (anim.embossRunning) return;
    audio.unlock();
    stopRaf();
    const result = simulateEmbossRun(session, EMBOSS_TARGET_COUNT, session.seed + Math.round(session.elapsedSec));
    anim.embossRunning = true;
    anim.embossResult = result;
    anim.embossStartMs = performance.now();
    anim.embossNgWarned = false;
    anim.lastTickBucket = -1;

    const runBtn = $('btnRunEmboss');
    runBtn.disabled = true;
    runBtn.querySelector('span').textContent = '高速稼働中…（0 / 10,000）';
    $('embossStatusChip').textContent = '高速稼働中…';
    setMentor('emboss_running');

    const durationMs = 2800;
    function step(now) {
      if (!anim.embossRunning) return;
      const t = Math.min(1, (now - anim.embossStartMs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const curCount = Math.round(EMBOSS_TARGET_COUNT * eased);
      const curDefects = Math.round(result.defectCount * eased);
      const prevDefects = anim.embossDefects;
      anim.embossCount = curCount;
      anim.embossDefects = curDefects;
      anim.embossTapeOffset += 9.5;
      anim.embossPulse = curDefects > prevDefects ? 'ng' : 'ok';

      const liveRatePct = curCount > 0 ? (curDefects / curCount) * 100 : 0;
      const isOverLimit = curCount >= 350 && liveRatePct > limitPct;
      if (isOverLimit && !anim.embossNgWarned) {
        anim.embossNgWarned = true;
        setMentor('emboss_running_ng');
        $('embossStatusChip').textContent = 'NG超過警戒！';
        $('embossStatusChip').className = 'kpi-chip ng';
      }

      const bucket = Math.floor(t * 26);
      if (bucket !== anim.lastTickBucket) {
        anim.lastTickBucket = bucket;
        audio.embossTick(anim.embossPulse === 'ng');
      }

      drawFrame(now);
      $('embossCountText').textContent = `${String(curCount).padStart(5, '0')} / 10,000個（NG ${curDefects}）`;
      runBtn.querySelector('span').textContent = `高速稼働中…（${curCount.toLocaleString()} / 10,000）`;
      const bar = $('embossBar');
      bar.style.width = `${(curCount / EMBOSS_TARGET_COUNT) * 100}%`;
      bar.className = `progress-fill ${liveRatePct > limitPct ? 'ng' : 'ok'}`;

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        anim.embossRunning = false;
        showEmbossResult(result);
      }
    }
    rafId = requestAnimationFrame(step);
  });
}

function recordBestIfPassed(result) {
  if (!result.passed || !session) return;
  const id = session.machineId;
  const prev = store.records[id];
  const rankOrder = { S: 4, A: 3, B: 2, C: 1, NG: 0 };
  const next = {
    bestDefectRate: prev ? Math.min(prev.bestDefectRate, result.defectRatePct) : result.defectRatePct,
    bestTimeSec: prev ? Math.min(prev.bestTimeSec, result.elapsedSec) : result.elapsedSec,
    bestRank: prev && rankOrder[prev.bestRank] > rankOrder[result.rank] ? prev.bestRank : result.rank,
    clearedCount: (prev?.clearedCount || 0) + 1
  };
  store.records[id] = next;
  saveStorage(store);
}

function showEmbossResult(result) {
  recordBestIfPassed(result);
  setScreen('result');

  if (result.graduated) {
    audio.passFanfare();
    setMentor(result.masterTitle === '特級職人' ? 'stage5_graduation_master' : 'stage5_graduation');
  } else if (result.passed) {
    audio.passFanfare();
    setMentor(result.onTimeBonus ? 'emboss_pass_ontime' : 'emboss_pass_overtime');
  } else {
    audio.failBuzzer();
    setMentor('emboss_fail');
  }

  const machine = MACHINE_MAP[session.machineId];
  const shiftSummary = result.shiftStatus === 'unlimited'
    ? '無制限モード'
    : result.onTimeBonus
      ? `定時退社ボーナス (${result.shiftClockText})`
      : `残業 ${Math.floor(result.overtimeMinutes / 60)}h${String(result.overtimeMinutes % 60).padStart(2, '0')}m (${result.shiftClockText})`;

  const gradBannerHtml = result.graduated
    ? `
      <div class="grad-banner" id="graduationBanner">
        <strong>${iconSvg('award', 15)}<span>1年目卒業・一人前の自動機組立エンジニア認定${result.masterTitle === '特級職人' ? '【特級職人】' : ''}</span></strong>
        <span>${COMPANY.name} ${COMPANY.shortDivision} — 全5号機最終試練 合格証明</span>
      </div>
    `
    : '';

  const card = $('resultCard');
  card.innerHTML = `
    <div class="verdict-banner ${result.passed ? '' : 'fail'}">
      <div class="hero-eyebrow">${machine.code} / ${machine.name}</div>
      <h2>${result.passed ? '出荷合格 — SHIPMENT PASSED' : '差し戻し — QUALITY REJECTED'}</h2>
      <p class="hero-meta">不良 ${result.defectCount}個 (${result.defectRatePct.toFixed(2)}% / 基準${result.maxPassDefectRatePct.toFixed(2)}%以下) ・ ${shiftSummary}</p>
    </div>
    ${gradBannerHtml}
    <div class="result-stats">
      <div class="stat-tile"><small>良品 / 検査数</small><strong>${result.goodCount.toLocaleString()} / 10,000</strong></div>
      <div class="stat-tile"><small>不良数（不良率）</small><strong style="color:${result.passed ? 'var(--green)' : 'var(--red)'}">${result.defectCount}個 (${result.defectRatePct.toFixed(2)}%)</strong></div>
      <div class="stat-tile"><small>評価ランク</small><strong>RANK ${result.rank}${result.masterTitle === '特級職人' ? ' [特級]' : result.onTimeBonus ? ' [定時]' : ''}</strong></div>
      <div class="stat-tile"><small>作業時間 / 再手配</small><strong>${formatTime(result.elapsedSec)} / ${result.reOrderCount}回</strong></div>
    </div>

    <div class="breakdown-wrap">
      <div class="sub-panel-head">
        <span>不良内訳レポート</span>
        <span class="kpi-chip ${result.passed ? 'ok' : 'ng'}">${result.passed ? `${result.maxPassDefectRatePct.toFixed(2)}%以下` : `${result.maxPassDefectRatePct.toFixed(2)}%超過`}</span>
      </div>
      <ul class="breakdown-list">
        ${result.breakdown.map(b => `
          <li>
            <span>${b.label}</span>
            <span class="mono-val" style="color:${b.stepId ? 'var(--amber)' : 'var(--muted)'}">${b.count}個 (${b.ratePct.toFixed(2)}%)</span>
          </li>
        `).join('')}
      </ul>
    </div>

    <div class="result-actions">
      ${!result.passed && result.returnStepIds.length > 0 ? `
        <div class="control-row">
          ${result.returnStepIds.map(sid => `
            <button type="button" class="primary-btn danger" data-rework-step="${sid}">
              <span>${STEP_META[sid].short}へ戻って再調整</span>
            </button>
          `).join('')}
        </div>
      ` : ''}
      <div class="row-inline">
        <button type="button" class="primary-btn ${result.passed ? 'success' : ''}" id="btnResultTitle" style="flex:1">
          <span>号機選択へ戻る</span>
        </button>
        <button type="button" class="chip-btn" id="btnResultRetry" style="min-height:40px;padding-inline:12px">
          <span>最初から</span>
        </button>
      </div>
    </div>
  `;

  card.querySelectorAll('[data-rework-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = session.steps.indexOf(btn.dataset.reworkStep);
      lastTickMs = performance.now();
      setScreen('work');
      openStep(idx >= 0 ? idx : 0);
    });
  });

  $('btnResultTitle').addEventListener('click', renderTitleScreen);
  $('btnResultRetry').addEventListener('click', () => startMachine(session.machineId));
}

// ============================================================
// 工具・ユニットリファレンス＆設計図モーダル
// ============================================================
function renderRefList() {
  const list = $('refList');
  if (activeRefTab === 'tools') {
    list.innerHTML = TOOLS.map(t => `
      <article class="ref-item">
        <div class="ref-ico-box">${iconSvg(t.icon, 18)}</div>
        <div>
          <h3>${t.name} <span class="mono-code">${t.category}</span></h3>
          <div class="ref-spec">${t.spec}</div>
          <p>${t.desc}</p>
        </div>
      </article>
    `).join('');
  } else {
    list.innerHTML = UNIT_CATALOG.map((u, idx) => `
      <article class="ref-item">
        <div class="ref-ico-box">P${idx + 1}</div>
        <div>
          <h3>POS-${idx + 1}：${u.name}</h3>
          <div class="ref-spec">標準ボルト ${u.boltSpec} / トルク ${u.torqueSpec}</div>
          <p>${u.desc}</p>
        </div>
      </article>
    `).join('');
  }
}

function mountModals() {
  renderRefList();
  document.querySelectorAll('[data-ref-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeRefTab = btn.dataset.refTab;
      document.querySelectorAll('[data-ref-tab]').forEach(b => {
        const active = b.dataset.refTab === activeRefTab;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderRefList();
    });
  });

  const wireBackdrop = dialog => {
    dialog.addEventListener('click', ev => {
      if (ev.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) {
        dialog.close();
      }
    });
  };

  const refDialog = $('refModal');
  $('btnReference').addEventListener('click', () => {
    audio.unlock();
    refDialog.showModal();
  });
  $('btnCloseRef').addEventListener('click', () => refDialog.close());
  wireBackdrop(refDialog);

  const bpDialog = $('blueprintModal');
  $('btnCloseBp').addEventListener('click', () => bpDialog.close());
  wireBackdrop(bpDialog);
}

// ============================================================
// 初期化
// ============================================================
function installTouchGuards() {
  const prevent = ev => ev.preventDefault();
  document.addEventListener('contextmenu', prevent);
  document.addEventListener('selectstart', prevent);
  document.addEventListener('dragstart', prevent);
  document.addEventListener('gesturestart', prevent);
  document.addEventListener('gesturechange', prevent);
  document.addEventListener('gestureend', prevent);
  document.addEventListener('dblclick', prevent);
  let lastTouchEnd = 0;
  document.addEventListener('touchend', ev => {
    const now = Date.now();
    const t = ev.target;
    const isInteractive = t && typeof t.closest === 'function' && t.closest('button, a, input');
    if (now - lastTouchEnd <= 300 && !isInteractive) {
      ev.preventDefault();
    }
    lastTouchEnd = now;
  }, { passive: false });
}

function init() {
  installTouchGuards();
  const force2D = new URLSearchParams(window.location.search).get('mode') === '2d';
  if (!force2D) {
    try {
      wb3d = createWorkbench3D();
    } catch {
      wb3d = null;
    }
  }
  $('app').dataset.renderMode = wb3d?.available ? '3d' : '2d';

  $('brandCompany').textContent = COMPANY.shortName;
  $('brandSub').textContent = COMPANY.shortDivision;
  $('versionPill').textContent = APP_VERSION;
  $('mentorName').textContent = COMPANY.mentor.name;
  $('mentorRole').textContent = COMPANY.mentor.badge;
  $('protagonistMeta').textContent = `${COMPANY.protagonist.profile} / STAGE 1 研修機・STAGE 5 最終試練`;
  $('btnBackTitle').innerHTML = iconSvg('back', 15);
  $('btnReference').innerHTML = `${iconSvg('book', 13)}<span>図鑑</span>`;

  updateMuteUi();
  updateTimerToggleUi();
  mountModals();

  $('btnTimerOn').addEventListener('click', () => {
    store.timerEnabled = true;
    saveStorage(store);
    updateTimerToggleUi();
  });
  $('btnTimerOff').addEventListener('click', () => {
    store.timerEnabled = false;
    saveStorage(store);
    updateTimerToggleUi();
  });

  $('btnMute').addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    store.mute = audio.isMuted();
    saveStorage(store);
    updateMuteUi();
    if (!audio.isMuted()) audio.unlock();
  });

  $('btnBackTitle').addEventListener('click', renderTitleScreen);
  renderTitleScreen();
}

init();
