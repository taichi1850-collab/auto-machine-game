// ゲーム③「作業ゲーム」メインコントローラ（v0.8.0）
// 松江風・昼間箱庭タウン / 棺桶型謎荷物「？？？」 / 信号＆一般車 / 距離ソナー / クラクション / 高コントラストUI
import {
  PACKER_APP_VERSION,
  PACKER_DEFAULT_MUTED,
  PACKER_PHASES,
  PACKER_STORAGE_KEY,
  WEIGHT_RULES
} from './packer-config.js';
import {
  PACKER_CHARACTER,
  PACKER_DIALOGUES,
  PACKER_LOCATIONS
} from './packer-data.js';
import {
  createPackerSession,
  departApartmentToPlant,
  dropCarriedItem,
  evaluatePitAlignment,
  executePitDump,
  getBayDialogueTransition,
  getCarriedItem,
  getFootProximity,
  getWeightFeelHint,
  loadCarriedItemIntoPacker,
  pickupNearestItem,
  setWeightGuess,
  stepPackerDriving,
  stepPackerWalk,
  submitWeightEstimate,
  togglePackerBoard,
  triggerTruckHorn
} from './packer-engine.js';
import {
  drawPacker2DFallback,
  drawPackerHud,
  packerIconSvg,
  renderCaseworkerSvg
} from './packer-renderer.js';
import { createPackerWorld3D } from './packer-3d.js';
import { createPackerAudio } from './packer-audio.js';

const $ = id => document.getElementById(id);

function loadPackerStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(PACKER_STORAGE_KEY) || '{}');
    return {
      mute: raw.mute === undefined ? PACKER_DEFAULT_MUTED : Boolean(raw.mute),
      bestRank: raw.bestRank || null,
      clears: Number(raw.clears) || 0,
      mysteryClears: Number(raw.mysteryClears) || 0
    };
  } catch {
    return { mute: PACKER_DEFAULT_MUTED, bestRank: null, clears: 0, mysteryClears: 0 };
  }
}

function savePackerStore(data) {
  try {
    localStorage.setItem(PACKER_STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

const store = loadPackerStore();
const audio = createPackerAudio(store.mute);
let world3d = null;
let session = createPackerSession(Date.now() >>> 0);
let rafId = 0;
let lastFrameMs = 0;
let lastRevBeepMs = 0;
let lastSonarMs = 0;
let feedback = null;
let wasInAptBay = false;
let wasPitReady = false;
let wasOnScale = false;
let cameraMode = 'chase';
let renderedUiKey = '';
let gameOverDelaySec = 0;
let resultShown = false;

const activePointers = new Map();
const activeKeys = new Set();

function isControlHeld(key) {
  if (activeKeys.has(key)) return true;
  for (const entry of activePointers.values()) {
    if (entry.key === key) return true;
  }
  return false;
}

function clearHeldInputs() {
  for (const entry of activePointers.values()) {
    entry.btn?.classList.remove('pressed');
  }
  activePointers.clear();
  activeKeys.clear();
}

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
    const interactive = t && typeof t.closest === 'function' && t.closest('button, a, input');
    if (now - lastTouchEnd <= 300 && !interactive) {
      ev.preventDefault();
    }
    lastTouchEnd = now;
  }, { passive: false });
}

function showFeedback(label, tone = 'info') {
  feedback = { age: 0, label, tone };
}

function setDialogue(keyOrObj) {
  const entry = typeof keyOrObj === 'string' ? PACKER_DIALOGUES[keyOrObj] : keyOrObj;
  if (!entry) return;
  const mood = entry.mood || 'neutral';
  $('packerDialogueBar').dataset.mood = mood;
  $('packerPortrait').innerHTML = renderCaseworkerSvg(mood);
  $('packerCharName').textContent = PACKER_CHARACTER.name;
  $('packerCharRole').textContent = PACKER_CHARACTER.role;
  $('packerSpeech').textContent = entry.text;
}

function updateMuteUi() {
  const muted = audio.isMuted();
  const btn = $('btnPackerMute');
  btn.setAttribute('aria-pressed', String(muted));
  btn.dataset.muted = String(muted);
  btn.innerHTML = `${packerIconSvg(muted ? 'soundOff' : 'soundOn', 13)}<span>${muted ? '消音中' : '音ON'}</span>`;
}

function renderPhaseRail() {
  const rail = $('packerPhaseRail');
  rail.innerHTML = PACKER_PHASES.map((ph, idx) => {
    const active = idx === session.phaseIndex && !session.result && !session.gameOver;
    const done = idx < session.phaseIndex || Boolean(session.result);
    return `<div class="phase-pill ${active ? 'active' : ''} ${done ? 'done' : ''}">${idx + 1}.${ph.short}</div>`;
  }).join('');
}

function bindMultiTouchHoldButtons(container) {
  container.querySelectorAll('[data-hold]').forEach(btn => {
    const key = btn.dataset.hold;
    const onDown = ev => {
      ev.preventDefault();
      audio.unlock();
      try { btn.setPointerCapture(ev.pointerId); } catch {}
      activePointers.set(ev.pointerId, { key, btn });
      btn.classList.add('pressed');
    };
    const onUp = ev => {
      const cur = activePointers.get(ev.pointerId);
      if (cur) {
        activePointers.delete(ev.pointerId);
        if (!isControlHeld(cur.key)) cur.btn?.classList.remove('pressed');
      }
    };
    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('pointerdown', onDown);
    btn.addEventListener('pointerup', onUp);
    btn.addEventListener('pointercancel', onUp);
    btn.addEventListener('lostpointercapture', onUp);
  });
}

function wireCameraToggle(btn) {
  if (!btn) return;
  btn.addEventListener('click', () => {
    audio.unlock();
    cameraMode = cameraMode === 'chase' ? 'overhead' : 'chase';
    audio.click();
    btn.textContent = cameraMode === 'overhead' ? '視点:上空' : '視点:追従';
  });
}

function wireHornButton(btn) {
  if (!btn) return;
  btn.addEventListener('click', () => {
    audio.unlock();
    const res = triggerTruckHorn(session);
    if (res.ok) {
      audio.horn();
      showFeedback(res.yielded > 0 ? 'クラクション！前方の一般車が減速した' : 'ファーン！（警笛）', 'info');
    }
  });
}

function renderSplitDrivePadHtml() {
  const camLabel = cameraMode === 'overhead' ? '視点:上空' : '視点:追従';
  return `
    <div class="split-drive-pad">
      <div class="steer-pair">
        <button type="button" class="hold-btn steer-btn" data-hold="left">← 左</button>
        <button type="button" class="hold-btn steer-btn" data-hold="right">右 →</button>
      </div>
      <div class="center-stack">
        <div class="center-top-row">
          <button type="button" class="cam-btn" id="btnPackerCam">${camLabel}</button>
          <button type="button" class="horn-btn" id="btnPackerHorn" aria-label="警笛">${packerIconSvg('horn', 12)}<span>警笛</span></button>
        </div>
        <button type="button" class="hold-btn" data-hold="brake">停止</button>
      </div>
      <div class="pedal-stack">
        <button type="button" class="hold-btn fwd" data-hold="up">前進 D</button>
        <button type="button" class="hold-btn rev" data-hold="down">バック R</button>
      </div>
    </div>
  `;
}

function currentUiKey() {
  return [
    session.phaseIndex,
    session.controlMode,
    Boolean(session.cargo.carryingItemId),
    session.cargo.dumped,
    session.truck.onScale && session.phaseIndex === 4,
    Boolean(session.gameOver),
    Boolean(session.result)
  ].join('|');
}

function syncLiveUi() {
  const kpi = $('packerPhaseKpi');
  if (session.phaseIndex === 0) {
    const exitBtn = $('btnExitPacker');
    const exitLbl = $('exitPackerLabel');
    if (exitBtn && exitLbl) {
      exitBtn.disabled = !session.truck.inAptBay;
      exitBtn.className = `primary-btn ${session.truck.inAptBay ? '' : 'cyan'}`;
      exitLbl.textContent = session.truck.inAptBay
        ? '降車して不在アパートの片付けへ'
        : '北側住宅街・不在アパート前の黄色枠へ停車';
    }
    if (kpi) {
      kpi.textContent = session.truck.inAptBay ? 'アパート枠 OK' : '市街地走行中';
      kpi.className = `kpi-chip ${session.truck.inAptBay ? 'ok' : ''}`;
    }
  } else if (session.phaseIndex === 1 && session.controlMode === 'foot') {
    const prox = getFootProximity(session);
    const carried = getCarriedItem(session);
    const feel = getWeightFeelHint(session.cargo.loadedWeightKg);

    const pickBtn = $('btnPickOrLoad');
    const pickLbl = $('pickOrLoadLabel');
    if (pickBtn && pickLbl) {
      if (carried) {
        pickBtn.disabled = !prox.nearTruckRear;
        pickBtn.className = `action-btn ${prox.nearTruckRear ? 'green' : carried.isMystery ? 'mystery' : 'amber'}`;
        pickLbl.textContent = prox.nearTruckRear
          ? `パッカー後部へ投入（${carried.shortName}）`
          : `後部へ運ぶ（あと ${prox.truckRearDist.toFixed(1)}m）`;
      } else if (prox.nearestItem) {
        pickBtn.disabled = !prox.canPickupItem;
        const btnTone = prox.canPickupItem ? (prox.nearestItem.isMystery ? 'mystery' : 'amber') : 'cyan';
        pickBtn.className = `action-btn ${btnTone}`;
        pickLbl.textContent = prox.canPickupItem
          ? `持ち上げる: ${prox.nearestItem.shortName}(${prox.nearestItem.rangeLabel})`
          : `室内家財へ近づく（あと ${prox.nearestItemDist.toFixed(1)}m）`;
      } else {
        pickBtn.disabled = true;
        pickLbl.textContent = '室内の家財は全て積込済み';
      }
    }

    const dropBtn = $('btnDropItem');
    if (dropBtn) dropBtn.disabled = !carried;

    const depBtn = $('btnDepartPlant');
    const depLbl = $('departPlantLabel');
    const nearTruck = prox.nearTruckDoor || prox.nearTruckRear;
    if (depBtn && depLbl) {
      depBtn.disabled = Boolean(carried) || !nearTruck;
      depBtn.className = `primary-btn ${feel.level === 'critical' ? 'amber' : nearTruck && !carried ? '' : 'cyan'}`;
      depLbl.textContent = carried
        ? '先に運搬中の荷物をパッカーへ投入してください'
        : nearTruck
          ? `乗車してエコクリーン松江へ出発（積込 ${session.cargo.loadedCount}個）`
          : '出発するにはパッカー車のそばへ戻る';
    }

    if (kpi) {
      kpi.textContent = `積込 ${session.cargo.loadedCount}個 / ${feel.level === 'critical' ? 'サス限界!' : feel.level === 'heavy' ? 'かなり重い' : feel.level === 'quota_ok' ? 'ズッシリ' : '積込中'}`;
      kpi.className = `kpi-chip ${feel.level === 'critical' ? 'ng' : feel.level === 'quota_ok' || feel.level === 'heavy' ? 'ok' : ''}`;
    }
  } else if (session.phaseIndex === 2) {
    const dist = Math.hypot(session.truck.x - 33.0, session.truck.z - 21.0);
    if (kpi) {
      kpi.textContent = `工場まで ${dist.toFixed(0)}m`;
      kpi.className = 'kpi-chip';
    }
  } else if (session.phaseIndex === 3) {
    const pit = evaluatePitAlignment(session);
    const dumpBtn = $('btnPitDump');
    const dumpLbl = $('pitDumpLabel');
    if (dumpBtn && dumpLbl) {
      if (pit.readyToDump) {
        dumpBtn.className = 'primary-btn';
        dumpLbl.textContent = '荷台を上げてピットへ投入（安全OK）';
      } else if (pit.unsafeIfDumped) {
        dumpBtn.className = 'primary-btn danger';
        dumpLbl.textContent = '荷台を上げて投入（警告：斜め姿勢・転落危険！）';
      } else {
        dumpBtn.className = 'primary-btn amber';
        dumpLbl.textContent = '荷台を上げて投入（北ピットへバックで寄せる）';
      }
    }
    if (kpi) {
      kpi.textContent = pit.readyToDump ? 'ソナー:ベストOK' : pit.unsafeIfDumped ? '危険:角度ズレ' : `縁まで ${pit.distToBrink.toFixed(1)}m`;
      kpi.className = `kpi-chip ${pit.readyToDump ? 'ok' : pit.sonarZone === 'danger' ? 'ng' : ''}`;
    }
  } else if (session.phaseIndex === 4) {
    if (kpi) {
      kpi.textContent = session.truck.onScale ? '計量台 停車OK' : '南の計量台へ移動';
      kpi.className = `kpi-chip ${session.truck.onScale ? 'ok' : ''}`;
    }
  }
}

function renderPhaseUi(force = false) {
  const key = currentUiKey();
  if (!force && key === renderedUiKey) {
    syncLiveUi();
    return;
  }
  renderedUiKey = key;
  clearHeldInputs();
  renderPhaseRail();

  const phase = PACKER_PHASES[session.phaseIndex] || PACKER_PHASES[0];
  $('packerPhaseTitle').textContent = `工程${session.phaseIndex + 1}：${phase.title}`;

  const controls = $('packerControls');
  const footer = $('packerFooterCta');

  if (session.phaseIndex === 0) {
    controls.innerHTML = renderSplitDrivePadHtml();
    footer.innerHTML = `
      <button type="button" class="primary-btn cyan" id="btnExitPacker" disabled>
        ${packerIconSvg('walk', 15)}<span id="exitPackerLabel">北側住宅街・不在アパート前の黄色枠へ停車</span>
      </button>
    `;
    bindMultiTouchHoldButtons(controls);
    wireCameraToggle($('btnPackerCam'));
    wireHornButton($('btnPackerHorn'));
    $('btnExitPacker').addEventListener('click', () => {
      audio.unlock();
      const res = togglePackerBoard(session);
      if (!res.ok) {
        audio.warn();
        showFeedback('黄色いアパート駐車枠内で停車してください', 'danger');
        return;
      }
      audio.ok();
      setDialogue('phase2_enter_room');
      renderPhaseUi(true);
    });
  } else if (session.phaseIndex === 1) {
    const camLabel = cameraMode === 'overhead' ? '視点:上空' : '視点:追従';
    controls.innerHTML = `
      <div class="foot-actions-row">
        <button type="button" class="action-btn amber" id="btnPickOrLoad" disabled>
          ${packerIconSvg('box', 14)}<span id="pickOrLoadLabel">室内家財へ近づく</span>
        </button>
        <button type="button" class="action-btn cyan" id="btnDropItem" disabled>その場へ置く</button>
      </div>
      <div class="foot-pad">
        <button type="button" class="hold-btn" data-hold="left">← 左</button>
        <button type="button" class="hold-btn" data-hold="up">↑ 北</button>
        <button type="button" class="hold-btn" data-hold="down">↓ 南</button>
        <button type="button" class="hold-btn" data-hold="right">右 →</button>
      </div>
    `;
    footer.innerHTML = `
      <div style="display:grid;grid-template-columns:0.34fr 1fr;gap:5px">
        <button type="button" class="cam-btn" id="btnPackerCam" style="min-height:38px">${camLabel}</button>
        <button type="button" class="primary-btn cyan" id="btnDepartPlant" disabled>
          ${packerIconSvg('truck', 15)}<span id="departPlantLabel">出発するにはパッカー車のそばへ戻る</span>
        </button>
      </div>
    `;
    bindMultiTouchHoldButtons(controls);
    wireCameraToggle($('btnPackerCam'));

    $('btnPickOrLoad').addEventListener('click', () => {
      audio.unlock();
      if (session.cargo.carryingItemId) {
        const res = loadCarriedItemIntoPacker(session);
        if (res.event === 'overload') {
          audio.overloadBreak();
          setDialogue('gameover_overload');
          showFeedback('過積載（150kg超過）！車両不動！', 'danger');
          gameOverDelaySec = 1.05;
          renderPhaseUi(true);
          return;
        }
        if (!res.ok) {
          audio.warn();
          showFeedback('パッカー車後部の投入口へ近づいてください', 'danger');
          return;
        }
        audio.compactAndCreak(res.sagRatio, res.isMystery);
        if (res.isMystery) {
          setDialogue('phase2_loaded_mystery');
          showFeedback('？？？をパッカー圧縮！サスが一気に沈んだ！', 'danger');
        } else if (res.feel.level === 'critical' || res.feel.level === 'heavy') {
          setDialogue('phase2_loaded_heavy');
          showFeedback(`パッカー圧縮完了（${res.feel.label}）`, 'info');
        } else if (res.feel.level === 'quota_ok') {
          setDialogue('phase2_loaded_mid');
          showFeedback(`パッカー圧縮完了（${res.feel.label}）`, 'info');
        } else {
          setDialogue('phase2_loaded_light');
          showFeedback(`パッカー圧縮完了（${res.feel.label}）`, 'info');
        }
        renderPhaseUi(true);
      } else {
        const res = pickupNearestItem(session);
        if (!res.ok) {
          audio.warn();
          showFeedback('室内の家財へもっと近づいてください', 'danger');
          return;
        }
        if (res.isMystery) {
          audio.mysteryPickup();
          setDialogue('phase2_picked_mystery');
          showFeedback('？？？を持ち上げた（尋常じゃなく重い…！）', 'danger');
        } else {
          audio.pickup();
          setDialogue('phase2_picked');
          showFeedback(`${res.item.name}（${res.item.rangeLabel}）を持ち上げた`, 'info');
        }
        renderPhaseUi(true);
      }
    });

    $('btnDropItem').addEventListener('click', () => {
      audio.unlock();
      if (dropCarriedItem(session).ok) {
        audio.click();
        showFeedback('足元へ置きました', 'info');
        renderPhaseUi(true);
      }
    });

    $('btnDepartPlant').addEventListener('click', () => {
      audio.unlock();
      const res = departApartmentToPlant(session);
      if (!res.ok) {
        audio.warn();
        if (res.reason === 'under_quota') {
          setDialogue('phase2_under_quota');
          showFeedback('片付けノルマ未達（最低100kg以上必要）！', 'danger');
        } else {
          showFeedback('パッカー車のそばへ戻ってください', 'danger');
        }
        return;
      }
      audio.ok();
      setDialogue('phase3_drive_plant');
      renderPhaseUi(true);
    });
  } else if (session.phaseIndex === 2) {
    controls.innerHTML = renderSplitDrivePadHtml();
    footer.innerHTML = `
      <button type="button" class="primary-btn cyan" disabled>
        ${packerIconSvg('truck', 15)}<span>東の橋を渡り南東のエコクリーン松江へ入場</span>
      </button>
    `;
    bindMultiTouchHoldButtons(controls);
    wireCameraToggle($('btnPackerCam'));
    wireHornButton($('btnPackerHorn'));
  } else if (session.phaseIndex === 3) {
    controls.innerHTML = renderSplitDrivePadHtml();
    footer.innerHTML = `
      <button type="button" class="primary-btn amber" id="btnPitDump">
        ${packerIconSvg('dump', 15)}<span id="pitDumpLabel">荷台を上げて投入（北ピットへバックで寄せる）</span>
      </button>
    `;
    bindMultiTouchHoldButtons(controls);
    wireCameraToggle($('btnPackerCam'));
    wireHornButton($('btnPackerHorn'));

    $('btnPitDump').addEventListener('click', () => {
      audio.unlock();
      const res = executePitDump(session);
      if (res.event === 'pit_fall_unsafe_dump' || res.event === 'pit_fall_overrun') {
        audio.pitFallAlarm();
        setDialogue(res.event === 'pit_fall_unsafe_dump' ? 'gameover_pit_unsafe' : 'gameover_pit_overrun');
        showFeedback('ピット転落！ゲームオーバー！', 'danger');
        gameOverDelaySec = 1.05;
        renderPhaseUi(true);
        return;
      }
      if (!res.ok) {
        audio.warn();
        if (res.reason === 'must_stop_first') {
          showFeedback('停止ボタンでしっかり停めてから荷台を上げてください', 'danger');
        } else {
          setDialogue('phase4_too_far');
          showFeedback('まだピットに届きません（もう少しバックで寄せてください）', 'danger');
        }
        return;
      }
      audio.dumpHydraulics();
      setDialogue('phase4_dump_done');
      showFeedback('ピットへ安全に排出完了！南側の銀色計量台へ！', 'info');
      renderPhaseUi(true);
    });
  } else if (session.phaseIndex === 4) {
    if (session.truck.onScale) {
      controls.innerHTML = `
        <div class="scale-panel">
          <div class="scale-readout">
            <small>今回積み込んだ総重量を予想（許容 ±${WEIGHT_RULES.scaleToleranceKg}kg）</small>
            <strong id="scaleGuessValue">${session.scale.guessKg} kg</strong>
          </div>
          <input type="range" class="scale-slider" id="scaleGuessSlider" min="${WEIGHT_RULES.guessMinKg}" max="${WEIGHT_RULES.guessMaxKg}" step="1" value="${session.scale.guessKg}" aria-label="予想総重量 kg">
          <div class="scale-step-row">
            <button type="button" class="scale-step-btn" data-step="-5">-5 kg</button>
            <button type="button" class="scale-step-btn" data-step="-1">-1 kg</button>
            <button type="button" class="scale-step-btn" data-step="1">+1 kg</button>
            <button type="button" class="scale-step-btn" data-step="5">+5 kg</button>
          </div>
        </div>
      `;
      footer.innerHTML = `
        <button type="button" class="primary-btn" id="btnSubmitScale">
          ${packerIconSvg('scale', 15)}<span>計量報告を確定する</span>
        </button>
      `;

      const slider = $('scaleGuessSlider');
      const valEl = $('scaleGuessValue');
      const updateGuess = nextVal => {
        const clamped = setWeightGuess(session, nextVal);
        slider.value = String(clamped);
        valEl.textContent = `${clamped} kg`;
      };
      slider.addEventListener('input', () => {
        audio.unlock();
        updateGuess(slider.value);
      });
      controls.querySelectorAll('[data-step]').forEach(btn => {
        btn.addEventListener('click', () => {
          audio.unlock();
          audio.click();
          updateGuess(session.scale.guessKg + Number(btn.dataset.step));
        });
      });

      $('btnSubmitScale').addEventListener('click', () => {
        audio.unlock();
        const res = submitWeightEstimate(session);
        if (res.ok && res.result) {
          audio.scaleResult(true);
          setDialogue(res.result.mysteryLoaded ? 'clear_mystery_success' : 'clear_success');
          store.clears += 1;
          if (res.result.mysteryLoaded) store.mysteryClears += 1;
          const rankOrder = { S: 3, A: 2, B: 1 };
          if (!store.bestRank || (rankOrder[res.result.rank] || 0) > (rankOrder[store.bestRank] || 0)) {
            store.bestRank = res.result.rank;
          }
          savePackerStore(store);
          openOutcomeScreen();
        } else if (res.gameOver) {
          audio.scaleResult(false);
          setDialogue('gameover_weight_miss');
          openOutcomeScreen();
        }
      });
    } else {
      controls.innerHTML = renderSplitDrivePadHtml();
      footer.innerHTML = `
        <button type="button" class="primary-btn cyan" disabled>
          ${packerIconSvg('scale', 15)}<span>前方（南側）の銀色トラックスケールへ停車してください</span>
        </button>
      `;
      bindMultiTouchHoldButtons(controls);
      wireCameraToggle($('btnPackerCam'));
      wireHornButton($('btnPackerHorn'));
    }
  }

  syncLiveUi();
}

function openOutcomeScreen() {
  if (resultShown) return;
  resultShown = true;
  clearHeldInputs();
  renderPhaseRail();
  $('screenPackerWork').hidden = true;
  $('screenPackerResult').hidden = false;
  $('packerApp').dataset.screen = 'result';

  const card = $('packerResultCard');
  if (session.gameOver) {
    const go = session.gameOver;
    card.className = 'result-card gameover';
    const diffText =
      go.diffKg !== undefined && go.diffKg !== null
        ? `${go.diffKg > 0 ? '+' : ''}${go.diffKg} kg`
        : '—';
    card.innerHTML = `
      <div class="result-banner">
        <div>
          <span style="font-size:0.63rem;color:#fca5a5;font-weight:700">GAME OVER</span>
          <h2 class="result-title">${go.title}</h2>
        </div>
        <span class="result-rank">OUT</span>
      </div>
      <p class="result-detail">${go.detail}</p>
      <div class="breakdown-box">
        <small>積んだ荷物の種明かし内訳</small>
        <p>${go.breakdownText || 'なし'}</p>
      </div>
      <div class="stat-grid">
        <div class="stat-tile"><small>実測総重量（種明かし）</small><strong style="color:#fbbf24">${go.actualWeightKg} kg</strong></div>
        <div class="stat-tile"><small>積込個数 / 交通接触</small><strong>${session.cargo.loadedCount} 個 / ${go.npcCollisions || 0} 回</strong></div>
        <div class="stat-tile"><small>予想申告重量</small><strong>${go.guessKg !== undefined ? `${go.guessKg} kg` : '未到達'}</strong></div>
        <div class="stat-tile"><small>計量誤差（許容±10kg）</small><strong style="color:#fca5a5">${diffText}</strong></div>
      </div>
      <div class="grid-2">
        <button type="button" class="primary-btn amber" id="btnPackerRetry">もう一度挑戦する</button>
        <a class="portal-link" href="./index.html" style="justify-content:center;min-height:40px;font-size:0.75rem">ポータルへ</a>
      </div>
    `;
  } else if (session.result) {
    const r = session.result;
    const sign = r.diffKg > 0 ? `+${r.diffKg}` : `${r.diffKg}`;
    const specialHtml = r.specialTitle
      ? `<div class="special-title-box">
          <span class="special-title-badge">特別称号：${r.specialTitle}</span>
          <p>${r.specialComment}</p>
        </div>`
      : '';
    card.className = 'result-card';
    card.innerHTML = `
      <div class="result-banner">
        <div>
          <span style="font-size:0.63rem;color:#86efac;font-weight:700">${PACKER_LOCATIONS.plant.name} 計量合格</span>
          <h2 class="result-title">${r.title}</h2>
        </div>
        <span class="result-rank">RANK ${r.rank}</span>
      </div>
      ${specialHtml}
      <div class="breakdown-box">
        <small>積んだ荷物の種明かし内訳</small>
        <p>${r.breakdownText}</p>
      </div>
      <div class="stat-grid">
        <div class="stat-tile"><small>実測総重量（計量台）</small><strong style="color:#4ade80">${r.actualWeightKg} kg</strong></div>
        <div class="stat-tile"><small>あなたの予想 / 誤差</small><strong style="color:#38bdf8">${r.guessKg} kg (${sign}kg)</strong></div>
        <div class="stat-tile"><small>回収家財数 / 業務時間</small><strong>${r.loadedCount} 個 / ${r.elapsedSec}秒</strong></div>
        <div class="stat-tile"><small>安全運転（一般車接触）</small><strong style="color:${r.npcCollisions === 0 ? '#4ade80' : '#fbbf24'}">${r.npcCollisions === 0 ? '無事故 0回' : `${r.npcCollisions} 回`}</strong></div>
      </div>
      <div class="grid-2">
        <button type="button" class="primary-btn" id="btnPackerRetry">もう一度作業する</button>
        <a class="portal-link" href="./index.html" style="justify-content:center;min-height:40px;font-size:0.75rem">ポータルへ</a>
      </div>
    `;
  }

  $('btnPackerRetry').addEventListener('click', resetPackerGame);
}

function resetPackerGame() {
  audio.unlock();
  audio.click();
  session = createPackerSession(Date.now() >>> 0);
  wasInAptBay = false;
  wasPitReady = false;
  wasOnScale = false;
  cameraMode = 'chase';
  feedback = null;
  renderedUiKey = '';
  gameOverDelaySec = 0;
  resultShown = false;
  $('screenPackerResult').hidden = true;
  $('screenPackerWork').hidden = false;
  $('packerApp').dataset.screen = 'work';
  setDialogue('phase1_start');
  renderPhaseUi(true);
}

function mainLoop(now) {
  const dtSec = lastFrameMs ? Math.min(0.06, Math.max(0.004, (now - lastFrameMs) / 1000)) : 0.016;
  lastFrameMs = now;

  if (feedback && feedback.age < 1) {
    feedback.age = Math.min(1, feedback.age + dtSec * 0.72);
  }

  if (session.truck.dumpAnim > 0 && session.cargo.dumped) {
    session.truck.dumpAnim = Math.max(0, session.truck.dumpAnim - dtSec * 0.55);
  }
  if (session.truck.fallAnim > 0 && session.truck.fallAnim < 1) {
    session.truck.fallAnim = Math.min(1, session.truck.fallAnim + dtSec * 1.15);
  }

  if (session.gameOver && !resultShown) {
    if (gameOverDelaySec > 0) {
      gameOverDelaySec -= dtSec;
      if (gameOverDelaySec <= 0) openOutcomeScreen();
    } else {
      openOutcomeScreen();
    }
  }

  if (!$('screenPackerWork').hidden) {
    if (!session.gameOver && !session.result) {
      if (session.controlMode === 'truck') {
        const throttle = (isControlHeld('up') ? 1 : 0) - (isControlHeld('down') ? 1 : 0);
        const steer = (isControlHeld('right') ? 1 : 0) - (isControlHeld('left') ? 1 : 0);
        const res = stepPackerDriving(session, { throttle, steer, brake: isControlHeld('brake') }, dtSec);

        if (session.truck.reversing && now - lastRevBeepMs > 560) {
          lastRevBeepMs = now;
          audio.reverseBeep();
        }

        // 工程4のバック接近距離ソナー音（距離に応じて間隔が速まる）
        if (session.phaseIndex === 3 && res.pit && res.pit.sonarZone !== 'far') {
          const sonarInterval = res.pit.sonarZone === 'danger' ? 190 : res.pit.sonarZone === 'best' ? 320 : 520;
          if (now - lastSonarMs > sonarInterval) {
            lastSonarMs = now;
            audio.sonarBeep(res.pit.sonarZone);
          }
        }

        if (res.npcBumped) {
          audio.npcBump();
          setDialogue('traffic_bump');
          showFeedback('ヒヤリハット！一般車と接触！安全運転で！', 'danger');
        }

        if (res.event === 'pit_fall_overrun') {
          audio.pitFallAlarm();
          setDialogue('gameover_pit_overrun');
          showFeedback('車止めを越えてピット転落！ゲームオーバー！', 'danger');
          gameOverDelaySec = 1.05;
          renderPhaseUi(true);
        } else if (res.ok) {
          if (session.phaseIndex === 0) {
            const tr = getBayDialogueTransition(wasInAptBay, res.aptBay.parked);
            if (tr === 'phase1_parked') {
              audio.ok();
              setDialogue('phase1_parked');
            } else if (tr === 'phase1_left_bay') {
              setDialogue('phase1_left_bay');
            }
            wasInAptBay = res.aptBay.parked;
          } else if (res.enteredPlant) {
            audio.ok();
            setDialogue('phase4_pit_approach');
            renderPhaseUi(true);
          } else if (session.phaseIndex === 3) {
            if (!wasPitReady && res.pit.readyToDump) {
              audio.ok();
              setDialogue('phase4_pit_ready');
            }
            wasPitReady = res.pit.readyToDump;
          } else if (session.phaseIndex === 4) {
            if (!wasOnScale && res.scaleCheck.parked) {
              audio.ok();
              setDialogue('phase5_on_scale');
              renderPhaseUi(true);
            }
            wasOnScale = res.scaleCheck.parked;
          }
          syncLiveUi();
        }
      } else if (session.controlMode === 'foot') {
        const ix = (isControlHeld('right') ? 1 : 0) - (isControlHeld('left') ? 1 : 0);
        const iz = (isControlHeld('down') ? 1 : 0) - (isControlHeld('up') ? 1 : 0);
        stepPackerWalk(session, { x: ix, z: iz }, dtSec);
        syncLiveUi();
      }
    }

    const canvas = $('packerCanvas');
    if (world3d && world3d.available) {
      world3d.render(session, feedback, now, cameraMode);
      drawPackerHud(canvas, session, feedback, now);
    } else {
      drawPacker2DFallback(canvas, session, feedback, now);
    }
  }

  rafId = requestAnimationFrame(mainLoop);
}

function bindKeyboard() {
  const mapKey = (key, isDown) => {
    const k = key.toLowerCase();
    let code = null;
    if (k === 'w' || key === 'ArrowUp') code = 'up';
    else if (k === 's' || key === 'ArrowDown') code = 'down';
    else if (k === 'a' || key === 'ArrowLeft') code = 'left';
    else if (k === 'd' || key === 'ArrowRight') code = 'right';
    else if (k === ' ') code = 'brake';
    if (!code) return;
    if (isDown) activeKeys.add(code);
    else activeKeys.delete(code);
  };
  window.addEventListener('keydown', ev => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(ev.key)) ev.preventDefault();
    if (ev.key.toLowerCase() === 'h' && !ev.repeat) {
      const btn = $('btnPackerHorn');
      if (btn) btn.click();
      return;
    }
    mapKey(ev.key, true);
  });
  window.addEventListener('keyup', ev => mapKey(ev.key, false));
  window.addEventListener('blur', clearHeldInputs);
}

function initPackerGame() {
  installTouchGuards();
  const force2D = new URLSearchParams(window.location.search).get('mode') === '2d';
  if (!force2D) {
    try {
      world3d = createPackerWorld3D();
    } catch {
      world3d = null;
    }
  }
  const frame = $('packerCanvasFrame');
  if (world3d && world3d.available && frame) {
    world3d.mountInto(frame);
    $('packerApp').dataset.renderMode = '3d';
  } else {
    $('packerApp').dataset.renderMode = '2d';
  }

  $('packerVersionPill').textContent = PACKER_APP_VERSION;
  updateMuteUi();

  $('btnPackerMute').addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    store.mute = audio.isMuted();
    savePackerStore(store);
    updateMuteUi();
    if (!audio.isMuted()) audio.unlock();
  });

  bindKeyboard();
  window.__packerTelemetry = () => ({
    phaseIndex: session.phaseIndex,
    controlMode: session.controlMode,
    truck: {
      x: session.truck.x,
      z: session.truck.z,
      heading: session.truck.heading,
      speed: session.truck.speed,
      inAptBay: session.truck.inAptBay,
      onScale: session.truck.onScale
    },
    player: { x: session.player.x, z: session.player.z },
    carrying: Boolean(session.cargo.carryingItemId),
    loadedCount: session.cargo.loadedCount,
    mysteryLoaded: session.cargo.mysteryLoaded,
    npcCollisions: session.incidents.npcCollisions,
    roomItems: session.cargo.items
      .filter(i => i.state === 'room')
      .map(i => ({ id: i.id, x: i.x, z: i.z, isMystery: i.isMystery })),
    ended: Boolean(session.gameOver || session.result)
  });
  setDialogue('phase1_start');
  renderPhaseUi(true);
  rafId = requestAnimationFrame(mainLoop);
}

initPackerGame();
