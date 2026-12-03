// ゲーム②「メッキ廃液回収シミュレーター」ミニ箱庭3D（ローカル同梱 Three.js・ResizeObserver・60fps）
import * as THREE from '../vendor/three.module.min.js';
import { ADACHI_POS, PARKING_BAY, WORLD_BOUNDS } from './waste-config.js';
import { CLIENT_FACTORY, WASTE_COMPANY, WASTE_TANKS } from './waste-data.js';
import { getTruckRearPos, isTruckParkedInBay } from './waste-engine.js';

function makeSignTexture(title, sub = '', bg = '#0f1f30', fg = '#f8fafc', accent = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.fillStyle = fg;
  ctx.font = '800 42px "Hiragino Sans", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, c.width / 2, sub ? 76 : 96);
  if (sub) {
    ctx.fillStyle = accent;
    ctx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(sub, c.width / 2, 126);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWasteWorld3D() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.className = 'webgl-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x132233);
  scene.fog = new THREE.Fog(0x132233, 28, 62);

  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.15, 110);
  const camPosTarget = new THREE.Vector3(-12, 10, 14);
  const camLookTarget = new THREE.Vector3(0, 1.2, 0);
  const camLookCurrent = new THREE.Vector3(0, 1.2, 0);
  camera.position.copy(camPosTarget);

  // 屋外クリーン工業照明（晴天デイライト＋視認性重視のフィル）
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.15));
  const sun = new THREE.DirectionalLight(0xfffbeb, 2.0);
  sun.position.set(14, 22, 16);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
  rim.position.set(-14, 10, -10);
  scene.add(rim);
  const hazardLight = new THREE.PointLight(0xef4444, 0, 14);
  hazardLight.position.set(7.6, 4.5, -2.5);
  scene.add(hazardLight);

  const mats = {
    asphalt: new THREE.MeshStandardMaterial({ color: 0x263240, roughness: 0.9, metalness: 0.05 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x526071, roughness: 0.82, metalness: 0.08 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.58, metalness: 0.25 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 }),
    shutter: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.4 }),
    cabWhite: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.2 }),
    truckGreen: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.32, metalness: 0.35 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0f2a42, roughness: 0.12, metalness: 0.7 }),
    yellowLine: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    greenLine: new THREE.MeshBasicMaterial({ color: 0x22c55e }),
    rubberBlack: new THREE.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.75, metalness: 0.12 }),
    coneOrange: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }),
    matWhite: new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.85 })
  };

  // ============================================================
  // 1. 工場敷地グラウンド・道路ライン・指定駐車枠・松江精密工業建屋
  // ============================================================
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(42, 34), mats.asphalt);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const grid = new THREE.GridHelper(32, 16, 0x334155, 0x1e2b38);
  grid.position.y = 0.01;
  scene.add(grid);

  // 構内進入誘導ライン（西正門 → 駐車枠）
  const lane1 = new THREE.Mesh(new THREE.PlaneGeometry(18, 0.22), mats.yellowLine);
  lane1.rotation.x = -Math.PI / 2;
  lane1.position.set(-2.5, 0.02, 6.2);
  scene.add(lane1);

  // 黄色指定駐車枠（駐車完了で緑色へ変化）
  const bayMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.24 });
  const bayFill = new THREE.Mesh(new THREE.PlaneGeometry(PARKING_BAY.halfW * 2, PARKING_BAY.halfL * 2), bayMat);
  bayFill.rotation.x = -Math.PI / 2;
  bayFill.position.set(PARKING_BAY.cx, 0.025, PARKING_BAY.cz);
  scene.add(bayFill);

  const bayBorderMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const bw = PARKING_BAY.halfW * 2;
  const bl = PARKING_BAY.halfL * 2;
  const bayStrips = [
    [bw, 0.16, 0, -PARKING_BAY.halfL],
    [bw, 0.16, 0, PARKING_BAY.halfL],
    [0.16, bl, -PARKING_BAY.halfW, 0],
    [0.16, bl, PARKING_BAY.halfW, 0]
  ];
  for (const [sw, sl, ox, oz] of bayStrips) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sl), bayBorderMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(PARKING_BAY.cx + ox, 0.032, PARKING_BAY.cz + oz);
    scene.add(m);
  }

  // 松江精密工業株式会社 建屋（北西側）
  const factoryBuilding = new THREE.Group();
  const bBody = new THREE.Mesh(new THREE.BoxGeometry(15.2, 5.2, 5.2), mats.wall);
  bBody.position.set(-6.6, 2.6, -8.8);
  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.35, 5.6), mats.darkSteel);
  bRoof.position.set(-6.6, 5.3, -8.8);
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 0.16), mats.shutter);
  shutter.position.set(-3.2, 1.6, -6.15);
  const signTex = makeSignTexture(CLIENT_FACTORY.name, CLIENT_FACTORY.yardName);
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.15), new THREE.MeshBasicMaterial({ map: signTex }));
  signMesh.position.set(-3.4, 3.35, -6.12);
  factoryBuilding.add(bBody, bRoof, shutter, signMesh);
  scene.add(factoryBuilding);

  // 外周低めガードフェンス
  const fenceGeoH = new THREE.BoxGeometry(29.5, 0.65, 0.12);
  const fenceNorth = new THREE.Mesh(fenceGeoH, mats.darkSteel);
  fenceNorth.position.set(0, 0.33, WORLD_BOUNDS.minZ);
  const fenceSouth = new THREE.Mesh(fenceGeoH, mats.darkSteel);
  fenceSouth.position.set(0, 0.33, WORLD_BOUNDS.maxZ);
  const fenceEast = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 22), mats.darkSteel);
  fenceEast.position.set(WORLD_BOUNDS.maxX, 0.33, -0.5);
  scene.add(fenceNorth, fenceSouth, fenceEast);

  // ============================================================
  // 2. 廃液ヤード＆3基の廃液タンク（T-01酸性・T-02アルカリ・T-03クロム）
  // ============================================================
  const yardPad = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.24, 4.4), mats.concrete);
  yardPad.position.set(7.7, 0.12, -6.4);
  scene.add(yardPad);

  const tankMeshes = {};
  for (const tk of WASTE_TANKS) {
    const g = new THREE.Group();
    g.position.set(tk.x, 0.24, tk.z);

    const cylMat = new THREE.MeshStandardMaterial({ color: tk.colorHex, roughness: 0.36, metalness: 0.38 });
    const tankCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 2.7, 22), cylMat);
    tankCyl.position.y = 1.35;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.16, 22), mats.darkSteel);
    cap.position.y = 2.74;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.14, 22), mats.chrome);
    band.position.y = 1.25;

    // 正面カムロック接続口パイプ
    const portPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.6, 12), mats.chrome);
    portPipe.rotation.x = Math.PI / 2;
    portPipe.position.set(0, 0.55, 1.15);
    const portRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 16), mats.darkSteel);
    portRing.position.set(0, 0.55, 1.44);

    // タンク識別看板
    const labelTex = makeSignTexture(tk.code, tk.chemicalTag, '#0a1420', '#ffffff', tk.badgeColor);
    const labelSign = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.62), new THREE.MeshBasicMaterial({ map: labelTex }));
    labelSign.position.set(0, 2.05, 1.06);

    g.add(tankCyl, cap, band, portPipe, portRing, labelSign);
    scene.add(g);
    tankMeshes[tk.id] = g;
  }

  // T-01 接続口下の「吸着マット」（Phase 4 で敷設すると表示）
  const matMesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.04, 1.05), mats.matWhite);
  matMesh.position.set(WASTE_TANKS[0].x, 0.04, WASTE_TANKS[0].z + 1.55);
  matMesh.visible = false;
  scene.add(matMesh);

  // 安全区画カラーコーン4本（Phase 3 で設置確認すると表示）
  const conesGroup = new THREE.Group();
  const coneOffsets = [
    [-PARKING_BAY.halfW - 0.35, -PARKING_BAY.halfL + 0.3],
    [PARKING_BAY.halfW + 0.35, -PARKING_BAY.halfL + 0.3],
    [-PARKING_BAY.halfW - 0.35, PARKING_BAY.halfL - 0.3],
    [PARKING_BAY.halfW + 0.35, PARKING_BAY.halfL - 0.3]
  ];
  for (const [ox, oz] of coneOffsets) {
    const cg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), mats.darkSteel);
    base.position.y = 0.03;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.62, 12), mats.coneOrange);
    cone.position.y = 0.36;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 0.14, 12), mats.cabWhite);
    stripe.position.y = 0.38;
    cg.add(base, cone, stripe);
    cg.position.set(PARKING_BAY.cx + ox, 0, PARKING_BAY.cz + oz);
    conesGroup.add(cg);
  }
  conesGroup.visible = false;
  scene.add(conesGroup);

  // ============================================================
  // 3. 大型バキュームカー（三晃エコ環境・8t吸引車）
  //    ※ローカル +X が前進方向（heading = 0 で東向き）
  // ============================================================
  const truckGroup = new THREE.Group();
  scene.add(truckGroup);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.34, 1.85), mats.darkSteel);
  chassis.position.set(0, 0.62, 0);
  truckGroup.add(chassis);

  // 前部キャブ（白＋三晃エコ環境サイド帯）
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.65, 1.92), mats.cabWhite);
  cab.position.set(1.75, 1.62, 0);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 1.68), mats.glass);
  windshield.position.set(2.58, 1.85, 0);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 2.0), mats.darkSteel);
  bumper.position.set(2.68, 0.65, 0);
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (const hz of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.28), hlMat);
    hl.position.set(2.66, 1.0, hz);
    truckGroup.add(hl);
  }
  // 屋根の回転オレンジ警告灯
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.4 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 12), beaconMat);
  beacon.position.set(1.85, 2.55, 0);
  truckGroup.add(cab, windshield, bumper, beacon);

  // 後部大型バキュームタンク（円筒形・緑塗装＋ステンレス帯＋液面サイトグラス）
  const vacTank = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 0.94, 3.25, 24), mats.truckGreen);
  vacTank.rotation.z = Math.PI / 2;
  vacTank.position.set(-0.92, 1.72, 0);
  const tankRearDome = new THREE.Mesh(new THREE.SphereGeometry(0.94, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.truckGreen);
  tankRearDome.rotation.z = Math.PI / 2;
  tankRearDome.position.set(-2.52, 1.72, 0);
  for (const bx of [-1.85, -0.92, 0.02]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.955, 0.035, 8, 24), mats.chrome);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(bx, 1.72, 0);
    truckGroup.add(strap);
  }
  // 後部吸引マニホールド＆バルブ
  const rearManifold = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.45, 12), mats.chrome);
  rearManifold.rotation.z = Math.PI / 2;
  rearManifold.position.set(-2.72, 1.08, 0);

  // 側面液面計（吸引量＆泡立ちをリアルタイム3D反映）
  const sightTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 1.35, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.3, roughness: 0.1 })
  );
  sightTube.position.set(-0.92, 1.72, 0.99);
  const sightLiquidMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.45 });
  const sightLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.25, 12), sightLiquidMat);
  sightLiquid.position.set(-0.92, 1.12, 0.99);
  sightLiquid.scale.y = 0.01;
  const sightFoamMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const sightFoam = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.18, 12), sightFoamMat);
  sightFoam.position.set(-0.92, 1.2, 0.99);
  sightFoam.visible = false;

  // 車載ホースラック（収納中の120mm黒ホース）
  const stowedHose = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.9, 12), mats.rubberBlack);
  stowedHose.rotation.z = Math.PI / 2;
  stowedHose.position.set(-0.92, 0.96, -1.04);

  // 社名プレート（三晃エコ環境）
  const truckSignTex = makeSignTexture(WASTE_COMPANY.shortName, '8t VACUUM', '#0e291d', '#f0fdf4', '#4ade80');
  const truckSideSignR = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.56), new THREE.MeshBasicMaterial({ map: truckSignTex }));
  truckSideSignR.position.set(-0.92, 1.72, 0.96);
  const truckSideSignL = truckSideSignR.clone();
  truckSideSignL.rotation.y = Math.PI;
  truckSideSignL.position.set(-0.92, 1.72, -0.96);

  truckGroup.add(vacTank, tankRearDome, rearManifold, sightTube, sightLiquid, sightFoam, stowedHose, truckSideSignR, truckSideSignL);

  // タイヤ6本（前輪ステア連動）
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const frontSteerPivots = [];
  const wheelPositions = [
    { x: 1.75, z: 0.96, front: true },
    { x: 1.75, z: -0.96, front: true },
    { x: -0.85, z: 0.96, front: false },
    { x: -0.85, z: -0.96, front: false },
    { x: -1.92, z: 0.96, front: false },
    { x: -1.92, z: -0.96, front: false }
  ];
  for (const wp of wheelPositions) {
    const piv = new THREE.Group();
    piv.position.set(wp.x, 0.46, wp.z);
    const wMesh = new THREE.Mesh(wheelGeo, mats.tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.37, 10).rotateX(Math.PI / 2), mats.chrome);
    piv.add(wMesh, hub);
    truckGroup.add(piv);
    if (wp.front) frontSteerPivots.push(piv);
  }

  // ============================================================
  // 4. 3Dキャラクター2体（体格差を明確に造形）
  //    ・オガワ：30歳・ふくよか（六角せいじ風）・メガネ・黄色ヘルメット・耐薬品青手袋・長靴
  //    ・アダチ主任：50歳・背が高く細身・メガネなし・スチールブルー作業着
  // ============================================================
  const skinOgawa = new THREE.MeshStandardMaterial({ color: 0xebbfa0, roughness: 0.65 });
  const ogUniform = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.6 });
  const ogGlove = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
  const ogBoot = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 });

  const ogawaGroup = new THREE.Group();
  const ogTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.43, 0.72, 16), ogUniform);
  ogTorso.scale.set(1.18, 1.0, 1.15);
  ogTorso.position.y = 0.96;
  const ogBelly = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 12), ogUniform);
  ogBelly.scale.set(1.12, 0.88, 1.16);
  ogBelly.position.set(0.08, 0.88, 0);
  const ogHead = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), skinOgawa);
  ogHead.scale.set(1.06, 0.98, 1.06);
  ogHead.position.y = 1.50;
  const ogHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.275, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), ogBoot);
  ogHelmet.position.y = 1.56;
  // メガネ（3Dでもはっきり見える黒縁）
  const glassesMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const gLensL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.11), glassesMat);
  gLensL.position.set(0.23, 1.52, -0.08);
  const gLensR = gLensL.clone();
  gLensR.position.z = 0.08;
  const gBridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.06), glassesMat);
  gBridge.position.set(0.24, 1.52, 0);

  const ogLegL = new THREE.Group();
  ogLegL.position.set(0, 0.60, -0.17);
  const ogPantL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.36, 10), mats.darkSteel);
  ogPantL.position.y = -0.18;
  const ogBootL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.28, 10), ogBoot);
  ogBootL.position.y = -0.46;
  ogLegL.add(ogPantL, ogBootL);
  const ogLegR = ogLegL.clone();
  ogLegR.position.z = 0.17;

  const ogArmL = new THREE.Group();
  ogArmL.position.set(0, 1.24, -0.46);
  const ogSlvL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.42, 10), ogUniform);
  ogSlvL.position.y = -0.20;
  const ogGlvL = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), ogGlove);
  ogGlvL.position.y = -0.44;
  ogArmL.add(ogSlvL, ogGlvL);
  const ogArmR = ogArmL.clone();
  ogArmR.position.z = 0.46;

  ogawaGroup.add(ogTorso, ogBelly, ogHead, ogHelmet, gLensL, gLensR, gBridge, ogLegL, ogLegR, ogArmL, ogArmR);
  ogawaGroup.visible = false;
  scene.add(ogawaGroup);

  // アダチ主任（50歳・背が高く細身・メガネなし・スチールブルー作業着）
  const adachiGroup = new THREE.Group();
  const adUniform = new THREE.MeshStandardMaterial({ color: 0x254467, roughness: 0.55 });
  const skinAdachi = new THREE.MeshStandardMaterial({ color: 0xe2bda0, roughness: 0.65 });
  const adTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.23, 0.84, 14), adUniform);
  adTorso.position.y = 1.24;
  const adHead = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), skinAdachi);
  adHead.scale.set(0.95, 1.12, 0.95);
  adHead.position.y = 1.84;
  const adHair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshStandardMaterial({ color: 0x475569 }));
  adHair.position.y = 1.88;
  const adLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.84, 10), adUniform);
  adLegL.position.set(0, 0.42, -0.11);
  const adLegR = adLegL.clone();
  adLegR.position.z = 0.11;
  const adArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.64, 10), adUniform);
  adArmL.position.set(0.14, 1.28, -0.30);
  adArmL.rotation.z = 0.35;
  const adArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.64, 10), adUniform);
  adArmR.position.set(0, 1.24, 0.30);
  const clipboard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.04), mats.darkSteel);
  clipboard.position.set(0.32, 1.18, -0.22);
  clipboard.rotation.set(0.4, 0.4, 0);
  // 頭上の立会者目印リング
  const adBeacon = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 20), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  adBeacon.rotation.x = Math.PI / 2;
  adBeacon.position.y = 2.28;
  adachiGroup.add(adTorso, adHead, adHair, adLegL, adLegR, adArmL, adArmR, clipboard, adBeacon);
  adachiGroup.position.set(ADACHI_POS.x, 0, ADACHI_POS.z);
  adachiGroup.rotation.y = -Math.PI * 0.25;
  scene.add(adachiGroup);

  // ============================================================
  // 5. 120mm極太黒ホース（12セグメント動的カテナリー）＋カムロック左右レバー
  // ============================================================
  const hoseGroup = new THREE.Group();
  const HOSE_SEGS = 12;
  const hoseSegMeshes = [];
  const segGeo = new THREE.CylinderGeometry(0.115, 0.115, 1, 10);
  for (let i = 0; i < HOSE_SEGS; i++) {
    const seg = new THREE.Mesh(segGeo, mats.rubberBlack);
    hoseGroup.add(seg);
    hoseSegMeshes.push(seg);
  }
  // カムロック継手（先端金具＋左右レバー）
  const camlockGroup = new THREE.Group();
  const camBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 14), mats.chrome);
  camBody.rotation.x = Math.PI / 2;
  const leverMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.6, roughness: 0.3 });
  const camLeverL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.26), leverMat);
  camLeverL.position.set(-0.20, 0.04, 0);
  const camLeverR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.26), leverMat);
  camLeverR.position.set(0.20, 0.04, 0);
  camlockGroup.add(camBody, camLeverL, camLeverR);
  hoseGroup.add(camlockGroup);
  hoseGroup.visible = false;
  scene.add(hoseGroup);

  const tmpStart = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();
  const tmpP1 = new THREE.Vector3();
  const tmpP2 = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  function updateHoseChain(pStart, pEnd, shakeAmt = 0, nowMs = 0) {
    for (let i = 0; i < HOSE_SEGS; i++) {
      const t0 = i / HOSE_SEGS;
      const t1 = (i + 1) / HOSE_SEGS;
      const sag0 = Math.sin(t0 * Math.PI) * 0.55;
      const sag1 = Math.sin(t1 * Math.PI) * 0.55;
      const w0 = shakeAmt > 0 ? Math.sin(nowMs * 0.045 + i * 1.1) * shakeAmt : 0;
      const w1 = shakeAmt > 0 ? Math.sin(nowMs * 0.045 + (i + 1) * 1.1) * shakeAmt : 0;

      tmpP1.lerpVectors(pStart, pEnd, t0);
      tmpP1.y = Math.max(0.12, tmpP1.y - sag0);
      tmpP1.x += w0;
      tmpP2.lerpVectors(pStart, pEnd, t1);
      tmpP2.y = Math.max(0.12, tmpP2.y - sag1);
      tmpP2.x += w1;

      tmpMid.addVectors(tmpP1, tmpP2).multiplyScalar(0.5);
      tmpDir.subVectors(tmpP2, tmpP1);
      const len = Math.max(0.05, tmpDir.length());
      const seg = hoseSegMeshes[i];
      seg.position.copy(tmpMid);
      seg.scale.set(1, len + 0.06, 1);
      seg.quaternion.setFromUnitVectors(upVec, tmpDir.normalize());
    }
    camlockGroup.position.copy(pEnd);
  }

  // ============================================================
  // ResizeObserver ＆ レンダーループ反映
  // ============================================================
  let lastW = 0;
  let lastH = 0;
  let resizeObserver = null;

  function resizeToParent() {
    const parent = renderer.domElement.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(160, Math.round(rect.width));
    const h = Math.max(84, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w !== lastW || h !== lastH || renderer.getPixelRatio() !== dpr) {
      lastW = w;
      lastH = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('resize', resizeToParent, { passive: true });
  }

  // 徒歩目標地点ガイドリング（アダチ主任／車体後部ホース／T-01接続口を分かりやすく可視化）
  const guideRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const guideRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 24), guideRingMat);
  guideRing.rotation.x = -Math.PI / 2;
  guideRing.position.y = 0.05;
  guideRing.visible = false;
  scene.add(guideRing);

  return {
    available: true,
    domElement: renderer.domElement,
    mountInto(container) {
      if (renderer.domElement.parentElement !== container) {
        container.prepend(renderer.domElement);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => resizeToParent());
        resizeObserver.observe(container);
      }
      lastW = 0;
      resizeToParent();
    },
    render(session, feedback, nowMs, cameraMode = 'chase') {
      resizeToParent();

      // トラック反映
      truckGroup.position.set(session.truck.x, 0, session.truck.z);
      truckGroup.rotation.y = -session.truck.heading;
      frontSteerPivots.forEach(p => { p.rotation.y = -session.truck.steerAngle; });
      beaconMat.emissiveIntensity = 0.7 + Math.abs(Math.sin(nowMs * 0.008)) * 1.4;

      // 駐車枠ハイライト色
      const bay = isTruckParkedInBay(session);
      bayMat.color.setHex(bay.parked ? 0x22c55e : 0xfacc15);
      bayBorderMat.color.setHex(bay.parked ? 0x22c55e : 0xfacc15);
      conesGroup.visible = session.witness.conesPlaced;
      matMesh.visible = session.hose.matPlaced;

      // サイトグラス液面・泡レベル
      const volRatio = Math.max(0.01, session.suction.collectedL / session.suction.targetVolumeL);
      sightLiquid.scale.y = volRatio;
      sightLiquid.position.y = 1.12 + volRatio * 0.62;
      sightFoam.visible = session.suction.pumpRunning || session.suction.foamLevel > 35;
      sightFoam.position.y = Math.min(2.34, 1.12 + volRatio * 1.24 + (session.suction.foamLevel / 100) * 0.16);

      // オガワ（降車中 or 点検中）
      const showOgawa = session.phaseIndex === 0 || session.controlMode === 'foot';
      ogawaGroup.visible = showOgawa;
      if (session.phaseIndex === 0) {
        ogawaGroup.position.set(session.truck.x + 1.8, 0, session.truck.z + 2.3);
        ogawaGroup.rotation.y = -Math.PI * 0.4;
      } else if (showOgawa) {
        ogawaGroup.position.set(session.player.x, 0, session.player.z);
        ogawaGroup.rotation.y = -session.player.heading;
      }

      // 歩行＆100kgホース抱えアニメーション
      const swing = session.player.moving ? Math.sin(session.player.walkCycle) * 0.55 : 0;
      ogLegL.rotation.z = swing;
      ogLegR.rotation.z = -swing;
      if (session.hose.carrying) {
        ogArmL.rotation.z = 0.95;
        ogArmR.rotation.z = 0.95;
      } else {
        ogArmL.rotation.z = -swing * 0.7;
        ogArmR.rotation.z = swing * 0.7;
      }

      // アダチ主任の頭上リング点滅（立会未完了時のみ強調）
      adBeacon.visible = session.phaseIndex === 2 && !session.witness.completed;
      adBeacon.position.y = 2.26 + Math.sin(nowMs * 0.005) * 0.08;

      // 徒歩移動時の床面ターゲットガイドリング
      const pulseScale = 1 + Math.sin(nowMs * 0.006) * 0.08;
      if (session.phaseIndex === 2 && !session.witness.talkedToAdachi) {
        guideRing.visible = true;
        guideRing.position.set(ADACHI_POS.x, 0.05, ADACHI_POS.z);
        guideRingMat.color.setHex(0x38bdf8);
        guideRing.scale.setScalar(pulseScale);
      } else if (session.phaseIndex === 3 && !session.hose.connectedTankId) {
        guideRing.visible = true;
        const t1 = WASTE_TANKS[0];
        if (!session.hose.matPlaced) {
          guideRing.position.set(t1.x, 0.05, t1.z + 1.45);
          guideRingMat.color.setHex(0x38bdf8);
        } else if (!session.hose.carrying) {
          const rear = getTruckRearPos(session.truck);
          guideRing.position.set(rear.x, 0.05, rear.z);
          guideRingMat.color.setHex(0xfacc15);
        } else {
          guideRing.position.set(t1.x, 0.05, t1.z + 1.45);
          guideRingMat.color.setHex(0x22c55e);
        }
        guideRing.scale.setScalar(pulseScale);
      } else {
        guideRing.visible = false;
      }

      // 120mm黒ホース表示（運搬中・接続中）
      const hoseActive = session.hose.carrying || Boolean(session.hose.connectedTankId);
      hoseGroup.visible = hoseActive;
      stowedHose.visible = !hoseActive;
      if (hoseActive) {
        const rear = getTruckRearPos(session.truck);
        tmpStart.set(rear.x, 1.05, rear.z);
        if (session.hose.connectedTankId) {
          const tk = WASTE_TANKS.find(t => t.id === session.hose.connectedTankId) || WASTE_TANKS[0];
          tmpEnd.set(tk.x, 0.78, tk.z + 1.44);
        } else {
          tmpEnd.set(
            session.player.x + Math.cos(session.player.heading) * 0.55,
            0.95,
            session.player.z + Math.sin(session.player.heading) * 0.55
          );
        }
        const shake = session.suction.clogged ? 0.11 : session.suction.pumpRunning ? 0.025 : 0;
        updateHoseChain(tmpStart, tmpEnd, shake, nowMs);
        camLeverL.rotation.x = session.hose.camlockLeft ? 0 : 0.95;
        camLeverR.rotation.x = session.hose.camlockRight ? 0 : 0.95;
        leverMat.color.setHex(session.hose.fullyConnected ? 0x22c55e : 0xef4444);
      }

      // フェーズ別＆視点切替カメラワーク（追従 / 上空）
      if (session.phaseIndex === 0) {
        const a = nowMs * 0.00032;
        camPosTarget.set(session.truck.x + Math.cos(a) * 7.8, 4.4, session.truck.z + Math.sin(a) * 7.8);
        camLookTarget.set(session.truck.x, 1.35, session.truck.z + 0.5);
      } else if (session.controlMode === 'truck') {
        if (cameraMode === 'overhead') {
          const mx = session.truck.x * 0.55 + PARKING_BAY.cx * 0.45;
          const mz = session.truck.z * 0.55 + PARKING_BAY.cz * 0.45;
          camPosTarget.set(mx, 26.5, mz + 5.2);
          camLookTarget.set(mx, 0.2, mz - 0.8);
        } else {
          camPosTarget.set(session.truck.x - 4.0, 9.2, session.truck.z + 11.4);
          camLookTarget.set(session.truck.x + 2.2, 0.7, session.truck.z - 0.8);
        }
      } else if (session.phaseIndex >= 4) {
        const t1 = WASTE_TANKS[0];
        camPosTarget.set(t1.x - 4.6, 4.2, t1.z + 6.4);
        camLookTarget.set((t1.x + session.truck.x) * 0.48, 1.15, (t1.z + session.truck.z) * 0.52);
      } else if (cameraMode === 'overhead') {
        camPosTarget.set(session.player.x, 15.8, session.player.z + 3.2);
        camLookTarget.set(session.player.x, 0.4, session.player.z - 1.0);
      } else {
        camPosTarget.set(session.player.x - 1.2, 6.8, session.player.z + 7.6);
        camLookTarget.set(session.player.x, 1.1, session.player.z - 1.0);
      }

      camera.position.lerp(camPosTarget, 0.12);
      camLookCurrent.lerp(camLookTarget, 0.14);
      camera.lookAt(camLookCurrent);

      hazardLight.intensity = feedback && feedback.age < 1 ? (1 - feedback.age) * 5.0 : session.suction.clogged ? 1.8 : 0;
      renderer.render(scene, camera);
    }
  };
}
