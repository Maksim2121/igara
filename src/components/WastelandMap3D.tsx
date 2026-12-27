import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Swords, Eye, Pickaxe, X, Crosshair, Clock, Info } from 'lucide-react';
import { useThree, pickObject, type ThreeHandle } from '@/game/useThree';
import { createIsoControls, createGround, type IsoControls } from '@/game/scene';
import { createBuildingModel } from '@/game/models';
import type { GameState, WorldObject, WorldAction } from '@/game/types';
import { FRACTIONS, MAP_SIZE } from '@/game/types';
import { marchDurationSec } from '@/game/engine';
import { useGame } from '@/game/GameContext';

interface Props {
  state: GameState;
  objects: WorldObject[];
}

const CELL = 4; // world units per grid cell

interface SelectedObj {
  obj: WorldObject;
  screen: { x: number; y: number };
}

function threatColor(o: WorldObject): number {
  if (o.kind === 'mutants') {
    return o.threat === 'high' ? 0xff4030 : o.threat === 'medium' ? 0xf5a524 : 0x7fd13b;
  }
  if (o.kind === 'resource_point') return 0x40c8ff;
  return o.faction ? parseInt(FRACTIONS[o.faction].color.replace('#', ''), 16) : 0x9db1c0;
}

function terrainHeight(x: number, z: number): number {
  return Math.sin(x * 0.35) * Math.cos(z * 0.28) * 0.9 + Math.sin(x * 0.13 + z * 0.17) * 0.6;
}

export function WastelandMap3D({ state, objects }: Props) {
  const { update, addReport } = useGame();
  const [selected, setSelected] = useState<SelectedObj | null>(null);
  const [camPos, setCamPos] = useState({ x: 0, y: 0 });
  const controlsRef = useRef<IsoControls | null>(null);
  const pickablesRef = useRef<THREE.Object3D[]>([]);
  const markerRefs = useRef<Map<string, THREE.Object3D>>(new Map());
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.Camera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const marchMeshesRef = useRef<THREE.Group | null>(null);
  const downRef = useRef<{ x: number; y: number } | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const objectsRef = useRef(objects);
  objectsRef.current = objects;

  const worldObjects = objects;

  const containerRef = useThree(
    (handle: ThreeHandle) => {
      sceneRef.current = handle.scene;
      cameraRef.current = handle.camera;
      rendererRef.current = handle.renderer;

      const controls = createIsoControls(handle.camera, handle.renderer.domElement, {
        bounds: { minX: -65, minZ: -65, maxX: 65, maxZ: 65 },
      });
      controlsRef.current = controls;

      // rolling terrain via displaced plane
      const size = MAP_SIZE * CELL + 40;
      const geo = new THREE.PlaneGeometry(size, size, 64, 64);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        pos.setZ(i, terrainHeight(x, y));
      }
      geo.computeVertexNormals();
      const ground = new THREE.Mesh(geo, createGround(size).material);
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      handle.scene.add(ground);

      // rocks scattered
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x5a554a, roughness: 0.95 });
      const rockGeo = new THREE.DodecahedronGeometry(0.5, 0);
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 60);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < 60; i++) {
        const x = (Math.random() - 0.5) * size * 0.9;
        const z = (Math.random() - 0.5) * size * 0.9;
        m4.makeRotationY(Math.random() * Math.PI);
        m4.setPosition(x, terrainHeight(x, z) + 0.2, z);
        rocks.setMatrixAt(i, m4);
      }
      rocks.castShadow = true;
      handle.scene.add(rocks);

      // grass patches (green flat discs)
      const grassMat = new THREE.MeshStandardMaterial({ color: 0x4a6a30, roughness: 1 });
      const grass = new THREE.InstancedMesh(new THREE.CircleGeometry(1.6, 8), grassMat, 25);
      for (let i = 0; i < 25; i++) {
        const x = (Math.random() - 0.5) * size * 0.8;
        const z = (Math.random() - 0.5) * size * 0.8;
        m4.makeRotationX(-Math.PI / 2);
        m4.setPosition(x, terrainHeight(x, z) + 0.05, z);
        grass.setMatrixAt(i, m4);
      }
      handle.scene.add(grass);

      // dirt road from player base heading south
      const roadMat = new THREE.MeshStandardMaterial({ color: 0x6a5a40, roughness: 0.95 });
      const road = new THREE.Mesh(new THREE.PlaneGeometry(2, 30), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, terrainHeight(0, 15) + 0.06, 15);
      road.receiveShadow = true;
      handle.scene.add(road);

      // player base marker (mini settlement)
      const base = createBuildingModel('hq', 5);
      base.position.set(0, terrainHeight(0, 0), 0);
      base.userData.pickId = '__player_base__';
      handle.scene.add(base);
      pickablesRef.current.push(base);

      // march group
      const marchGroup = new THREE.Group();
      handle.scene.add(marchGroup);
      marchMeshesRef.current = marchGroup;

      // world objects
      for (const obj of worldObjects) {
        const wx = (obj.x - MAP_SIZE / 2) * CELL;
        const wz = (obj.y - MAP_SIZE / 2) * CELL;
        let model: THREE.Object3D;
        if (obj.kind === 'enemy_base') {
          model = createBuildingModel(obj.faction === 'legion' ? 'military_hq' : obj.faction === 'genesis' ? 'lab' : 'trade', obj.level ?? 3);
        } else if (obj.kind === 'mutants') {
          model = new THREE.Group();
          const blob = new THREE.Mesh(
            new THREE.SphereGeometry(1.1, 8, 6),
            new THREE.MeshStandardMaterial({ color: 0x4a6a30, roughness: 0.8, emissive: 0x2a4a10, emissiveIntensity: 0.4 }),
          );
          blob.position.y = 0.9;
          blob.userData.wobble = true;
          model.add(blob);
          for (let i = 0; i < 3; i++) {
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.8, 5), new THREE.MeshStandardMaterial({ color: 0x3a5a20, roughness: 0.8 }));
            spike.position.set(Math.cos(i * 2.1) * 0.8, 1.6, Math.sin(i * 2.1) * 0.8);
            spike.rotation.z = Math.cos(i) * 0.6;
            model.add(spike);
          }
        } else {
          model = new THREE.Group();
          const crate = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 1.2, 1.2),
            new THREE.MeshStandardMaterial({ color: 0x8a7a3a, roughness: 0.7, metalness: 0.3, emissive: 0x40401a, emissiveIntensity: 0.3 }),
          );
          crate.position.y = 0.6;
          crate.userData.spinSlow = true;
          model.add(crate);
        }
        model.position.set(wx, terrainHeight(wx, wz), wz);
        model.userData.pickId = obj.id;
        model.userData.displayName = obj.name;
        handle.scene.add(model);
        pickablesRef.current.push(model);
        markerRefs.current.set(obj.id, model);

        // threat ring
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.6, 2, 24),
          new THREE.MeshBasicMaterial({ color: threatColor(obj), transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(wx, terrainHeight(wx, wz) + 0.08, wz);
        handle.scene.add(ring);
      }
    },
    (dt, elapsed, handle) => {
      // show free-camera position (grid coords), updated only when it changes
      const t = controlsRef.current?.target;
      if (t) {
        const gx = Math.round(t.x / CELL + MAP_SIZE / 2);
        const gy = Math.round(t.z / CELL + MAP_SIZE / 2);
        setCamPos((p) => (p.x !== gx || p.y !== gy ? { x: gx, y: gy } : p));
      }
      handle.scene.traverse((o) => {
        if (o.userData.spinSlow) o.rotation.y += dt * 0.8;
        if (o.userData.wobble) o.scale.setScalar(1 + Math.sin(elapsed * 4 + o.position.x) * 0.12);
      });
      // update march markers
      const marchGroup = marchMeshesRef.current;
      if (marchGroup) {
        marchGroup.clear();
        const st = stateRef.current;
        const now = Date.now();
        for (const m of st.marches) {
          const t = THREE.MathUtils.clamp((now - m.startedAt) / (m.arrivesAt - m.startedAt), 0, 1);
          const fx = (m.from.x - MAP_SIZE / 2) * CELL;
          const fz = (m.from.y - MAP_SIZE / 2) * CELL;
          const tx = (m.to.x - MAP_SIZE / 2) * CELL;
          const tz = (m.to.y - MAP_SIZE / 2) * CELL;
          const x = fx + (tx - fx) * t;
          const z = fz + (tz - fz) * t;
          const flag = new THREE.Mesh(
            new THREE.ConeGeometry(0.4, 1.2, 4),
            new THREE.MeshBasicMaterial({ color: m.action === 'attack' ? 0xff4030 : m.action === 'recon' ? 0x40c8ff : 0xffc040 }),
          );
          flag.position.set(x, terrainHeight(x, z) + 0.8, z);
          marchGroup.add(flag);
        }
      }
    },
  );

  // click select
  const onClick = (e: React.MouseEvent) => {
    if (downRef.current && Math.hypot(e.clientX - downRef.current.x, e.clientY - downRef.current.y) > 5) return;
    if (!sceneRef.current || !cameraRef.current || !rendererRef.current) return;
    const picked = pickObject(
      { scene: sceneRef.current, camera: cameraRef.current as THREE.OrthographicCamera, renderer: rendererRef.current },
      e.clientX,
      e.clientY,
      pickablesRef.current,
    );
    if (picked && picked.userData.pickId !== '__player_base__') {
      const obj = worldObjects.find((o) => o.id === picked.userData.pickId);
      if (obj) {
        setSelected({ obj, screen: { x: e.clientX, y: e.clientY } });
        return;
      }
    }
    setSelected(null);
  };

  const sendMarch = (action: WorldAction) => {
    if (!selected) return;
    const obj = selected.obj;
    const dur = marchDurationSec(state, state.baseCoord, { x: obj.x, y: obj.y });
    const now = Date.now();
    update((draft) => {
      draft.marches.push({
        id: `m-${now}-${Math.random().toString(36).slice(2, 6)}`,
        targetId: obj.id,
        action,
        startedAt: now,
        arrivesAt: now + dur * 1000,
        from: { ...draft.baseCoord },
        to: { x: obj.x, y: obj.y },
      });
      draft.marches = draft.marches.slice(-6);
    });
    addReport({
      title: `${action === 'attack' ? 'Отряд выступил на атаку' : action === 'recon' ? 'Разведчики высланы' : 'Караван сборщиков отправлен'}: ${obj.name}`,
      body: `Координаты ${obj.x}:${obj.y}. Время марша: ${Math.ceil(dur / 60)} мин.`,
      kind: 'system',
    });
    setSelected(null);
  };

  const backToBase = () => {
    const controls = controlsRef.current;
    if (!controls) return;
    // center on the player base world position
    const bx = (state.baseCoord.x - MAP_SIZE / 2) * CELL;
    const bz = (state.baseCoord.y - MAP_SIZE / 2) * CELL;
    controls.pan(bx - controls.target.x, bz - controls.target.z);
    controls.update();
  };

  const actionLabel: Record<WorldAction, string> = { attack: 'Атаковать', recon: 'Разведка', gather: 'Сбор' };

  return (
    <div className="relative w-full h-full" onClick={onClick} onPointerDown={(e) => { downRef.current = { x: e.clientX, y: e.clientY }; }}>
      <div ref={containerRef} className="absolute inset-0" />

      <div className="absolute top-2 right-2 z-30 flex gap-2">
        <button className="btn btn-primary !py-1.5" onClick={backToBase}>
          <Crosshair size={14} /> Моя база
        </button>
      </div>
      <div className="absolute top-2 left-2 z-20 panel px-3 py-1.5 text-xs text-steel-300 pointer-events-none">
        Пустошь · X:{camPos.x} Y:{camPos.y} · тяните для обзора · колесо — зум · клик по объекту — действие
      </div>

      {selected && (
        <div className="absolute left-2 right-2 bottom-2 z-30 sm:left-auto sm:right-4 sm:bottom-4 sm:w-96 panel p-4 anim-slide-up">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <div className="font-bold text-steel-100 text-sm">{selected.obj.name}</div>
              <div className="text-xs text-steel-300">
                Координаты: <span className="text-amber font-mono">{selected.obj.x}:{selected.obj.y}</span>
                {selected.obj.kind === 'mutants' && selected.obj.threat && (
                  <span style={{ color: selected.obj.threat === 'high' ? 'var(--danger)' : selected.obj.threat === 'medium' ? 'var(--amber)' : 'var(--toxic)' }}>
                    {' '}· угроза: {selected.obj.threat === 'high' ? 'высокая' : selected.obj.threat === 'medium' ? 'средняя' : 'низкая'}
                  </span>
                )}
              </div>
            </div>
            <button className="btn !p-1.5" onClick={() => setSelected(null)} aria-label="Закрыть">
              <X size={14} />
            </button>
          </div>
          <div className="text-xs text-steel-300 space-y-0.5 mb-3">
            <div>Сила охранения: {selected.obj.power.toLocaleString('ru-RU')}</div>
            {selected.obj.kind === 'resource_point' && (
              <div>Запас: ~{selected.obj.amount?.toLocaleString('ru-RU')} ед.</div>
            )}
            <div className="flex items-center gap-1.5">
              <Clock size={12} /> Марш: ~{Math.ceil(marchDurationSec(state, state.baseCoord, { x: selected.obj.x, y: selected.obj.y }) / 60)} мин
            </div>
            {selected.obj.kind === 'mutants' && (
              <div className="flex items-center gap-1.5 text-danger">
                <Info size={12} /> Рекомендуется атаковать группой.
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['attack', 'recon', 'gather'] as WorldAction[]).map((a) => (
              <button key={a} className={`btn ${a === 'attack' ? 'btn-danger' : ''} !px-2 flex-col !py-2 text-xs`} onClick={() => sendMarch(a)}>
                {a === 'attack' ? <Swords size={15} /> : a === 'recon' ? <Eye size={15} /> : <Pickaxe size={15} />}
                {actionLabel[a]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
