// ゲーム②「メッキ廃液回収シミュレーター」メインコントローラ（v0.6.0）
// 三晃エコ環境株式会社（オガワ 30歳・担当）× 松江精密工業株式会社（アダチ主任 50歳）
import {
  ADACHI_POS,
  SUCTION_CONFIG,
  WASTE_APP_VERSION,
  WASTE_DEFAULT_MUTED,
  WASTE_PHASES,
  WASTE_STORAGE_KEY
} from './waste-config.js';
import {
  CHARACTERS,
  DEPARTURE_CHECKS,
  WASTE_COMPANY,
  WASTE_DIALOGUES,
  WASTE_TANKS,
  WITNESS_CHECKS
} from './waste-data.js';
import {
  attemptTankConnect,
  autoParkTruckForAssist,
  clearSludgeClog,
  confirmWitnessCheck,
  createWasteSession,
  departGarage,
  finishAndReturnToPlant,
  getNearbyInteractable,
  isGarageReady,
  isTruckParkedInBay,
  lockCamlockLever,
  pickupHeavyHose,
  placeAbsorbentMat,
  runAirPurgeDrain,
  setSuctionPump,
  setSuctionValve,
  stepPlayerWalk,
  stepSuction,
  stepTruckDriving,
  stowHeavyHose,
  talkToAdachi,
  toggleBoardTruck,
  toggleDepartureCheck,
  unlockCamlockAndCap
} from './waste-engine.js';
import {
  drawWaste2DFallback,
  drawWasteHud,
  renderAdachiSvg,
  renderOgawaSvg,
  wasteIconSvg
} from './waste-renderer.js';
import { createWasteWorld3D } from './waste-3d.js';
import { createWasteAudio } from './waste-audio.js';

const $ = id => document.getElementById(id);

function loadWasteStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(WASTE_STORAGE_KEY) || '{}');
    return {
      mute: raw.mute === undefined ? WASTE_DEFAULT_MUTED : Boolean(raw.mute),
      bestScore: Number(raw.bestScore) || 0,
      bestRank: raw.bestRank || null
    };
  } catch {
    return { mute: WASTE_DEFAULT_MUTED, bestScore: 0, bestRank: null };
  }
}

function saveWasteStore(data) {
  try {
    localStorage.setItem(WASTE_STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

const store = loadWasteStore();
const audio = createWasteAudio(store.mute);
let world3d = null;
let session = createWasteSession(Date.now() >>> 0);
let rafId = 0;
let lastFrameMs = 0;
let lastRevBeepMs = 0;
let feedback = null; // { age, label }
let parkedNotified = false;
let renderedPhaseKey = '';

// 連続入力状態（タッチホールド＆PCキーボード統合）
const held = {
  up: false,
  down: false,
  left: false,
  right: false,
  brake: false
};

function clearHeldInputs() {
  held.up = false;
  held.down = false;
  held.left = false;
  held.right = false;
  held.brake = false;
}

function setDialogue(keyOrObj, overrideText = null) {
  const entry = typeof keyOrObj === 'string' ? WASTE_DIALOGUES[keyOrObj] : keyOrObj;
  if (!entry) return;
  const sp = entry.speaker === 'adachi' ? CHARACTERS.adachi : CHARACTERS.ogawa;
  const mood = entry.mood || 'neutral';
  const bar = $('dialogueBar');
  bar.dataset.speaker = sp.id;
  bar.dataset.mood = mood;
  $('charPortrait').innerHTML = sp.id === 'adachi' ? renderAdachiSvg(mood) : renderOgawaSvg(mood);
  $('charName').textContent = sp.name;
  $('charRole').textContent = sp.role;
  $('charSpeech').textContent = overrideText || entry.text;
}

function updateMuteUi() {
  const muted = audio.isMuted();
  const btn = $('btnWasteMute');
  btn.setAttribute('aria-pressed', String(muted));
  btn.dataset.muted = String(muted);
  btn.innerHTML = `${wasteIconSvg(muted ? 'soundOff' : 'soundOn', 13)}<span>${muted ? '消音中' : '音ON'}</span>`;
}

function renderPhaseRail() {
  const rail = $('phaseRail');
  rail.innerHTML = WASTE_PHASES.map((ph, idx) => {
    const active = idx === session.phaseIndex;
    const done = idx < session.phaseIndex || (idx === 5 && session.cleanup.returnedToPlant);
    return `<div class="phase-pill ${active ? 'active' : ''} ${done ? 'done' : ''}">${idx + 1}.${ph.short}</div>`;
  }).join('');
}

function bindHoldButtons(container) {
  container.querySelectorAll('[data-hold]').forEach(btn => {
    const dir = btn.dataset.hold;
    const down = ev => {
      ev.preventDefault();
      audio.unlock();
      try { btn.setPointerCapture(ev.pointerId); } catch {}
      held[dir] = true;
      btn.classList.add('pressed');
    };
    const up = () => {
      held[dir] = false;
      btn.classList.remove('pressed');
    };
    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
  });
}

function phaseRenderKey() {
  return [
    session.phaseIndex,
    session.controlMode,
    session.witness.talkedToAdachi,
    session.witness.completed,
    session.hose.matPlaced,
    session.hose.carrying,
    session.hose.connectedTankId,
    session.hose.camlockLeft,
    session.hose.camlockRight,
    session.suction.pumpRunning,
    session.suction.clogged,
    session.suction.completed,
    session.cleanup.airPurged,
    session.cleanup.camlockCapped,
    session.cleanup.hoseStowed
  ].join('|');
}

function renderPhaseUi(force = false) {
  const key = phaseRenderKey();
  if (!force && key === renderedPhaseKey) return;
  renderedPhaseKey = key;

  renderPhaseRail();
  const ph = WASTE_PHASES[session.phaseIndex] || WASTE_PHASES[0];
  $('phaseTitle').textContent = `工程${session.phaseIndex + 1}：${ph.title}`;

  const controls = $('wasteControls');
  const footer = $('wasteFooterCta');
  const kpi = $('phaseKpi');

  if (session.phaseIndex === 0) {
    // Phase 1：出庫前点検（保護具・吸着マット・カラーコーン・120mm黒ホース）
    const doneCnt = DEPARTURE_CHECKS.filter(c => session.garage.checked[c.id]).length;
    const ready = isGarageReady(session);
    kpi.textContent = `${doneCnt}/${DEPARTURE_CHECKS.length} 点検済`;
    kpi.className = `kpi-chip ${ready ? 'ok' : 'warn'}`;

    const iconMap = { ppe: 'helmet', mat: 'mat', cones: 'cone', hose: 'hose' };
    controls.innerHTML = `
      <div class="grid-2">
        ${DEPARTURE_CHECKS.map(item => {
          const ok = session.garage.checked[item.id];
          return `
            <button type="button" class="action-btn ${ok ? 'done' : ''}" data-dep-check="${item.id}" title="${item.name}">
              ${wasteIconSvg(ok ? 'check' : iconMap[item.id], 14)}
              <span>${item.shortName}${ok ? ' OK' : ''}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
    footer.innerHTML = `
      <button type="button" class="primary-btn ${ready ? '' : 'warn'}" id="btnDepartGarage" ${ready ? '' : 'disabled'}>
        ${wasteIconSvg('truck', 15)}<span>${ready ? '大型バキュームカー発進（松江精密工業へ）' : '全4項目の出庫点検を完了してください'}</span>
      </button>
    `;

    controls.querySelectorAll('[data-dep-check]').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.unlock();
        const res = toggleDepartureCheck(session, btn.dataset.depCheck);
        audio.click();
        if (res.allChecked) {
          audio.ok();
          setDialogue('garage_ready');
        }
        renderPhaseUi(true);
      });
    });

    $('btnDepartGarage').addEventListener('click', () => {
      audio.unlock();
      if (departGarage(session).ok) {
        audio.doorClunk();
        parkedNotified = false;
        setDialogue('drive_start');
        renderPhaseUi(true);
      }
    });
    return;
  }

  if (session.phaseIndex === 1) {
    // Phase 2：ミニ箱庭3D 大型バキュームカー運転＆バック駐車
    const bay = isTruckParkedInBay(session);
    kpi.textContent = bay.parked ? '指定枠 OK' : '構内走行中';
    kpi.className = `kpi-chip ${bay.parked ? 'ok' : 'warn'}`;

    controls.innerHTML = `
      <div class="pad-row">
        <div class="drive-pad" aria-label="ハンドル＆アクセル操作">
          <button type="button" class="pad-btn" data-hold="left">左</button>
          <button type="button" class="pad-btn" data-hold="up">前進 D</button>
          <button type="button" class="pad-btn" data-hold="right">右</button>
          <button type="button" class="pad-btn" data-hold="brake">停止</button>
          <button type="button" class="pad-btn rev" data-hold="down">バック R</button>
          <button type="button" class="pad-btn" id="btnAutoPark">駐車枠へ</button>
        </div>
        <div class="sub-box" style="align-content:center">
          <div style="font-size:0.63rem;color:#cbd5e1;line-height:1.3">黄色い指定駐車枠へ大型バキュームカーを停めて降車（PCはWASD/矢印キー対応）。</div>
        </div>
      </div>
    `;
    footer.innerHTML = `
      <button type="button" class="primary-btn ${bay.parked ? '' : 'cyan'}" id="btnExitTruck" ${bay.parked ? '' : 'disabled'}>
        ${wasteIconSvg('walk', 15)}<span id="exitTruckLabel">${bay.parked ? '降車してアダチ主任のもとへ' : '指定駐車枠の中へ停車してください'}</span>
      </button>
    `;

    bindHoldButtons(controls);
    $('btnAutoPark').addEventListener('click', () => {
      audio.unlock();
      clearHeldInputs();
      autoParkTruckForAssist(session);
      audio.ok();
      parkedNotified = true;
      setDialogue('drive_parked');
      renderPhaseUi(true);
    });
    $('btnExitTruck').addEventListener('click', () => {
      audio.unlock();
      clearHeldInputs();
      const res = toggleBoardTruck(session);
      if (!res.ok) {
        audio.hazardAlarm();
        setDialogue('drive_not_parked');
        return;
      }
      audio.doorClunk();
      setDialogue('foot_walk_to_adachi');
      renderPhaseUi(true);
    });
    return;
  }

  if (session.phaseIndex === 2) {
    // Phase 3：降車徒歩移動＆アダチ主任立会確認
    const w = session.witness;
    const doneCnt = WITNESS_CHECKS.filter(c => w.checks[c.id]).length;
    kpi.textContent = w.talkedToAdachi ? `立会 ${doneCnt}/3` : 'アダチ主任へ合流';
    kpi.className = `kpi-chip ${w.completed ? 'ok' : 'warn'}`;

    if (!w.talkedToAdachi) {
      controls.innerHTML = `
        <div class="pad-row">
          <div class="drive-pad" aria-label="オガワ徒歩移動">
            <button type="button" class="pad-btn" data-hold="left">←</button>
            <button type="button" class="pad-btn" data-hold="up">↑</button>
            <button type="button" class="pad-btn" data-hold="right">→</button>
            <button type="button" class="pad-btn" id="btnReboard">${wasteIconSvg('truck', 12)}乗車</button>
            <button type="button" class="pad-btn" data-hold="down">↓</button>
            <button type="button" class="pad-btn" id="btnWalkAdachi">主任前へ</button>
          </div>
          <div class="sub-box" style="align-content:center">
            <div style="font-size:0.63rem;color:#cbd5e1;line-height:1.3">青い目印のアダチ主任へ歩いて合流し、「どのタンクすいますか？」と確認。</div>
          </div>
        </div>
      `;
      footer.innerHTML = `
        <button type="button" class="primary-btn cyan" id="btnTalkAdachi">
          ${wasteIconSvg('clipboard', 15)}<span>アダチ主任に聞く「どのタンクすいますか？」</span>
        </button>
      `;
      bindHoldButtons(controls);
      $('btnReboard').addEventListener('click', () => {
        audio.unlock();
        clearHeldInputs();
        if (toggleBoardTruck(session).ok) {
          session.phaseIndex = 1;
          audio.doorClunk();
          renderPhaseUi(true);
        }
      });
      $('btnWalkAdachi').addEventListener('click', () => {
        audio.unlock();
        session.player.x = ADACHI_POS.x + 1.3;
        session.player.z = ADACHI_POS.z + 1.2;
        session.player.heading = Math.atan2(ADACHI_POS.z - session.player.z, ADACHI_POS.x - session.player.x);
        audio.click();
      });
      $('btnTalkAdachi').addEventListener('click', () => {
        audio.unlock();
        clearHeldInputs();
        session.player.x = ADACHI_POS.x + 1.4;
        session.player.z = ADACHI_POS.z + 1.1;
        talkToAdachi(session);
        audio.ok();
        setDialogue('witness_ask_tank');
        renderPhaseUi(true);
      });
    } else {
      controls.innerHTML = `
        <div class="grid-3">
          ${WITNESS_CHECKS.map(chk => {
            const ok = w.checks[chk.id];
            return `
              <button type="button" class="action-btn ${ok ? 'done' : ''}" data-wit-check="${chk.id}" title="${chk.detail}">
                ${wasteIconSvg(ok ? 'check' : chk.id === 'cones' ? 'cone' : 'clipboard', 13)}
                <span>${chk.shortName}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
      footer.innerHTML = `
        <button type="button" class="primary-btn ${w.completed ? '' : 'cyan'}" id="btnAdachiAnswer">
          <span>${w.completed ? '立会確認完了 — ホース接続へ進む' : 'アダチ主任の指示・立会3項目を確認してください'}</span>
        </button>
      `;
      controls.querySelectorAll('[data-wit-check]').forEach(btn => {
        btn.addEventListener('click', () => {
          audio.unlock();
          const res = confirmWitnessCheck(session, btn.dataset.witCheck);
          audio.ok();
          if (res.allDone) {
            setDialogue('witness_done');
          } else {
            setDialogue('witness_adachi_reply');
          }
          renderPhaseUi(true);
        });
      });
      $('btnAdachiAnswer').addEventListener('click', () => {
        audio.unlock();
        if (session.witness.completed) {
          session.phaseIndex = 3;
          setDialogue('connect_start');
          renderPhaseUi(true);
        } else {
          setDialogue('witness_adachi_reply');
        }
      });
    }
    return;
  }

  if (session.phaseIndex === 3) {
    // Phase 4：吸着マット → 120mm/100kg黒ホース運搬 → 混触厳禁タンク接続 → カムロック左右締込
    const h = session.hose;
    kpi.textContent = h.fullyConnected
      ? 'カムロック OK'
      : h.connectedTankId
        ? 'レバー締込'
        : h.carrying
          ? '100kgホース運搬中'
          : '準備中';
    kpi.className = `kpi-chip ${h.fullyConnected ? 'ok' : 'warn'}`;

    if (h.connectedTankId) {
      controls.innerHTML = `
        <div class="grid-2">
          <button type="button" class="action-btn ${h.camlockLeft ? 'done' : 'active'}" id="btnCamLeft">
            ${wasteIconSvg(h.camlockLeft ? 'check' : 'camlock', 14)}
            <span>カムロック左レバー${h.camlockLeft ? ' 固定済' : ' 締込'}</span>
          </button>
          <button type="button" class="action-btn ${h.camlockRight ? 'done' : 'active'}" id="btnCamRight">
            ${wasteIconSvg(h.camlockRight ? 'check' : 'camlock', 14)}
            <span>カムロック右レバー${h.camlockRight ? ' 固定済' : ' 締込'}</span>
          </button>
        </div>
      `;
      footer.innerHTML = `
        <button type="button" class="primary-btn ${h.fullyConnected ? '' : 'warn'}" id="btnGoSuction" ${h.fullyConnected ? '' : 'disabled'}>
          <span>${h.fullyConnected ? 'カムロック完了 — 廃液吸引フェーズへ' : '左右両方のカムロックレバーを締めてください'}</span>
        </button>
      `;
      $('btnCamLeft').addEventListener('click', () => {
        audio.unlock();
        const r = lockCamlockLever(session, 'left');
        audio.camlockLock();
        if (r.bothLocked) setDialogue('connect_locked');
        renderPhaseUi(true);
      });
      $('btnCamRight').addEventListener('click', () => {
        audio.unlock();
        const r = lockCamlockLever(session, 'right');
        audio.camlockLock();
        if (r.bothLocked) setDialogue('connect_locked');
        renderPhaseUi(true);
      });
      $('btnGoSuction').addEventListener('click', () => {
        audio.unlock();
        session.phaseIndex = 4;
        setDialogue('suction_start');
        renderPhaseUi(true);
      });
    } else {
      controls.innerHTML = `
        <div class="grid-2">
          <button type="button" class="action-btn ${h.matPlaced ? 'done' : ''}" id="btnPlaceMat">
            ${wasteIconSvg(h.matPlaced ? 'check' : 'mat', 14)}
            <span>①吸着マット${h.matPlaced ? ' 敷設済' : ' を敷く'}</span>
          </button>
          <button type="button" class="action-btn ${h.carrying ? 'done' : ''}" id="btnPickHose">
            ${wasteIconSvg(h.carrying ? 'check' : 'hose', 14)}
            <span>②100kg黒ホース${h.carrying ? ' 運搬中' : ' を持つ'}</span>
          </button>
        </div>
        <div class="grid-3" aria-label="廃液タンク接続先選択（混触厳禁）">
          ${WASTE_TANKS.map(tk => `
            <button type="button" class="action-btn" data-connect-tank="${tk.id}" style="border-color:${tk.badgeColor}">
              <span>${tk.shortName}</span>
            </button>
          `).join('')}
        </div>
      `;
      footer.innerHTML = `
        <div class="drive-pad" style="grid-template-columns:repeat(4,minmax(0,1fr))" aria-label="徒歩移動微調整">
          <button type="button" class="pad-btn" data-hold="left">← 左</button>
          <button type="button" class="pad-btn" data-hold="up">↑ 前</button>
          <button type="button" class="pad-btn" data-hold="down">↓ 後</button>
          <button type="button" class="pad-btn" data-hold="right">→ 右</button>
        </div>
      `;
      bindHoldButtons(footer);
      $('btnPlaceMat').addEventListener('click', () => {
        audio.unlock();
        placeAbsorbentMat(session);
        audio.ok();
        setDialogue('connect_mat_placed');
        renderPhaseUi(true);
      });
      $('btnPickHose').addEventListener('click', () => {
        audio.unlock();
        pickupHeavyHose(session);
        audio.doorClunk();
        setDialogue('connect_hose_picked');
        renderPhaseUi(true);
      });
      controls.querySelectorAll('[data-connect-tank]').forEach(btn => {
        btn.addEventListener('click', () => {
          audio.unlock();
          const res = attemptTankConnect(session, btn.dataset.connectTank);
          if (!res.ok) {
            audio.hazardAlarm();
            if (res.reason === 'mixing_hazard') {
              feedback = { age: 0, label: `混触危険！${res.tank.shortName} は混ぜるな危険！` };
              setDialogue('connect_wrong_tank');
            } else if (res.reason === 'need_mat') {
              feedback = { age: 0, label: '吸着マットを敷いてから接続してください！' };
              setDialogue('connect_start', 'おっと、先に①吸着マットを接続口の下へ敷いとくけんね！');
            } else if (res.reason === 'need_hose') {
              setDialogue('connect_start', 'まずは②100kgの黒ホースをバキューム車から持って運ぶけんね！');
            }
            return;
          }
          feedback = null;
          audio.camlockLock();
          setDialogue('connect_coupled');
          renderPhaseUi(true);
        });
      });
    }
    return;
  }

  if (session.phaseIndex === 4) {
    // Phase 5：メッキ廃液吸引（スラッジ詰まり解消＆泡立ちオーバーフロー制御）
    const s = session.suction;
    kpi.textContent = `${Math.round(s.collectedL)} / ${s.targetVolumeL} L`;
    kpi.className = `kpi-chip ${s.clogged || s.foamLevel >= 78 ? 'ng' : s.pumpRunning ? 'ok' : 'warn'}`;

    controls.innerHTML = `
      <div class="sub-box">
        <div class="slider-line">
          <span>吸引バルブ</span>
          <input id="suctionValveSlider" type="range" min="0" max="100" step="1" value="${s.valvePct}" aria-label="吸引バルブ開度">
          <span id="suctionValveVal" style="text-align:right;font-family:var(--mono);color:${s.valvePct > SUCTION_CONFIG.foamSafeValveMax ? 'var(--amber)' : 'var(--green)'}">${s.valvePct}%</span>
        </div>
        <div class="grid-2">
          <button type="button" class="action-btn ${s.clogged ? 'danger' : ''}" id="btnShakeNozzle" ${s.clogged ? '' : 'disabled'}>
            ${wasteIconSvg('hose', 13)}<span>ノズル揺すり（詰まり解消）</span>
          </button>
          <button type="button" class="action-btn ${s.clogged ? 'danger' : ''}" id="btnReverseBlow" ${s.clogged ? '' : 'disabled'}>
            ${wasteIconSvg('valve', 13)}<span>逆圧ブロー（強解消）</span>
          </button>
        </div>
      </div>
    `;
    footer.innerHTML = `
      <button type="button" class="primary-btn ${s.pumpRunning ? 'warn' : ''}" id="btnTogglePump">
        ${wasteIconSvg('valve', 15)}<span>${s.pumpRunning ? '真空ポンプ稼働中（タップで一時停止）' : '真空ポンプ起動 — メッキ廃液 吸引開始'}</span>
      </button>
    `;

    const slider = $('suctionValveSlider');
    slider.addEventListener('input', () => {
      audio.unlock();
      setSuctionValve(session, Number(slider.value));
      const valEl = $('suctionValveVal');
      if (valEl) {
        valEl.textContent = `${session.suction.valvePct}%`;
        valEl.style.color = session.suction.valvePct > SUCTION_CONFIG.foamSafeValveMax ? 'var(--amber)' : 'var(--green)';
      }
    });

    $('btnTogglePump').addEventListener('click', () => {
      audio.unlock();
      setSuctionPump(session, !session.suction.pumpRunning);
      audio.click();
      if (session.suction.pumpRunning) setDialogue('suction_start');
      renderPhaseUi(true);
    });

    const doClear = method => {
      audio.unlock();
      const res = clearSludgeClog(session, method);
      audio.clogRattle();
      if (res.cleared) {
        audio.ok();
        setDialogue('suction_clog_cleared');
        renderPhaseUi(true);
      }
    };
    $('btnShakeNozzle').addEventListener('click', () => doClear('shake'));
    $('btnReverseBlow').addEventListener('click', () => doClear('reverse_blow'));
    return;
  }

  // Phase 6：プロの腕の見せどころ「ホースの片付け」＆処理場帰還
  const cl = session.cleanup;
  const doneCnt = [cl.airPurged, cl.camlockCapped, cl.hoseStowed].filter(Boolean).length;
  kpi.textContent = `片付け ${doneCnt}/3`;
  kpi.className = `kpi-chip ${cl.hoseStowed ? 'ok' : 'warn'}`;

  controls.innerHTML = `
    <div class="grid-3">
      <button type="button" class="action-btn ${cl.airPurged ? 'done' : 'active'}" id="btnAirPurge">
        ${wasteIconSvg(cl.airPurged ? 'check' : 'hose', 13)}<span>①残液エア抜き</span>
      </button>
      <button type="button" class="action-btn ${cl.camlockCapped ? 'done' : cl.airPurged ? 'active' : ''}" id="btnUnlockCap" ${cl.airPurged ? '' : 'disabled'}>
        ${wasteIconSvg(cl.camlockCapped ? 'check' : 'camlock', 13)}<span>②解除＆盲キャップ</span>
      </button>
      <button type="button" class="action-btn ${cl.hoseStowed ? 'done' : cl.camlockCapped ? 'active' : ''}" id="btnStowHose" ${cl.camlockCapped ? '' : 'disabled'}>
        ${wasteIconSvg(cl.hoseStowed ? 'check' : 'truck', 13)}<span>③100kg車載収納</span>
      </button>
    </div>
  `;
  footer.innerHTML = `
    <button type="button" class="primary-btn ${cl.hoseStowed ? '' : 'warn'}" id="btnReturnPlant" ${cl.hoseStowed ? '' : 'disabled'}>
      ${wasteIconSvg('award', 15)}<span>${cl.hoseStowed ? '処理場へ帰還・電子マニフェスト完了報告' : '①→②→③の順でホースを綺麗に片付けてください'}</span>
    </button>
  `;

  $('btnAirPurge').addEventListener('click', () => {
    audio.unlock();
    if (runAirPurgeDrain(session).ok) {
      audio.drainWhoosh();
      setDialogue('cleanup_purged');
      renderPhaseUi(true);
    }
  });
  $('btnUnlockCap').addEventListener('click', () => {
    audio.unlock();
    if (unlockCamlockAndCap(session).ok) {
      audio.camlockLock();
      setDialogue('cleanup_capped');
      renderPhaseUi(true);
    }
  });
  $('btnStowHose').addEventListener('click', () => {
    audio.unlock();
    if (stowHeavyHose(session).ok) {
      audio.ok();
      setDialogue('cleanup_stowed');
      renderPhaseUi(true);
    }
  });
  $('btnReturnPlant').addEventListener('click', () => {
    audio.unlock();
    const fin = finishAndReturnToPlant(session);
    if (fin.ok) showResultScreen(fin.result);
  });
}

function showResultScreen(result) {
  $('screenWasteWork').hidden = true;
  $('screenWasteResult').hidden = false;
  $('wasteApp').dataset.screen = 'result';
  renderPhaseRail();

  if (result.score > store.bestScore) {
    store.bestScore = result.score;
    store.bestRank = result.rank;
    saveWasteStore(store);
  }

  if (result.rank === 'S') {
    audio.passFanfare();
    setDialogue('result_perfect');
  } else if (result.passed) {
    audio.passFanfare();
    setDialogue('result_ok');
  } else {
    audio.failBuzzer();
    setDialogue('result_ng');
  }

  const card = $('wasteResultCard');
  card.innerHTML = `
    <div class="verdict-box ${result.passed ? '' : 'fail'}">
      <div style="font-family:var(--mono);font-size:0.62rem;color:var(--cyan)">${WASTE_COMPANY.name} / ${result.plantName}</div>
      <h2>${result.passed ? `回収・荷下ろし完了 — RANK ${result.rank}` : '安全基準未達 — 再教育が必要'}</h2>
      <p>電子マニフェスト ${result.manifestCode} 登録完了・計量 ${result.collectedL.toLocaleString()}L</p>
    </div>
    <div class="stat-grid">
      <div class="stat-tile"><small>安全回収スコア</small><strong style="color:${result.passed ? 'var(--green)' : 'var(--red)'}">${result.score} / 100点</strong></div>
      <div class="stat-tile"><small>回収量（T-01 酸性廃液）</small><strong>${result.collectedL.toLocaleString()} L</strong></div>
      <div class="stat-tile"><small>混触ミス / オーバーフロー</small><strong style="color:${result.incidents.mixMistakes + result.incidents.overflowCount === 0 ? 'var(--green)' : 'var(--red)'}">${result.incidents.mixMistakes}回 / ${result.incidents.overflowCount}回</strong></div>
      <div class="stat-tile"><small>スラッジ詰まり解消 / バック駐車</small><strong>${result.clogCount}回 / ${result.backedInBonus ? '達成' : '標準'}</strong></div>
    </div>
    <ul class="report-list">
      <li><span>電子マニフェスト登録・最終処分場計量</span><strong style="color:var(--green)">完了</strong></li>
      <li><span>120mm / 100kg 黒ホース水切り＆車載収納</span><strong style="color:var(--green)">漏洩ゼロ</strong></li>
      <li><span>吸着マット＆耐薬品保護具（皮膚付着防止）</span><strong style="color:${result.incidents.noMatAttempts === 0 ? 'var(--green)' : 'var(--amber)'}">${result.incidents.noMatAttempts === 0 ? '完全遵守' : `注意 ${result.incidents.noMatAttempts}回`}</strong></li>
    </ul>
    <div class="grid-2">
      <button type="button" class="primary-btn" id="btnWasteRetry">もう一度回収する</button>
      <a class="portal-link" href="./index.html" style="justify-content:center;min-height:39px;font-size:0.76rem">ポータルへ戻る</a>
    </div>
  `;

  $('btnWasteRetry').addEventListener('click', () => {
    session = createWasteSession(Date.now() >>> 0);
    parkedNotified = false;
    feedback = null;
    renderedPhaseKey = '';
    $('screenWasteResult').hidden = true;
    $('screenWasteWork').hidden = false;
    $('wasteApp').dataset.screen = 'work';
    setDialogue('garage_start');
    renderPhaseUi(true);
  });
}

function mainLoop(now) {
  const dtSec = lastFrameMs ? Math.min(0.06, Math.max(0.004, (now - lastFrameMs) / 1000)) : 0.016;
  lastFrameMs = now;

  if (feedback && feedback.age < 1) {
    feedback.age = Math.min(1, feedback.age + dtSec * 0.9);
  }

  if (!$('screenWasteWork').hidden) {
    if (session.phaseIndex === 1 && session.controlMode === 'truck') {
      const throttle = (held.up ? 1 : 0) - (held.down ? 1 : 0);
      const steer = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const res = stepTruckDriving(session, { throttle, steer, brake: held.brake }, dtSec);
      if (session.truck.reversing && now - lastRevBeepMs > 550) {
        lastRevBeepMs = now;
        audio.reverseBeep();
      }
      const exitBtn = $('btnExitTruck');
      const exitLabel = $('exitTruckLabel');
      const kpi = $('phaseKpi');
      if (exitBtn && exitLabel && kpi) {
        exitBtn.disabled = !res.parked;
        exitBtn.className = `primary-btn ${res.parked ? '' : 'cyan'}`;
        exitLabel.textContent = res.parked ? '降車してアダチ主任のもとへ' : '指定駐車枠の中へ停車してください';
        kpi.textContent = res.parked ? '指定枠 OK' : '構内走行中';
        kpi.className = `kpi-chip ${res.parked ? 'ok' : 'warn'}`;
      }
      if (res.parked && !parkedNotified) {
        parkedNotified = true;
        audio.ok();
        setDialogue('drive_parked');
      }
    } else if ((session.phaseIndex === 2 || session.phaseIndex === 3) && session.controlMode === 'foot') {
      const ix = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const iz = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      stepPlayerWalk(session, { x: ix, z: iz }, dtSec);
      // 徒歩でアダチ主任へ近づいたら即会話可能フィードバック
      const near = getNearbyInteractable(session);
      if (session.phaseIndex === 2 && !session.witness.talkedToAdachi && near?.id === 'adachi') {
        const kpi = $('phaseKpi');
        if (kpi) {
          kpi.textContent = '主任と会話OK';
          kpi.className = 'kpi-chip ok';
        }
      }
    } else if (session.phaseIndex === 4 && session.suction.pumpRunning) {
      const step = stepSuction(session, dtSec);
      const kpi = $('phaseKpi');
      if (kpi) {
        kpi.textContent = `${Math.round(session.suction.collectedL)} / ${session.suction.targetVolumeL} L`;
        kpi.className = `kpi-chip ${session.suction.clogged || session.suction.foamLevel >= 78 ? 'ng' : 'ok'}`;
      }
      if (step.event === 'clog_started') {
        audio.clogRattle();
        setDialogue('suction_clog');
        renderPhaseUi(true);
      } else if (step.event === 'foam_surge') {
        audio.foamWarn();
        setDialogue('suction_foam_warn');
      } else if (step.event === 'overflow') {
        audio.hazardAlarm();
        feedback = { age: 0, label: 'オーバーフロー警告！バルブを絞れ！' };
        setDialogue('suction_overflow');
        const slider = $('suctionValveSlider');
        const valEl = $('suctionValveVal');
        if (slider) slider.value = String(session.suction.valvePct);
        if (valEl) valEl.textContent = `${session.suction.valvePct}%`;
      } else if (step.event === 'suction_complete') {
        audio.ok();
        setDialogue('suction_done');
        renderPhaseUi(true);
      }
    }

    const canvas = $('wasteCanvas');
    if (world3d && world3d.available) {
      world3d.render(session, feedback, now);
      drawWasteHud(canvas, session, feedback, now);
    } else {
      drawWaste2DFallback(canvas, session, feedback, now);
    }
  }

  rafId = requestAnimationFrame(mainLoop);
}

function bindKeyboard() {
  const mapKey = (key, isDown) => {
    const k = key.toLowerCase();
    if (k === 'w' || key === 'arrowup') held.up = isDown;
    else if (k === 's' || key === 'arrowdown') held.down = isDown;
    else if (k === 'a' || key === 'arrowleft') held.left = isDown;
    else if (k === 'd' || key === 'arrowright') held.right = isDown;
    else if (k === ' ') held.brake = isDown;
  };
  window.addEventListener('keydown', ev => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.key)) ev.preventDefault();
    mapKey(ev.key, true);
  });
  window.addEventListener('keyup', ev => mapKey(ev.key, false));
  window.addEventListener('blur', clearHeldInputs);
}

function initWasteGame() {
  const force2D = new URLSearchParams(window.location.search).get('mode') === '2d';
  if (!force2D) {
    try {
      world3d = createWasteWorld3D();
    } catch {
      world3d = null;
    }
  }
  const frame = $('wasteCanvasFrame');
  if (world3d && world3d.available && frame) {
    world3d.mountInto(frame);
    $('wasteApp').dataset.renderMode = '3d';
  } else {
    $('wasteApp').dataset.renderMode = '2d';
  }

  $('wasteBrandCompany').textContent = WASTE_COMPANY.shortName;
  $('wasteVersionPill').textContent = WASTE_APP_VERSION;
  updateMuteUi();

  $('btnWasteMute').addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    store.mute = audio.isMuted();
    saveWasteStore(store);
    updateMuteUi();
    if (!audio.isMuted()) audio.unlock();
  });

  bindKeyboard();
  setDialogue('garage_start');
  renderPhaseUi(true);
  rafId = requestAnimationFrame(mainLoop);
}

initWasteGame();
