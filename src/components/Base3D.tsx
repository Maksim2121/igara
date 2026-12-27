import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { X, ChevronUp, Lock, Info, MapPin } from 'lucide-react';
import { useThree, pickObject, type ThreeHandle } from '@/game/useThree';
import { createIsoControls, createGround, createRoad, createWallSegment, createWatchtower, createLantern, createCrate, createDeadTree, createFoundation, type IsoControls } from '@/game/scene';
import { createBuildingModel } from '@/game/models';
import { BUILDING_TYPES, CITADEL_SLOTS, type BuildingTypeId, type Cost, type GameState } from '@/game/types';
import { buildDurationSeconds, canAfford, payCost } from '@/game/engine';
import { useGame } from '@/game/GameContext';

interface Props {
  zone: 'citadel' | 'fields';
  state: GameState;
}

const FIELD_POSITIONS: [BuildingTypeId, number, number][] = [
  ['oil_pump', -8, -6],
  ['scrap_mine', 6, -8],
  ['hydro_farm', -6, 7],
  ['junkyard', 8, 6],
  ['power_gen', 0, 0],
  ['geothermal', 12, 2],
];

function fmtTime(sec: number): string {
  if (sec < 60) return `${sec} с`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} мин ${sec % 60} с`;
  return `${Math.floor(m / 60)} ч ${m % 60} мин`;
}

function fmt(n: number): string {
  return Math.floor(n).toLocaleString('ru-RU');
}

function costString(cost: Cost): string {
  const parts: string[] = [];
  if (cost.fuel) parts.push(`${fmt(cost.fuel)} топлива`);
  if (cost.scrap) parts.push(`${fmt(cost.scrap)} металлолома`);
  if (cost.food) parts.push(`${fmt(cost.food)} провизии`);
  if (cost.chips) parts.push(`${fmt(cost.chips)} электроники`);
  if (cost.energy) parts.push(`${fmt(cost.energy)} энергии`);
  return parts.join(' · ');
}

/* Construction overlay: glowing pad + hologram + crane */
function buildConstructionSite(level: number): THREE.Group {
  const g = new THREE.Group();
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.2, 3.4),
    new THREE.MeshStandardMaterial({ color: 0x8a6a20, roughness: 0.9, emissive: 0x6a4a10, emissiveIntensity: 0.4 }),
  );
  pad.position.y = 0.1;
  g.add(pad);
  // holographic wireframe box
  const wire = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.2, 2.2),
    new THREE.MeshBasicMaterial({ color: 0xffc040, wireframe: true, transparent: true, opacity: 0.5 }),
  );
  wire.position.y = 1.4;
  wire.userData.spinSlow = true;
  g.add(wire);
  void level;
  return g;
}

/* decorative ground clutter */
function addDecorations(scene: THREE.Scene, cx: number, cz: number, spread: number, count: number) {
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = spread * (0.55 + Math.random() * 0.45);
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    const roll = Math.random();
    if (roll < 0.4) {
      const tree = createDeadTree();
      tree.position.set(x, 0, z);
      tree.rotation.y = Math.random() * Math.PI * 2;
      group.add(tree);
    } else if (roll < 0.75) {
      const crate = createCrate();
      crate.position.set(x, 0.45, z);
      group.add(crate);
      if (Math.random() < 0.4) {
        const crate2 = createCrate();
        crate2.position.set(x + 0.3, 1.3, z + 0.2);
        group.add(crate2);
      }
    }
  }
  scene.add(group);
  return group;
}

export function Base3D({ zone, state }: Props) {
  const { update, addReport } = useGame();
  const [selected, setSelected] = useState<BuildingTypeId | null>(null);
  const [now, setNow] = useState(Date.now());
  const controlsRef = useRef<IsoControls | null>(null);
  const pickablesRef = useRef<THREE.Object3D[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const zoneRef = useRef(zone);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.Camera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  const containerRef = useThree(
    (handle: ThreeHandle) => {
      sceneRef.current = handle.scene;
      cameraRef.current = handle.camera;
      rendererRef.current = handle.renderer;
      const isCitadel = zoneRef.current === 'citadel';
      const controls = createIsoControls(handle.camera, handle.renderer.domElement, {
        bounds: isCitadel ? undefined : { minX: -40, minZ: -40, maxX: 40, maxZ: 40 },
      });
      controlsRef.current = controls;

      const ground = createGround(isCitadel ? 60 : 90);
      handle.scene.add(ground);

      if (isCitadel) {
        /* ---------- CITADEL ---------- */
        // asphalt cross roads through the base
        const roadNS = createRoad(52, 3);
        roadNS.position.set(0, 0.02, 0);
        handle.scene.add(roadNS);
        const roadEW = createRoad(52, 3);
        roadEW.rotation.y = Math.PI / 2;
        roadEW.position.set(0, 0.025, 0);
        handle.scene.add(roadEW);

        // perimeter walls (square, 24x24 around center)
        const W = 24;
        const segLen = W / 2;
        for (let i = 0; i < 2; i++) {
          const off = W / 2;
          // north & south walls
          const wN = createWallSegment(W);
          wN.position.set(0, 0, -off + i * W);
          handle.scene.add(wN);
          const wS = createWallSegment(W);
          wS.rotation.y = Math.PI / 2;
          wS.position.set(-off + i * W, 0, 0);
          handle.scene.add(wS);
        }
        // gates on south side
        const gate = new THREE.Mesh(
          new THREE.BoxGeometry(4.6, 4, 1),
          new THREE.MeshStandardMaterial({ color: 0x6a5a30, roughness: 0.7, metalness: 0.4 }),
        );
        gate.position.set(0, 2, 12);
        gate.castShadow = true;
        handle.scene.add(gate);

        // corner watchtowers
        for (const [tx, tz] of [[-12, -12], [12, -12], [-12, 12], [12, 12]] as const) {
          const tower = createWatchtower();
          tower.position.set(tx, 0, tz);
          handle.scene.add(tower);
        }

        // lanterns along roads
        for (const lx of [-6, 6]) {
          for (const lz of [-6, 6]) {
            const l = createLantern();
            l.position.set(lx, 0, lz);
            handle.scene.add(l);
          }
        }

        addDecorations(handle.scene, 0, 0, 20, 16);

        // buildings on slots; empty slots get foundations
        for (const slot of CITADEL_SLOTS) {
          const placed = state.buildings.find((b) => b.type === slot.type);
          let model: THREE.Object3D;
          if (!placed) {
            model = createFoundation();
          } else {
            const underConstr = placed.completeAt != null && placed.completeAt > Date.now();
            model = underConstr ? buildConstructionSite(placed.level) : createBuildingModel(slot.type, placed.level);
          }
          model.position.set(slot.x * 3, 0, slot.y * 3);
          model.userData.pickId = slot.type;
          model.userData.displayName = BUILDING_TYPES[slot.type].name;
          handle.scene.add(model);
          pickablesRef.current.push(model);
        }
      } else {
        /* ---------- RESOURCE FIELDS ---------- */
        const types = FIELD_POSITIONS;
        types.forEach(([, x, z], i) => {
          const t = types[i][0];
          const placed = state.buildings.find((b) => b.type === t);
          let model: THREE.Object3D;
          if (!placed) {
            model = createFoundation();
          } else {
            const underConstr = placed.completeAt != null && placed.completeAt > Date.now();
            model = underConstr ? buildConstructionSite(placed.level) : createBuildingModel(t, placed.level);
          }
          model.position.set(x, 0, z);
          model.userData.pickId = t;
          model.userData.displayName = BUILDING_TYPES[t].name;
          handle.scene.add(model);
          pickablesRef.current.push(model);
        });
        // dirt paths between them
        addDecorations(handle.scene, 0, 0, 26, 24);
      }
    },
    (dt, elapsed, handle) => {
      setNow(Date.now());
      // animations: blink, pulse, spin, swing, steam
      handle.scene.traverse((o) => {
        if (o.userData.spinSlow) o.rotation.y += dt * 0.6;
        if (o.userData.pulse) {
          const s = 1 + Math.sin(elapsed * 3 + o.position.x) * 0.25;
          o.scale.setScalar(s);
        }
        if (o.userData.steam !== undefined) {
          o.position.y += dt * 0.7;
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat.opacity !== undefined) mat.opacity = Math.max(0, 0.35 - (o.position.y - 5) * 0.08);
          if (o.position.y > 7.5) o.position.y = 5;
        }
      });
      // pump arms & radar dishes live in building groups
      handle.scene.traverse((o) => {
        if (o.userData.swing) o.rotation.x = Math.sin(elapsed * 1.8) * 0.45;
        if (o.userData.spin) o.rotation.y += dt * 1.2;
        if (o.userData.blink !== undefined && o.userData.blink !== true) {
          (o as THREE.Mesh).visible = Math.sin(elapsed * 4 + o.userData.blink) > 0;
        } else if (o.userData.blink === true) {
          (o as THREE.Mesh).visible = Math.sin(elapsed * 4) > 0;
        }
      });
    },
  );

  // click select
  useEffect(() => {
    const dom = containerRef.current;
    if (!dom) return;
    let downPos: { x: number; y: number } | null = null;
    const onDown = (e: MouseEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onClick = (e: MouseEvent) => {
      if (downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return; // it was a drag
      if (!sceneRef.current || !cameraRef.current || !rendererRef.current) return;
      const picked = pickObject(
        { scene: sceneRef.current, camera: cameraRef.current as THREE.OrthographicCamera, renderer: rendererRef.current },
        e.clientX,
        e.clientY,
        pickablesRef.current,
      );
      if (picked) {
        setSelected(picked.userData.pickId as BuildingTypeId);
      } else {
        setSelected(null);
      }
    };
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('click', onClick);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('click', onClick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedType = selected ? BUILDING_TYPES[selected] : null;
  const placed = state.buildings.find((b) => b.type === selected);
  const level = placed?.level ?? 1;
  const underConstr = placed?.completeAt != null && placed.completeAt > now;
  const nextLevel = (placed?.level ?? 0) + 1;

  // project building anchors into screen space for HTML markers
  const [markers, setMarkers] = useState<{ type: BuildingTypeId; x: number; y: number; label: string; placed: boolean }[]>([]);
  useEffect(() => {
    const camera = cameraRef.current;
    const renderer = rendererRef.current;
    if (!camera || !renderer) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const slots: { type: BuildingTypeId; x: number; z: number }[] =
      zone === 'citadel'
        ? CITADEL_SLOTS.map((s) => ({ type: s.type, x: s.x * 3, z: s.y * 3 }))
        : FIELD_POSITIONS.map(([t, x, z]) => ({ type: t, x, z }));
    const v = new THREE.Vector3();
    const next = slots.map((s) => {
      v.set(s.x, 6.5, s.z);
      v.project(camera);
      const px = (v.x * 0.5 + 0.5) * rect.width;
      const py = (-v.y * 0.5 + 0.5) * rect.height;
      const isPlaced = stateRef.current.buildings.some((b) => b.type === s.type);
      return { type: s.type, x: px, y: py, label: BUILDING_TYPES[s.type].name, placed: isPlaced };
    });
    setMarkers((prev) => (prev.length === next.length && prev.every((m, i) => m.type === next[i].type && Math.abs(m.x - next[i].x) < 1 && Math.abs(m.y - next[i].y) < 1) ? prev : next));
  }, [now, zone]);

  const handleAction = () => {
    if (!selected) return;
    const bt = BUILDING_TYPES[selected];
    const isNew = !placed;
    const targetLevel = isNew ? 1 : nextLevel;
    if (targetLevel > bt.maxLevel) return;
    const cost = bt.levels[targetLevel - 1].cost;
    const cur = stateRef.current;
    if (!canAfford(cur, cost)) return;
    const dur = buildDurationSeconds(selected, targetLevel, cur);
    update((draft) => {
      payCost(draft, cost);
      const existing = draft.buildings.find((b) => b.type === selected);
      if (existing) {
        existing.level = targetLevel;
        existing.builtAt = Date.now();
        existing.completeAt = Date.now() + dur * 1000;
      } else {
        draft.buildings.push({
          id: `b-${selected}`,
          type: selected,
          x: 0,
          y: 0,
          level: targetLevel,
          builtAt: Date.now(),
          completeAt: Date.now() + dur * 1000,
        });
      }
    });
    addReport({
      title: isNew ? `Начато строительство: ${bt.name}` : `Улучшение начато: ${bt.name} (ур. ${targetLevel})`,
      body: `Завершение через ${fmtTime(dur)}.`,
      kind: 'build',
    });
  };

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="absolute inset-0" />
      {/* clickable HTML labels anchored over each building in 3D space */}
      {markers.map((m) => (
        <button
          key={m.type}
          className={`absolute z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-bold border transition-colors ${
            selected === m.type
              ? 'bg-amber text-steel-950 border-amber'
              : m.placed
                ? 'bg-steel-900/85 text-steel-100 border-steel-500 hover:bg-steel-800'
                : 'bg-steel-900/60 text-amber border-amber/50 border-dashed hover:bg-steel-800'
          }`}
          style={{ left: m.x, top: m.y - 8 }}
          onClick={() => setSelected(m.type)}
        >
          {m.placed ? (
            `${m.label} Ур.${state.buildings.find((b) => b.type === m.type)?.level ?? 1}`
          ) : (
            <span className="flex items-center gap-1"><MapPin size={11} /> {m.label} · построить</span>
          )}
        </button>
      ))}
      {/* selected building panel */}
      {selectedType && (
        <div className="absolute left-2 right-2 bottom-2 z-30 sm:left-auto sm:right-4 sm:bottom-4 sm:w-96 panel p-4 anim-slide-up">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <div className="text-amber font-bold">{selectedType.name}</div>
              <div className="text-xs text-steel-300">
                Уровень {level} / {selectedType.maxLevel}
                {underConstr && <span className="text-toxic"> · работы идут…</span>}
              </div>
            </div>
            <button className="btn !p-1.5" onClick={() => setSelected(null)} aria-label="Закрыть">
              <X size={14} />
            </button>
          </div>
          <p className="text-xs text-steel-200 mb-3 leading-relaxed">
            {underConstr ? 'Идут работы. Дождитесь завершения, чтобы продолжить улучшение.' : selectedType.levels[level - 1].desc}
          </p>
          {underConstr ? (
            <div className="text-xs text-toxic flex items-center gap-2">
              <Info size={13} /> Готово: {new Date(placed!.completeAt!).toLocaleTimeString('ru-RU')}
            </div>
          ) : level < selectedType.maxLevel ? (
            (() => {
              const cost = selectedType.levels[nextLevel - 1].cost;
              const dur = buildDurationSeconds(selected!, nextLevel, state);
              const ok = canAfford(state, cost);
              return (
                <>
                  <div className="text-xs mb-2" style={{ color: ok ? 'var(--steel-200)' : 'var(--danger)' }}>
                    До ур. {nextLevel}: {costString(cost)} · {fmtTime(dur)}
                  </div>
                  <button className="btn btn-primary w-full" disabled={!ok} onClick={handleAction}>
                    <ChevronUp size={15} /> Улучшить до ур. {nextLevel}
                  </button>
                </>
              );
            })()
          ) : (
            <div className="text-xs text-toxic flex items-center gap-2">
              <Lock size={13} /> Максимальный уровень.
            </div>
          )}
        </div>
      )}
      {!selected && (
        <div className="absolute left-2 right-2 bottom-2 z-20 sm:right-auto sm:left-4 sm:bottom-4 sm:w-64 panel p-3 text-xs text-steel-300 pointer-events-none">
          Перетаскивайте мышью для обзора · колесо — зум. Кликните по зданию, чтобы посмотреть информацию и улучшить.
        </div>
      )}
    </div>
  );
}
