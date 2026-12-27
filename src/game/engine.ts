import type {
  BuildingTypeId,
  Cost,
  FactionId,
  GameState,
  MapZone,
  ResourceKey,
  Resources,
  WorldObject,
} from './types';
import { BUILDING_TYPES, FRACTIONS, MAP_SIZE } from './types';

export const SAVE_ID = 1;

export function createInitialState(): GameState {
  return {
    version: 2,
    started: false,
    commander: 'Командир',
    faction: null,
    createdAt: Date.now(),
    lastTick: Date.now(),
    resources: { fuel: 600, scrap: 500, food: 400, energy: 100, chips: 0 },
    buildings: [],
    reports: [],
    marches: [],
    worldSeed: 1337,
    baseCoord: { x: 12, y: 12 },
  };
}

/** Upgrade and sanitize older saves to the current shape. */
export function migrate(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as { version?: number; started?: boolean; faction?: string | null; resources?: Record<string, number> } & Partial<GameState>;
  if (!s.started || !s.faction) return null;
  const clean: GameState = {
    ...(s as unknown as GameState),
    version: 2,
    resources: { fuel: 0, scrap: 0, food: 0, energy: 0, chips: 0, ...(s.resources ?? {}) },
    buildings: (s.buildings ?? []).filter((b) => Boolean(BUILDING_TYPES[b.type])),
    reports: s.reports ?? [],
    marches: s.marches ?? [],
  };
  return clean;
}

/* ---------------- deterministic world generation ---------------- */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateWorldObjects(seed: number, baseCoord: { x: number; y: number }): WorldObject[] {
  const rnd = mulberry32(seed);
  const objs: WorldObject[] = [];
  const used = new Set<string>([`${baseCoord.x}:${baseCoord.y}`]);
  const place = () => {
    for (let tries = 0; tries < 60; tries++) {
      const x = Math.floor(rnd() * MAP_SIZE);
      const y = Math.floor(rnd() * MAP_SIZE);
      if (!used.has(`${x}:${y}`)) {
        used.add(`${x}:${y}`);
        return { x, y };
      }
    }
    return null;
  };

  const enemyFactions: FactionId[] = ['vultures', 'legion', 'genesis'];  const enemyNames = [
    'Лагерь «Ржавый клык»', 'Форт «Стальной рубеж»', 'Анклав «Пепел»', 'Застава «Гнездо»',
    'Бункер «Циклон»', 'Аутпост «Кобальт»', 'Хаб «Сортировка-9»', 'Крепость «Игла»',
  ];
  const mutantNames = [
    'Логово заражённых', 'Гнездо крылатых тварей', 'Карантинная зона', 'Очаг «Биолаб»',
    'Кладбище техники (мутанты)', 'Радиационный провал',
  ];
  const resourceNames: Record<ResourceKey, string[]> = {
    fuel: ['Нефтяной выход', 'Топливная цистерна'],
    scrap: ['Покинутый конвой', 'Свалка металлолома'],
    food: ['Дикая оранжерея', 'Поля мутантов-кукурузы'],
    chips: ['Обломки дрона-разведчика', 'Руины серверной'],
    energy: ['Геотермальный разлом', 'Солнечная ферма'],
  };

  for (let i = 0; i < 8; i++) {
    const p = place();
    if (!p) break;
    objs.push({
      id: `base-${i}`,
      kind: 'enemy_base',
      x: p.x,
      y: p.y,
      name: enemyNames[i % enemyNames.length],
      faction: enemyFactions[Math.floor(rnd() * 3)],
      power: Math.round(800 + rnd() * 9000),
      level: 1 + Math.floor(rnd() * 12),
    });
  }

  for (let i = 0; i < 7; i++) {
    const p = place();
    if (!p) break;
    const threatRoll = rnd();
    objs.push({
      id: `mut-${i}`,
      kind: 'mutants',
      x: p.x,
      y: p.y,
      name: mutantNames[i % mutantNames.length],
      power: Math.round(300 + rnd() * 5000),
      level: 1 + Math.floor(rnd() * 5),
      threat: threatRoll < 0.45 ? 'low' : threatRoll < 0.8 ? 'medium' : 'high',
    });
  }

  const resKeys: ResourceKey[] = ['fuel', 'scrap', 'food', 'chips', 'energy'];
  for (let i = 0; i < 10; i++) {
    const p = place();
    if (!p) break;
    const key = resKeys[i % resKeys.length];
    const names = resourceNames[key];
    objs.push({
      id: `res-${i}`,
      kind: 'resource_point',
      x: p.x,
      y: p.y,
      name: names[Math.floor(rnd() * names.length)],
      resourceType: key,
      amount: Math.round(500 + rnd() * 4500),
      power: Math.round(50 + rnd() * 200),
      level: 1 + Math.floor(rnd() * 4),
    });
  }

  return objs;
}

/* ---------------- production math ---------------- */

export function buildingProd(
  type: BuildingTypeId,
  level: number,
): BuildingLevelProd | null {
  const def = BUILDING_TYPES[type];
  if (!def || level < 1) return null;
  const entry = def.levels[Math.min(level, def.maxLevel) - 1];
  return entry ? entry.prod : null;
}

type BuildingLevelProd = { fuel?: number; scrap?: number; food?: number; chips?: number; energyProd?: number; energyUse?: number };

export interface ProdSummary {
  perHour: Resources;
  energyProd: number;
  energyUse: number;
}

export function computeProduction(state: GameState): ProdSummary {
  const gatherMult = state.faction ? FRACTIONS[state.faction].effects.gatherMult : 1;
  const perHour: Resources = { fuel: 0, scrap: 0, food: 0, energy: 0, chips: 0 };
  let energyProd = 0;
  let energyUse = 0;
  for (const b of state.buildings) {
    if (b.completeAt !== null) continue;
    const prod = buildingProd(b.type, b.level);
    if (!prod) continue;
    if (prod.fuel) perHour.fuel += prod.fuel * gatherMult;
    if (prod.scrap) perHour.scrap += prod.scrap * gatherMult;
    if (prod.food) perHour.food += prod.food * gatherMult;
    if (prod.chips) perHour.chips += prod.chips * gatherMult;
    if (prod.energyProd) energyProd += prod.energyProd;
    if (prod.energyUse) energyUse += prod.energyUse;
  }
  perHour.energy = energyProd - energyUse;
  return { perHour, energyProd, energyUse };
}

export function buildDurationSeconds(type: BuildingTypeId, level: number, state: GameState): number {
  const buildTimeMult = state.faction ? FRACTIONS[state.faction].effects.buildTimeMult : 1;
  const hqLevel = state.buildings.find((b) => b.type === 'hq' && b.completeAt === null)?.level ?? 1;
  const hqSpeed = 1 + (hqLevel - 1) * 0.02;
  const def = BUILDING_TYPES[type];
  const entry = def?.levels[Math.min(level, def.maxLevel) - 1];
  if (!def || !entry) return 2;
  return Math.max(2, Math.round((entry.buildSeconds * buildTimeMult) / hqSpeed));
}

export function canAfford(state: GameState, cost: Cost): boolean {
  return (
    state.resources.fuel >= cost.fuel &&
    state.resources.scrap >= cost.scrap &&
    state.resources.food >= (cost.food ?? 0) &&
    state.resources.chips >= (cost.chips ?? 0) &&
    state.resources.energy >= (cost.energy ?? 0)
  );
}

export function payCost(state: GameState, cost: Cost) {
  state.resources.fuel -= cost.fuel;
  state.resources.scrap -= cost.scrap;
  state.resources.food -= cost.food ?? 0;
  state.resources.chips -= cost.chips ?? 0;
  state.resources.energy -= cost.energy ?? 0;
}

/* ---------------- capacity ---------------- */

export function storageCapacity(state: GameState): number {
  let cap = 8000;
  for (const b of state.buildings) {
    if (b.type === 'storage' && b.completeAt === null) {
      cap += Math.round(5000 * Math.pow(1.4, b.level - 1));
    }
  }
  return cap;
}

/* ---------------- marches ---------------- */

const MARCH_SPEED_CELLS_PER_MIN = 3; // base speed, × troopSpeedMult

export function marchDurationSec(state: GameState, from: { x: number; y: number }, to: { x: number; y: number }): number {
  const speedMult = state.faction ? FRACTIONS[state.faction].effects.troopSpeedMult : 1;
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.max(5, Math.round((dist / (MARCH_SPEED_CELLS_PER_MIN * speedMult)) * 60));
}

/* ---------------- tick ---------------- */

export function tickState(prev: GameState, worldObjects: WorldObject[]): GameState {
  const state: GameState = JSON.parse(JSON.stringify(prev));
  const now = Date.now();
  const dtHours = Math.max(0, (now - state.lastTick) / 3600000);
  state.lastTick = now;

  // finish constructions
  for (const b of state.buildings) {
    if (b.completeAt !== null && b.completeAt <= now) {
      const isNew = b.builtAt !== null && b.builtAt <= now;
      const type = BUILDING_TYPES[b.type];
      state.reports.unshift({
        id: `r-${b.id}-${b.level}`,
        time: now,
        title: isNew ? `Строительство завершено: ${type.name}` : `Улучшение завершено: ${type.name} (ур. ${b.level})`,
        body: isNew ? `${type.name} возведён и введён в строй.` : `${type.name} улучшен до уровня ${b.level}.`,
        read: false,
        kind: 'build',
      });
      b.completeAt = null;
      b.builtAt = null;
    }
  }

  // resolve arrived marches
  const arrived = state.marches.filter((m) => m.arrivesAt <= now);
  state.marches = state.marches.filter((m) => m.arrivesAt > now);
  for (const m of arrived) {
    const target = worldObjects.find((o) => o.id === m.targetId);
    if (!target) continue;
    if (m.action === 'gather' && target.kind === 'resource_point') {
      const amount = Math.min(target.amount ?? 0, 800);
      const key = target.resourceType ?? 'scrap';
      state.resources[key] += amount;
      state.reports.unshift({
        id: `r-gather-${m.id}`,
        time: now,
        title: `Сбор завершён: ${target.name}`,
        body: `Отряд доставил ${amount} ед. ресурса.`,
        read: false,
        kind: 'system',
      });
    } else if (m.action === 'recon') {
      state.reports.unshift({
        id: `r-recon-${m.id}`,
        time: now,
        title: `Разведка: ${target.name}`,
        body: `Координаты ${target.x}:${target.y}. Сила охранения ~${target.power}. Данные переданы в штаб.`,
        read: false,
        kind: 'system',
      });
    } else if (m.action === 'attack') {
      const win = target.power < 1200 + state.buildings.length * 400;
      if (win && target.kind === 'resource_point') {
        const amount = Math.min(target.amount ?? 0, 500);
        const key = target.resourceType ?? 'scrap';
        state.resources[key] += amount;
      }
      state.reports.unshift({
        id: `r-attack-${m.id}`,
        time: now,
        title: `Бой: ${target.name}`,
        body: win
          ? `Победа! Объект ${target.x}:${target.y} нейтрализован. Трофеи доставлены на базу.`
          : `Отряд отббит. Объект ${target.x}:${target.y} слишком укреплён — наращивайте армию.`,
        read: false,
        kind: 'combat',
      });
    }
  }

  state.reports = state.reports.slice(0, 50);

  // production
  const { perHour } = computeProduction(state);
  const cap = storageCapacity(state);
  const clamp = (v: number) => Math.min(cap, Math.max(0, v));
  state.resources.fuel = clamp(state.resources.fuel + perHour.fuel * dtHours);
  state.resources.scrap = clamp(state.resources.scrap + perHour.scrap * dtHours);
  state.resources.food = clamp(state.resources.food + perHour.food * dtHours);
  state.resources.chips = clamp(state.resources.chips + perHour.chips * dtHours);
  state.resources.energy = clamp(state.resources.energy + perHour.energy * dtHours);

  return state;
}

/* ---------------- zone helpers ---------------- */

export function zoneOf(building: { type: BuildingTypeId }): MapZone {
  return BUILDING_TYPES[building.type].category === 'core' ? 'citadel' : 'fields';
}
