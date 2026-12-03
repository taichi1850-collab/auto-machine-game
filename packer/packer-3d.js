// ゲーム③「作業ゲーム」軽量 Three.js 1枚シームレス箱庭3Dワールド（外部CDNゼロ・ローカル同梱）
import * as THREE from '../vendor/three.module.min.js';
import {
  APARTMENT_BAY,
  APARTMENT_ROOM,
  DUMP_PIT,
  TRUCK_SCALE
} from './packer-config.js';
import {
  PACKER_ITEM_TYPES,
  PACKER_LOCATIONS
} from './packer-data.js';
import {
  evaluatePitAlignment,
  getCarriedItem,
  getSuspensionSagRatio,
  getTruckRearPos
} from './packer-engine.js';

function makeSignTexture(title, subtitle, accent = '#38bdf8', bg = '#0f1b29') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 38px "Hiragino Sans", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 48 : 64);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = 'bold 24px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(subtitle, 256, 94);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeHazardStripeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#111827';
  for (let x = -64; x < 320; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 16, 0);
    ctx.lineTo(x + 40, 64);
    ctx.lineTo(x + 24, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.needsUpdate = true;
  return tex;
}

export function createPackerWorld3D() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return { available: false };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = false;
  renderer.domElement.className = 'packer-webgl-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x162230);
  scene.fog = new THREE.Fog(0x162230, 36, 92);

  const camera = new THREE.PerspectiveCamera(46, 1.3, 0.2, 140);
  const camPosTarget = new THREE.Vector3(-27, 10, 16);
  const camLookTarget = new THREE.Vector3(-24, 0.8, 4);
  const camLookCurrent = new THREE.Vector3(-24, 0.8, 4);
  camera.position.copy(camPosTarget);

  scene.add(new THREE.HemisphereLight(0xe2f0ff, 0x263240, 1.05));
  const sun = new THREE.DirectionalLight(0xfff7e6, 1.25);
  sun.position.set(16, 30, 18);
  scene.add(sun);
  const alarmLight = new THREE.PointLight(0xef4444, 0, 18);
  alarmLight.position.set(24, 4, -5);
  scene.add(alarmLight);

  const mats = {
    asphalt: new THREE.MeshStandardMaterial({ color: 0x242e38, roughness: 0.92 }),
    road: new THREE.MeshStandardMaterial({ color: 0x1e2630, roughness: 0.9 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }),
    yellowLine: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    greenLine: new THREE.MeshBasicMaterial({ color: 0x22c55e }),
    cyanLine: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    redLine: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    wallLight: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 }),
    wallCivic: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }),
    aptWall: new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.82 }),
    aptFloor: new THREE.MeshStandardMaterial({ color: 0x78654e, roughness: 0.88 }),
    tatami: new THREE.MeshStandardMaterial({ color: 0x849368, roughness: 0.9 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.55, roughness: 0.45 }),
    silverMetal: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.35 }),
    packerAmber: new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.25, roughness: 0.42 }),
    packerBlue: new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.2, roughness: 0.45 }),
    cabWhite: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.15, roughness: 0.35 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.3, roughness: 0.2 }),
    pitDark: new THREE.MeshBasicMaterial({ color: 0x05070a }),
    hazardStripe: new THREE.MeshStandardMaterial({ map: makeHazardStripeTexture(), roughness: 0.6 })
  };

  // ============================================================
  // 1. 地面・東西シームレス幹線道路＆進行ガイド矢印
  // ============================================================
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(86, 36), mats.asphalt);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(74, 8.6), mats.road);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(0, 0.02, 5.2);
  scene.add(mainRoad);

  // 道路中央破線＆進行方向シェブロン矢印
  for (let x = -32; x <= 32; x += 4.5) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.2), mats.yellowLine);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.035, 5.2);
    scene.add(dash);
  }

  const guideChevrons = [];
  const chevGeo = new THREE.ConeGeometry(0.65, 1.35, 3);
  chevGeo.rotateZ(-Math.PI / 2);
  chevGeo.rotateX(Math.PI / 2);
  for (const x of [-18, -12, -6, 8, 13, 18]) {
    const ch = new THREE.Mesh(chevGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 }));
    ch.position.set(x, 0.05, 5.2);
    scene.add(ch);
    guideChevrons.push(ch);
  }

  // ============================================================
  // 2. 西エリア：市役所（福祉事務所）
  // ============================================================
  const cityHall = new THREE.Mesh(new THREE.BoxGeometry(13.2, 5.2, 7.6), mats.wallCivic);
  cityHall.position.set(-27.2, 2.6, -9.2);
  scene.add(cityHall);
  const citySign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.4, 1.55),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(PACKER_LOCATIONS.cityHall.signText, 'WELFARE OFFICE', '#38bdf8') })
  );
  citySign.position.set(-25.5, 3.15, -5.36);
  scene.add(citySign);

  // ============================================================
  // 3. 中央エリア：不在アパート（屋根なし開放型室内）＋駐車枠
  // ============================================================
  const aptW = APARTMENT_ROOM.maxX - APARTMENT_ROOM.minX;
  const aptD = APARTMENT_ROOM.maxZ - APARTMENT_ROOM.minZ;
  const aptCx = (APARTMENT_ROOM.minX + APARTMENT_ROOM.maxX) / 2;
  const aptCz = (APARTMENT_ROOM.minZ + APARTMENT_ROOM.maxZ) / 2;

  const aptFloor = new THREE.Mesh(new THREE.PlaneGeometry(aptW, aptD), mats.aptFloor);
  aptFloor.rotation.x = -Math.PI / 2;
  aptFloor.position.set(aptCx, 0.04, aptCz);
  scene.add(aptFloor);

  // 室内の畳ゾーン（部屋らしさ演出）
  const tatamiMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.8), mats.tatami);
  tatamiMesh.rotation.x = -Math.PI / 2;
  tatamiMesh.position.set(-2.6, 0.05, -7.8);
  scene.add(tatamiMesh);

  // 開放型アパートの低壁（高さ1.35m・屋根なしで中身が見渡せる）
  const wallH = 1.35;
  const addWall = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), mats.aptWall);
    m.position.set(x, wallH / 2, z);
    scene.add(m);
  };
  addWall(0, -11.1, 14.0, 0.6); // 北壁
  addWall(-6.7, -6.6, 0.6, 9.6); // 西壁
  addWall(6.7, -6.6, 0.6, 9.6); // 東壁
  addWall(-4.35, -2.1, 5.3, 0.6); // 南左壁（入口 x∈[-1.7, 1.7] を開放）
  addWall(4.35, -2.1, 5.3, 0.6); // 南右壁

  const aptSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 1.3),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(PACKER_LOCATIONS.apartment.signText, '100-150kg TARGET', '#f59e0b') })
  );
  aptSign.position.set(0, 2.35, -11.0);
  scene.add(aptSign);

  // アパート前の指定駐車枠（黄色）
  const aptBayMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.22 });
  const aptBayFill = new THREE.Mesh(
    new THREE.PlaneGeometry(APARTMENT_BAY.halfW * 2, APARTMENT_BAY.halfL * 2),
    aptBayMat
  );
  aptBayFill.rotation.x = -Math.PI / 2;
  aptBayFill.position.set(APARTMENT_BAY.cx, 0.035, APARTMENT_BAY.cz);
  scene.add(aptBayFill);

  const aptBayBorder = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(APARTMENT_BAY.cx - APARTMENT_BAY.halfW, 0.05, APARTMENT_BAY.cz - APARTMENT_BAY.halfL),
      new THREE.Vector3(APARTMENT_BAY.cx + APARTMENT_BAY.halfW, 0.05, APARTMENT_BAY.cz - APARTMENT_BAY.halfL),
      new THREE.Vector3(APARTMENT_BAY.cx + APARTMENT_BAY.halfW, 0.05, APARTMENT_BAY.cz + APARTMENT_BAY.halfL),
      new THREE.Vector3(APARTMENT_BAY.cx - APARTMENT_BAY.halfW, 0.05, APARTMENT_BAY.cz + APARTMENT_BAY.halfL)
    ]),
    new THREE.LineBasicMaterial({ color: 0xfacc15 })
  );
  scene.add(aptBayBorder);

  // ============================================================
  // 4. 東エリア：エコクリーン松江（投入ピット＋車止め＋トラックスケール）
  // ============================================================
  const ecoApron = new THREE.Mesh(new THREE.PlaneGeometry(21, 18), mats.concrete);
  ecoApron.rotation.x = -Math.PI / 2;
  ecoApron.position.set(24.5, 0.025, 1.0);
  scene.add(ecoApron);

  // 清掃工場の左右・奥の壁面
  const ecoWest = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.6, 8.0), mats.wallCivic);
  ecoWest.position.set(17.3, 2.3, -9.2);
  scene.add(ecoWest);
  const ecoEast = new THREE.Mesh(new THREE.BoxGeometry(7.0, 4.6, 8.0), mats.wallCivic);
  ecoEast.position.set(31.5, 2.3, -9.2);
  scene.add(ecoEast);
  const ecoBack = new THREE.Mesh(new THREE.BoxGeometry(8.0, 5.2, 2.8), mats.wallCivic);
  ecoBack.position.set(24.0, 2.6, -11.6);
  scene.add(ecoBack);

  const ecoSign = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 1.9),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(PACKER_LOCATIONS.plant.signText, 'DUMP PIT & TRUCK SCALE', '#22c55e') })
  );
  ecoSign.position.set(24.0, 4.4, -10.12);
  scene.add(ecoSign);

  // 深いゴミ投入ピット（落とし穴：暗い立坑＋危険トラ柄縁＋黄色車止めバー）
  const pitW = DUMP_PIT.maxX - DUMP_PIT.minX;
  const pitD = DUMP_PIT.maxZ - DUMP_PIT.minZ;
  const pitCx = (DUMP_PIT.minX + DUMP_PIT.maxX) / 2;
  const pitCz = (DUMP_PIT.minZ + DUMP_PIT.maxZ) / 2;

  const pitHole = new THREE.Mesh(new THREE.PlaneGeometry(pitW, pitD), mats.pitDark);
  pitHole.rotation.x = -Math.PI / 2;
  pitHole.position.set(pitCx, 0.045, pitCz);
  scene.add(pitHole);

  // ピット内部の深い壁感（少し下に暗いゴミ層）
  const pitBrinkBar = new THREE.Mesh(new THREE.BoxGeometry(pitW + 0.6, 0.22, 0.36), mats.hazardStripe);
  pitBrinkBar.position.set(pitCx, 0.11, DUMP_PIT.brinkZ + 0.12);
  scene.add(pitBrinkBar);

  // ピット手前の適正バック停車ゾーン（黄色ガイド枠）
  const pitZoneMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.2 });
  const pitSafeFill = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.8), pitZoneMat);
  pitSafeFill.rotation.x = -Math.PI / 2;
  pitSafeFill.position.set(pitCx, 0.04, -3.0);
  scene.add(pitSafeFill);

  // ゴミ排出パーティクル用（排出時にピットへ落ちる表現）
  const dumpDebrisGroup = new THREE.Group();
  const debrisPieces = [];
  for (let i = 0; i < 10; i++) {
    const piece = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.08, 0),
      i % 2 === 0 ? mats.packerBlue : mats.aptWall
    );
    piece.position.set((i - 4.5) * 0.35, 0.4 + (i % 3) * 0.25, 0);
    dumpDebrisGroup.add(piece);
    debrisPieces.push(piece);
  }
  dumpDebrisGroup.visible = false;
  scene.add(dumpDebrisGroup);

  // 南側：トラックスケール（銀色金属計量台＋緑枠）
  const scaleDeck = new THREE.Mesh(
    new THREE.BoxGeometry(TRUCK_SCALE.halfW * 2, 0.16, TRUCK_SCALE.halfL * 2),
    mats.silverMetal
  );
  scaleDeck.position.set(TRUCK_SCALE.cx, 0.08, TRUCK_SCALE.cz);
  scene.add(scaleDeck);
  const scaleSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 1.1),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('トラックスケール', 'WEIGHT SCALE', '#22c55e') })
  );
  scaleSign.position.set(TRUCK_SCALE.cx + 4.8, 1.9, TRUCK_SCALE.cz);
  scaleSign.rotation.y = -Math.PI / 2;
  scene.add(scaleSign);

  // ============================================================
  // 5. アパート室内の家財・ゴミ 3Dオブジェクト（14個・5形状）
  // ============================================================
  const itemMeshMap = new Map();
  function createItemMesh(type) {
    const def = PACKER_ITEM_TYPES[type];
    const g = new THREE.Group();
    const mMain = new THREE.MeshStandardMaterial({ color: def.colorHex, roughness: 0.72 });
    const mAcc = new THREE.MeshStandardMaterial({ color: def.accentHex, roughness: 0.65 });
    if (type === 'bag') {
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), mMain);
      body.scale.set(1, 1.1, 1);
      body.position.y = 0.34;
      const knot = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 6), mAcc);
      knot.position.y = 0.72;
      g.add(body, knot);
    } else if (type === 'cardboard') {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.56), mMain);
      b1.position.y = 0.22;
      const tape = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.12), mAcc);
      tape.position.y = 0.45;
      g.add(b1, tape);
    } else if (type === 'futon') {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.92, 12), mMain);
      roll.rotation.z = Math.PI / 2;
      roll.position.y = 0.28;
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 8, 16), mAcc);
      strap.rotation.y = Math.PI / 2;
      strap.position.y = 0.28;
      g.add(roll, strap);
    } else if (type === 'appliance') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 0.52), mMain);
      box.position.y = 0.29;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.06), mAcc);
      panel.position.set(0, 0.34, 0.26);
      g.add(box, panel);
    } else {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.42), mMain);
      shelf.position.y = 0.46;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.28, 0.44), mAcc);
      slot.position.y = 0.62;
      g.add(shelf, slot);
    }
    return g;
  }

  // ============================================================
  // 6. パッカー車（サスペンション沈み＋圧縮板アニメ＋チルト排出＋過積載白煙）
  // ============================================================
  const truckRoot = new THREE.Group();
  const truckChassis = new THREE.Group(); // サス沈み込みで上下する車体上部
  truckRoot.add(truckChassis);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.34, 2.0), mats.darkSteel);
  frame.position.set(0, 0.56, 0);
  truckChassis.add(frame);

  // キャビン（前部 +X）
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 1.94), mats.cabWhite);
  cab.position.set(1.52, 1.48, 0);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 1.66), mats.glass);
  windshield.position.set(2.26, 1.72, 0);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 10), mats.yellowLine);
  beacon.position.set(1.52, 2.36, 0);
  truckChassis.add(cab, windshield, beacon);

  // パッカー荷台（チルト排出用に後端ヒンジで回転可能）
  const dumpPivot = new THREE.Group();
  dumpPivot.position.set(-2.1, 0.75, 0);
  truckChassis.add(dumpPivot);

  const packerBody = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.68, 2.02), mats.packerAmber);
  packerBody.position.set(1.52, 0.84, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.24, 2.06), mats.packerBlue);
  stripe.position.set(1.52, 0.52, 0);
  // 後部ホッパー（ゴミ投入口）
  const hopperBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.32, 1.94), mats.darkSteel);
  hopperBack.position.set(-0.08, 0.66, 0);
  // 圧縮板（積込時に上下スライドする3Dアニメ）
  const compactorBlade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 1.72), mats.yellowLine);
  compactorBlade.position.set(-0.34, 0.92, 0);
  dumpPivot.add(packerBody, stripe, hopperBack, compactorBlade);

  // タイヤ4輪（車軸固定・車体だけ沈むのでサスペンション沈下が一目で分かる！）
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const wheels = [];
  for (const [wx, wz] of [[1.45, -1.04], [1.45, 1.04], [-1.35, -1.04], [-1.35, 1.04]]) {
    const wh = new THREE.Mesh(wheelGeo, mats.tire);
    wh.position.set(wx, 0.46, wz);
    truckRoot.add(wh);
    wheels.push(wh);
  }

  // 過積載白煙パーティクル
  const smokeGroup = new THREE.Group();
  const smokePuffs = [];
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72 });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32 + i * 0.04, 10, 8), smokeMat);
    smokeGroup.add(puff);
    smokePuffs.push(puff);
  }
  smokeGroup.visible = false;
  truckRoot.add(smokeGroup);
  scene.add(truckRoot);

  // ============================================================
  // 7. 徒歩キャラクター（市役所ケースワーカー サトウ）＋床ガイドリング
  // ============================================================
  const playerGroup = new THREE.Group();
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c59d, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.72, 12), vestMat);
  torso.position.y = 1.06;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinMat);
  head.position.y = 1.62;
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.66, 8), pantsMat);
  legL.position.set(0, 0.34, -0.12);
  const legR = legL.clone();
  legR.position.z = 0.12;
  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0.55, 0.92, 0);
  playerGroup.add(torso, head, legL, legR, carryAnchor);
  playerGroup.visible = false;
  scene.add(playerGroup);

  const guideRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 });
  const guideRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.95, 24), guideRingMat);
  guideRing.rotation.x = -Math.PI / 2;
  guideRing.position.y = 0.06;
  guideRing.visible = false;
  scene.add(guideRing);

  let mountedParent = null;
  function syncSize() {
    if (!mountedParent) return;
    const w = Math.max(240, mountedParent.clientWidth || 360);
    const h = Math.max(160, mountedParent.clientHeight || 280);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function ensureItems(session) {
    if (itemMeshMap.size > 0) return;
    for (const item of session.cargo.items) {
      const m = createItemMesh(item.type);
      m.position.set(item.x, 0.04, item.z);
      scene.add(m);
      itemMeshMap.set(item.id, m);
    }
  }

  return {
    available: true,
    mountInto(parentEl) {
      mountedParent = parentEl;
      if (!parentEl.contains(renderer.domElement)) {
        parentEl.insertBefore(renderer.domElement, parentEl.firstChild);
      }
      syncSize();
    },
    render(session, feedback, nowMs, cameraMode = 'chase') {
      syncSize();
      ensureItems(session);

      // 道路ガイド矢印のパルスアニメーション
      const showGuide = session.phaseIndex === 0 || session.phaseIndex === 2;
      guideChevrons.forEach((ch, idx) => {
        ch.visible = showGuide;
        if (showGuide) {
          ch.material.opacity = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(nowMs * 0.006 - idx * 0.7));
        }
      });

      // アパート駐車枠＆ピット枠のハイライト色
      aptBayMat.color.setHex(session.truck.inAptBay ? 0x22c55e : 0xfacc15);
      const pitEval = evaluatePitAlignment(session);
      pitZoneMat.color.setHex(
        pitEval.readyToDump ? 0x22c55e : pitEval.unsafeIfDumped ? 0xef4444 : 0xfacc15
      );

      // トラック位置・向き・サスペンション沈み込み（積載重量アナログ演出！）
      const sagRatio = getSuspensionSagRatio(session.cargo.dumped ? 0 : session.cargo.loadedWeightKg);
      const sagDrop = sagRatio * 0.24;
      const creakRoll = sagRatio >= 0.85 ? Math.sin(nowMs * 0.018) * 0.028 * sagRatio : 0;

      truckRoot.position.set(session.truck.x, 0, session.truck.z);
      truckRoot.rotation.set(0, -session.truck.heading, 0);
      truckChassis.position.y = -sagDrop;
      truckChassis.rotation.x = creakRoll;

      // ピット転落アニメーション
      if (session.truck.fallAnim > 0) {
        const f = Math.min(1, session.truck.fallAnim);
        truckRoot.position.y = -f * 3.4;
        if (session.truck.fallSideways) {
          truckRoot.rotation.x = f * 1.15;
          truckRoot.rotation.z = -f * 0.55;
        } else {
          truckRoot.rotation.z = f * 0.85;
        }
      }

      // パッカー圧縮板アニメーション
      const comp = session.truck.compactorAnim;
      compactorBlade.position.y = 0.92 - Math.sin(comp * Math.PI) * 0.52;

      // 荷台チルト排出アニメーション＋ピット落下ゴミ
      const dump = session.truck.dumpAnim;
      dumpPivot.rotation.z = -dump * 0.62;
      dumpDebrisGroup.visible = dump > 0.15 && session.cargo.dumped;
      if (dumpDebrisGroup.visible) {
        const rear = getTruckRearPos(session.truck);
        dumpDebrisGroup.position.set(rear.x, 1.0 - (1 - dump) * 2.2, rear.z - 1.1);
      }

      // 過積載白煙アニメ
      const isOverload = session.gameOver && session.gameOver.reason === 'overload';
      smokeGroup.visible = Boolean(isOverload);
      if (isOverload) {
        smokePuffs.forEach((p, idx) => {
          const t = ((nowMs * 0.001 + idx * 0.22) % 1);
          p.position.set(1.2 - idx * 0.35, 1.1 + t * 2.4, Math.sin(t * 6 + idx) * 0.4);
          p.scale.setScalar(0.6 + t * 1.1);
        });
      }

      // 室内アイテムの表示状態同期（room / carried / loaded）
      for (const item of session.cargo.items) {
        const mesh = itemMeshMap.get(item.id);
        if (!mesh) continue;
        if (item.state === 'room') {
          if (mesh.parent !== scene) scene.add(mesh);
          mesh.visible = true;
          mesh.position.set(item.x, 0.04, item.z);
          mesh.rotation.y = 0;
        } else if (item.state === 'carried') {
          if (mesh.parent !== carryAnchor) carryAnchor.add(mesh);
          mesh.visible = true;
          mesh.position.set(0, 0, 0);
        } else {
          mesh.visible = false;
        }
      }

      // 徒歩キャラクター同期
      const onFoot = session.controlMode === 'foot';
      aptSign.visible = !onFoot;
      playerGroup.visible = onFoot;
      if (onFoot) {
        playerGroup.position.set(session.player.x, 0, session.player.z);
        playerGroup.rotation.y = -session.player.heading;
        const swing = session.player.moving ? Math.sin(session.player.walkCycle) * 0.55 : 0;
        legL.rotation.z = swing;
        legR.rotation.z = -swing;
      }

      // 徒歩時のターゲット床ガイドリング（運搬中はパッカー後部へ、空手時は最寄りアイテムへ）
      const pulse = 1 + Math.sin(nowMs * 0.007) * 0.09;
      if (onFoot && session.phaseIndex === 1) {
        const carried = getCarriedItem(session);
        if (carried) {
          const rear = getTruckRearPos(session.truck);
          guideRing.visible = true;
          guideRing.position.set(rear.x, 0.06, rear.z);
          guideRingMat.color.setHex(0x22c55e);
          guideRing.scale.setScalar(pulse);
        } else {
          guideRing.visible = false;
        }
      } else {
        guideRing.visible = false;
      }

      // カメラワーク（追従 / 上空）
      if (onFoot) {
        if (cameraMode === 'overhead') {
          camPosTarget.set(0.0, 21.5, 1.5);
          camLookTarget.set(0.0, 0.2, -4.5);
        } else {
          camPosTarget.set(session.player.x, 8.6, session.player.z + 8.0);
          camLookTarget.set(session.player.x, 0.8, session.player.z - 1.4);
        }
      } else if (cameraMode === 'overhead') {
        if (session.phaseIndex === 3 || session.phaseIndex === 4) {
          // エコクリーン松江上空：ピット・黄色適正枠・計量台・トラックが全部一望！
          camPosTarget.set(24.0, 24.5, 4.8);
          camLookTarget.set(24.0, 0.2, -0.8);
        } else {
          camPosTarget.set(session.truck.x + 2.5, 25.0, session.truck.z + 5.5);
          camLookTarget.set(session.truck.x + 2.5, 0.2, session.truck.z - 1.2);
        }
      } else {
        // 追従カメラ（看板や左上HUDと被らない安定した斜め後方俯瞰）
        camPosTarget.set(session.truck.x - 4.4, 9.6, session.truck.z + 12.2);
        camLookTarget.set(session.truck.x + 2.0, 0.8, session.truck.z - 0.8);
      }

      camera.position.lerp(camPosTarget, 0.13);
      camLookCurrent.lerp(camLookTarget, 0.15);
      camera.lookAt(camLookCurrent);

      alarmLight.intensity = session.gameOver ? 4.5 : (feedback && feedback.tone === 'danger' && feedback.age < 1 ? 3.2 : 0);
      renderer.render(scene, camera);
    }
  };
}
