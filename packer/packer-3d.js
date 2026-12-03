// ゲーム③「作業ゲーム」軽量 Three.js 松江風・昼間箱庭タウン3Dワールド（外部CDNゼロ・60fps・v0.8.0）
import * as THREE from '../vendor/three.module.min.js';
import {
  APARTMENT_BAY,
  APARTMENT_ROOM,
  DUMP_PIT,
  TOWN_BLOCKS,
  TOWN_ROADS,
  TRAFFIC_INTERSECTIONS,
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

function makeSignTexture(title, subtitle, accent = '#38bdf8', bg = '#0f1f33') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px "Hiragino Sans", "Noto Sans JP", sans-serif';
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

  // 明るい昼間の青空＆爽やか地平線フォグ
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0xbfe4f7, 46, 118);

  const camera = new THREE.PerspectiveCamera(47, 1.3, 0.2, 160);
  const camPosTarget = new THREE.Vector3(-36, 10, 32);
  const camLookTarget = new THREE.Vector3(-30, 0.8, 21);
  const camLookCurrent = new THREE.Vector3(-30, 0.8, 21);
  camera.position.copy(camPosTarget);

  // 爽やかな昼間ライティング
  scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x5c8054, 1.15));
  const sun = new THREE.DirectionalLight(0xfffbeb, 1.35);
  sun.position.set(28, 46, 26);
  scene.add(sun);
  const alarmLight = new THREE.PointLight(0xef4444, 0, 18);
  alarmLight.position.set(33, 4, 11.5);
  scene.add(alarmLight);

  const mats = {
    grass: new THREE.MeshStandardMaterial({ color: 0x73a862, roughness: 0.94 }),
    sidewalk: new THREE.MeshStandardMaterial({ color: 0xb8c2cc, roughness: 0.86 }),
    road: new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.9 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x9aa5b1, roughness: 0.85 }),
    water: new THREE.MeshStandardMaterial({ color: 0x2694b8, roughness: 0.25, metalness: 0.15 }),
    bridgeDeck: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 }),
    woodRail: new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.78 }),
    yellowLine: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    whiteLine: new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    civicWall: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 }),
    civicTrim: new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.65 }),
    shopWall: new THREE.MeshStandardMaterial({ color: 0xf1e5d1, roughness: 0.78 }),
    shopRoof: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 }),
    martStripe: new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 }),
    houseWall: new THREE.MeshStandardMaterial({ color: 0xebe3d5, roughness: 0.8 }),
    houseRoof: new THREE.MeshStandardMaterial({ color: 0x5b6a7a, roughness: 0.72 }),
    aptWall: new THREE.MeshStandardMaterial({ color: 0xdfd3c0, roughness: 0.8 }),
    aptFloor: new THREE.MeshStandardMaterial({ color: 0x8f7458, roughness: 0.88 }),
    tatami: new THREE.MeshStandardMaterial({ color: 0x8fa868, roughness: 0.9 }),
    kitchen: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 }),
    ecoWall: new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.7 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.5, roughness: 0.45 }),
    silverMetal: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.35 }),
    packerAmber: new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.2, roughness: 0.4 }),
    packerBlue: new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.2, roughness: 0.42 }),
    cabWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.12, roughness: 0.32 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.25, roughness: 0.2 }),
    treeTrunk: new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 }),
    treeLeaf: new THREE.MeshStandardMaterial({ color: 0x2f8545, roughness: 0.85 }),
    pitDark: new THREE.MeshBasicMaterial({ color: 0x05070a }),
    hazardStripe: new THREE.MeshStandardMaterial({ map: makeHazardStripeTexture(), roughness: 0.55 })
  };

  // ============================================================
  // 1. 昼間グラウンド・4幹線道路・交差点横断歩道・堀川風運河＆2橋
  // ============================================================
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 120), mats.grass);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const addRoadPlane = (x, z, w, d, y = 0.03, mat = mats.road) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    scene.add(m);
  };

  // 歩道縁（道路より少し広め）
  addRoadPlane(-7, TOWN_ROADS.southAveZ, 66, 12.2, 0.015, mats.sidewalk);
  addRoadPlane(TOWN_ROADS.westAveX, 0, 12.2, 54, 0.015, mats.sidewalk);
  addRoadPlane(2, TOWN_ROADS.northStZ, 44, 12.2, 0.015, mats.sidewalk);
  addRoadPlane(TOWN_ROADS.eastAveX, 0, 12.2, 54, 0.015, mats.sidewalk);

  // アスファルト道路4本（幅10m）
  addRoadPlane(-7, TOWN_ROADS.southAveZ, 64, 10.0, 0.03, mats.road);
  addRoadPlane(TOWN_ROADS.westAveX, 0, 10.0, 52, 0.03, mats.road);
  addRoadPlane(2, TOWN_ROADS.northStZ, 42, 10.0, 0.03, mats.road);
  addRoadPlane(TOWN_ROADS.eastAveX, 0, 10.0, 52, 0.03, mats.road);

  // 堀川風運河（東西貫通・水面）
  const canalWater = new THREE.Mesh(new THREE.PlaneGeometry(110, 7.6), mats.water);
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(0, 0.022, 0);
  scene.add(canalWater);

  // 2つの橋（西橋 x=-14 / 東橋 x=+18・欄干＆親柱付き）
  for (const bx of [TOWN_ROADS.westAveX, TOWN_ROADS.eastAveX]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.24, 9.2), mats.bridgeDeck);
    deck.position.set(bx, 0.02, 0);
    scene.add(deck);
    for (const side of [-5.1, 5.1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 9.2), mats.woodRail);
      rail.position.set(bx + side, 0.5, 0);
      scene.add(rail);
      for (const pz of [-4.4, 0, 4.4]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.15, 0.46), mats.civicWall);
        post.position.set(bx + side, 0.6, pz);
        scene.add(post);
      }
    }
  }

  // 道路中央破線
  const addDashH = (x1, x2, z) => {
    for (let x = x1; x <= x2; x += 4.2) {
      if (Math.abs(x - TOWN_ROADS.westAveX) < 5.5 || Math.abs(x - TOWN_ROADS.eastAveX) < 5.5) continue;
      addRoadPlane(x, z, 2.2, 0.22, 0.04, mats.yellowLine);
    }
  };
  const addDashV = (x, z1, z2) => {
    for (let z = z1; z <= z2; z += 4.2) {
      if (Math.abs(z - TOWN_ROADS.southAveZ) < 5.5 || Math.abs(z - TOWN_ROADS.northStZ) < 5.5) continue;
      addRoadPlane(x, z, 0.22, 2.2, 0.04, mats.yellowLine);
    }
  };
  addDashH(-35, 22, TOWN_ROADS.southAveZ);
  addDashH(-16, 20, TOWN_ROADS.northStZ);
  addDashV(TOWN_ROADS.westAveX, -20, 20);
  addDashV(TOWN_ROADS.eastAveX, -20, 20);

  // 横断歩道（主要2交差点）
  for (const inter of TRAFFIC_INTERSECTIONS) {
    for (let s = -3.4; s <= 3.4; s += 1.35) {
      addRoadPlane(inter.x - 6.0, inter.z + s, 1.8, 0.55, 0.045, mats.whiteLine);
      addRoadPlane(inter.x + s, inter.z - 6.0, 0.55, 1.8, 0.045, mats.whiteLine);
    }
  }

  // 進行ガイド矢印（Leg 1: 市役所->アパート / Leg 2: アパート->エコクリーン松江）
  const chevGeo = new THREE.ConeGeometry(0.7, 1.45, 3);
  chevGeo.rotateZ(-Math.PI / 2);
  chevGeo.rotateX(Math.PI / 2);
  const leg1Chevrons = [];
  const leg2Chevrons = [];
  const addChevron = (list, x, z, rotY) => {
    const ch = new THREE.Mesh(chevGeo, new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.72 }));
    ch.position.set(x, 0.08, z);
    ch.rotation.y = rotY;
    scene.add(ch);
    list.push(ch);
  };
  // Leg 1: 東(+X) -> 北(-Z)西橋 -> 東(+X)アパート
  addChevron(leg1Chevrons, -25, 21, 0);
  addChevron(leg1Chevrons, -18, 21, 0);
  addChevron(leg1Chevrons, -14, 13, Math.PI / 2);
  addChevron(leg1Chevrons, -14, 0, Math.PI / 2);
  addChevron(leg1Chevrons, -14, -12, Math.PI / 2);
  addChevron(leg1Chevrons, -8, -21, 0);
  // Leg 2: 東(+X)北通り -> 南(+Z)東橋 -> 東(+X)清掃工場ヤード
  addChevron(leg2Chevrons, 9, -21, 0);
  addChevron(leg2Chevrons, 18, -12, -Math.PI / 2);
  addChevron(leg2Chevrons, 18, 0, -Math.PI / 2);
  addChevron(leg2Chevrons, 18, 12, -Math.PI / 2);
  addChevron(leg2Chevrons, 24.5, 21, 0);

  // ============================================================
  // 2. 市街地ローポリ建屋・街路樹・街灯・信号機（2交差点）
  // ============================================================
  for (const b of TOWN_BLOCKS) {
    const bw = b.maxX - b.minX;
    const bd = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const wallMat =
      b.kind === 'civic' ? mats.civicWall : b.kind === 'mart' ? mats.civicWall : b.kind === 'shop' ? mats.shopWall : mats.houseWall;
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, b.height, bd), wallMat);
    body.position.set(cx, b.height / 2, cz);
    scene.add(body);

    if (b.kind === 'civic') {
      const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, 0.55, bd + 0.1), mats.civicTrim);
      band.position.set(cx, b.height - 0.5, cz);
      scene.add(band);
      const citySign = new THREE.Mesh(
        new THREE.PlaneGeometry(8.6, 1.8),
        new THREE.MeshBasicMaterial({ map: makeSignTexture(PACKER_LOCATIONS.cityHall.signText, 'WELFARE OFFICE', '#38bdf8') })
      );
      citySign.position.set(cx + 1.2, 3.6, b.maxZ + 0.08);
      scene.add(citySign);
    } else if (b.kind === 'mart') {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, 0.65, bd + 0.1), mats.martStripe);
      stripe.position.set(cx, b.height - 0.55, cz);
      scene.add(stripe);
      const martSign = new THREE.Mesh(
        new THREE.PlaneGeometry(5.0, 1.0),
        new THREE.MeshBasicMaterial({ map: makeSignTexture('まつえマート 24H', 'SHOPPING ST.', '#38bdf8') })
      );
      martSign.position.set(cx, 2.7, b.maxZ + 0.08);
      scene.add(martSign);
    } else if (b.kind === 'shop') {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.9, 0.45, 1.2), mats.packerAmber);
      awning.position.set(cx, 2.5, b.maxZ + 0.5);
      scene.add(awning);
    } else {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.64, 2.1, 4), mats.houseRoof);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(cx, b.height + 1.0, cz);
      scene.add(roof);
    }
  }

  // 街路樹（歩道脇・運河沿い）
  const treeCoords = [
    [-21, 14.5], [-8, 14.5], [12, 14.5], [-21, -5.2], [-8, -5.2], [12, -5.2], [24, -5.2],
    [-21, 5.2], [-8, 5.2], [12, 5.2], [-21, 27.4], [12, 27.4], [-21, -27.2], [12, -27.2]
  ];
  for (const [tx, tz] of treeCoords) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.7, 7), mats.treeTrunk);
    trunk.position.set(tx, 0.85, tz);
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), mats.treeLeaf);
    leaf.position.set(tx, 2.35, tz);
    scene.add(trunk, leaf);
  }

  // 交差点の3D信号機（青・黄・赤を動的切替）
  const trafficLightNodes = [];
  for (const inter of TRAFFIC_INTERSECTIONS) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.8, 8), mats.darkSteel);
    pole.position.set(inter.x + 5.6, 2.4, inter.z - 5.6);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 0.5), mats.darkSteel);
    head.position.set(inter.x + 4.8, 4.5, inter.z - 5.6);
    const ewLampMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const ewLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), ewLampMat);
    ewLamp.position.set(inter.x + 4.8, 4.5, inter.z - 5.3);
    const nsLampMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const nsLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), nsLampMat);
    nsLamp.position.set(inter.x + 5.6, 4.5, inter.z - 4.8);
    scene.add(pole, head, ewLamp, nsLamp);
    trafficLightNodes.push({ ewLampMat, nsLampMat });
  }

  // ============================================================
  // 3. 北中央：不在アパート 102号室（屋根なし開放室内＋畳・キッチン・窓枠）
  // ============================================================
  const aptW = APARTMENT_ROOM.maxX - APARTMENT_ROOM.minX;
  const aptD = APARTMENT_ROOM.maxZ - APARTMENT_ROOM.minZ;
  const aptCx = (APARTMENT_ROOM.minX + APARTMENT_ROOM.maxX) / 2;
  const aptCz = (APARTMENT_ROOM.minZ + APARTMENT_ROOM.maxZ) / 2;

  const aptFloor = new THREE.Mesh(new THREE.PlaneGeometry(aptW, aptD), mats.aptFloor);
  aptFloor.rotation.x = -Math.PI / 2;
  aptFloor.position.set(aptCx, 0.04, aptCz);
  scene.add(aptFloor);

  // 畳エリア・玄関マット・ミニキッチン台（入院で不在の部屋らしさ）
  const tatamiMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 5.2), mats.tatami);
  tatamiMesh.rotation.x = -Math.PI / 2;
  tatamiMesh.position.set(-2.6, 0.05, -32.2);
  scene.add(tatamiMesh);

  const entryMat = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), mats.civicTrim);
  entryMat.rotation.x = -Math.PI / 2;
  entryMat.position.set(0, 0.052, -26.8);
  scene.add(entryMat);

  const kitchenCounter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.72), mats.kitchen);
  kitchenCounter.position.set(4.8, 0.42, -34.7);
  scene.add(kitchenCounter);

  const wallH = 1.4;
  const addAptWall = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), mats.aptWall);
    m.position.set(x, wallH / 2, z);
    scene.add(m);
  };
  addAptWall(0, -35.5, 14.2, 0.6); // 北壁
  addAptWall(-6.9, -30.8, 0.6, 9.8); // 西壁
  addAptWall(6.9, -30.8, 0.6, 9.8); // 東壁
  addAptWall(-4.45, -26.5, 5.5, 0.6); // 南左壁
  addAptWall(4.45, -26.5, 5.5, 0.6); // 南右壁
  // 北壁の窓枠アクセント
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 0.16), mats.glass);
  winFrame.position.set(-0.5, 0.95, -35.15);
  scene.add(winFrame);

  const aptSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 1.3),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(PACKER_LOCATIONS.apartment.signText, '100-150kg TARGET', '#f59e0b') })
  );
  aptSign.position.set(0, 2.45, -35.4);
  scene.add(aptSign);

  // アパート前 黄色駐車枠
  const aptBayMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.28 });
  const aptBayFill = new THREE.Mesh(
    new THREE.PlaneGeometry(APARTMENT_BAY.halfW * 2, APARTMENT_BAY.halfL * 2),
    aptBayMat
  );
  aptBayFill.rotation.x = -Math.PI / 2;
  aptBayFill.position.set(APARTMENT_BAY.cx, 0.045, APARTMENT_BAY.cz);
  scene.add(aptBayFill);

  const aptBayBorder = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(APARTMENT_BAY.cx - APARTMENT_BAY.halfW, 0.06, APARTMENT_BAY.cz - APARTMENT_BAY.halfL),
      new THREE.Vector3(APARTMENT_BAY.cx + APARTMENT_BAY.halfW, 0.06, APARTMENT_BAY.cz - APARTMENT_BAY.halfL),
      new THREE.Vector3(APARTMENT_BAY.cx + APARTMENT_BAY.halfW, 0.06, APARTMENT_BAY.cz + APARTMENT_BAY.halfL),
      new THREE.Vector3(APARTMENT_BAY.cx - APARTMENT_BAY.halfW, 0.06, APARTMENT_BAY.cz + APARTMENT_BAY.halfL)
    ]),
    new THREE.LineBasicMaterial({ color: 0xfacc15 })
  );
  scene.add(aptBayBorder);

  // ============================================================
  // 4. 南東：エコクリーン松江（投入ピット・車止め・トラックスケール）
  // ============================================================
  const ecoApron = new THREE.Mesh(new THREE.PlaneGeometry(19.5, 22.5), mats.concrete);
  ecoApron.rotation.x = -Math.PI / 2;
  ecoApron.position.set(33.0, 0.032, 22.5);
  scene.add(ecoApron);

  const ecoWest = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.8, 5.8), mats.ecoWall);
  ecoWest.position.set(26.8, 2.4, 8.4);
  const ecoEast = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.8, 5.8), mats.ecoWall);
  ecoEast.position.set(39.7, 2.4, 8.4);
  const ecoBack = new THREE.Mesh(new THREE.BoxGeometry(8.0, 5.4, 2.0), mats.ecoWall);
  ecoBack.position.set(33.0, 2.7, 5.5);
  scene.add(ecoWest, ecoEast, ecoBack);

  const ecoSign = new THREE.Mesh(
    new THREE.PlaneGeometry(9.0, 1.8),
    new THREE.MeshBasicMaterial({ map: makeSignTexture(PACKER_LOCATIONS.plant.signText, 'DUMP PIT & TRUCK SCALE', '#22c55e') })
  );
  ecoSign.position.set(33.0, 4.5, 6.58);
  scene.add(ecoSign);

  const pitW = DUMP_PIT.maxX - DUMP_PIT.minX;
  const pitD = DUMP_PIT.maxZ - DUMP_PIT.minZ;
  const pitCx = (DUMP_PIT.minX + DUMP_PIT.maxX) / 2;
  const pitCz = (DUMP_PIT.minZ + DUMP_PIT.maxZ) / 2;

  const pitHole = new THREE.Mesh(new THREE.PlaneGeometry(pitW, pitD), mats.pitDark);
  pitHole.rotation.x = -Math.PI / 2;
  pitHole.position.set(pitCx, 0.05, pitCz);
  scene.add(pitHole);

  const pitBrinkBar = new THREE.Mesh(new THREE.BoxGeometry(pitW + 0.6, 0.24, 0.36), mats.hazardStripe);
  pitBrinkBar.position.set(pitCx, 0.12, DUMP_PIT.brinkZ + 0.12);
  scene.add(pitBrinkBar);

  const pitZoneMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.28 });
  const pitSafeFill = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.8), pitZoneMat);
  pitSafeFill.rotation.x = -Math.PI / 2;
  pitSafeFill.position.set(pitCx, 0.045, DUMP_PIT.brinkZ + 2.0);
  scene.add(pitSafeFill);

  const dumpDebrisGroup = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const piece = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.08, 0),
      i % 2 === 0 ? mats.packerBlue : mats.aptWall
    );
    piece.position.set((i - 4.5) * 0.35, 0.4 + (i % 3) * 0.25, 0);
    dumpDebrisGroup.add(piece);
  }
  dumpDebrisGroup.visible = false;
  scene.add(dumpDebrisGroup);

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
  // 5. アパート室内の家財・ゴミ（棺桶型の謎荷物「？？？」含む14個）
  // ============================================================
  const itemMeshMap = new Map();
  let mysteryAuraMesh = null;

  function createCoffinMysteryMesh() {
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b2c1a, roughness: 0.72 });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0x3b2113, roughness: 0.65 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.7, roughness: 0.3 });

    // 六角形（先細り型）の棺桶シルエットを ExtrudeGeometry で生成
    const shape = new THREE.Shape();
    shape.moveTo(-0.88, -0.22);
    shape.lineTo(-0.32, -0.44);
    shape.lineTo(0.88, -0.28);
    shape.lineTo(0.88, 0.28);
    shape.lineTo(-0.32, 0.44);
    shape.lineTo(-0.88, 0.22);
    shape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.46, bevelEnabled: false });
    bodyGeo.rotateX(-Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, woodMat);
    body.position.y = 0.02;

    const lidGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: false });
    lidGeo.rotateX(-Math.PI / 2);
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.scale.set(0.92, 1, 0.92);
    lid.position.y = 0.48;

    // 真鍮の留め金具（4か所）
    for (const [lx, lz] of [[-0.32, -0.42], [-0.32, 0.42], [0.58, -0.31], [0.58, 0.31]]) {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), brassMat);
      latch.position.set(lx, 0.45, lz);
      g.add(latch);
    }

    // わずかに不気味な紫影オーラリング（グロなしのブラックユーモア演出）
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1.05, 20),
      new THREE.MeshBasicMaterial({ color: 0x6d28d9, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.025;
    mysteryAuraMesh = aura;

    g.add(body, lid, aura);
    return g;
  }

  function createItemMesh(type) {
    if (type === 'mystery') return createCoffinMysteryMesh();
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
  // 6. パトロール一般車（軽トラ・乗用車・バン）
  // ============================================================
  const npcMeshMap = new Map();
  function createNpcCarMesh(npc) {
    const g = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: npc.colorHex, roughness: 0.45, metalness: 0.15 });
    if (npc.kind === 'keitruck') {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 1.48), paint);
      bed.position.set(-0.65, 0.68, 0);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 1.46), paint);
      cab.position.set(0.8, 1.0, 0);
      g.add(bed, cab);
    } else if (npc.kind === 'van') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.32, 1.56), paint);
      body.position.y = 1.0;
      g.add(body);
    } else {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.68, 1.52), paint);
      lower.position.y = 0.68;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.62, 1.38), mats.glass);
      cabin.position.set(-0.1, 1.26, 0);
      g.add(lower, cabin);
    }
    const wg = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10);
    wg.rotateX(Math.PI / 2);
    for (const [wx, wz] of [[0.95, -0.78], [0.95, 0.78], [-0.95, -0.78], [-0.95, 0.78]]) {
      const w = new THREE.Mesh(wg, mats.tire);
      w.position.set(wx, 0.32, wz);
      g.add(w);
    }
    scene.add(g);
    return g;
  }

  // ============================================================
  // 7. パッカー車（サス沈み＋ロール＋圧縮板＋チルト排出＋白煙）
  // ============================================================
  const truckRoot = new THREE.Group();
  const truckChassis = new THREE.Group();
  truckRoot.add(truckChassis);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.34, 2.0), mats.darkSteel);
  frame.position.set(0, 0.56, 0);
  truckChassis.add(frame);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 1.94), mats.cabWhite);
  cab.position.set(1.52, 1.48, 0);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 1.66), mats.glass);
  windshield.position.set(2.26, 1.72, 0);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 10), mats.yellowLine);
  beacon.position.set(1.52, 2.36, 0);
  truckChassis.add(cab, windshield, beacon);

  const dumpPivot = new THREE.Group();
  dumpPivot.position.set(-2.1, 0.75, 0);
  truckChassis.add(dumpPivot);

  const packerBody = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.68, 2.02), mats.packerAmber);
  packerBody.position.set(1.52, 0.84, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.24, 2.06), mats.packerBlue);
  stripe.position.set(1.52, 0.52, 0);
  const hopperBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.32, 1.94), mats.darkSteel);
  hopperBack.position.set(-0.08, 0.66, 0);
  const compactorBlade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 1.72), mats.yellowLine);
  compactorBlade.position.set(-0.34, 0.92, 0);
  dumpPivot.add(packerBody, stripe, hopperBack, compactorBlade);

  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 14);
  wheelGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [[1.45, -1.04], [1.45, 1.04], [-1.35, -1.04], [-1.35, 1.04]]) {
    const wh = new THREE.Mesh(wheelGeo, mats.tire);
    wh.position.set(wx, 0.46, wz);
    truckRoot.add(wh);
  }

  const smokeGroup = new THREE.Group();
  const smokePuffs = [];
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.78 });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32 + i * 0.04, 10, 8), smokeMat);
    smokeGroup.add(puff);
    smokePuffs.push(puff);
  }
  smokeGroup.visible = false;
  truckRoot.add(smokeGroup);
  scene.add(truckRoot);

  // ============================================================
  // 8. 徒歩ケースワーカー（サトウ）＋？？？ふらつき踏ん張り＋床ガイドリング
  // ============================================================
  const playerGroup = new THREE.Group();
  const playerBody = new THREE.Group();
  playerGroup.add(playerBody);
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
  carryAnchor.position.set(0.62, 0.88, 0);
  playerBody.add(torso, head, legL, legR, carryAnchor);
  playerGroup.visible = false;
  scene.add(playerGroup);

  const guideRingMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.8 });
  const guideRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.98, 24), guideRingMat);
  guideRing.rotation.x = -Math.PI / 2;
  guideRing.position.y = 0.07;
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

  function ensureDynamicMeshes(session) {
    if (itemMeshMap.size === 0) {
      for (const item of session.cargo.items) {
        const m = createItemMesh(item.type);
        m.position.set(item.x, 0.04, item.z);
        scene.add(m);
        itemMeshMap.set(item.id, m);
      }
    }
    if (npcMeshMap.size === 0) {
      for (const npc of session.traffic.npcs) {
        npcMeshMap.set(npc.id, createNpcCarMesh(npc));
      }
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
      ensureDynamicMeshes(session);

      // 信号機ランプ更新
      const lp = session.traffic.lightPhase;
      const ewColor = lp === 'ew_green' ? 0x22c55e : lp === 'ew_yellow' ? 0xfacc15 : 0xef4444;
      const nsColor = lp === 'ns_green' ? 0x22c55e : lp === 'ns_yellow' ? 0xfacc15 : 0xef4444;
      for (const tl of trafficLightNodes) {
        tl.ewLampMat.color.setHex(ewColor);
        tl.nsLampMat.color.setHex(nsColor);
      }

      // 一般車位置・向き同期
      for (const npc of session.traffic.npcs) {
        const m = npcMeshMap.get(npc.id);
        if (m) {
          m.position.set(npc.x, 0.04, npc.z);
          m.rotation.y = -npc.heading;
        }
      }

      // 道路ガイド矢印アニメーション
      leg1Chevrons.forEach((ch, idx) => {
        ch.visible = session.phaseIndex === 0;
        if (ch.visible) ch.material.opacity = 0.4 + 0.48 * (0.5 + 0.5 * Math.sin(nowMs * 0.006 - idx * 0.65));
      });
      leg2Chevrons.forEach((ch, idx) => {
        ch.visible = session.phaseIndex === 2;
        if (ch.visible) ch.material.opacity = 0.4 + 0.48 * (0.5 + 0.5 * Math.sin(nowMs * 0.006 - idx * 0.65));
      });

      // アパート駐車枠＆ピットゾーン色
      aptBayMat.color.setHex(session.truck.inAptBay ? 0x22c55e : 0xfacc15);
      const pitEval = evaluatePitAlignment(session);
      pitZoneMat.color.setHex(
        pitEval.readyToDump ? 0x22c55e : pitEval.unsafeIfDumped ? 0xef4444 : 0xfacc15
      );

      // パッカー車：サス沈み込み＋カーブ車体ロール＋きしみ
      const sagRatio = getSuspensionSagRatio(session.cargo.dumped ? 0 : session.cargo.loadedWeightKg);
      const sagDrop = sagRatio * 0.25;
      const creakRoll = sagRatio >= 0.85 ? Math.sin(nowMs * 0.018) * 0.026 * sagRatio : 0;

      truckRoot.position.set(session.truck.x, 0, session.truck.z);
      truckRoot.rotation.set(0, -session.truck.heading, 0);
      truckChassis.position.y = -sagDrop;
      truckChassis.rotation.x = session.truck.rollAngle + creakRoll;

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

      const comp = session.truck.compactorAnim;
      compactorBlade.position.y = 0.92 - Math.sin(comp * Math.PI) * 0.52;

      const dump = session.truck.dumpAnim;
      dumpPivot.rotation.z = -dump * 0.62;
      dumpDebrisGroup.visible = dump > 0.12 && session.cargo.dumped;
      if (dumpDebrisGroup.visible) {
        const rear = getTruckRearPos(session.truck);
        dumpDebrisGroup.position.set(rear.x, 1.0 - (1 - dump) * 2.2, rear.z - 1.1);
      }

      const isOverload = session.gameOver && session.gameOver.reason === 'overload';
      smokeGroup.visible = Boolean(isOverload);
      if (isOverload) {
        smokePuffs.forEach((p, idx) => {
          const t = (nowMs * 0.001 + idx * 0.22) % 1;
          p.position.set(1.2 - idx * 0.35, 1.1 + t * 2.4, Math.sin(t * 6 + idx) * 0.4);
          p.scale.setScalar(0.6 + t * 1.1);
        });
      }

      // 室内アイテム同期（棺桶オーラ点滅含む）
      if (mysteryAuraMesh) {
        mysteryAuraMesh.material.opacity = 0.24 + 0.22 * (0.5 + 0.5 * Math.sin(nowMs * 0.004));
      }
      for (const item of session.cargo.items) {
        const mesh = itemMeshMap.get(item.id);
        if (!mesh) continue;
        if (item.state === 'room') {
          if (mesh.parent !== scene) scene.add(mesh);
          mesh.visible = true;
          mesh.position.set(item.x, 0.04, item.z);
          mesh.rotation.y = item.isMystery ? 0.22 : 0;
        } else if (item.state === 'carried') {
          if (mesh.parent !== carryAnchor) carryAnchor.add(mesh);
          mesh.visible = true;
          mesh.position.set(0, 0, 0);
          mesh.rotation.y = item.isMystery ? Math.PI / 2 : 0;
        } else {
          mesh.visible = false;
        }
      }

      // 徒歩キャラクター同期（？？？運搬時はふらつき＆踏ん張りモーション）
      const onFoot = session.controlMode === 'foot';
      aptSign.visible = !onFoot;
      playerGroup.visible = onFoot;
      if (onFoot) {
        playerGroup.position.set(session.player.x, 0, session.player.z);
        playerGroup.rotation.y = -session.player.heading;
        const swing = session.player.moving ? Math.sin(session.player.walkCycle) * 0.55 : 0;
        legL.rotation.z = swing;
        legR.rotation.z = -swing;
        const carried = getCarriedItem(session);
        if (carried?.isMystery) {
          playerBody.rotation.x = Math.sin(session.player.wobblePhase) * 0.16;
          playerBody.position.y = Math.abs(Math.sin(session.player.wobblePhase)) * 0.05;
        } else {
          playerBody.rotation.x = 0;
          playerBody.position.y = 0;
        }
      }

      const pulse = 1 + Math.sin(nowMs * 0.007) * 0.09;
      if (onFoot && session.phaseIndex === 1 && getCarriedItem(session)) {
        const rear = getTruckRearPos(session.truck);
        guideRing.visible = true;
        guideRing.position.set(rear.x, 0.07, rear.z);
        guideRing.scale.setScalar(pulse);
      } else {
        guideRing.visible = false;
      }

      // カメラワーク（追従 / 上空）
      if (onFoot) {
        if (cameraMode === 'overhead') {
          camPosTarget.set(0.0, 22.0, -23.0);
          camLookTarget.set(0.0, 0.2, -30.0);
        } else {
          camPosTarget.set(session.player.x, 8.8, session.player.z + 8.2);
          camLookTarget.set(session.player.x, 0.8, session.player.z - 1.5);
        }
      } else if (cameraMode === 'overhead') {
        if (session.phaseIndex === 3 || session.phaseIndex === 4) {
          camPosTarget.set(33.0, 25.0, 23.0);
          camLookTarget.set(33.0, 0.2, 16.5);
        } else {
          camPosTarget.set(session.truck.x, 28.5, session.truck.z + 6.5);
          camLookTarget.set(session.truck.x, 0.2, session.truck.z - 1.5);
        }
      } else {
        // 走行方向へ少し先読みする気持ちいい街並み追従カメラ
        const fx = Math.cos(session.truck.heading);
        const fz = Math.sin(session.truck.heading);
        camPosTarget.set(session.truck.x - fx * 7.2, 9.8, session.truck.z - fz * 5.2 + 9.2);
        camLookTarget.set(session.truck.x + fx * 3.0, 0.9, session.truck.z + fz * 2.2);
      }

      camera.position.lerp(camPosTarget, 0.13);
      camLookCurrent.lerp(camLookTarget, 0.15);
      camera.lookAt(camLookCurrent);

      alarmLight.intensity = session.gameOver ? 4.5 : feedback && feedback.tone === 'danger' && feedback.age < 1 ? 3.2 : 0;
      renderer.render(scene, camera);
    }
  };
}
