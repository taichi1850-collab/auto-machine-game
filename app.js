// 自動機組み立てゲーム メインコントローラ（タッチ＆マウス両対応・localStorage保存）
import {
  APP_VERSION,
  BLOCK_GAUGE_PIECES,
  EMBOSS_TARGET_COUNT,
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
  TOOL_MAP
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
  placeAssemblyUnit,
  resetOvercutSpot,
  selectCauseForDefect,
  setBlockGaugeStack,
  setPickHeight,
  simulateEmbossRun,
  testThicknessGauge,
  tightenUnitBolt
} from './engine.js';
import {
  drawAssemblyCanvas,
  drawDegreaseCanvas,
  drawEmbossCanvas,
  drawMicroscopeCanvas,
  drawPickGaugeCanvas,
  drawPolishCanvas,
  iconSvg,
  renderHikichiSvg
} from './renderer.js';
import { createAudio } from './audio.js';

const $ = id => document.getElementById(id);

function loadStorage() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      mute: raw.mute === true,
      records: raw.records && typeof raw.records === 'object' ? raw.records : {}
    };
  } catch {
    return { mute: false, records: {} };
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

let session = null;
let screen = 'title';
let rafId = 0;
let timerInterval = 0;

// アニメーション用一時状態
const anim = {
  degreaseTrail: [],
  torqueRunning: false,
  torqueValue: 0,
  torqueDir: 1,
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
  btn.innerHTML = `${iconSvg(muted ? 'soundOff' : 'soundOn', 15)}<span>${muted ? '音 OFF' : '音 ON'}</span>`;
}

function setScreen(next) {
  screen = next;
  $('app').dataset.screen = next;
  $('screenTitle').hidden = next !== 'title';
  $('screenWork').hidden = next !== 'work';
  $('screenResult').hidden = next !== 'result';
  $('btnBackTitle').hidden = next === 'title';
}

function stopLoops() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = 0;
  }
  anim.torqueRunning = false;
  anim.embossRunning = false;
}

function renderTitleScreen() {
  stopLoops();
  session = null;
  setScreen('title');
  setMentor('title');

  const grid = $('machineGrid');
  grid.innerHTML = MACHINES.map(m => {
    const rec = store.records[m.id];
    const diffClass = !m.unlocked ? 'locked' : m.difficulty === 'PRODUCTION' ? 'prod' : '';
    const recordHtml = !m.unlocked
      ? `<div class="machine-record"><span>${iconSvg('lock', 13)} 開発予定シルエット枠</span><span>NEXT UPDATE</span></div>`
      : rec
        ? `<div class="machine-record"><span>BEST 不良率: ${rec.bestDefectRate.toFixed(2)}%</span><span>RANK ${rec.bestRank} / ${formatTime(rec.bestTimeSec)}</span></div>`
        : `<div class="machine-record"><span>未出荷（初回チャレンジ）</span><span>合格基準: 1.00%以下</span></div>`;

    const actionHtml = m.unlocked
      ? `<button class="primary-btn" type="button" data-start-machine="${m.id}">${iconSvg('wrench', 16)}<span>${m.stageNumber}号機 作業開始</span></button>`
      : `<button class="primary-btn" type="button" disabled>${iconSvg('lock', 15)}<span>次期アップデート予定</span></button>`;

    return `
      <article class="machine-card ${m.unlocked ? 'unlocked' : 'locked'}" data-machine-card="${m.id}">
        <div class="machine-top">
          <span class="mono-code">${m.code}</span>
          <span class="badge-diff ${diffClass}">${m.difficulty}</span>
        </div>
        <h2>STAGE ${m.stageNumber}：${m.name}</h2>
        <p class="machine-desc">${m.subtitle}<br>対象：${m.connectorSpec}</p>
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
  session = createSession(machineId, Date.now() >>> 0);
  session.startedAtMs = performance.now();
  const machine = MACHINE_MAP[machineId];
  $('workMachineCode').textContent = machine.code;
  $('workMachineName').textContent = machine.name;
  $('workTimer').textContent = '00:00';
  setScreen('work');

  timerInterval = setInterval(() => {
    if (!session || screen !== 'work') return;
    session.elapsedSec = Math.floor((performance.now() - session.startedAtMs) / 1000);
    $('workTimer').textContent = formatTime(session.elapsedSec);
  }, 500);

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

function openStep(index) {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  anim.torqueRunning = false;
  anim.embossRunning = false;
  anim.degreaseTrail = [];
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
// 工程1：パーツ入荷＆脱脂 UI
// ============================================================
function renderDegreaseStep() {
  setMentor('degrease_start');
  const deg = session.degrease;
  const part = deg.parts[deg.activePartIndex];
  const summary = evaluateDegrease(session);
  const ws = $('stageWorkspace');

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${STEP_META.degrease.title}</h2>
      <span class="kpi-chip ${summary.allClean ? 'ok' : 'warn'}" id="degKpi">全体脱脂率 ${summary.rate.toFixed(0)}%</span>
    </div>
    <div class="control-grid" id="degPartTabs">
      ${deg.parts.map((p, idx) => `
        <button type="button" class="tool-btn ${idx === deg.activePartIndex ? 'active' : ''} ${p.cleanliness >= 98 ? 'done' : ''}" data-part-idx="${idx}">
          ${iconSvg(p.cleanliness >= 98 ? 'check' : 'spray', 15)}
          <span>${p.name} (${Math.round(p.cleanliness)}%)</span>
        </button>
      `).join('')}
    </div>
    <div class="canvas-frame">
      <canvas id="degCanvas" aria-label="脱脂作業キャンバス"></canvas>
    </div>
    <div class="row-inline">
      <button type="button" class="tool-btn ${deg.selectedTool === 'isosol' ? 'active' : ''}" data-deg-tool="isosol">
        ${iconSvg('spray', 16)}<span>アイソゾール（脱脂溶剤）</span>
      </button>
      <button type="button" class="tool-btn ${deg.selectedTool === 'dry_cloth' ? 'active' : ''}" data-deg-tool="dry_cloth">
        ${iconSvg('file', 16)}<span>乾拭きウエス（溶剤なし）</span>
      </button>
    </div>
    <p class="hint-strip">画面の金属パーツ上を指またはマウスでこすって防錆油を落としてください（アイソゾール選択中のみ脱脂されます）。</p>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${summary.allClean ? 'success' : ''}" id="btnDegNext">
        <span>${summary.allClean ? '脱脂完了 — 次の工程（自動機組み立て）へ' : 'このまま次工程へ（油残しは不良原因になります）'}</span>
      </button>
    </div>
  `;

  const canvas = $('degCanvas');
  const redraw = () => {
    const p = session.degrease.parts[session.degrease.activePartIndex];
    drawDegreaseCanvas(canvas, p, anim.degreaseTrail);
    const s = evaluateDegrease(session);
    const kpi = $('degKpi');
    if (kpi) {
      kpi.textContent = `全体脱脂率 ${s.rate.toFixed(0)}%`;
      kpi.className = `kpi-chip ${s.allClean ? 'ok' : 'warn'}`;
    }
    ws.querySelectorAll('[data-part-idx]').forEach(btn => {
      const idx = Number(btn.dataset.partIdx);
      const item = session.degrease.parts[idx];
      btn.classList.toggle('done', item.cleanliness >= 98);
      btn.querySelector('span').textContent = `${item.name} (${Math.round(item.cleanliness)}%)`;
    });
    const nextBtn = $('btnDegNext');
    if (nextBtn) {
      nextBtn.className = `primary-btn ${s.allClean ? 'success' : ''}`;
      nextBtn.querySelector('span').textContent = s.allClean
        ? '脱脂完了 — 次の工程（自動機組み立て）へ'
        : 'このまま次工程へ（油残しは不良原因になります）';
    }
    renderStepRail();
  };

  let dragging = false;
  let lastPt = null;
  let wasAllClean = summary.allClean;

  function handleStroke(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
    const dist = lastPt ? Math.hypot(x - lastPt.x, y - lastPt.y) : 0.06;
    lastPt = { x, y };
    if (dist < 0.015) return;

    const res = applyDegreaseStroke(session, session.degrease.activePartIndex, Math.min(2.2, dist * 9));
    if (!res.ok && res.reason === 'wrong_tool') {
      setMentor('degrease_wrong_tool');
      audio.boltTorqueBad();
      return;
    }
    audio.wipe();
    anim.degreaseTrail.push({ x, y });
    if (anim.degreaseTrail.length > 14) anim.degreaseTrail.shift();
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
    if (session.degrease.selectedTool === 'isosol') audio.spray();
    handleStroke(ev);
  });
  canvas.addEventListener('pointermove', ev => {
    if (!dragging) return;
    handleStroke(ev);
  });
  const endDrag = () => {
    dragging = false;
    lastPt = null;
    anim.degreaseTrail = [];
    redraw();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  ws.querySelectorAll('[data-part-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      session.degrease.activePartIndex = Number(btn.dataset.partIdx);
      anim.degreaseTrail = [];
      renderDegreaseStep();
    });
  });

  ws.querySelectorAll('[data-deg-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      session.degrease.selectedTool = btn.dataset.degTool;
      if (session.degrease.selectedTool === 'isosol') {
        audio.spray();
        setMentor('degrease_start');
      } else {
        setMentor('degrease_wrong_tool');
      }
      renderDegreaseStep();
    });
  });

  $('btnDegNext').addEventListener('click', goNextStep);
  redraw();
}

// ============================================================
// 工程2：自動機組み立て（ユニット配置＋PB六角レンチ＆ボルト締結）
// ============================================================
function renderAssemblyStep() {
  setMentor('assembly_start');
  const asm = session.assembly;
  const summary = evaluateAssembly(session);
  const activeUnit = asm.units.find(u => u.id === asm.activeUnitId) || asm.units[0];
  const ws = $('stageWorkspace');

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${STEP_META.assembly.title}</h2>
      <span class="kpi-chip ${summary.allOptimal ? 'ok' : 'warn'}" id="asmKpi">
        ${summary.allOptimal ? '全ユニット適正締結' : `締結済 ${asm.units.filter(u => u.bolted).length}/${asm.units.length}`}
      </span>
    </div>
    <div class="canvas-frame">
      <canvas id="asmCanvas" aria-label="自動機ベース図面とトルクメーター"></canvas>
    </div>
    <div class="control-grid">
      ${asm.units.map(u => `
        <button type="button" class="tool-btn ${u.id === activeUnit.id ? 'active' : ''} ${u.bolted && u.torqueStatus === 'optimal' ? 'done' : ''}" data-unit-select="${u.id}">
          ${iconSvg(u.bolted ? 'bolt' : 'wrench', 15)}
          <span>${u.label} ${u.name}${u.bolted ? (u.torqueStatus === 'optimal' ? ' [OK]' : ' [再締]') : u.placed ? ' [仮置]' : ''}</span>
        </button>
      `).join('')}
    </div>
    <div class="row-inline">
      <button type="button" class="primary-btn" id="btnPlaceUnit" ${activeUnit.placed ? 'disabled' : ''}>
        ${iconSvg('bolt', 16)}<span>${activeUnit.placed ? '配置済み' : `${activeUnit.name} をベースへセット`}</span>
      </button>
      <button type="button" class="primary-btn" id="btnTorqueAction" ${!activeUnit.placed ? 'disabled' : ''}>
        ${iconSvg('wrench', 16)}<span id="torqueBtnText">PB六角レンチで締め開始</span>
      </button>
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${summary.allOptimal ? 'success' : ''}" id="btnAsmNext" ${!summary.allBolted ? 'disabled' : ''}>
        <span>${summary.allBolted ? '次の工程へ進む' : '全ユニットを配置・ボルト締結してください'}</span>
      </button>
    </div>
  `;

  const canvas = $('asmCanvas');
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  anim.torqueRunning = false;
  anim.torqueValue = activeUnit.bolted ? activeUnit.torque : 12;
  anim.torqueDir = 1;

  function loop() {
    if (screen !== 'work' || session.steps[session.stepIndex] !== 'assembly') return;
    if (anim.torqueRunning) {
      anim.torqueValue += anim.torqueDir * 1.45;
      if (anim.torqueValue >= 100) {
        anim.torqueValue = 100;
        anim.torqueDir = -1;
      } else if (anim.torqueValue <= 4) {
        anim.torqueValue = 4;
        anim.torqueDir = 1;
      }
    }
    drawAssemblyCanvas(canvas, session.assembly, anim.torqueValue, anim.torqueRunning);
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  ws.querySelectorAll('[data-unit-select]').forEach(btn => {
    btn.addEventListener('click', () => {
      session.assembly.activeUnitId = btn.dataset.unitSelect;
      renderAssemblyStep();
    });
  });

  $('btnPlaceUnit').addEventListener('click', () => {
    audio.unlock();
    placeAssemblyUnit(session, activeUnit.id);
    audio.boltPlace();
    renderAssemblyStep();
  });

  $('btnTorqueAction').addEventListener('click', () => {
    audio.unlock();
    if (!anim.torqueRunning) {
      anim.torqueRunning = true;
      anim.torqueValue = 10;
      anim.torqueDir = 1;
      $('torqueBtnText').textContent = '緑ゾーン（68-86%）でストップ！';
    } else {
      anim.torqueRunning = false;
      const res = tightenUnitBolt(session, activeUnit.id, anim.torqueValue);
      if (res.status === 'optimal') {
        audio.boltTorqueOk();
        setMentor('assembly_torque_ok');
        const nextPending = session.assembly.units.find(u => !u.bolted || u.torqueStatus !== 'optimal');
        if (nextPending) session.assembly.activeUnitId = nextPending.id;
      } else {
        audio.boltTorqueBad();
        setMentor('assembly_torque_bad');
      }
      renderAssemblyStep();
    }
  });

  $('btnAsmNext').addEventListener('click', goNextStep);
}

// ============================================================
// 工程3：精密高さ＆隙間出し（ブロックゲージ＋ピック＋シック）
// ============================================================
function renderHeightGapStep() {
  const hg = session.heightGap;
  const evalHg = evaluateHeightGap(session);
  const err = computeHeightError(hg.currentHeightMm, hg.targetHeightMm);
  const ws = $('stageWorkspace');

  if (!hg.blockVerified) setMentor('height_start');

  const blockSum = hg.selectedBlocks.reduce((a, b) => a + b, 0);

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${STEP_META.height_gap.title}</h2>
      <span class="kpi-chip ${evalHg.passed ? 'ok' : 'warn'}" id="hgKpi">
        ${evalHg.passed ? '高さ・隙間 合格' : `公差 ±0.010mm / 隙間 ${hg.targetGapMm.toFixed(2)}mm`}
      </span>
    </div>
    <div class="canvas-frame compact">
      <canvas id="pickCanvas" aria-label="ブロックゲージとてこ式ダイヤルゲージ ピック"></canvas>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <span>1. ブロックゲージ組合せ（目標 ${hg.targetHeightMm.toFixed(2)}mm）</span>
        <span class="kpi-chip ${hg.blockVerified ? 'ok' : 'warn'}">${blockSum.toFixed(2)}mm</span>
      </div>
      <div class="block-grid">
        ${BLOCK_GAUGE_PIECES.map(mm => `<button type="button" data-add-block="${mm}">+${mm.toFixed(2)}</button>`).join('')}
        <button type="button" id="btnResetBlocks">クリア</button>
      </div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
        <span>2. ピック針合わせ（現在 ${hg.currentHeightMm.toFixed(3)}mm / 差 ${err.errorMm >= 0 ? '+' : ''}${err.errorMm.toFixed(3)}mm）</span>
        <span class="kpi-chip ${err.withinTolerance ? 'ok' : 'ng'}" id="pickTolChip">${err.withinTolerance ? '±0.01mm OK' : '公差外'}</span>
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

    <div class="sub-card">
      <div class="sub-card-head">
        <span>3. シック（シックネスゲージ）レール隙間確認（基準 ${hg.targetGapMm.toFixed(2)}mm）</span>
        <span class="kpi-chip ${hg.gapVerified ? 'ok' : hg.gapStatus === 'tight' ? 'ng' : 'warn'}">
          ${hg.gapVerified ? `JUST ${hg.testedGapMm.toFixed(2)}mm` : hg.gapStatus === 'tight' ? '入らない（厚すぎ）' : hg.gapStatus === 'loose' ? 'スカスカ（薄すぎ）' : '未測定'}
        </span>
      </div>
      <div class="blade-grid">
        ${THICKNESS_GAUGE_BLADES.map(b => `
          <button type="button" class="${hg.testedGapMm === b ? (hg.gapVerified ? 'done' : 'active') : ''}" data-blade="${b}">${b.toFixed(2)}mm</button>
        `).join('')}
      </div>
    </div>

    <div class="footer-cta">
      <button type="button" class="primary-btn ${evalHg.passed ? 'success' : ''}" id="btnHgNext">
        <span>${evalHg.passed ? '高さ・隙間出し完了 — 試運転＆顕微鏡検査へ' : 'このまま次工程へ（未調整は不良増）'}</span>
      </button>
    </div>
  `;

  const canvas = $('pickCanvas');
  const paintPick = () => {
    const e = computeHeightError(session.heightGap.currentHeightMm, session.heightGap.targetHeightMm);
    drawPickGaugeCanvas(canvas, session.heightGap, e.errorMm, e.withinTolerance);
  };
  paintPick();

  ws.querySelectorAll('[data-add-block]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.dialTick();
      const next = [...session.heightGap.selectedBlocks, Number(btn.dataset.addBlock)];
      const res = setBlockGaugeStack(session, next);
      if (res.matched) {
        audio.boltTorqueOk();
        setMentor('height_blocks_ok');
      }
      renderHeightGapStep();
    });
  });

  $('btnResetBlocks').addEventListener('click', () => {
    setBlockGaugeStack(session, []);
    renderHeightGapStep();
  });

  const slider = $('pickSlider');
  slider.addEventListener('input', () => {
    audio.unlock();
    const res = setPickHeight(session, Number(slider.value));
    audio.dialTick();
    if (res.withinTolerance) setMentor('height_pick_ok');
    renderHeightGapStep();
  });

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
      <h2>${STEP_META.inspect.title}</h2>
      <span class="kpi-chip ${allFound ? 'ok' : 'warn'}" id="insKpi">傷特定 ${ins.foundDefectIds.length}/${machine.defects.length}</span>
    </div>
    <div class="canvas-frame">
      <canvas id="microCanvas" aria-label="実体顕微鏡観察ビュー"></canvas>
    </div>
    <div class="row-inline">
      <button type="button" class="primary-btn ${ins.connectorPicked ? 'success' : ''}" id="btnPickConnector">
        ${iconSvg('tweezers', 16)}<span>${ins.connectorPicked ? 'ピンセットでセット済' : 'ピンセットでコネクタ採取'}</span>
      </button>
      <div class="row-inline" style="flex:1">
        ${[20, 40, 80].map(z => `
          <button type="button" class="chip-btn ${ins.zoom === z ? 'active' : ''}" style="${ins.zoom === z ? 'border-color:var(--cyan);color:var(--cyan);' : ''}" data-zoom="${z}" ${!ins.connectorPicked ? 'disabled' : ''}>${z}x</button>
        `).join('')}
        <button type="button" class="chip-btn" id="btnCenterView" ${!ins.connectorPicked ? 'disabled' : ''}>中央へ</button>
      </div>
    </div>
    <p class="hint-strip">
      ${!ins.connectorPicked
        ? 'まずピンセットで試運転コネクタを摘み、顕微鏡ステージに載せてください。'
        : machine.guided
          ? machine.defects[0].guideHint
          : 'ドラッグで視野を動かし、40x（モールド傷）と80x（金メッキ端子線傷）で異常箇所をタップして特定してください。'}
    </p>
    <div class="control-grid">
      ${machine.defects.map(d => {
        const ok = ins.foundDefectIds.includes(d.id);
        return `<div class="kpi-chip ${ok ? 'ok' : ''}">${ok ? '[特定済] ' + d.label : '[未特定] 顕微鏡で観察中...'}</div>`;
      }).join('')}
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn ${allFound ? 'success' : ''}" id="btnInsNext" ${!allFound ? 'disabled' : ''}>
        <span>${allFound ? '傷を全て特定 — 原因調査＆精密研磨へ' : `残りの傷を顕微鏡で特定してください (${ins.foundDefectIds.length}/${machine.defects.length})`}</span>
      </button>
    </div>
  `;

  const canvas = $('microCanvas');
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  function loop(now) {
    if (screen !== 'work' || session.steps[session.stepIndex] !== 'inspect') return;
    drawMicroscopeCanvas(canvas, machine, session.inspect, now);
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
// 工程5：原因調査＆精密研磨（中核の面白さ）
// ============================================================
function renderPolishStep() {
  const machine = MACHINE_MAP[session.machineId];
  const pol = session.polish;
  const ws = $('stageWorkspace');

  // まず原因箇所の特定フェーズ
  if (!pol.causesVerified) {
    ws.innerHTML = `
      <div class="step-title-row">
        <h2>${STEP_META.polish.title}（原因箇所の特定）</h2>
        <span class="kpi-chip warn">原因特定フェーズ</span>
      </div>
      <p class="hint-strip">顕微鏡で見つけた傷の部位から、自動機側の接触原因箇所を選んでください。</p>
      ${machine.defects.map(d => {
        const solved = pol.causeMap[d.id] === d.correctCausePartId;
        return `
          <div class="sub-card">
            <div class="sub-card-head">
              <span>${d.label}</span>
              <span class="kpi-chip ${solved ? 'ok' : 'warn'}">${solved ? '特定済み' : '未特定'}</span>
            </div>
            <p class="machine-desc">${d.desc}</p>
            <div class="control-grid">
              ${machine.causeCandidates.map(c => `
                <button type="button" class="tool-btn ${pol.causeMap[d.id] === c.id ? 'done' : ''}" data-cause-defect="${d.id}" data-cause-part="${c.id}" ${solved ? 'disabled' : ''}>
                  ${iconSvg(solved && c.id === d.correctCausePartId ? 'check' : 'wrench', 15)}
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

  // 精密研磨ワークベンチ
  const spot = pol.spots.find(s => s.id === pol.activeSpotId) || pol.spots[0];
  const tool = TOOL_MAP[pol.selectedToolId] || POLISH_TOOLS[0];
  const evalPol = evaluatePolishing(session);

  ws.innerHTML = `
    <div class="step-title-row">
      <h2>${STEP_META.polish.title}</h2>
      <span class="kpi-chip ${evalPol.allPassed ? 'ok' : 'warn'}" id="polKpi">
        ${evalPol.allPassed ? '鏡面仕上げ完了' : `完了 ${pol.spots.filter(s => s.status === 'mirror_ok').length}/${pol.spots.length}`}
      </span>
    </div>
    ${pol.spots.length > 1 ? `
      <div class="control-grid">
        ${pol.spots.map(s => `
          <button type="button" class="tool-btn ${s.id === spot.id ? 'active' : ''} ${s.status === 'mirror_ok' ? 'done' : ''}" data-spot-id="${s.id}">
            ${iconSvg(s.status === 'mirror_ok' ? 'check' : 'stone', 15)}
            <span>${s.name} (Ra ${s.currentRa.toFixed(2)})</span>
          </button>
        `).join('')}
      </div>
    ` : ''}
    <div class="canvas-frame">
      <canvas id="polishCanvas" aria-label="精密研磨キャンバス"></canvas>
    </div>
    <p class="hint-strip">${spot.guideNote}</p>
    ${spot.status === 'overcut' ? `
      <button type="button" class="primary-btn danger" id="btnReorderPart">
        ${iconSvg('warn', 16)}<span>公差オーバー！新品パーツを再手配してやり直す（再手配 ${pol.reOrderCount}回）</span>
      </button>
    ` : `
      <div class="tool-grid">
        ${POLISH_TOOLS.map(t => `
          <button type="button" class="tool-btn ${t.id === tool.id ? 'active' : ''}" data-polish-tool="${t.id}">
            ${iconSvg(t.icon, 16)}
            <span>${t.name}</span>
          </button>
        `).join('')}
      </div>
    `}
    <div class="footer-cta">
      <button type="button" class="primary-btn ${evalPol.allPassed ? 'success' : ''}" id="btnPolNext">
        <span>${evalPol.allPassed ? '鏡面研磨完了 — 10,000個エンボス梱包テストへ' : 'このまま10,000個テストへ進む（研磨不足は傷不良になります）'}</span>
      </button>
    </div>
  `;

  const canvas = $('polishCanvas');
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function loop() {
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
    drawPolishCanvas(canvas, activeSpot, activeTool, anim.polishPos, anim.sparks, anim.overcutFlash);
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

    // 火花・研磨粉生成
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
      kpi.textContent = evPol.allPassed
        ? '鏡面仕上げ完了'
        : `Ra ${activeSpot.currentRa.toFixed(2)} / 目標 ${activeSpot.targetRa.toFixed(2)}`;
      kpi.className = `kpi-chip ${evPol.allPassed ? 'ok' : 'warn'}`;
    }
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
      <h2>${STEP_META.emboss.title}</h2>
      <span class="kpi-chip" id="embossStatusChip">待機中（目標 1.00%以下）</span>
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
    <div class="control-grid">
      <div class="kpi-chip ${deg.allClean ? 'ok' : 'warn'}">脱脂: ${deg.rate.toFixed(0)}%</div>
      <div class="kpi-chip ${asm.allOptimal ? 'ok' : 'warn'}">締結: ${asm.allOptimal ? 'OK' : '要注意'}</div>
      ${hg.applicable ? `<div class="kpi-chip ${hg.passed ? 'ok' : 'warn'}">高さ/隙間: ${hg.passed ? 'OK' : '要注意'}</div>` : ''}
      <div class="kpi-chip ${pol.allPassed ? 'ok' : 'warn'}">鏡面研磨: ${pol.allPassed ? 'OK' : '不足あり'}</div>
    </div>
    <div class="footer-cta">
      <button type="button" class="primary-btn" id="btnRunEmboss">
        <span>10,000個エンボス梱包テスト稼働スタート</span>
      </button>
    </div>
  `;

  const canvas = $('embossCanvas');
  anim.embossRunning = false;
  anim.embossCount = 0;
  anim.embossDefects = 0;
  anim.embossTapeOffset = 0;
  anim.embossPulse = 'ok';

  drawEmbossCanvas(canvas, 0, EMBOSS_TARGET_COUNT, 0, 0, 'ok');

  $('btnRunEmboss').addEventListener('click', () => {
    if (anim.embossRunning) return;
    audio.unlock();
    session.elapsedSec = Math.max(1, Math.floor((performance.now() - session.startedAtMs) / 1000));
    const result = simulateEmbossRun(session, EMBOSS_TARGET_COUNT, session.seed + session.elapsedSec);
    anim.embossRunning = true;
    anim.embossResult = result;
    anim.embossStartMs = performance.now();
    anim.lastTickBucket = -1;

    $('btnRunEmboss').disabled = true;
    $('embossStatusChip').textContent = '高速稼働中...';
    setMentor('emboss_running');

    const durationMs = 3000;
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

      const bucket = Math.floor(t * 28);
      if (bucket !== anim.lastTickBucket) {
        anim.lastTickBucket = bucket;
        audio.embossTick(anim.embossPulse === 'ng');
      }

      drawEmbossCanvas(canvas, curCount, EMBOSS_TARGET_COUNT, curDefects, anim.embossTapeOffset, anim.embossPulse);
      $('embossCountText').textContent = `${String(curCount).padStart(5, '0')} / 10,000個（NG ${curDefects}個）`;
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
    setMentor('emboss_pass');
  } else {
    audio.failBuzzer();
    setMentor('emboss_fail');
  }

  const machine = MACHINE_MAP[session.machineId];
  const card = $('resultCard');
  card.innerHTML = `
    <div class="verdict-banner ${result.passed ? '' : 'fail'}">
      <div class="hero-eyebrow">${machine.code} / ${machine.name}</div>
      <h2>${result.passed ? '出荷合格 — SHIPMENT PASSED' : '差し戻し — QUALITY REJECTED'}</h2>
      <p class="hero-meta">10,000個エンボス梱包検査：${result.defectCount}個不良（不良率 ${result.defectRatePct.toFixed(2)}% / 合格基準 1.00%以下）</p>
    </div>

    <div class="result-stats">
      <div class="stat-tile"><small>良品数 / 検査数</small><strong>${result.goodCount.toLocaleString()} / 10,000</strong></div>
      <div class="stat-tile"><small>不良数（不良率）</small><strong style="color:${result.passed ? 'var(--green)' : 'var(--red)'}">${result.defectCount}個 (${result.defectRatePct.toFixed(2)}%)</strong></div>
      <div class="stat-tile"><small>評価ランク</small><strong>RANK ${result.rank}</strong></div>
      <div class="stat-tile"><small>作業時間 / 再手配</small><strong>${formatTime(result.elapsedSec)} / ${result.reOrderCount}回</strong></div>
    </div>

    <div class="sub-card">
      <div class="sub-card-head">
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

    ${!result.passed && result.returnStepIds.length > 0 ? `
      <div class="sub-card">
        <div class="sub-card-head"><span>差し戻し再調整（該当工程へ直接戻る）</span></div>
        <div class="control-grid">
          ${result.returnStepIds.map(sid => `
            <button type="button" class="primary-btn danger" data-rework-step="${sid}">
              <span>${STEP_META[sid].short}工程へ戻って再調整</span>
            </button>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <div class="row-inline">
      <button type="button" class="primary-btn ${result.passed ? 'success' : ''}" id="btnResultTitle" style="flex:1">
        <span>号機選択へ戻る</span>
      </button>
      <button type="button" class="chip-btn" id="btnResultRetry" style="min-height:44px;padding-inline:14px">
        <span>同じ号機を最初から</span>
      </button>
    </div>
  `;

  card.querySelectorAll('[data-rework-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = session.steps.indexOf(btn.dataset.reworkStep);
      setScreen('work');
      openStep(idx >= 0 ? idx : 0);
    });
  });

  $('btnResultTitle').addEventListener('click', renderTitleScreen);
  $('btnResultRetry').addEventListener('click', () => startMachine(session.machineId));
}

// ============================================================
// 工具・測定具リファレンスモーダル（全14種）
// ============================================================
function mountReferenceModal() {
  const list = $('refList');
  list.innerHTML = TOOLS.map(t => `
    <article class="ref-item">
      <div class="ref-ico-box">${iconSvg(t.icon, 20)}</div>
      <div>
        <h3>${t.name} <span class="mono-code">${t.category}</span></h3>
        <div class="ref-spec">${t.spec}</div>
        <p>${t.desc}</p>
      </div>
    </article>
  `).join('');

  const dialog = $('refModal');
  $('btnReference').addEventListener('click', () => {
    audio.unlock();
    dialog.showModal();
  });
  $('btnCloseRef').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', ev => {
    if (ev.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) {
      dialog.close();
    }
  });
}

// ============================================================
// 初期化
// ============================================================
function init() {
  $('brandCompany').textContent = COMPANY.name;
  $('brandSub').textContent = COMPANY.division;
  $('versionPill').textContent = APP_VERSION;
  $('mentorName').textContent = COMPANY.mentor.name;
  $('mentorRole').textContent = COMPANY.mentor.badge;
  $('protagonistMeta').textContent = `${COMPANY.protagonist.profile} / 目標：10,000個エンボス梱包 不良率 1.00%以下`;
  $('btnBackTitle').innerHTML = iconSvg('back', 18);
  $('btnReference').innerHTML = `${iconSvg('book', 15)}<span>工具図鑑</span>`;

  updateMuteUi();
  mountReferenceModal();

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
