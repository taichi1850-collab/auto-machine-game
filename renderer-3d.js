// 軽量 WebGL 3D クリーンルーム作業台・一人称ワークベンチ描画モジュール（v0.4.0）
// ローカル同梱 Three.js のみ使用・ResizeObserver による全画面比率追従・OS絵文字ゼロ
import * as THREE from './vendor/three.module.min.js';
import { BOLT_DIAMETER_MM } from './config.js';

function createCleanroomEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c1622);

  const wallMat = new THREE.MeshBasicMaterial({ color: 0x162436, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(16, 10, 16), wallMat));

  const stripMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
  for (const z of [-4.2, -1.4, 1.4, 4.2]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(11, 0.85), stripMat);
    strip.position.set(0, 4.8, z);
    strip.rotation.x = Math.PI / 2;
    envScene.add(strip);
  }
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const sideBar = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.5), cyanMat);
  sideBar.position.set(-7.5, 2.2, 0);
  sideBar.rotation.y = Math.PI / 2;
  envScene.add(sideBar);

  const warmMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const rightBar = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.45), warmMat);
  rightBar.position.set(7.5, 1.8, 0);
  rightBar.rotation.y = -Math.PI / 2;
  envScene.add(rightBar);

  const target = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return target.texture;
}

function createBenchGridTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14202e';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(0, y, 512, 1);
  }
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i, 512);
    ctx.moveTo(0, i); ctx.lineTo(512, i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i, 512);
    ctx.moveTo(0, i); ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createSteelHairlineTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b4c2d1';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = 165 + ((y * 19) % 42);
    ctx.fillStyle = `rgb(${shade},${shade + 8},${shade + 18})`;
    ctx.fillRect(0, y, 256, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createRoughnessBumpTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const y = (i * 17) % 256;
    ctx.strokeStyle = i % 2 === 0 ? '#d8d8d8' : '#303030';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + ((i % 3) - 1) * 6);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ============================================================
// 業界標準7ユニットの3Dローポリ機械モデル生成
// ============================================================
function createUnit3D(id, mats) {
  const g = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.88), mats.darkSteel);
  base.position.y = 0.06;
  g.add(base);

  if (id === 'frame') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.82), mats.aluminum);
    top.position.y = 0.56;
    g.add(top);
    for (const [x, z] of [[-0.34, -0.3], [0.34, -0.3], [-0.34, 0.3], [0.34, 0.3]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.11), mats.aluminum);
      leg.position.set(x, 0.32, z);
      g.add(leg);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.07), mats.cyanAccent);
    cross.position.set(0, 0.3, 0.3);
    g.add(cross);
  } else if (id === 'feeder') {
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.22, 18), mats.darkSteel);
    pedestal.position.y = 0.22;
    g.add(pedestal);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.36, 24), mats.polishedSteel);
    bowl.position.y = 0.5;
    g.add(bowl);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.24, 0.37, 20), mats.darkSteel);
    inner.position.y = 0.51;
    g.add(inner);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28 + i * 0.055, 0.028, 8, 22, Math.PI * 1.65), mats.aluminum);
      ring.rotation.x = Math.PI / 2;
      ring.rotation.z = i * 0.6;
      ring.position.y = 0.44 + i * 0.11;
      g.add(ring);
    }
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.14), mats.polishedSteel);
    chute.position.set(0.36, 0.65, 0.08);
    g.add(chute);
    g.userData.vibrateTarget = bowl;
  } else if (id === 'reel') {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.32), mats.darkSteel);
    stand.position.set(0, 0.42, -0.18);
    g.add(stand);
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 0.68, 0.06);
    const flange1 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 24), mats.aluminum);
    flange1.rotation.x = Math.PI / 2;
    flange1.position.z = 0.08;
    const flange2 = flange1.clone();
    flange2.position.z = -0.08;
    const goldCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.14, 20), mats.gold);
    goldCoil.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 12), mats.cyanAccent);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(flange1, flange2, goldCoil, hub);
    g.add(wheelGroup);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.09), mats.gold);
    strip.position.set(0.32, 0.36, 0.06);
    g.add(strip);
    g.userData.spinWheel = wheelGroup;
  } else if (id === 'stitch') {
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.16), mats.aluminum);
    pillarL.position.set(-0.32, 0.56, 0);
    const pillarR = pillarL.clone();
    pillarR.position.x = 0.32;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.32), mats.darkSteel);
    bridge.position.y = 0.98;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.24), mats.polishedSteel);
    head.position.y = 0.68;
    const punch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.09), mats.cyanAccent);
    punch.position.y = 0.44;
    const die = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.36), mats.darkSteel);
    die.position.y = 0.18;
    const ramGroup = new THREE.Group();
    ramGroup.add(head, punch);
    g.add(pillarL, pillarR, bridge, die, ramGroup);
    g.userData.ram = ramGroup;
  } else if (id === 'insert') {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.22), mats.darkSteel);
    post.position.set(0, 0.52, -0.22);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.44, 16), mats.polishedSteel);
    cyl.position.set(0, 0.78, 0.05);
    const rodGroup = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 12), mats.aluminum);
    rod.position.set(0, 0.48, 0.05);
    const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.12), mats.amberAccent);
    jawL.position.set(-0.08, 0.3, 0.05);
    const jawR = jawL.clone();
    jawR.position.x = 0.08;
    rodGroup.add(rod, jawL, jawR);
    g.add(post, cyl, rodGroup);
    g.userData.piston = rodGroup;
  } else if (id === 'gap') {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), mats.darkSteel);
    arm.position.set(0, 0.54, -0.26);
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.26), mats.darkSteel);
    camBody.position.set(0, 0.84, 0.02);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 16), mats.polishedSteel);
    lens.position.set(0, 0.64, 0.02);
    const ringLight = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.036, 10, 24), mats.cyanGlow);
    ringLight.rotation.x = Math.PI / 2;
    ringLight.position.set(0, 0.52, 0.02);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.38, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    cone.position.set(0, 0.33, 0.02);
    g.add(arm, camBody, lens, ringLight, cone);
    g.userData.scanCone = cone;
  } else {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.34), mats.darkSteel);
    track.position.set(-0.18, 0.22, 0);
    const reelGroup = new THREE.Group();
    reelGroup.position.set(0.24, 0.58, 0);
    const disc1 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.035, 24), mats.aluminum);
    disc1.rotation.x = Math.PI / 2;
    disc1.position.z = 0.09;
    const disc2 = disc1.clone();
    disc2.position.z = -0.09;
    const tapeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.15, 20), mats.cyanAccent);
    tapeCore.rotation.x = Math.PI / 2;
    reelGroup.add(disc1, disc2, tapeCore);
    g.add(track, reelGroup);
    g.userData.spinWheel = reelGroup;
  }

  // 本締め済ボルト表示用（完了ユニットにのみ表示）
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0, 0.16, 0.34);
  const boltHead = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 6), mats.polishedSteel);
  const hexHole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.11, 6), mats.blackResin);
  boltGroup.add(boltHead, hexHole);
  boltGroup.visible = false;
  g.add(boltGroup);
  g.userData.bolt = boltGroup;

  return g;
}

// ============================================================
// 3D ワークベンチ本体（単一 WebGLContext 再利用・ResizeObserver 対応）
// ============================================================
export function createWorkbench3D() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  if (!renderer || !renderer.getContext()) return null;

  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.domElement.className = 'webgl-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b131d);
  scene.fog = new THREE.Fog(0x0b131d, 10, 26);

  const envMap = createCleanroomEnvMap(renderer);
  scene.environment = envMap;

  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 45);
  camera.position.set(0, 3.8, 5.2);
  const camTargetPos = new THREE.Vector3(0, 3.8, 5.2);
  const camLookCurrent = new THREE.Vector3(0, 0.4, 0);
  const camLookTarget = new THREE.Vector3(0, 0.4, 0);

  // クリーンルーム照明
  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x162230, 0.92);
  scene.add(hemi);
  const keyLight = new THREE.DirectionalLight(0xf0f9ff, 2.15);
  keyLight.position.set(3.5, 7.5, 4.5);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
  rimLight.position.set(-5.0, 4.2, -3.5);
  scene.add(rimLight);
  const warnLight = new THREE.PointLight(0xef4444, 0, 8);
  warnLight.position.set(0, 2.2, 1.8);
  scene.add(warnLight);

  const benchTex = createBenchGridTexture();
  const hairlineTex = createSteelHairlineTexture();
  const bumpTex = createRoughnessBumpTexture();

  const mats = {
    bench: new THREE.MeshStandardMaterial({ map: benchTex, metalness: 0.35, roughness: 0.55 }),
    aluminum: new THREE.MeshStandardMaterial({ color: 0xc2d0de, metalness: 0.82, roughness: 0.28 }),
    polishedSteel: new THREE.MeshStandardMaterial({ color: 0xdbe6f2, map: hairlineTex, metalness: 0.9, roughness: 0.18 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.68, roughness: 0.42 }),
    blackResin: new THREE.MeshStandardMaterial({ color: 0x151a22, metalness: 0.12, roughness: 0.58 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.96, roughness: 0.16 }),
    cyanAccent: new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.3 }),
    cyanGlow: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.2 }),
    greenGlow: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.1, roughness: 0.25 }),
    amberAccent: new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5, roughness: 0.35 }),
    redAccent: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.6, roughness: 0.35 })
  };

  // 共通クリーンルーム精密作業台
  const benchPlate = new THREE.Mesh(new THREE.BoxGeometry(18, 0.3, 10), mats.bench);
  benchPlate.position.y = -0.15;
  scene.add(benchPlate);

  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 9),
    new THREE.MeshStandardMaterial({ color: 0x111c2a, metalness: 0.2, roughness: 0.78 })
  );
  backWall.position.set(0, 4.2, -4.6);
  scene.add(backWall);

  const ledBar = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 0.12, 0.24),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  ledBar.position.set(0, 4.8, -1.6);
  scene.add(ledBar);

  const groups = {
    degrease: new THREE.Group(),
    assembly: new THREE.Group(),
    height_gap: new THREE.Group(),
    inspect: new THREE.Group(),
    polish: new THREE.Group(),
    emboss: new THREE.Group()
  };
  Object.values(groups).forEach(g => {
    g.visible = false;
    scene.add(g);
  });

  // ============================================================
  // 工程1：アルミ缶（洗浄バット）＋アイソゾール液面＋3Dブラシ＋3Dエアガン
  // ============================================================
  const vatGroup = new THREE.Group();
  const vatMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.24 });
  const vatInnerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.35 });
  const vatBottom = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 2.05), vatInnerMat);
  vatBottom.position.y = 0.04;
  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.68, 0.08), vatMat);
  wallBack.position.set(0, 0.34, -1.0);
  const wallFront = new THREE.Mesh(
    new THREE.BoxGeometry(3.28, 0.68, 0.06),
    new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, metalness: 0.4, roughness: 0.2, transparent: true, opacity: 0.42 })
  );
  wallFront.position.set(0, 0.34, 1.0);
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 2.04), vatMat);
  wallLeft.position.set(-1.6, 0.34, 0);
  const wallRight = wallLeft.clone();
  wallRight.position.x = 1.6;
  // アルミ缶の上縁リム
  const rimF = new THREE.Mesh(new THREE.BoxGeometry(3.34, 0.05, 0.11), mats.polishedSteel);
  rimF.position.set(0, 0.69, 1.0);
  const rimB = rimF.clone();
  rimB.position.z = -1.0;
  vatGroup.add(vatBottom, wallBack, wallFront, wallLeft, wallRight, rimF, rimB);

  // 半透明アイソゾール液面
  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.38,
    clearcoat: 1.0
  });
  const liquidVol = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.48, 1.92), liquidMat);
  liquidVol.position.y = 0.32;
  vatGroup.add(liquidVol);

  // 浸漬時の波紋リング
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const rippleRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.43, 28), rippleMat);
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.y = 0.57;
  rippleRing.visible = false;
  vatGroup.add(rippleRing);
  groups.degrease.add(vatGroup);

  // 脱脂対象3D金属パーツ（面取りSKD11ブロック＋4隅ザグリ穴＋中央溝＋油膜）
  const degPartGroup = new THREE.Group();
  const degSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd8e6,
    map: hairlineTex,
    metalness: 0.9,
    roughness: 0.56
  });
  const blockShape = new THREE.Shape();
  const bw = 2.15, bd = 1.2, ch = 0.14;
  blockShape.moveTo(-bw / 2 + ch, -bd / 2);
  blockShape.lineTo(bw / 2 - ch, -bd / 2);
  blockShape.lineTo(bw / 2, -bd / 2 + ch);
  blockShape.lineTo(bw / 2, bd / 2 - ch);
  blockShape.lineTo(bw / 2 - ch, bd / 2);
  blockShape.lineTo(-bw / 2 + ch, bd / 2);
  blockShape.lineTo(-bw / 2, bd / 2 - ch);
  blockShape.lineTo(-bw / 2, -bd / 2 + ch);
  blockShape.closePath();

  const degBlockGeo = new THREE.ExtrudeGeometry(blockShape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 2
  });
  degBlockGeo.rotateX(-Math.PI / 2);
  const degBlock = new THREE.Mesh(degBlockGeo, degSteelMat);
  degBlock.position.y = 0.035;
  degPartGroup.add(degBlock);

  const degSlot = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.045, 0.22), mats.darkSteel);
  degSlot.position.set(0, 0.32, 0);
  degPartGroup.add(degSlot);

  for (const [hx, hz] of [[-0.82, -0.36], [0.82, -0.36], [-0.82, 0.36], [0.82, 0.36]]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.035, 16), mats.aluminum);
    collar.position.set(hx, 0.325, hz);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 14), mats.blackResin);
    bore.position.set(hx, 0.33, hz);
    degPartGroup.add(collar, bore);
  }

  const oilMat = new THREE.MeshPhysicalMaterial({
    color: 0xb4690e,
    metalness: 0.15,
    roughness: 0.22,
    transparent: true,
    opacity: 0.68,
    clearcoat: 1.0
  });
  const oilLayer = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.02, 1.08), oilMat);
  oilLayer.position.y = 0.34;
  degPartGroup.add(oilLayer);

  // 引き上げ時の濡れ液滴（エアガンで吹き飛ぶ対象）
  const wetDrops = [];
  const dropGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 18; i++) {
    const d = new THREE.Mesh(dropGeo, dropMat);
    const a = i * 2.399;
    const r = 0.18 + (i % 6) * 0.13;
    d.position.set(Math.cos(a) * r * 1.15, 0.36, Math.sin(a) * r * 0.62);
    d.visible = false;
    degPartGroup.add(d);
    wetDrops.push(d);
  }
  degPartGroup.position.y = 1.05;
  groups.degrease.add(degPartGroup);

  // 3D 洗浄ブラシ（持ち手＋毛束ヘッド）
  const brushGroup = new THREE.Group();
  const brushHandle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.95), mats.amberAccent);
  brushHandle.position.set(0, 0.36, 0.32);
  brushHandle.rotation.x = 0.22;
  const brushHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.38), mats.darkSteel);
  brushHead.position.set(0, 0.22, -0.05);
  const bristles = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.2, 0.36),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.92 })
  );
  bristles.position.set(0, 0.08, -0.05);
  brushGroup.add(brushHandle, brushHead, bristles);
  brushGroup.visible = false;
  groups.degrease.add(brushGroup);

  // 3D エアガンノズル（圧縮エアブロー）
  const airGunGroup = new THREE.Group();
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.52), mats.cyanAccent);
  gunBody.position.set(0.85, 1.32, 0.22);
  gunBody.rotation.y = -0.35;
  const gunGrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.22), mats.darkSteel);
  gunGrip.position.set(0.95, 1.06, 0.35);
  gunGrip.rotation.set(0.2, -0.35, 0);
  const gunNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.72, 12), mats.polishedSteel);
  gunNozzle.rotation.z = Math.PI / 2;
  gunNozzle.rotation.y = 0.35;
  gunNozzle.position.set(0.38, 1.32, 0.06);
  const airCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 1.15, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
  );
  airCone.rotation.z = -Math.PI / 2;
  airCone.position.set(-0.35, 1.24, 0);
  airCone.visible = false;
  airGunGroup.add(gunBody, gunGrip, gunNozzle, airCone);
  airGunGroup.visible = false;
  groups.degrease.add(airGunGroup);

  // 液中気泡＆エア飛沫パーティクルプール
  const degParticles = [];
  const pGeo = new THREE.SphereGeometry(0.034, 7, 7);
  for (let i = 0; i < 24; i++) {
    const pm = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 }));
    pm.visible = false;
    groups.degrease.add(pm);
    degParticles.push(pm);
  }
  let degPartY = 1.05;

  // ============================================================
  // 工程2：3D 7ユニット自動機組立＋空スロット明確化＋リアルタイム径×長さ3Dボルト＆穴比較
  // ============================================================
  const asmBasePlate = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.16, 1.75), mats.aluminum);
  asmBasePlate.position.y = 0.08;
  groups.assembly.add(asmBasePlate);

  const asmSlotsGroup = new THREE.Group();
  groups.assembly.add(asmSlotsGroup);

  // ボルト選定・締付クローズアップ用の断面ザグリ穴＋ライブサイズ可変3Dボルト＋PB六角レンチ
  const boltCloseupGroup = new THREE.Group();
  const boreFlange = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.44), mats.darkSteel);
  boreFlange.position.set(0, 0.28, 0.14);
  // 穴の深さ・径を視覚的に見せるカットアウト溝（前面開放）
  const boreCavity = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.36, 16),
    new THREE.MeshStandardMaterial({ color: 0x05090f, metalness: 0.2, roughness: 0.9 })
  );
  boreCavity.position.set(0, 0.36, 0.22);
  const boreRimRing = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 8, 20), mats.cyanGlow);
  boreRimRing.rotation.x = Math.PI / 2;
  boreRimRing.position.set(0, 0.565, 0.22);
  const boreDepthMarker = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.04), mats.amberAccent);
  boreDepthMarker.position.set(0.24, 0.22, 0.36);
  boltCloseupGroup.add(boreFlange, boreCavity, boreRimRing, boreDepthMarker);

  // ライブサイズ可変3D六角穴付ボルト
  const previewBoltGroup = new THREE.Group();
  const previewHead = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.11, 6), mats.polishedSteel);
  previewHead.position.y = 0.055;
  const previewSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 6), mats.blackResin);
  previewSocket.position.y = 0.06;
  const previewShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1, 16), mats.aluminum);
  previewShaft.position.y = -0.5;
  previewBoltGroup.add(previewHead, previewSocket, previewShaft);
  boltCloseupGroup.add(previewBoltGroup);

  // 3D PB六角レンチ
  const wrenchPivot = new THREE.Group();
  const wrenchShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), mats.polishedSteel);
  wrenchShaft.position.y = 0.21;
  const wrenchArm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.78, 6), mats.cyanAccent);
  wrenchArm.rotation.z = Math.PI / 2;
  wrenchArm.position.set(0.39, 0.42, 0);
  wrenchPivot.add(wrenchShaft, wrenchArm);
  boltCloseupGroup.add(wrenchPivot);

  boltCloseupGroup.visible = false;
  groups.assembly.add(boltCloseupGroup);

  let builtAsmKey = '';
  const asmUnitMeshes = new Map();
  const asmPadMeshes = new Map();

  function ensureAssemblyMeshes(assembly) {
    const key = assembly.units.map(u => u.id).join(',');
    if (key === builtAsmKey) return;
    builtAsmKey = key;
    asmSlotsGroup.clear();
    asmUnitMeshes.clear();
    asmPadMeshes.clear();

    const count = assembly.units.length;
    const span = count <= 4 ? 4.4 : 6.2;
    assembly.units.forEach((u, idx) => {
      const x = count === 1 ? 0 : -span / 2 + (span * idx) / (count - 1);
      // 未配置時は薄い枠線プレート＋ボルト穴（配置済3Dユニットと明確に区別）
      const padGroup = new THREE.Group();
      padGroup.position.set(x, 0.165, 0);
      const borderMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
      const plateMat = new THREE.MeshStandardMaterial({ color: 0x0d1724, emissive: 0x0b253a, emissiveIntensity: 0.25, roughness: 0.7 });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.015, 0.84), plateMat);
      const frameMesh = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.86, 0.02, 0.86)),
        new THREE.LineBasicMaterial({ color: 0x38bdf8 })
      );
      const emptyHole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 12), mats.blackResin);
      emptyHole.position.set(0, 0.005, 0.28);
      padGroup.add(pad, frameMesh, emptyHole);
      padGroup.userData = { pad, frameMesh, borderMat };
      asmSlotsGroup.add(padGroup);
      asmPadMeshes.set(u.id, padGroup);

      const unitMesh = createUnit3D(u.id, mats);
      unitMesh.position.set(x, 0.17, 0);
      unitMesh.scale.setScalar(count <= 4 ? 1.0 : 0.84);
      unitMesh.visible = false;
      asmSlotsGroup.add(unitMesh);
      asmUnitMeshes.set(u.id, unitMesh);
    });
  }

  // ============================================================
  // 工程3：3D 精密定盤＋ブロックゲージ積層＋ハイトゲージ＆ピック＋シック隙間
  // ============================================================
  const granitePlate = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.24, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.25, roughness: 0.25 })
  );
  granitePlate.position.y = 0.12;
  groups.height_gap.add(granitePlate);

  const blockStackGroup = new THREE.Group();
  blockStackGroup.position.set(-1.05, 0.24, 0);
  groups.height_gap.add(blockStackGroup);

  const hgBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.75), mats.darkSteel);
  hgBase.position.set(0.3, 0.33, -0.1);
  const hgCol = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.25, 0.12), mats.polishedSteel);
  hgCol.position.set(0.3, 1.45, -0.1);
  const hgArmGroup = new THREE.Group();
  const hgSlider = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), mats.darkSteel);
  hgSlider.position.set(0.3, 0, -0.1);
  const hgBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.08), mats.aluminum);
  hgBar.position.set(-0.25, 0, -0.05);
  const pickBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 20), mats.cyanAccent);
  pickBody.rotation.x = Math.PI / 2;
  pickBody.position.set(-0.78, 0.04, 0.04);
  const pickStylus = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8), mats.amberAccent);
  pickStylus.rotation.z = 1.15;
  pickStylus.position.set(-0.96, -0.1, 0.02);
  const stylusTip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.redAccent);
  stylusTip.position.set(-1.14, -0.18, 0.02);
  hgArmGroup.add(hgSlider, hgBar, pickBody, pickStylus, stylusTip);
  hgArmGroup.position.y = 1.3;
  groups.height_gap.add(hgBase, hgCol, hgArmGroup);

  const gapFixture = new THREE.Group();
  gapFixture.position.set(-0.55, 0.24, 0.1);
  const gapLower = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.38, 0.9), mats.darkSteel);
  gapLower.position.y = 0.19;
  const gapUpper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.38, 0.9), mats.polishedSteel);
  gapUpper.position.y = 0.72;
  const feelerLeafMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.12 });
  const feelerLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.36), feelerLeafMat);
  feelerLeaf.position.set(-1.8, 0.455, 0);
  const feelerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.44), mats.cyanAccent);
  feelerHandle.position.set(-0.82, 0, 0);
  feelerLeaf.add(feelerHandle);
  gapFixture.add(gapLower, gapUpper, feelerLeaf);
  gapFixture.visible = false;
  groups.height_gap.add(gapFixture);

  let lastBlockSig = '';
  function syncBlockMeshes(blocks, targetHeightMm) {
    const sig = `${targetHeightMm}:${blocks.join(',')}`;
    if (sig === lastBlockSig) return;
    lastBlockSig = sig;
    blockStackGroup.clear();
    let y = 0;
    const scaleY = 1.45 / Math.max(20, targetHeightMm);
    blocks.forEach((mm, idx) => {
      const h = Math.max(0.048, mm * scaleY);
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, h - 0.004, 0.46),
        idx % 2 === 0 ? mats.polishedSteel : mats.aluminum
      );
      b.position.y = y + h / 2;
      blockStackGroup.add(b);
      y += h;
    });
  }

  // ============================================================
  // 工程4：3D 搬送レール＆ピンセット採取＋3D FPCコネクタ顕微鏡ステージ
  // ============================================================
  const inspectRailGroup = new THREE.Group();
  const inspRail = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 0.9), mats.darkSteel);
  inspRail.position.y = 0.07;
  inspectRailGroup.add(inspRail);
  const flowingConnectors = [];
  for (let i = 0; i < 6; i++) {
    const fc = new THREE.Group();
    const hBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.48), mats.blackResin);
    const pins = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.42), mats.gold);
    pins.position.set(0.28, -0.02, 0);
    fc.add(hBody, pins);
    fc.position.set(-2.5 + i * 1.1, 0.21, 0);
    inspectRailGroup.add(fc);
    flowingConnectors.push(fc);
  }
  const tweezersGroup = new THREE.Group();
  const twL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.4, 0.08), mats.polishedSteel);
  twL.rotation.z = 0.08;
  twL.position.set(-0.08, 0.7, 0);
  const twR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.4, 0.08), mats.polishedSteel);
  twR.rotation.z = -0.08;
  twR.position.set(0.08, 0.7, 0);
  tweezersGroup.add(twL, twR);
  tweezersGroup.position.set(0, 1.2, 0);
  inspectRailGroup.add(tweezersGroup);
  groups.inspect.add(inspectRailGroup);

  const microStageGroup = new THREE.Group();
  const stagePlate = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.7, 0.12, 32), mats.darkSteel);
  stagePlate.position.y = -0.06;
  microStageGroup.add(stagePlate);

  const fpcGroup = new THREE.Group();
  const fpcBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 1.65), mats.blackResin);
  fpcBody.position.set(-0.42, 0.14, 0);
  fpcGroup.add(fpcBody);
  const ribTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 0.24), mats.darkSteel);
  ribTop.position.set(-0.42, 0.29, -0.62);
  const ribBot = ribTop.clone();
  ribBot.position.z = 0.62;
  const centerMold = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.92), new THREE.MeshStandardMaterial({ color: 0x262f3d, roughness: 0.5 }));
  centerMold.position.set(-0.42, 0.29, 0);
  fpcGroup.add(ribTop, ribBot, centerMold);

  for (let i = 0; i < 10; i++) {
    const z = -0.68 + (1.36 * i) / 9;
    const lead = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.075, 0.075), mats.gold);
    lead.position.set(0.74, 0.12, z);
    const bend = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.075), mats.gold);
    bend.position.set(1.28, 0.06, z);
    fpcGroup.add(lead, bend);
  }
  microStageGroup.add(fpcGroup);
  microStageGroup.visible = false;
  groups.inspect.add(microStageGroup);

  // ============================================================
  // 工程5：3D 精密研磨ワーク＆6種工具追従＆火花パーティクル
  // ============================================================
  const polishMat = new THREE.MeshStandardMaterial({
    color: 0xd0dce8,
    map: hairlineTex,
    bumpMap: bumpTex,
    bumpScale: 0.04,
    metalness: 0.92,
    roughness: 0.72
  });
  const polishPiece = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 1.5), polishMat);
  polishPiece.position.y = 0.225;
  groups.polish.add(polishPiece);

  const tool3DMap = {};
  const makeTool3D = id => {
    const tg = new THREE.Group();
    if (id === 'diamond_file') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 1.25), mats.polishedSteel);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.55, 12), mats.redAccent);
      handle.rotation.x = Math.PI / 2;
      handle.position.z = 0.85;
      tg.add(blade, handle);
    } else if (id === 'oil_stone') {
      tg.add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 0.34), mats.darkSteel));
    } else if (id === 'fiber_stone') {
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 1.1), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
      stick.rotation.x = 0.35;
      tg.add(stick);
    } else if (id === 'arkansas_stone') {
      tg.add(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.32), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.08 })));
    } else if (id === 'router') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.95, 14), mats.darkSteel);
      body.rotation.x = 0.55;
      body.position.set(0, 0.44, 0.28);
      const bit = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 12), mats.amberAccent);
      bit.rotation.x = Math.PI;
      bit.position.y = 0.1;
      tg.add(body, bit);
      tg.userData.spinBit = bit;
    } else {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.18, 24),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65, metalness: 0.15 })
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.y = 0.42;
      const arbor = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 12), mats.polishedSteel);
      arbor.rotation.z = Math.PI / 2;
      arbor.position.y = 0.42;
      tg.add(wheel, arbor);
      tg.userData.spinWheel = wheel;
    }
    tg.visible = false;
    groups.polish.add(tg);
    return tg;
  };
  for (const tid of ['diamond_file', 'oil_stone', 'fiber_stone', 'arkansas_stone', 'router', 'bench_grinder']) {
    tool3DMap[tid] = makeTool3D(tid);
  }

  const sparkPool = [];
  const spGeo = new THREE.SphereGeometry(0.028, 6, 6);
  for (let i = 0; i < 28; i++) {
    const sm = new THREE.Mesh(spGeo, new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    sm.visible = false;
    groups.polish.add(sm);
    sparkPool.push({ mesh: sm, vx: 0, vy: 0, vz: 0, life: 0 });
  }

  // ============================================================
  // 工程6：完成3D自動機稼働＋エンボステープ＆巻取リール
  // ============================================================
  const embossMachineGroup = new THREE.Group();
  groups.emboss.add(embossMachineGroup);

  const embBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 1.8), mats.aluminum);
  embBase.position.y = 0.09;
  embossMachineGroup.add(embBase);

  const embUnitsGroup = new THREE.Group();
  embossMachineGroup.add(embUnitsGroup);
  let builtEmbKey = '';
  let embUnits = [];

  function ensureEmbossUnits(unitIds) {
    const ids = unitIds && unitIds.length ? unitIds : ['frame', 'feeder', 'reel', 'stitch', 'insert', 'gap', 'emboss'];
    const key = ids.join(',');
    if (key === builtEmbKey) return;
    builtEmbKey = key;
    embUnitsGroup.clear();
    embUnits = [];
    const span = ids.length <= 4 ? 4.2 : 5.5;
    ids.forEach((id, idx) => {
      const x = ids.length === 1 ? 0 : -span / 2 + (span * idx) / (ids.length - 1);
      const u = createUnit3D(id, mats);
      u.position.set(x, 0.18, -0.18);
      u.scale.setScalar(ids.length <= 4 ? 0.88 : 0.76);
      if (u.userData.bolt) u.userData.bolt.visible = true;
      embUnitsGroup.add(u);
      embUnits.push(u);
    });
  }
  ensureEmbossUnits();

  const tapeRail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.07, 0.46), mats.darkSteel);
  tapeRail.position.set(-0.4, 0.24, 0.56);
  embossMachineGroup.add(tapeRail);

  const embPockets = [];
  for (let i = 0; i < 10; i++) {
    const p = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.3), mats.blackResin);
    const gold = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.22), mats.gold);
    gold.position.set(0.08, 0.04, 0);
    p.add(box, gold);
    p.position.set(-2.8 + i * 0.54, 0.3, 0.56);
    embossMachineGroup.add(p);
    embPockets.push(p);
  }

  const bigReelGroup = new THREE.Group();
  bigReelGroup.position.set(2.85, 0.72, 0.56);
  const bigFlange1 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.04, 28), mats.aluminum);
  bigFlange1.rotation.x = Math.PI / 2;
  bigFlange1.position.z = 0.16;
  const bigFlange2 = bigFlange1.clone();
  bigFlange2.position.z = -0.16;
  const bigCore = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.28, 24), mats.cyanAccent);
  bigCore.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.06), mats.darkSteel);
    spoke.rotation.z = (i * Math.PI) / 3;
    spoke.position.z = 0.18;
    bigReelGroup.add(spoke);
  }
  bigReelGroup.add(bigFlange1, bigFlange2, bigCore);
  embossMachineGroup.add(bigReelGroup);

  const laserMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.75 });
  const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), laserMat);
  laserBeam.position.set(0.65, 0.72, 0.56);
  embossMachineGroup.add(laserBeam);

  // ============================================================
  // ResizeObserver ＆ ウィンドウリサイズ追従（アスペクト比歪みゼロ）
  // ============================================================
  let activeMode = '';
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
    window.addEventListener('orientationchange', resizeToParent, { passive: true });
  }

  function showMode(mode) {
    if (activeMode !== mode) {
      activeMode = mode;
      Object.entries(groups).forEach(([k, g]) => { g.visible = k === mode; });
    }
  }

  function updateCamera(nowMs, sway = 0.06) {
    const t = nowMs * 0.0008;
    camera.position.lerp(camTargetPos, 0.14);
    camLookCurrent.lerp(camLookTarget, 0.14);
    camera.position.x += Math.sin(t) * sway * 0.035;
    camera.lookAt(camLookCurrent);
  }

  function emitPolishSparks3D(worldX, worldZ, toolId) {
    const colorHex = toolId === 'bench_grinder'
      ? 0x4ade80
      : toolId === 'diamond_file' || toolId === 'router'
        ? 0xfbbf24
        : 0xbae6fd;
    let spawned = 0;
    for (const p of sparkPool) {
      if (p.life <= 0) {
        p.life = 1;
        p.mesh.visible = true;
        p.mesh.material.color.setHex(colorHex);
        p.mesh.position.set(worldX, 0.5, worldZ);
        p.vx = (Math.random() - 0.5) * 0.09;
        p.vy = 0.04 + Math.random() * 0.07;
        p.vz = (Math.random() - 0.5) * 0.09;
        spawned++;
        if (spawned >= 4) break;
      }
    }
  }

  return {
    available: true,
    domElement: renderer.domElement,
    getAspect() {
      return camera.aspect;
    },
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
    emitPolishSparks(normX, normY, toolId) {
      const wx = (normX - 0.5) * 2.4;
      const wz = (normY - 0.5) * 1.25;
      emitPolishSparks3D(wx, wz, toolId);
    },
    renderDegrease(part, pointerPos, airBlowing, dipRippleAge, nowMs) {
      showMode('degrease');
      resizeToParent();
      camTargetPos.set(0.18, 2.55, 3.05);
      camLookTarget.set(0, 0.58, 0);
      updateCamera(nowMs, 0.08);

      // パーツの高さ遷移（dip前:上待機 → brush中:アルミ缶液中 → air/done:引き上げ）
      const targetY = !part.dipped ? 1.15 : part.stage === 'brush' ? 0.12 : 0.96;
      degPartY += (targetY - degPartY) * 0.16;
      degPartGroup.position.y = degPartY;

      const brushRatio = part.brushProgress / 100;
      const dryRatio = part.dryProgress / 100;
      degSteelMat.roughness = 0.62 - brushRatio * 0.34 - dryRatio * 0.18;
      oilMat.opacity = Math.max(0, (1 - brushRatio) * 0.68);
      oilLayer.visible = oilMat.opacity > 0.02;

      // 液面の濁り（油が溶け出す演出）
      liquidMat.color.setHex(brushRatio > 0.25 && part.stage === 'brush' ? 0x2e88b8 : 0x38bdf8);

      // 浸漬時の波紋リング
      if (dipRippleAge >= 0 && dipRippleAge < 1) {
        rippleRing.visible = true;
        const sc = 0.5 + dipRippleAge * 2.2;
        rippleRing.scale.set(sc, sc, 1);
        rippleMat.opacity = (1 - dipRippleAge) * 0.72;
      } else {
        rippleRing.visible = false;
      }

      // 引き上げ後の濡れ液滴（エアガン乾燥で減少）
      const showDrops = part.stage === 'air' && dryRatio < 0.98;
      wetDrops.forEach((d, idx) => {
        d.visible = showDrops && idx < Math.round((1 - dryRatio) * wetDrops.length);
      });

      // 3D ブラシ（液中ブラシ洗い時にポインタ追従）
      if (part.stage === 'brush' && pointerPos) {
        brushGroup.visible = true;
        brushGroup.position.set(
          (pointerPos.x - 0.5) * 2.0,
          0.34 + Math.sin(nowMs * 0.025) * 0.03,
          (pointerPos.y - 0.5) * 1.05
        );
        brushGroup.rotation.y = Math.sin(nowMs * 0.018) * 0.15;
      } else {
        brushGroup.visible = false;
      }

      // 3D エアガン（エア乾燥ステージで表示）
      airGunGroup.visible = part.stage === 'air';
      airCone.visible = part.stage === 'air' && Boolean(airBlowing);
      if (airGunGroup.visible) {
        airGunGroup.position.y = Math.sin(nowMs * 0.008) * 0.04;
        if (airBlowing) {
          airCone.scale.set(1 + Math.sin(nowMs * 0.05) * 0.12, 1, 1);
        }
      }

      // 気泡＆エア飛沫パーティクル
      degParticles.forEach((pm, idx) => {
        if (part.stage === 'brush') {
          pm.visible = true;
          const phase = ((nowMs * 0.0012 + idx * 0.17) % 1);
          const a = idx * 2.399;
          const r = 0.25 + (idx % 6) * 0.16;
          pm.position.set(Math.cos(a) * r * 1.2, 0.16 + phase * 0.42, Math.sin(a) * r * 0.7);
          pm.material.color.setHex(idx % 3 === 0 ? 0xf59e0b : 0xbae6fd);
          pm.scale.setScalar(0.75);
        } else if (part.stage === 'air' && airBlowing) {
          pm.visible = true;
          const phase = ((nowMs * 0.0038 + idx * 0.13) % 1);
          pm.position.set(
            0.35 - phase * 2.2,
            1.1 + ((idx % 5) - 2) * 0.12 + phase * 0.25,
            ((idx % 7) - 3) * 0.18
          );
          pm.material.color.setHex(0xe0f2fe);
          pm.scale.setScalar(Math.max(0.2, 1 - phase));
        } else {
          pm.visible = false;
        }
      });

      warnLight.intensity = 0;
      renderer.render(scene, camera);
    },
    renderAssembly(assembly, expectedUnit, guided, torqueValue, torqueRunning, wrenchAngle, boltFeedback, nowMs) {
      showMode('assembly');
      resizeToParent();
      ensureAssemblyMeshes(assembly);

      const activeUnit = assembly.units.find(u => u.id === assembly.activeUnitId && u.placed);
      const needsBolt = activeUnit && (!activeUnit.bolted || !activeUnit.boltMatched || activeUnit.torqueStatus !== 'optimal');

      assembly.units.forEach(u => {
        const mesh = asmUnitMeshes.get(u.id);
        const padGroup = asmPadMeshes.get(u.id);
        if (!mesh || !padGroup) return;

        // 配置済みユニットのみ3D表示（未配置は空スロット枠のみ）
        mesh.visible = u.placed;
        const isDone = u.placed && u.boltMatched && u.bolted && u.torqueStatus === 'optimal';
        const isGuided = guided && expectedUnit?.id === u.id;

        if (mesh.userData.bolt) {
          mesh.userData.bolt.visible = isDone;
        }

        const { pad, frameMesh } = padGroup.userData;
        pad.material.emissive.setHex(isDone ? 0x15803d : isGuided ? 0x0284c7 : u.placed ? 0x0c4a6e : 0x08131f);
        pad.material.emissiveIntensity = isDone ? 1.1 : isGuided ? 0.95 : u.placed ? 0.45 : 0.15;
        frameMesh.material.color.setHex(isDone ? 0x22c55e : isGuided ? 0x38bdf8 : u.placed ? 0x64748b : 0x334155);
      });

      let flashRed = 0;
      if (needsBolt && asmUnitMeshes.has(activeUnit.id)) {
        const um = asmUnitMeshes.get(activeUnit.id);
        boltCloseupGroup.visible = true;
        boltCloseupGroup.position.set(um.position.x, 0.16, 0.36);

        // 指定穴の径と深さを実寸比率で反映
        const reqD = BOLT_DIAMETER_MM[activeUnit.boltDiameter] || 4.0;
        const reqL = activeUnit.boltLength || 8;
        const reqRadius = 0.03 + reqD * 0.015;
        const reqDepth = 0.11 + reqL * 0.025;

        boreCavity.scale.set(reqRadius / 0.08, reqDepth / 0.36, reqRadius / 0.08);
        boreCavity.position.y = 0.56 - reqDepth / 2;
        boreRimRing.scale.setScalar(reqRadius / 0.085);
        boreDepthMarker.position.y = 0.56 - reqDepth;

        // 選択中ボルトの径×長さをリアルタイム反映
        const selD = BOLT_DIAMETER_MM[activeUnit.selectedDiameter] || 4.0;
        const selL = activeUnit.selectedLength || 8;
        const selRadius = 0.03 + selD * 0.015;
        const selLen = 0.11 + selL * 0.025;

        previewHead.scale.set(selRadius * 1.48, 1, selRadius * 1.48);
        previewSocket.scale.set(selRadius * 0.85, 1, selRadius * 0.85);
        previewShaft.scale.set(selRadius, selLen, selRadius);
        previewShaft.position.y = -selLen / 2;

        // 不一致フィードバック演出（4パターン）または本締め沈み込み
        let boltY = 0.64 + selLen * 0.22;
        let boltRotZ = 0;
        let boltRotY = wrenchAngle;
        let showWrench = torqueRunning;

        if (boltFeedback && boltFeedback.age < 1) {
          const f = boltFeedback.age;
          const shake = Math.sin(f * Math.PI * 6) * (1 - f);
          flashRed = (1 - f) * 3.5;
          showWrench = false;
          if (boltFeedback.reason === 'too_thick') {
            boltY = 0.62 + selLen + Math.abs(Math.sin(f * Math.PI * 3)) * 0.18;
            boltRotZ = shake * 0.25;
          } else if (boltFeedback.reason === 'too_thin') {
            boltY = 0.57;
            boltRotZ = shake * 0.42;
            boltRotY = f * Math.PI * 8;
          } else if (boltFeedback.reason === 'too_long') {
            // 底突きして頭が大きく浮き上がる
            boltY = 0.56 - reqDepth + selLen + 0.04;
            boltRotZ = shake * 0.08;
          } else if (boltFeedback.reason === 'too_short') {
            boltY = 0.66 + Math.sin(f * Math.PI) * 0.16;
            boltRotZ = shake * 0.3;
          }
        } else if (torqueRunning) {
          const sink = (torqueValue / 100) * 0.14;
          boltY = 0.69 - sink;
        }

        previewBoltGroup.position.set(0, boltY, 0.22);
        previewBoltGroup.rotation.set(0, boltRotY, boltRotZ);

        wrenchPivot.visible = showWrench;
        if (showWrench) {
          const wScale = 0.65 + (selD / 6) * 0.55;
          wrenchPivot.scale.setScalar(wScale);
          wrenchPivot.position.set(0, boltY + 0.09, 0.22);
          wrenchPivot.rotation.y = wrenchAngle;
        }

        camTargetPos.set(um.position.x + 0.45, 1.48, 2.28);
        camLookTarget.set(um.position.x, 0.58, 0.38);
      } else {
        boltCloseupGroup.visible = false;
        const wideZ = assembly.units.length > 4 ? 5.9 : 4.6;
        camTargetPos.set(0, 2.85, wideZ);
        camLookTarget.set(0, 0.35, 0);
      }

      updateCamera(nowMs, needsBolt ? 0.02 : 0.07);
      warnLight.intensity = flashRed;
      renderer.render(scene, camera);
    },
    renderHeightGap(heightGap, displayErrorMm, gapSlideProgress, nowMs) {
      showMode('height_gap');
      resizeToParent();
      const isGap = heightGap.activeTab === 'gap';

      blockStackGroup.visible = !isGap;
      hgBase.visible = !isGap;
      hgCol.visible = !isGap;
      hgArmGroup.visible = !isGap;
      gapFixture.visible = isGap;

      if (!isGap) {
        syncBlockMeshes(heightGap.selectedBlocks || [], heightGap.targetHeightMm);
        const targetStackH = 0.24 + 1.45;
        hgArmGroup.position.y = Math.max(0.45, targetStackH + 0.16 - displayErrorMm * 3.8);
        camTargetPos.set(0.65, 1.95, 3.85);
        camLookTarget.set(0.35, 0.9, 0);
      } else {
        const st = heightGap.gapStatus;
        const slide = Math.min(1, gapSlideProgress);
        const startX = -1.75;
        const targetX = heightGap.testedGapMm === null
          ? -1.65
          : st === 'tight'
            ? -1.15 + Math.sin(slide * Math.PI) * 0.14
            : -0.25;
        feelerLeaf.position.x = startX + (targetX - startX) * slide;
        feelerLeaf.position.y = st === 'loose' ? 0.455 + Math.sin(nowMs * 0.015) * 0.025 : 0.455;
        feelerLeafMat.color.setHex(st === 'just' ? 0x86efac : st === 'tight' ? 0xfca5a5 : 0xe2e8f0);
        camTargetPos.set(0.55, 1.48, 3.35);
        camLookTarget.set(0.2, 0.58, 0);
      }

      updateCamera(nowMs, 0.03);
      warnLight.intensity = 0;
      renderer.render(scene, camera);
    },
    renderInspect(inspect, pickAnim, nowMs) {
      showMode('inspect');
      resizeToParent();
      const picked = inspect.connectorPicked;
      inspectRailGroup.visible = !picked;
      microStageGroup.visible = picked;

      if (!picked) {
        flowingConnectors.forEach((fc, idx) => {
          const offset = ((nowMs * 0.0012 + idx * 1.1) % 6.6) - 3.3;
          fc.position.x = offset;
        });
        tweezersGroup.position.y = 1.05 + Math.sin(nowMs * 0.004) * 0.12;
        camTargetPos.set(0.3, 2.25, 3.1);
        camLookTarget.set(0, 0.25, 0);
        updateCamera(nowMs, 0.06);
      } else {
        const zoomScale = inspect.zoom === 80 ? 2.15 : inspect.zoom === 40 ? 1.45 : 1.0;
        const baseY = 3.85 / zoomScale;
        const panX = (inspect.viewX - 0.5) * 2.2;
        const panZ = (inspect.viewY - 0.5) * 1.6;
        fpcGroup.position.y = (1 - Math.min(1, pickAnim)) * 0.7;
        camera.position.set(panX, baseY, panZ + 0.001);
        camera.lookAt(panX, 0.14, panZ);
      }

      warnLight.intensity = 0;
      renderer.render(scene, camera);
    },
    renderPolish(spot, tool, strokePos, overcutFlash, nowMs) {
      showMode('polish');
      resizeToParent();
      camTargetPos.set(0.1, 2.05, 2.35);
      camLookTarget.set(0, 0.25, 0);
      updateCamera(nowMs, 0.04);

      const mirrorRatio = Math.max(0, Math.min(1, 1 - (spot.currentRa - spot.targetRa) / Math.max(0.1, spot.initialRa - spot.targetRa)));
      polishMat.roughness = 0.76 - mirrorRatio * 0.70;
      polishMat.bumpScale = (1 - mirrorRatio) * 0.045;
      polishMat.color.setHex(mirrorRatio > 0.95 ? 0xe6f4ff : 0xc0cfde);

      Object.entries(tool3DMap).forEach(([tid, mesh]) => {
        const active = Boolean(strokePos && tool && tid === tool.id);
        mesh.visible = active;
        if (active) {
          mesh.position.set((strokePos.x - 0.5) * 2.4, 0.48, (strokePos.y - 0.5) * 1.25);
          if (mesh.userData.spinBit) mesh.userData.spinBit.rotation.y = nowMs * 0.04;
          if (mesh.userData.spinWheel) mesh.userData.spinWheel.rotation.x = nowMs * 0.035;
        }
      });

      for (const p of sparkPool) {
        if (p.life > 0) {
          p.mesh.position.x += p.vx;
          p.mesh.position.y += p.vy;
          p.mesh.position.z += p.vz;
          p.vy -= 0.005;
          p.life -= 0.065;
          p.mesh.scale.setScalar(Math.max(0.01, p.life));
          if (p.life <= 0) p.mesh.visible = false;
        }
      }

      warnLight.intensity = overcutFlash * 5.0;
      renderer.render(scene, camera);
    },
    renderEmboss(progressCount, targetCount, tapeOffset, lastPulse, running, nowMs, unitIds = null) {
      showMode('emboss');
      resizeToParent();
      ensureEmbossUnits(unitIds);
      camTargetPos.set(0.25, 2.75, 5.4);
      camLookTarget.set(0.15, 0.45, 0.15);
      updateCamera(nowMs, 0.1);

      const speed = running ? 1 : 0.12;
      embUnits.forEach(u => {
        if (u.userData.vibrateTarget && running) {
          u.userData.vibrateTarget.position.x = Math.sin(nowMs * 0.06) * 0.025;
        }
        if (u.userData.spinWheel) {
          u.userData.spinWheel.rotation.z -= 0.08 * speed;
        }
        if (u.userData.ram) {
          u.userData.ram.position.y = running ? Math.sin(nowMs * 0.035) * 0.09 : 0;
        }
        if (u.userData.piston) {
          u.userData.piston.position.y = running ? Math.cos(nowMs * 0.035) * 0.06 : 0;
        }
      });

      const shift = (tapeOffset * 0.016) % 0.54;
      embPockets.forEach((p, idx) => {
        p.position.x = -2.8 + idx * 0.54 + shift;
      });

      bigReelGroup.rotation.z -= running ? 0.12 : 0.01;
      const ratio = Math.min(1, progressCount / Math.max(1, targetCount));
      bigCore.scale.set(1 + ratio * 0.9, 1, 1 + ratio * 0.9);
      laserMat.color.setHex(lastPulse === 'ng' ? 0xef4444 : 0x22c55e);

      warnLight.intensity = lastPulse === 'ng' ? 2.5 : 0;
      renderer.render(scene, camera);
    }
  };
}
