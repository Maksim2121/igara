import * as THREE from 'three';
import type { BuildingTypeId } from './types';
import { metalTexture, windowsTexture } from './textures';

let shared: {
  metal: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture };
  metalDark: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture };
  windows: THREE.CanvasTexture;
} | null = null;

function getShared() {
  if (!shared) {
    shared = {
      metal: metalTexture('#6a7076'),
      metalDark: metalTexture('#4a5058'),
      windows: windowsTexture(),
    };
  }
  return shared;
}

export interface ModelContext {
  level: number; // 1..20
}

const mat = (color: number, rough = 0.8, metal = 0.2) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

function boxMesh(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cylMesh(
  rTop: number,
  rBottom: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 12), material);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Blinking light helper (used on antennas). */
function blinkLight(color: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color }),
  );
  m.position.set(x, y, z);
  m.userData.blink = true;
  return m;
}

function addWindows(matSide: THREE.MeshStandardMaterial, tex: THREE.CanvasTexture, repeatY: number) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, repeatY);
  const side = matSide.clone();
  side.emissiveMap = t;
  side.emissive = new THREE.Color(0xffffff);
  side.emissiveIntensity = 0.9;
  return side;
}

/* ---------------------------- 1. Command bunker ------------------------- */

function buildHq(level: number): THREE.Group {
  const g = new THREE.Group();
  const concrete = mat(0x8a8578, 0.9, 0.1);
  const dark = mat(0x3a3f45, 0.7, 0.5);

  // bunker base
  g.add(boxMesh(6.4, 1.2, 6.4, concrete, 0, 0, 0));
  // main block
  const mainH = 3.2 + Math.min(level, 10) * 0.35;
  const mainMat = mat(0x6e6a5e, 0.85, 0.15);
  g.add(boxMesh(5.2, mainH, 5.2, mainMat, 0, 1.2, 0));

  // tower on top
  const towerH = 2 + Math.min(level, 10) * 0.3;
  g.add(boxMesh(2.6, towerH, 2.6, mat(0x5a5648, 0.85, 0.2), 0.6, 1.2 + mainH, 0.6));
  g.add(boxMesh(3.2, 0.5, 3.2, dark, 0.6, 1.2 + mainH + towerH, 0.6));

  // antenna
  const ant = cylMesh(0.06, 0.06, 3, mat(0x9aa0a6, 0.4, 0.8), 0.6, 1.2 + mainH + towerH + 0.5, 0.6);
  g.add(ant);
  g.add(blinkLight(0xff3020, 0.6, 1.2 + mainH + towerH + 3.6, 0.6));

  // side tanks
  g.add(cylMesh(0.9, 0.9, 2.2, dark, -3.6, 0, 2.2));
  g.add(cylMesh(0.9, 0.9, 2.2, mat(0x4a4038, 0.8, 0.3), -3.6, 0, -0.4));

  // sandbag ring
  const sandbag = mat(0x9a8a62, 0.95, 0.05);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(boxMesh(1.1, 0.55, 0.6, sandbag, Math.cos(a) * 4.2, 0, Math.sin(a) * 4.2,));
    void 0;
  }
  return g;
}

/* ---------------------------- 2. Military HQ ---------------------------- */

function buildMilitaryHq(_level: number): THREE.Group {
  const g = new THREE.Group();
  const concrete = mat(0x707470, 0.9, 0.1);
  g.add(boxMesh(5.6, 2.6, 4.4, concrete));
  // roof structures
  g.add(boxMesh(2, 0.8, 2, mat(0x5a5e5a), -1.2, 2.6, 0));
  // dish
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), mat(0xb0b6ba, 0.5, 0.6));
  dish.material.side = THREE.DoubleSide;
  dish.position.set(1.6, 4.2, 1);
  dish.rotation.x = -Math.PI / 3;
  dish.castShadow = true;
  g.add(dish);
  const mast = cylMesh(0.08, 0.08, 2.2, mat(0x888, 0.5, 0.7), 1.6, 2.6, 1);
  g.add(mast);
  // flags
  const flag = boxMesh(1.2, 0.7, 0.06, mat(0xa03028, 0.8, 0), 0, 3.4, -1.6);
  g.add(flag);
  g.add(cylMesh(0.05, 0.05, 3.4, mat(0x8a8a8a, 0.4, 0.8), -0.7, 2.6, -1.6));
  return g;
}

/* ---------------------------- 3. Storage complex ----------------------- */

function buildStorage(level: number): THREE.Group {
  const g = new THREE.Group();
  const shell = getShared();
  // hangar: half-cylinder
  const len = 7;
  const arc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, len, 16, 1, false, 0, Math.PI),
    mat(0x707a80, 0.6, 0.6),
  );
  arc.rotation.z = Math.PI / 2;
  arc.rotation.y = Math.PI / 2;
  arc.position.set(0, 0, 0);
  arc.castShadow = true;
  arc.receiveShadow = true;
  g.add(arc);

  // containers
  const containerColors = [0xa05028, 0x2a6a70, 0x8a7a28, 0x505a62];
  for (let i = 0; i < 5 + Math.min(level, 8); i++) {
    const c = containerColors[i % containerColors.length];
    const x = -3.5 + ((i * 2.1) % 7);
    const z = i % 2 === 0 ? 3.6 : 4.6;
    const stacked = i % 3 === 0;
    g.add(boxMesh(1.8, 0.9, 0.9, mat(c, 0.7, 0.3), x, 0, z));
    if (stacked) g.add(boxMesh(1.8, 0.9, 0.9, mat(containerColors[(i + 2) % 4], 0.7, 0.3), x, 0.9, z));
  }
  // tanks
  g.add(cylMesh(0.8, 0.8, 2.6, mat(0x8a8f94, 0.5, 0.7), -4.4, 0, -1.5));
  g.add(cylMesh(0.8, 0.8, 2.6, mat(0x7a6a50, 0.6, 0.5), -4.4, 0, 0.2));
  void shell;
  return g;
}

/* ---------------------------- 4. Trade terminal ------------------------ */

function buildTrade(_level: number): THREE.Group {
  const g = new THREE.Group();
  // open pad with trucks + crane
  const pad = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 6), mat(0x4a4a48, 0.95, 0.05));
  pad.position.y = 0.15;
  pad.receiveShadow = true;
  g.add(pad);

  // truck
  const truck = (x: number, z: number, rot: number) => {
    const t = new THREE.Group();
    t.add(boxMesh(1.9, 0.9, 1, mat(0x8a5a20, 0.7, 0.3), 0, 0.35, 0));
    t.add(boxMesh(0.9, 0.8, 0.95, mat(0x3a3f45, 0.6, 0.4), 1.2, 0.4, 0));
    const wheelMat = mat(0x181818, 0.95, 0);
    for (const [wx, wz] of [[-0.9, 0.55], [-0.9, -0.55], [0.9, 0.55], [0.9, -0.55], [1.9, 0.55], [1.9, -0.55]]) {
      const w = cylMesh(0.3, 0.3, 0.22, wheelMat, wx, 0.05, wz);
      w.rotation.x = Math.PI / 2;
      t.add(w);
    }
    t.position.set(x, 0, z);
    t.rotation.y = rot;
    return t;
  };
  g.add(truck(-1.8, 1.6, 0.2));
  g.add(truck(1.6, -1.4, -1.2));

  // crane
  const crane = new THREE.Group();
  crane.add(cylMesh(0.18, 0.24, 4.4, mat(0xc08020, 0.6, 0.5), 0, 0.3, 0));
  const arm = boxMesh(4.4, 0.3, 0.3, mat(0xc08020, 0.6, 0.5), 1.6, 4.7, 0);
  crane.add(arm);
  const cable = cylMesh(0.03, 0.03, 1.4, mat(0x2a2a2a), 3.4, 3.3, 0);
  crane.add(cable);
  crane.add(boxMesh(0.5, 0.4, 0.5, mat(0x6a5a30, 0.7, 0.4), 3.4, 3.1, 0));
  crane.position.set(-2.6, 0, -2);
  crane.rotation.y = 0.6;
  g.add(crane);
  return g;
}

/* ---------------------------- 5. Radar tower --------------------------- */

function buildRadar(level: number): THREE.Group {
  const g = new THREE.Group();
  const steel = mat(0x9aa0a6, 0.5, 0.7);
  const h = 5 + Math.min(level, 10) * 0.4;

  // lattice mast
  for (let i = 0; i < 4; i++) {
    const leg = cylMesh(0.07, 0.1, h, steel, Math.cos((i * Math.PI) / 2) * 0.7, 0, Math.sin((i * Math.PI) / 2) * 0.7);
    g.add(leg);
  }
  for (let y = 1; y < h; y += 1.4) {
    g.add(boxMesh(1.5 - (y / h) * 0.5, 0.08, 0.08, steel, 0, y, 0.7 - (y / h) * 0.25));
    g.add(boxMesh(0.08, 0.08, 1.5 - (y / h) * 0.5, steel, 0.7 - (y / h) * 0.25, y, 0));
  }
  // rotating dish (animated in scene via userData.spin)
  const dishGroup = new THREE.Group();
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), mat(0xd0d4d8, 0.45, 0.6));
  dish.material.side = THREE.DoubleSide;
  dish.rotation.x = Math.PI / 1.2;
  dish.castShadow = true;
  dishGroup.add(dish);
  dishGroup.add(cylMesh(0.06, 0.06, 0.9, steel, 0, -0.4, 0));
  dishGroup.position.y = h + 0.6;
  dishGroup.userData.spin = true;
  g.add(dishGroup);
  g.add(blinkLight(0x40c0ff, 0, h + 2, 0));
  return g;
}

/* ---------------------------- 6. Barracks ------------------------------ */

function buildBarracks(level: number): THREE.Group {
  const g = new THREE.Group();
  const wallMat = mat(0x6a6250, 0.9, 0.1);
  // main corps
  g.add(boxMesh(6, 2.2, 3, wallMat, 0, 0, -1.4));
  // pitched roof
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 6, 3, 1), mat(0x50483a, 0.9, 0.05));
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.position.set(0, 2.2 + 1.15, -1.4);
  roof.scale.y = 0.55;
  roof.castShadow = true;
  g.add(roof);

  // parade ground
  const pad = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 3.4), mat(0x5c5648, 0.95, 0));
  pad.position.set(0, 0.06, 2.4);
  pad.receiveShadow = true;
  g.add(pad);

  // second barracks if level >= 5
  if (level >= 5) {
    g.add(boxMesh(3, 2, 2.4, mat(0x665e4c, 0.9, 0.1), 4.6, 0, -0.6));
    const roof2 = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 3, 3, 1), mat(0x50483a, 0.9, 0.05));
    roof2.rotation.z = Math.PI / 2;
    roof2.rotation.y = Math.PI / 2;
    roof2.position.set(4.6, 2 + 0.95, -0.6);
    roof2.scale.y = 0.55;
    roof2.castShadow = true;
    g.add(roof2);
  }
  // flag pole
  g.add(cylMesh(0.05, 0.05, 4.2, mat(0x8a8a8a, 0.4, 0.8), -3.4, 0, 2.8));
  g.add(boxMesh(1, 0.6, 0.05, mat(0xa03028, 0.8, 0), -3, 3.6, 2.8));

  // training dummies
  for (const x of [1.8, 3.2]) {
    g.add(boxMesh(0.16, 1.6, 0.16, mat(0x7a5a30, 0.9, 0), x, 0.12, 2.8));
    g.add(boxMesh(0.9, 0.14, 0.14, mat(0x7a5a30, 0.9, 0), x, 1.1, 2.8));
  }
  return g;
}

/* ---------------------------- 7. Auto factory -------------------------- */

function buildFactory(level: number): THREE.Group {
  const g = new THREE.Group();
  const shell = getShared();
  const sideMat = addWindows(mat(0x707578, 0.7, 0.5), shell.windows, 2);

  // workshop: long hall with sawtooth roof; sides get glowing windows
  const hallGeo = new THREE.BoxGeometry(7, 3.4, 4.6);
  const hall = new THREE.Mesh(hallGeo, [
    sideMat, // +x
    mat(0x5a5f63, 0.7, 0.5), // -x
    mat(0x64696d, 0.7, 0.5), // +y
    mat(0x4a4f53, 0.8, 0.5), // -y
    sideMat, // +z
    sideMat, // -z
  ]);
  hall.position.y = 1.7;
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);
  // sawtooth roof teeth
  for (let i = 0; i < 3; i++) {
    const tooth = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 7, 3, 1), mat(0x565b5f, 0.8, 0.4));
    tooth.rotation.z = Math.PI / 2;
    tooth.rotation.y = Math.PI / 2;
    tooth.scale.y = 0.5;
    tooth.position.set(0, 3.4 + 0.4, -1.53 + i * 1.53);
    tooth.castShadow = true;
    g.add(tooth);
  }
  // chimney
  const chimney = cylMesh(0.35, 0.45, 5.4, mat(0x8a4a30, 0.9, 0.1), 2.6, 3.4, -1.4);
  g.add(chimney);
  g.add(blinkLight(0xff3020, 2.6, 8.9, -1.4));

  // vehicle outside: APC hull
  const apc = new THREE.Group();
  apc.add(boxMesh(2.2, 0.8, 1.3, mat(0x4a5442, 0.7, 0.4), 0, 0.5, 0));
  apc.add(boxMesh(1.2, 0.5, 1.2, mat(0x4a5442, 0.7, 0.4), -0.3, 1.3, 0));
  const trackMat = mat(0x1e1e1e, 0.95, 0);
  for (const z of [-0.75, 0.75]) {
    apc.add(boxMesh(2.5, 0.5, 0.35, trackMat, 0, 0.25, z));
  }
  apc.position.set(-3.2, 0, 3.6);
  apc.rotation.y = 0.4;
  g.add(apc);
  void level;
  return g;
}

/* ---------------------------- 8. Diplomatic center -------------------- */

function buildDiplomat(level: number): THREE.Group {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({
    color: 0x3a5a6a,
    roughness: 0.2,
    metalness: 0.6,
    emissive: 0x204a5a,
    emissiveIntensity: 0.4,
  });
  // glass tower
  g.add(boxMesh(3.6, 5, 3.6, glass, 0, 0, 0));
  // frame edges
  const frame = mat(0x2a2e33, 0.6, 0.6);
  for (const [sx, sz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
    g.add(boxMesh(0.25, 5.1, 0.25, frame, sx, 0, sz));
  }
  // roof garden
  g.add(boxMesh(3.8, 0.3, 3.8, mat(0x4a5a3a, 0.9, 0), 0, 5, 0));
  for (let i = 0; i < 3; i++) {
    const tree = new THREE.Group();
    tree.add(cylMesh(0.1, 0.14, 0.7, mat(0x5a4028, 0.9, 0)));
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), mat(0x4a7030, 0.9, 0));
    crown.position.y = 0.9;
    crown.castShadow = true;
    tree.add(crown);
    tree.position.set(-1 + i, 5.3, -0.6 + (i % 2) * 1.2);
    g.add(tree);
  }
  // antenna
  g.add(cylMesh(0.05, 0.05, 2.2, mat(0x9aa0a6, 0.4, 0.8), 1.2, 5.3, 1.2));
  g.add(blinkLight(0x40c0ff, 1.2, 7.6, 1.2));
  void level;
  return g;
}

/* ---------------------------- 9. Lab «Rubezh» -------------------------- */

function buildLab(level: number): THREE.Group {
  const g = new THREE.Group();
  const wall = mat(0x8a8a92, 0.8, 0.2);
  g.add(boxMesh(4.6, 2.6, 4.6, wall));
  // glass dome with blue glow
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x2a4a5a,
      roughness: 0.15,
      metalness: 0.5,
      emissive: 0x2060a0,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.85,
    }),
  );
  dome.position.y = 2.6;
  dome.castShadow = true;
  g.add(dome);
  // inner core
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x40a0ff }),
  );
  core.position.y = 3.4;
  core.userData.pulse = true;
  g.add(core);

  // side entrance
  g.add(boxMesh(1.6, 1.4, 0.7, mat(0x5a5f66, 0.7, 0.5), 0, 0, 2.6));
  // side tanks with glow tubes
  g.add(cylMesh(0.55, 0.55, 1.9, mat(0x5a6a70, 0.6, 0.5), -3, 0, 2.2));
  const tube = cylMesh(0.16, 0.16, 1.5, new THREE.MeshBasicMaterial({ color: 0x40d0ff }), -3, 0.2, 2.2);
  tube.userData.pulse = true;
  g.add(tube);
  void level;
  return g;
}

/* ---------------------------- resource buildings ----------------------- */

function buildOilPump(level: number): THREE.Group {
  const g = new THREE.Group();
  const steel = mat(0x8a5a28, 0.7, 0.5);
  g.add(boxMesh(2.4, 0.5, 1.6, mat(0x4a4a48, 0.9, 0.2), 0, 0, 0));
  // derrick
  const derrick = new THREE.Group();
  for (const [dx, dz] of [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]]) {
    derrick.add(cylMesh(0.05, 0.07, 4.4, steel, dx, 0.5, dz));
  }
  g.add(derrick);
  // pump arm (animated)
  const arm = new THREE.Group();
  arm.add(boxMesh(3, 0.28, 0.28, steel, 0.4, 0, 0));
  arm.add(boxMesh(0.5, 0.7, 0.5, steel, -1.2, -0.3, 0));
  arm.add(boxMesh(0.4, 0.5, 0.4, mat(0x333, 0.8, 0.4), 2, -0.4, 0));
  arm.position.set(0, 3, 0);
  arm.userData.swing = true;
  g.add(arm);
  // spinning wheel counterweight
  const wheel = cylMesh(0.55, 0.55, 0.2, mat(0x3a3a3a, 0.8, 0.6), 0.9, 2.4, 0);
  wheel.rotation.x = Math.PI / 2;
  wheel.userData.swing = true;
  void level;
  return g;
}

function buildScrapMine(level: number): THREE.Group {
  const g = new THREE.Group();
  // scrap heaps
  const heapMat = mat(0x5a5348, 0.95, 0.1);
  for (let i = 0; i < 4; i++) {
    const heap = new THREE.Mesh(new THREE.ConeGeometry(1.1 + Math.random() * 0.5, 1 + Math.random() * 0.8, 6), heapMat);
    heap.position.set(-2.5 + Math.random() * 5, 0, -1.5 + Math.random() * 3);
    heap.castShadow = true;
    g.add(heap);
  }
  // magnet crane
  const crane = new THREE.Group();
  crane.add(cylMesh(0.16, 0.2, 4, mat(0xb08828, 0.6, 0.5), 0, 0, 0));
  const jib = boxMesh(3.4, 0.25, 0.25, mat(0xb08828, 0.6, 0.5), 1.3, 4.1, 0);
  crane.add(jib);
  const cable = cylMesh(0.03, 0.03, 1.2, mat(0x222), 2.6, 2.9, 0);
  crane.add(cable);
  const magnet = cylMesh(0.5, 0.5, 0.3, mat(0x40484e, 0.5, 0.8), 2.6, 2.7, 0);
  crane.add(magnet);
  crane.position.set(1.8, 0, -1);
  crane.rotation.y = -0.7;
  g.add(crane);
  // sorted piles
  g.add(boxMesh(1.6, 0.7, 1, mat(0x8a5028, 0.8, 0.2), -2.6, 0, 1.8));
  g.add(boxMesh(1.2, 0.5, 0.9, mat(0x3a6a70, 0.8, 0.3), -1.2, 0, 2.2));
  void level;
  return g;
}

function buildHydroFarm(level: number): THREE.Group {
  const g = new THREE.Group();
  // glass greenhouse
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9ab88a,
    roughness: 0.2,
    metalness: 0.2,
    transparent: true,
    opacity: 0.55,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  dome.castShadow = true;
  g.add(dome);
  // frame ribs
  const rib = mat(0x708a60, 0.6, 0.4);
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.05, 6, 20, Math.PI), rib);
    ring.rotation.y = (i * Math.PI) / 4;
    ring.position.y = 0.02;
    g.add(ring);
  }
  // plant rows glowing inside
  for (let i = 0; i < 3; i++) {
    const row = boxMesh(0.6, 0.5, 3.6, mat(0x4a6840, 0.8, 0), -1.2 + i * 1.2, 0, 0);
    g.add(row);
    const glow = boxMesh(0.5, 0.12, 3.4, new THREE.MeshBasicMaterial({ color: 0x60e050 }), -1.2 + i * 1.2, 0.55, 0);
    glow.userData.pulse = true;
    g.add(glow);
  }
  // water tank
  g.add(cylMesh(0.9, 0.9, 2, mat(0x8a949c, 0.5, 0.6), 3.6, 0, 1.4));
  void level;
  return g;
}

function buildPowerPlant(level: number): THREE.Group {
  const g = new THREE.Group();
  // cooling tower
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.8, 4.6, 16, 1, true),
    mat(0x9a9a94, 0.85, 0.1),
  );
  tower.position.y = 2.3;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);
  // steam puffs (animated)
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.55 + i * 0.15, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xc8c8cc, transparent: true, opacity: 0.35 - i * 0.08 }),
    );
    puff.position.set(0, 5 + i * 0.9, 0);
    puff.userData.steam = i * 0.35;
    g.add(puff);
  }
  // reactor block
  g.add(boxMesh(3.2, 1.8, 3.2, mat(0x6a7076, 0.7, 0.4), 3.4, 0, 0));
  const vent = boxMesh(0.8, 0.4, 0.8, mat(0x3a4046, 0.7, 0.5), 3.4, 1.8, 0);
  g.add(vent);
  // tesla coils
  for (const z of [-1.2, 1.2]) {
    g.add(cylMesh(0.12, 0.16, 2, mat(0x70767c, 0.6, 0.6), 3.4, 0, z));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0x40c8ff }));
    ball.position.set(3.4, 2.3, z);
    ball.userData.pulse = true;
    g.add(ball);
  }
  void level;
  return g;
}

/* ---------------------------- techno junkyard (new) -------------------- */

function buildJunkyard(level: number): THREE.Group {
  const g = new THREE.Group();
  // circuit board styled pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(6, 0.25, 5), mat(0x2a3630, 0.9, 0.1));
  pad.position.y = 0.12;
  pad.receiveShadow = true;
  g.add(pad);
  // server stacks
  for (let i = 0; i < 4; i++) {
    const stack = boxMesh(1, 1.6 + (i % 2) * 0.5, 0.8, mat(0x3a4448, 0.7, 0.5), -2 + (i % 2) * 2.2, 0.25, -1 + Math.floor(i / 2) * 2);
    g.add(stack);
    // blinking LEDs
    for (let l = 0; l < 4; l++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), new THREE.MeshBasicMaterial({ color: l % 2 ? 0x40e050 : 0xffa020 }));
      led.position.set(-2 + (i % 2) * 2.2 - 0.3 + l * 0.2, 1.1 + (i % 2) * 0.25, -0.6 + Math.floor(i / 2) * 2);
      led.userData.blink = Math.random() * 2;
      g.add(led);
    }
  }
  // dish for chip scavenging
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), mat(0xa0a8ae, 0.5, 0.6));
  dish.material.side = THREE.DoubleSide;
  dish.position.set(2.4, 2.4, 1.8);
  dish.rotation.x = -Math.PI / 3;
  g.add(dish);
  g.add(cylMesh(0.06, 0.08, 2.4, mat(0x70767c, 0.6, 0.6), 2.4, 0, 1.8));
  void level;
  return g;
}

/* ---------------------------- geothermal (new) ------------------------- */

function buildGeothermal(level: number): THREE.Group {
  const g = new THREE.Group();
  // pipes from underground
  const pipeMat = mat(0x8a6a2a, 0.6, 0.6);
  const manifold = boxMesh(4.5, 0.7, 2.4, mat(0x5a5248, 0.85, 0.2), 0, 0, 0);
  g.add(manifold);
  for (let i = 0; i < 3; i++) {
    const pipe = cylMesh(0.3, 0.3, 2.6, pipeMat, -1.5 + i * 1.5, 0.7, 0);
    g.add(pipe);
    // steam from pipe
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xd8d8dc, transparent: true, opacity: 0.3 }),
    );
    puff.position.set(-1.5 + i * 1.5, 3.6, 0);
    puff.userData.steam = i * 0.5;
    g.add(puff);
  }
  // turbine hall
  g.add(boxMesh(3.4, 2, 2.2, mat(0x6a7076, 0.7, 0.4), 0, 0, 2.8));
  // glow vents
  for (let i = 0; i < 2; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.5), new THREE.MeshBasicMaterial({ color: 0xff8020 }));
    vent.position.set(-0.8 + i * 1.6, 2, 2.8);
    vent.userData.pulse = true;
    g.add(vent);
  }
  void level;
  return g;
}

/* ---------------------------- registry --------------------------------- */

const BUILDERS: Record<BuildingTypeId, (level: number) => THREE.Group> = {
  hq: buildHq,
  military_hq: buildMilitaryHq,
  storage: buildStorage,
  trade: buildTrade,
  radar: buildRadar,
  barracks: buildBarracks,
  factory: buildFactory,
  diplomat: buildDiplomat,
  lab: buildLab,
  oil_pump: buildOilPump,
  scrap_mine: buildScrapMine,
  hydro_farm: buildHydroFarm,
  power_gen: buildPowerPlant,
  junkyard: buildJunkyard,
  geothermal: buildGeothermal,
};

export function createBuildingModel(type: BuildingTypeId, level: number): THREE.Group {
  const g = BUILDERS[type](level);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}
