// 自動機組み立てゲーム v0.3.0 メインコントローラ（軽量3Dクリーンルーム作業台＋2Dフォールバック・100dvh 1画面完結）
import {
  APP_VERSION,
  BLOCK_GAUGE_PIECES,
  EMBOSS_TARGET_COUNT,
  REORDER_TIME_PENALTY_SEC,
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
  applyDegreaseStroke,
  applyPolishStroke,
  checkMicroscopeTap,
  computeHeightError,
  createSession,
  evaluateAssembly,
  evaluateDegrease,
  evaluateHeightGap,
  evaluatePolishing,
  evaluateShiftClock,
  nextExpectedUnit,
  placeAssemblyUnit,
  resetOvercutSpot,
  selectCauseForDefect,
  setBlockGaugeStack,
  setPickHeight,
  simulateEmbossRun,
  testThicknessGauge,
  tickWorkTime,
  tightenUnitBolt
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
  iconSvg,
  renderBlueprintSvg,
  renderHikichiSvg
} from './renderer.js';
import { createWorkbench3D } from './renderer-3d.js';
import { createAudio } from './audio.js';

const $ = id => document.getElementById(id);

function loadStorage() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      mute: raw.mute === true,
      timerEnabled: raw.timerEnabled !== false,
      records: raw.records && typeof raw.records === 'object' ? raw.records : {}
    };
  } catch {
    return { mute: false, timerEnabled: true, records: {} };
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
  degreaseTrail: [],
  torqueRunning: false,
  torqueValue: 0,
  torqueDir: 1,
  wrenchAngle: 0,
  lastTorqueTick: 0,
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
  lastTickBucket: -1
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
  btn.innerHTML = `${iconSvg(muted ? 'soundOff' : 'soundOn', 14)}<span>${muted ? '消音' : '音'}</span>`;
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
  anim.torqueRunning = false;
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
        <li><span>研磨の削りすぎ再手配は -${REORDER_TIME_PENALTY_SEC}秒 の大きな納期ロスになります。早めの砥石切替が鍵です。</span></li>
      </ul>
    </div>
    <div class="result-actions">
      <button type="button" class="primary-btn" id="btnMissedRetry">同じ号機にリトライ</button>
      <button type="button" class="chip-btn" id="btnMissedTitle" style="min-height:42px;justify-content:center">号機選択へ戻る</button>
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
  grid.innerHTML = MACHINES.map(m => {
    const rec = store.records[m.id];
    const diffClass = !m.unlocked ? 'locked' : m.difficulty === 'PRODUCTION' ? 'prod' : '';
    const recordHtml = !m.unlocked
      ? `<div class="machine-record"><span>${iconSvg('lock', 12)} 次期シルエット枠</span><span>NEXT UPDATE</span></div>`
      : rec
        ? `<div class="machine-record"><span>BEST 不良率 ${rec.bestDefectRate.toFixed(2)}%</span><span>RANK ${rec.bestRank} / ${formatTime(rec.bestTimeSec)}</span></div>`
        : `<div class="machine-record"><span>未出荷 / 全${m.steps.length}工程</span><span>定時${Math.floor(m.regularSec / 60)}分+残業</span></div>`;

    const actionHtml = m.unlocked
      ? `<button class="primary-btn" type="button" data-start-machine="${m.id}">${iconSvg('wrench', 15)}<span>${m.stageNumber}号機 作業開始</span></button>`
      : `<button class="primary-btn" type="button" disabled>${iconSvg('lock', 14)}<span>次期アップデート予定</span></button>`;

    return `
      <article class="machine-card ${m.unlocked ? 'unlocked' : 'locked'}" data-machine-card="${m.id}">
        <div class="machine-top">
          <span class="mono-code">${m.code}</span>
          <span class="badge-diff ${diffClass}">${m.difficulty}</span>
        </div>
        <h2>STAGE ${m.stageNumber}：${m.name}</h2>
        <p class="machine-desc">${m.subtitle} / ${m.connectorSpec}</p>
        ${recordHtml}
        ${actionHtml}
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
  anim.torqueRunning = false;
  anim.embossRunning = false;
  anim.degreaseTrail = [];
  anim.degreasePos = null;
  anim.sparks = [];
  anim.polishPos = null;

  session.stepIndex = Math.max(0, Math.min(session.steps.length - 1, index));
  $('stageWorkspace').scrollTop = 0;
  renderStepRail();

  const stepId = session.steps[session.stepIndex];
  if (stepId === 'degrease') renderDegreaseStep();
  else if (stepId === 'assembly') renderAssemblyStep();
  else if (stepId === 'height_gap') renderHeightGapStep();
  else if (stepId === 'inspect') renderInspectStep();
  else if (stepId === 'polish') renderPolishStep();
  else if (stepId === 'emboss') renderEmbossStep();
}

function goNextStep() {
  if (session.stepIndex + 1 < session.steps.length) {
    openStep(session.stepIndex + 1);
  }
}

// ============================================================
// 工程1：パーツ入荷＆脱脂（2段階：アイソゾール噴射 → ウエス拭き上げ）
// ============================================================
function renderDegreaseStep() {
  const deg = session.degrease;
  const part = deg.parts[deg.activePartIndex];
  const summary = evaluateDegrease(session);
  const ws = $('stageWorkspace');

  if (summary.rate === 0 && part.sprayed === 0) setMentor('degrease_start');

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('degrease')}</h2>
      <span class="kpi-chip ${summary.allClean ? 'ok' : 'warn'}" id="degKpi">脱脂率 ${summary.rate.toFixed(0)}%</span>
    </div>
    <div class="control-row ${deg.parts.length === 3 ? 'cols-3' : ''}">
      ${deg.parts.map((p, idx) => `
        <button type="button" class="tool-btn ${idx === deg.activePartIndex ? 'active' : ''} ${p.cleanliness >= 98 ? 'done' : ''}" data-part-idx="${idx}">
          ${iconSvg(p.cleanliness >= 98 ? 'check' : 'spray', 14)}
          <span>${p.name} ${Math.round(p.cleanliness)}%</span>
        </button>
      `).join('')}
    </div>
    <div class="canvas-frame">
      <canvas id="degCanvas" aria-label="脱脂作業キャンバス"></canvas>
    </div>
    <div class="control-row">
      <button type="button" class="tool-btn ${deg.selectedTool === 'isosol' ? 'active' : ''} ${part.sprayed >= 100 ? 'done' : ''}" data-deg-tool="isosol">
        ${iconSvg('spray', 15)}<span>①アイソゾール噴射 (${Math.round(part.sprayed)}%)</span>
      </button>
      <button type="button" class="tool-btn ${deg.selectedTool === 'cloth' ? 'active' : ''} ${part.cleanliness >= 98 ? 'done' : ''}" data-deg-tool="cloth">
        ${iconSvg('cloth', 15)}<span>②ウエス拭き上げ (${Math.round(part.cleanliness)}%)</span>
      </button>
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${summary.allClean ? 'success' : 'warn'}" id="btnDegNext">
        <span>${summary.allClean ? '脱脂完了 — 組立工程へ進む' : `脱脂未完 (${summary.rate.toFixed(0)}%) — そのまま次へ`}</span>
      </button>
    </div>
  `;

  const canvas = $('degCanvas');
  stopRaf();
  const use3D = mountStage3D(canvas);

  const redraw = () => {
    const p = session.degrease.parts[session.degrease.activePartIndex];
    if (!use3D) {
      drawDegreaseCanvas(canvas, p, session.degrease.selectedTool, anim.degreasePos, anim.degreaseTrail);
    } else {
      drawDegreaseHud(canvas, p, session.degrease.selectedTool, anim.degreasePos);
    }
    const s = evaluateDegrease(session);
    const kpi = $('degKpi');
    if (kpi) {
      kpi.textContent = `脱脂率 ${s.rate.toFixed(0)}%`;
      kpi.className = `kpi-chip ${s.allClean ? 'ok' : 'warn'}`;
    }
    ws.querySelectorAll('[data-part-idx]').forEach(btn => {
      const idx = Number(btn.dataset.partIdx);
      const item = session.degrease.parts[idx];
      btn.classList.toggle('done', item.cleanliness >= 98);
      btn.querySelector('span').textContent = `${item.name} ${Math.round(item.cleanliness)}%`;
    });
    const sprayBtn = ws.querySelector('[data-deg-tool="isosol"]');
    const clothBtn = ws.querySelector('[data-deg-tool="cloth"]');
    if (sprayBtn) {
      sprayBtn.classList.toggle('done', p.sprayed >= 100);
      sprayBtn.querySelector('span').textContent = `①アイソゾール噴射 (${Math.round(p.sprayed)}%)`;
    }
    if (clothBtn) {
      clothBtn.classList.toggle('done', p.cleanliness >= 98);
      clothBtn.querySelector('span').textContent = `②ウエス拭き上げ (${Math.round(p.cleanliness)}%)`;
    }
    const nextBtn = $('btnDegNext');
    if (nextBtn) {
      nextBtn.className = `primary-btn ${s.allClean ? 'success' : 'warn'}`;
      nextBtn.querySelector('span').textContent = s.allClean
        ? '脱脂完了 — 組立工程へ進む'
        : `脱脂未完 (${s.rate.toFixed(0)}%) — そのまま次へ`;
    }
    renderStepRail();
  };

  if (use3D) {
    const loop3D = now => {
      if (screen !== 'work' || session.steps[session.stepIndex] !== 'degrease') return;
      const p = session.degrease.parts[session.degrease.activePartIndex];
      wb3d.renderDegrease(p, session.degrease.selectedTool, anim.degreasePos, now);
      drawDegreaseHud(canvas, p, session.degrease.selectedTool, anim.degreasePos);
      rafId = requestAnimationFrame(loop3D);
    };
    rafId = requestAnimationFrame(loop3D);
  }

  let dragging = false;
  let lastPt = null;
  let wasAllClean = summary.allClean;

  function applyPointer(ev, isDown = false) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
    anim.degreasePos = { x, y };

    const dist = lastPt ? Math.hypot(x - lastPt.x, y - lastPt.y) : 0.08;
    if (!isDown && dist < 0.025) {
      redraw();
      return;
    }
    lastPt = { x, y };

    const power = isDown ? 1.0 : Math.min(1.8, dist * 7);
    const res = applyDegreaseStroke(session, session.degrease.activePartIndex, power, session.degrease.selectedTool);
    if (!res.ok && res.reason === 'needs_spray') {
      setMentor('degrease_need_spray');
      audio.boltTorqueBad();
      redraw();
      return;
    }

    if (res.action === 'spray') {
      audio.spray();
      if (res.justSoaked) {
        setMentor('degrease_sprayed');
        // 噴射完了でウエスへスムーズ切替
        session.degrease.selectedTool = 'cloth';
        ws.querySelectorAll('[data-deg-tool]').forEach(b => b.classList.toggle('active', b.dataset.degTool === 'cloth'));
      }
    } else {
      audio.wipe();
    }

    anim.degreaseTrail.push({ x, y });
    if (anim.degreaseTrail.length > 12) anim.degreaseTrail.shift();

    if (!wasAllClean && res.summary.allClean) {
      wasAllClean = true;
      setMentor('degrease_good');
      audio.boltTorqueOk();
    }
    redraw();
  }

  canvas.addEventListener('pointerdown', ev => {
    audio.unlock();
    dragging = true;
    lastPt = null;
    canvas.setPointerCapture(ev.pointerId);
    applyPointer(ev, true);
  });
  canvas.addEventListener('pointermove', ev => {
    if (!dragging) return;
    applyPointer(ev, false);
  });
  const endDrag = () => {
    dragging = false;
    lastPt = null;
    anim.degreasePos = null;
    anim.degreaseTrail = [];
    redraw();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  ws.querySelectorAll('[data-part-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      session.degrease.activePartIndex = Number(btn.dataset.partIdx);
      const nextPart = session.degrease.parts[session.degrease.activePartIndex];
      session.degrease.selectedTool = nextPart.sprayed >= 100 ? 'cloth' : 'isosol';
      renderDegreaseStep();
    });
  });

  ws.querySelectorAll('[data-deg-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      session.degrease.selectedTool = btn.dataset.degTool;
      if (session.degrease.selectedTool === 'isosol') audio.spray();
      renderDegreaseStep();
    });
  });

  $('btnDegNext').addEventListener('click', goNextStep);
  redraw();
}

// ============================================================
// 工程2：設計図＆自動機組み立て（業界標準7ユニット＋長押しPB六角レンチ）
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
          <div style="color:var(--muted)">${u.boltSpec} / トルク ${u.torqueSpec}</div>
        </div>
      `).join('')}
    </div>
  `;
  $('blueprintModal').showModal();
}

function renderAssemblyStep() {
  const machine = MACHINE_MAP[session.machineId];
  const asm = session.assembly;
  const summary = evaluateAssembly(session);
  const expected = nextExpectedUnit(session);
  const activeUnit = asm.units.find(u => u.id === asm.activeUnitId) ||
    asm.units.find(u => u.placed && (!u.bolted || u.torqueStatus !== 'optimal')) ||
    null;

  if (summary.placedCount === 0) setMentor('assembly_start');

  // 2号機（実践機）はユニット選択チップの並びを少し変えて設計図を見て選ぶ楽しさを演出
  const chipUnits = machine.guided
    ? asm.units
    : [...asm.units].sort((a, b) => ((a.posIndex * 5) % 7) - ((b.posIndex * 5) % 7));

  const ws = $('stageWorkspace');
  const needsBolt = activeUnit && activeUnit.placed && (!activeUnit.bolted || activeUnit.torqueStatus !== 'optimal');

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('assembly')}</h2>
      <div class="row-inline">
        <button type="button" class="chip-btn" id="btnOpenBlueprint" style="border-color:var(--cyan);color:var(--cyan)">
          ${iconSvg('blueprint', 14)}<span>設計図（組図）</span>
        </button>
        <span class="kpi-chip ${summary.allOptimal ? 'ok' : 'warn'}">${summary.boltedCount}/${summary.totalUnits}</span>
      </div>
    </div>
    <div class="canvas-frame">
      <canvas id="asmCanvas" aria-label="自動機7ユニット組立図面とPB六角レンチトルク計"></canvas>
    </div>
    <div class="mini-guide">
      <span>${
        needsBolt
          ? `${activeUnit.posLabel} ${activeUnit.name}（${activeUnit.boltSpec}）— 下の長押し締付で緑帯(68-86%)に止めろ`
          : expected
            ? (machine.guided
                ? `次の配置：${expected.posLabel}「${expected.name}」を選んでセット`
                : `次の配置：${expected.posLabel}（設計図を見て正しいユニットを選択）`)
            : '全ユニット締結完了！次工程へ進めます。'
      }</span>
    </div>
    <div class="unit-chip-grid">
      ${chipUnits.map(u => {
        const cls = u.bolted
          ? (u.torqueStatus === 'optimal' ? 'done' : 'warn')
          : u.placed
            ? 'active'
            : (machine.guided && expected?.id === u.id ? 'active' : '');
        const icon = u.bolted && u.torqueStatus === 'optimal' ? 'check' : u.placed ? 'bolt' : 'wrench';
        return `<button type="button" class="unit-chip ${cls}" data-unit-chip="${u.id}">${iconSvg(icon, 12)}<span>${u.shortName}</span></button>`;
      }).join('')}
    </div>
    <div class="footer-cta">
      ${needsBolt ? `
        <button type="button" class="primary-btn" id="btnHoldTighten">
          ${iconSvg('wrench', 16)}<span id="holdTightenLabel">長押しでPB六角レンチ締付（緑帯で離す）</span>
        </button>
      ` : `
        <button type="button" class="primary-btn ${summary.allOptimal ? 'success' : summary.allBolted ? 'warn' : ''}" id="btnAsmNext" ${!summary.allBolted ? 'disabled' : ''}>
          <span>${summary.allOptimal ? '全ユニット締結完了 — 次工程へ' : summary.allBolted ? 'トルク不良あり — そのまま次へ' : '設計図どおりにユニットを配置・締結'}</span>
        </button>
      `}
    </div>
  `;

  const canvas = $('asmCanvas');
  stopRaf();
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
    if (anim.torqueRunning) {
      // 適正帯に近づくほど少し重くなるリアル締付カーブ（リフレッシュレート非依存）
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
      wb3d.renderAssembly(session.assembly, expected, machine.guided, anim.torqueValue, anim.torqueRunning, anim.wrenchAngle, now);
      drawAssemblyHud(canvas, session.assembly, anim.torqueValue, anim.torqueRunning);
    } else {
      drawAssemblyCanvas(canvas, session.assembly, expected, machine.guided, anim.torqueValue, anim.torqueRunning, anim.wrenchAngle);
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
        renderAssemblyStep();
        return;
      }
      const res = placeAssemblyUnit(session, uid);
      if (!res.ok && res.reason === 'wrong_order') {
        audio.boltTorqueBad();
        setMentor('assembly_wrong_order', `おい、設計図（組図）をよく見ろ！次は ${res.expectedPos} だろ！`);
        return;
      }
      audio.boltPlace();
      renderAssemblyStep();
    });
  });

  const holdBtn = $('btnHoldTighten');
  if (holdBtn) {
    const startHold = ev => {
      ev.preventDefault();
      audio.unlock();
      if (anim.torqueRunning) return;
      anim.torqueRunning = true;
      anim.torqueValue = 8;
      anim.torqueDir = 1;
      $('holdTightenLabel').textContent = '締付中… 緑ゾーン(68-86%)で指を離せ！';
    };
    const finishHold = () => {
      if (!anim.torqueRunning) return;
      anim.torqueRunning = false;
      const res = tightenUnitBolt(session, activeUnit.id, anim.torqueValue);
      if (res.status === 'optimal') {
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
      holdBtn.setPointerCapture(ev.pointerId);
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
// 工程3：精密高さ＆隙間出し（上部Canvas固定＋3切替タブでスクロール完全ゼロ）
// ============================================================
function renderHeightGapStep() {
  const hg = session.heightGap;
  const evalHg = evaluateHeightGap(session);
  const err = computeHeightError(hg.currentHeightMm, hg.targetHeightMm);
  const blockSum = hg.selectedBlocks.reduce((a, b) => a + b, 0);
  const ws = $('stageWorkspace');

  if (!hg.blockVerified && hg.selectedBlocks.length === 0) setMentor('height_start');

  const tab = hg.activeTab || 'block';
  let subPanelHtml = '';

  if (tab === 'block') {
    subPanelHtml = `
      <div class="sub-panel">
        <div class="sub-panel-head">
          <span>目標基準高さ ${hg.targetHeightMm.toFixed(2)}mm を積み上げ</span>
          <span class="kpi-chip ${hg.blockVerified ? 'ok' : 'warn'}">${blockSum.toFixed(2)}mm</span>
        </div>
        <div class="block-grid">
          ${BLOCK_GAUGE_PIECES.map(mm => `<button type="button" data-add-block="${mm}">+${mm.toFixed(2)}</button>`).join('')}
          <button type="button" id="btnResetBlocks">クリア</button>
        </div>
      </div>
    `;
  } else if (tab === 'pick') {
    subPanelHtml = `
      <div class="sub-panel">
        <div class="sub-panel-head">
          <span>針を 0.000mm（±0.010mm）へ追い込め</span>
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
      <span class="kpi-chip ${evalHg.passed ? 'ok' : 'warn'}" id="hgKpi">${evalHg.passed ? '高さ・隙間 OK' : '±0.010mm / 0.05mm'}</span>
    </div>
    <div class="canvas-frame compact">
      <canvas id="pickCanvas" aria-label="ブロックゲージ・ピック・シック精密計器"></canvas>
    </div>
    <div class="sub-tabs" role="tablist">
      <button type="button" class="sub-tab ${tab === 'block' ? 'active' : ''} ${hg.blockVerified ? 'done' : ''}" data-hg-tab="block">①ブロック${hg.blockVerified ? ' OK' : ''}</button>
      <button type="button" class="sub-tab ${tab === 'pick' ? 'active' : ''} ${hg.pickVerified ? 'done' : ''}" data-hg-tab="pick">②ピック${hg.pickVerified ? ' OK' : ''}</button>
      <button type="button" class="sub-tab ${tab === 'gap' ? 'active' : ''} ${hg.gapVerified ? 'done' : ''}" data-hg-tab="gap">③シック${hg.gapVerified ? ' OK' : ''}</button>
    </div>
    ${subPanelHtml}
    <div class="footer-cta">
      <button type="button" class="primary-btn ${evalHg.passed ? 'success' : 'warn'}" id="btnHgNext">
        <span>${evalHg.passed ? '高さ・隙間出し完了 — 顕微鏡検査へ' : '未完了項目あり — そのまま次へ'}</span>
      </button>
    </div>
  `;

  const canvas = $('pickCanvas');
  stopRaf();
  const use3D = mountStage3D(canvas);
  function loop(now) {
    if (screen !== 'work' || session.steps[session.stepIndex] !== 'height_gap') return;
    const curErr = computeHeightError(session.heightGap.currentHeightMm, session.heightGap.targetHeightMm);
    // 滑らかな慣性ダンピング針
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

  ws.querySelectorAll('[data-add-block]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.blockClink();
      const next = [...session.heightGap.selectedBlocks, Number(btn.dataset.addBlock)];
      const res = setBlockGaugeStack(session, next);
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
      $('hgKpi').textContent = ev.passed ? '高さ・隙間 OK' : '±0.010mm / 0.05mm';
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
// 工程4：コネクタテスト流し＆顕微鏡検査
// ============================================================
function renderInspectStep() {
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
    <div class="row-inline">
      <button type="button" class="primary-btn ${ins.connectorPicked ? 'success' : ''}" id="btnPickConnector" style="flex:1">
        ${iconSvg('tweezers', 15)}<span>${ins.connectorPicked ? '採取済' : 'ピンセットで採取'}</span>
      </button>
      ${[20, 40, 80].map(z => `
        <button type="button" class="chip-btn" style="min-height:40px;${ins.zoom === z ? 'border-color:var(--cyan);color:var(--cyan);' : ''}" data-zoom="${z}" ${!ins.connectorPicked ? 'disabled' : ''}>${z}x</button>
      `).join('')}
      <button type="button" class="chip-btn" id="btnCenterView" style="min-height:40px" ${!ins.connectorPicked ? 'disabled' : ''}>中央</button>
    </div>
    <div class="control-row">
      ${machine.defects.map(d => {
        const ok = ins.foundDefectIds.includes(d.id);
        return `<div class="kpi-chip ${ok ? 'ok' : ''}" style="text-align:center">${ok ? '特定済：' + d.label : '未特定（拡大してタップ）'}</div>`;
      }).join('')}
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${allFound ? 'success' : ''}" id="btnInsNext" ${!allFound ? 'disabled' : ''}>
        <span>${allFound ? '傷を全て特定 — 原因調査＆精密研磨へ' : `顕微鏡で残りの傷を特定 (${ins.foundDefectIds.length}/${machine.defects.length})`}</span>
      </button>
    </div>
  `;

  const canvas = $('microCanvas');
  stopRaf();
  const use3D = mountStage3D(canvas);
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
      setMentor('inspect_found');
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
// 工程5：原因調査＆精密研磨（3×2工具グリッド＋先輩に聞く＋実工具追従）
// ============================================================
function renderPolishStep() {
  const machine = MACHINE_MAP[session.machineId];
  const pol = session.polish;
  const ws = $('stageWorkspace');

  if (!pol.causesVerified) {
    ws.innerHTML = `
      <div class="step-title-row">
        <h2>${stepHeadingText('polish')}（原因特定）</h2>
        <span class="kpi-chip warn">原因箇所を選択</span>
      </div>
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
                  ${iconSvg(solved && c.id === d.correctCausePartId ? 'check' : 'wrench', 14)}
                  <span>${c.name}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
      }).join('')}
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

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('polish')}</h2>
      <div class="row-inline">
        ${!machine.guided ? `<button type="button" class="chip-btn" id="btnAskMentor" style="border-color:var(--amber);color:var(--amber)">${iconSvg('help', 13)}<span>先輩に聞く</span></button>` : ''}
        <span class="kpi-chip ${evalPol.allPassed ? 'ok' : 'warn'}" id="polKpi">${evalPol.allPassed ? '鏡面完了' : `${evalPol.completedCount}/${evalPol.totalSpots}`}</span>
      </div>
    </div>
    ${pol.spots.length > 1 ? `
      <div class="control-row">
        ${pol.spots.map(s => `
          <button type="button" class="tool-btn ${s.id === spot.id ? 'active' : ''} ${s.status === 'mirror_ok' ? 'done' : ''}" data-spot-id="${s.id}">
            ${iconSvg(s.status === 'mirror_ok' ? 'check' : 'stone', 14)}
            <span>${s.name} (${s.currentRa.toFixed(2)})</span>
          </button>
        `).join('')}
      </div>
    ` : ''}
    <div class="canvas-frame compact">
      <canvas id="polishCanvas" aria-label="精密研磨キャンバス"></canvas>
    </div>
    <p class="mini-guide">
      <span>${showHint ? spot.guideNote : `対象：${spot.name} — ${spot.symptom}`}</span>
    </p>
    ${spot.status === 'overcut' ? `
      <button type="button" class="primary-btn danger" id="btnReorderPart">
        ${iconSvg('warn', 15)}<span>公差オーバー(-${REORDER_TIME_PENALTY_SEC}秒)！再手配パーツをセット</span>
      </button>
    ` : `
      <div class="polish-tool-grid">
        ${POLISH_TOOLS.map(t => `
          <button type="button" class="tool-btn ${t.id === tool.id ? 'active' : ''}" data-polish-tool="${t.id}" title="${t.name}">
            ${iconSvg(t.icon, 14)}
            <span>${t.shortName}</span>
          </button>
        `).join('')}
      </div>
    `}
    <div class="footer-cta">
      <button type="button" class="primary-btn ${evalPol.allPassed ? 'success' : 'warn'}" id="btnPolNext">
        <span>${evalPol.allPassed ? '鏡面研磨完了 — 10,000個梱包テストへ' : `未完了あり (${evalPol.completedCount}/${evalPol.totalSpots}) — そのまま次へ`}</span>
      </button>
    </div>
  `;

  const canvas = $('polishCanvas');
  stopRaf();
  const use3D = mountStage3D(canvas);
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
      drawPolishHud(canvas, activeSpot, anim.overcutFlash);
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
    if (use3D) {
      wb3d.emitPolishSparks(x, y, session.polish.selectedToolId);
    }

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
      setMentor('polish_overcut');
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
      if (sp) b.querySelector('span').textContent = `${sp.name} (${sp.currentRa.toFixed(2)})`;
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
    canvas.setPointerCapture(ev.pointerId);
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
// 工程6：10,000個エンボス梱包チャレンジ
// ============================================================
function renderEmbossStep() {
  setMentor('emboss_ready');
  const ws = $('stageWorkspace');
  const deg = evaluateDegrease(session);
  const asm = evaluateAssembly(session);
  const hg = evaluateHeightGap(session);
  const pol = evaluatePolishing(session);

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${stepHeadingText('emboss')}</h2>
      <span class="kpi-chip" id="embossStatusChip">合格基準 1.00%以下</span>
    </div>
    <div class="canvas-frame">
      <canvas id="embossCanvas" aria-label="10,000個エンボス梱包ライン"></canvas>
    </div>
    <div class="meter-box">
      <div class="meter-head">
        <span>エンボス梱包進捗</span>
        <span id="embossCountText">00,000 / 10,000個</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" id="embossBar" style="width:0%"></div>
      </div>
    </div>
    <div class="control-row">
      <div class="kpi-chip ${deg.allClean ? 'ok' : 'warn'}">脱脂 ${deg.rate.toFixed(0)}%</div>
      <div class="kpi-chip ${asm.allOptimal ? 'ok' : 'warn'}">締結 ${asm.allOptimal ? 'OK' : '要注意'}</div>
      ${hg.applicable ? `<div class="kpi-chip ${hg.passed ? 'ok' : 'warn'}">高さ/隙間 ${hg.passed ? 'OK' : '要注意'}</div>` : ''}
      <div class="kpi-chip ${pol.allPassed ? 'ok' : 'warn'}">研磨 ${pol.allPassed ? '鏡面OK' : `${pol.completedCount}/${pol.totalSpots}`}</div>
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn" id="btnRunEmboss">
        <span>10,000個エンボス梱包テスト稼働スタート</span>
      </button>
    </div>
  `;

  const canvas = $('embossCanvas');
  stopRaf();
  const use3D = mountStage3D(canvas);
  anim.embossRunning = false;
  anim.embossCount = 0;
  anim.embossDefects = 0;
  anim.embossTapeOffset = 0;
  anim.embossPulse = 'ok';

  const drawFrame = now => {
    if (use3D) {
      wb3d.renderEmboss(anim.embossCount, EMBOSS_TARGET_COUNT, anim.embossTapeOffset, anim.embossPulse, anim.embossRunning, now);
      drawEmbossHud(canvas, anim.embossCount, EMBOSS_TARGET_COUNT, anim.embossDefects);
    } else {
      drawEmbossCanvas(canvas, anim.embossCount, EMBOSS_TARGET_COUNT, anim.embossDefects, anim.embossTapeOffset, anim.embossPulse);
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
    anim.embossRunning = true; // 稼働アニメ中は納期タイマー自動一時停止
    anim.embossResult = result;
    anim.embossStartMs = performance.now();
    anim.lastTickBucket = -1;

    $('btnRunEmboss').disabled = true;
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

      const bucket = Math.floor(t * 26);
      if (bucket !== anim.lastTickBucket) {
        anim.lastTickBucket = bucket;
        audio.embossTick(anim.embossPulse === 'ng');
      }

      drawFrame(now);
      $('embossCountText').textContent = `${String(curCount).padStart(5, '0')} / 10,000個（NG ${curDefects}）`;
      const bar = $('embossBar');
      bar.style.width = `${(curCount / EMBOSS_TARGET_COUNT) * 100}%`;
      bar.className = `progress-fill ${curCount > 0 && (curDefects / curCount) * 100 > 1.0 ? 'ng' : 'ok'}`;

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
  if (result.passed) {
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

  const card = $('resultCard');
  card.innerHTML = `
    <div class="verdict-banner ${result.passed ? '' : 'fail'}">
      <div class="hero-eyebrow">${machine.code} / ${machine.name}</div>
      <h2>${result.passed ? '出荷合格 — SHIPMENT PASSED' : '差し戻し — QUALITY REJECTED'}</h2>
      <p class="hero-meta">不良 ${result.defectCount}個 (${result.defectRatePct.toFixed(2)}% / 基準1.00%以下) ・ ${shiftSummary}</p>
    </div>

    <div class="result-stats">
      <div class="stat-tile"><small>良品 / 検査数</small><strong>${result.goodCount.toLocaleString()} / 10,000</strong></div>
      <div class="stat-tile"><small>不良数（不良率）</small><strong style="color:${result.passed ? 'var(--green)' : 'var(--red)'}">${result.defectCount}個 (${result.defectRatePct.toFixed(2)}%)</strong></div>
      <div class="stat-tile"><small>評価ランク</small><strong>RANK ${result.rank}${result.onTimeBonus ? ' [定時]' : ''}</strong></div>
      <div class="stat-tile"><small>作業時間 / 再手配</small><strong>${formatTime(result.elapsedSec)} / ${result.reOrderCount}回</strong></div>
    </div>

    <div class="breakdown-wrap">
      <div class="sub-panel-head">
        <span>不良内訳レポート</span>
        <span class="kpi-chip ${result.passed ? 'ok' : 'ng'}">${result.passed ? '1.00%以下' : '1.00%超過'}</span>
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
        <button type="button" class="chip-btn" id="btnResultRetry" style="min-height:42px;padding-inline:12px">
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
          <div class="ref-spec">${u.boltSpec} / トルク ${u.torqueSpec}</div>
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
function init() {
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
  $('protagonistMeta').textContent = `${COMPANY.protagonist.profile} / 10,000個梱包 1.00%以下で出荷合格`;
  $('btnBackTitle').innerHTML = iconSvg('back', 16);
  $('btnReference').innerHTML = `${iconSvg('book', 14)}<span>図鑑</span>`;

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
  });

  $('btnBackTitle').addEventListener('click', renderTitleScreen);
  renderTitleScreen();
}

init();
