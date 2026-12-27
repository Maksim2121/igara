import * as THREE from 'three';
import { groundTexture, wallTexture, asphaltTexture } from './textures';

export interface SceneSetup {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  resize: (w: number, h: number) => void;
  dispose: () => void;
}

/** Set up renderer + ortho iso camera + lights for a game scene. */
export function setupScene(container: HTMLElement): SceneSetup {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xaebfc9);
  scene.fog = new THREE.FogExp2(0xb8c2c8, 0.0072);

  const frustum = 22;
  const aspect = container.clientWidth / Math.max(1, container.clientHeight);
  const camera = new THREE.OrthographicCamera(
    -frustum * aspect, frustum * aspect, frustum, -frustum, 0.1, 300,
  );

  const resize = (w: number, h: number) => {
    const a = w / Math.max(1, h);
    camera.left = -frustum * a;
    camera.right = frustum * a;
    camera.top = frustum;
    camera.bottom = -frustum;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  resize(container.clientWidth, container.clientHeight);

  // bright midday sun, warm tint
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(30, 44, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -60;
  sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 60;
  sun.shadow.camera.bottom = -60;
  sun.shadow.camera.far = 180;
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  // warm sky fill + earth bounce
  const hemi = new THREE.HemisphereLight(0xbfd4e8, 0x8a7a5a, 0.95);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0x8a949c, 0.7);
  scene.add(ambient);

  return { renderer, scene, camera, resize, dispose: () => renderer.dispose() };
}

/** Classic isometric angle: camera looks down at ~35.264°, rotated 45°. */
export function isoCameraPosition(target: THREE.Vector3, distance: number): THREE.Vector3 {
  const a = Math.PI / 4;
  const b = Math.atan(Math.sqrt(0.5)); // ≈ 35.264°
  return new THREE.Vector3(
    target.x + distance * Math.cos(b) * Math.sin(a),
    target.y + distance * Math.sin(b),
    target.z + distance * Math.cos(b) * Math.cos(a),
  );
}

export interface IsoControls {
  target: THREE.Vector3;
  zoom: (delta: number) => void;
  pan: (dxWorld: number, dzWorld: number) => void;
  update: () => void;
  dispose: () => void;
}

/** Drag-pan and wheel/pinch-zoom controls for an ortho iso camera. */
export function createIsoControls(
  camera: THREE.OrthographicCamera,
  dom: HTMLElement,
  opts?: { minZoom?: number; maxZoom?: number; bounds?: { minX: number; minZ: number; maxX: number; maxZ: number } },
): IsoControls {
  const target = new THREE.Vector3(0, 0, 0);
  const distance = 60;
  const minZoom = opts?.minZoom ?? 0.3;
  const maxZoom = opts?.maxZoom ?? 3;
  let zoomLevel = 1;

  const apply = () => {
    camera.position.copy(isoCameraPosition(target, distance));
    camera.lookAt(target);
  };
  apply();

  const pointerPans = new Map<number, { x: number; y: number }>();
  let lastPinch = 0;

  const screenDeltaToWorld = (dxPx: number, dyPx: number, out: THREE.Vector2) => {
    // world units per pixel at current zoom (ortho: view height / px height)
    const worldPerPx = (camera.top - camera.bottom) / dom.clientHeight;
    // camera forward projected to ground plane: iso pan axes
    const a = Math.PI / 4;
    // screen-right in world = (cos a, 0, -sin a); screen-down = (sin a, 0, cos a)
    const right = { x: Math.cos(a), z: -Math.sin(a) };
    const down = { x: Math.sin(a), z: Math.cos(a) };
    out.set(
      (-dxPx * right.x + dyPx * down.x) * worldPerPx,
      (-dxPx * right.z + dyPx * down.z) * worldPerPx,
    );
  };

  const tmp = new THREE.Vector2();
  const clampTarget = () => {
    if (!opts?.bounds) return;
    target.x = THREE.MathUtils.clamp(target.x, opts.bounds.minX, opts.bounds.maxX);
    target.z = THREE.MathUtils.clamp(target.z, opts.bounds.minZ, opts.bounds.maxZ);
  };

  const onPointerDown = (e: PointerEvent) => {
    dom.setPointerCapture(e.pointerId);
    pointerPans.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e: PointerEvent) => {
    const prev = pointerPans.get(e.pointerId);
    if (!prev) return;
    if (pointerPans.size === 2) {
      // pinch
      const pts = [...pointerPans.values()];
      pointerPans.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts2 = [...pointerPans.values()];
      const d = Math.hypot(pts2[0].x - pts2[1].x, pts2[0].y - pts2[1].y);
      if (lastPinch > 0) {
        zoomLevel = THREE.MathUtils.clamp(zoomLevel * (d / lastPinch), minZoom, maxZoom);
        camera.zoom = zoomLevel;
        camera.updateProjectionMatrix();
      }
      lastPinch = d;
      return;
    }
    screenDeltaToWorld(e.clientX - prev.x, e.clientY - prev.y, tmp);
    target.x += tmp.x;
    target.z += tmp.y;
    clampTarget();
    pointerPans.set(e.pointerId, { x: e.clientX, y: e.clientY });
    apply();
  };
  const onPointerUp = (e: PointerEvent) => {
    pointerPans.delete(e.pointerId);
    lastPinch = 0;
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    zoomLevel = THREE.MathUtils.clamp(zoomLevel * (e.deltaY < 0 ? 1.06 : 0.943), minZoom, maxZoom);
    camera.zoom = zoomLevel;
    camera.updateProjectionMatrix();
  };

  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('pointercancel', onPointerUp);
  dom.addEventListener('wheel', onWheel, { passive: false });

  return {
    target,
    zoom: (delta) => {
      zoomLevel = THREE.MathUtils.clamp(zoomLevel * (delta > 0 ? 1.12 : 0.89), minZoom, maxZoom);
      camera.zoom = zoomLevel;
      camera.updateProjectionMatrix();
    },
    pan: (dxWorld, dzWorld) => {
      target.x += dxWorld;
      target.z += dzWorld;
      clampTarget();
      apply();
    },
    update: apply,
    dispose: () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
    },
  };
}

/** Empty construction pad: concrete foundation with glowing "+" marker. */
export function createFoundation(): THREE.Group {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.3, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.95 }),
  );
  slab.position.y = 0.15;
  slab.receiveShadow = true;
  g.add(slab);
  // corner stakes
  const stakeMat = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 });
  for (const [sx, sz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]] as const) {
    const stake = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1, 0.18), stakeMat);
    stake.position.set(sx, 0.5, sz);
    stake.castShadow = true;
    g.add(stake);
  }
  // glowing "+"
  const plusMat = new THREE.MeshBasicMaterial({ color: 0xffc040 });
  const plusV = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 1.6), plusMat);
  plusV.position.y = 0.36;
  const plusH = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.5), plusMat);
  plusH.position.y = 0.36;
  plusV.userData.pulse = true;
  g.add(plusV, plusH);
  return g;
}

/** Animated loop helper with delta seconds. */
export function animateLoop(fn: (dt: number, elapsed: number) => void): () => void {
  const clock = new THREE.Clock();
  let raf = 0;
  const loop = () => {
    const dt = Math.min(clock.getDelta(), 0.1);
    fn(dt, clock.elapsedTime);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}

/** Ground plane with scorched-earth texture. */
export function createGround(size: number): THREE.Mesh {
  const { map, bump } = groundTexture();
  map.repeat.set(size / 4, size / 4);
  bump.repeat.set(size / 4, size / 4);
  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: 0.6,
    roughness: 0.95,
    metalness: 0,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

/** Straight asphalt road strip with markings. */
export function createRoad(length: number, width: number): THREE.Mesh {
  const { map, bump } = asphaltTexture();
  map.repeat.set(1, length / 8);
  bump.repeat.set(1, length / 8);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.15, roughness: 0.9 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

/** Perimeter wall segment: wood-metal palisade wall. */
export function createWallSegment(length: number): THREE.Group {
  const { map, bump } = wallTexture();
  map.repeat.set(length / 6, 1);
  bump.repeat.set(length / 6, 1);
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.4, roughness: 0.85, metalness: 0.15 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(length, 3.2, 0.8), mat);
  wall.position.y = 1.6;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);
  // top metal rail
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(length, 0.25, 1),
    new THREE.MeshStandardMaterial({ color: 0x5a626a, roughness: 0.5, metalness: 0.6 }),
  );
  rail.position.y = 3.3;
  rail.castShadow = true;
  g.add(rail);
  // support buttress
  for (let x = -length / 2 + 1; x <= length / 2; x += Math.max(2, length / 3)) {
    const butt = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 2.6, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x4a4438, roughness: 0.9 }),
    );
    butt.position.set(x, 1.3, 0);
    butt.castShadow = true;
    g.add(butt);
  }
  return g;
}

/** Corner watchtower with light. */
export function createWatchtower(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x6a727a, roughness: 0.5, metalness: 0.6 });
  // legs
  for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.5, 0.4), wood);
    leg.position.set(x, 2.25, z);
    leg.castShadow = true;
    g.add(leg);
  }
  // cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 3.2), wood);
  cabin.position.y = 5.4;
  cabin.castShadow = true;
  g.add(cabin);
  // roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.4, 4), metal);
  roof.position.y = 7;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);
  // searchlight
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd890 }));
  lamp.position.set(0, 6.4, 1.8);
  g.add(lamp);
  const spot = new THREE.SpotLight(0xffd890, 30, 18, 0.5, 0.5);
  spot.position.set(0, 6.4, 1.8);
  spot.target.position.set(0, 0, 6);
  g.add(spot);
  g.add(spot.target);
  return g;
}

/** Warm street lantern. */
export function createLantern(): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 3.4, 6),
    new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.6, metalness: 0.7 }),
  );
  pole.position.y = 1.7;
  pole.castShadow = true;
  g.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.5), new THREE.MeshStandardMaterial({ color: 0x2a2e33 }));
  head.position.y = 3.5;
  g.add(head);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffc860 }));
  bulb.position.y = 3.36;
  g.add(bulb);
  const light = new THREE.PointLight(0xffb860, 6, 9, 2);
  light.position.y = 3.2;
  g.add(light);
  return g;
}

/** Wooden crate / barricade scatter. */
export function createCrate(): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.9, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x7a5a30, roughness: 0.9 }),
  );
  m.castShadow = true;
  m.receiveShadow = true;
  m.rotation.y = Math.random() * Math.PI;
  return m;
}

/** Simple dead tree. */
export function createDeadTree(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 2.2, 6), mat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 1.2, 5), mat);
    branch.position.set(Math.cos(i * 1.7) * 0.4, 1.6 + (i % 2) * 0.5, Math.sin(i * 1.7) * 0.4);
    branch.rotation.z = Math.cos(i * 2.3) * 0.8;
    branch.rotation.x = Math.sin(i * 1.3) * 0.8;
    branch.castShadow = true;
    g.add(branch);
  }
  return g;
}
