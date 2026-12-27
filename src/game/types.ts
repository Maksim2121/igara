export type FactionId = 'vultures' | 'legion' | 'genesis';
export type ResourceKey = 'fuel' | 'scrap' | 'food' | 'energy' | 'chips';

export interface Faction {
  id: FactionId;
  name: string;
  motto: string;
  color: string;
  accent: string;
  bonus: string;
  bonusShort: string;
  effects: {
    gatherMult: number; // добыча ресурсов
    atkDefMult: number; // атака/защита войск
    buildTimeMult: number; // время строительства
    troopSpeedMult: number; // скорость отрядов
  };
}

export type Cost = { fuel: number; scrap: number; food?: number; chips?: number; energy?: number };

export interface BuildingLevel {
  cost: Cost;
  buildSeconds: number;
  prod: { fuel?: number; scrap?: number; food?: number; chips?: number; energyProd?: number; energyUse?: number };
  desc: string;
}

export type BuildingTypeId =
  | 'hq'
  | 'military_hq'
  | 'storage'
  | 'trade'
  | 'radar'
  | 'barracks'
  | 'factory'
  | 'diplomat'
  | 'lab'
  | 'oil_pump'
  | 'scrap_mine'
  | 'hydro_farm'
  | 'power_gen'
  | 'junkyard'
  | 'geothermal';

export interface BuildingType {
  id: BuildingTypeId;
  name: string;
  category: 'core' | 'resource';
  desc: string;
  maxLevel: number;
  levels: BuildingLevel[];
}

export type MapZone = 'citadel' | 'fields';

export interface PlacedBuilding {
  id: string;
  type: BuildingTypeId;
  x: number;
  y: number;
  level: number;
  builtAt: number | null; // ms epoch, null = construction complete
  completeAt: number | null; // ms epoch when construction finishes
}

export type WorldObjectKind = 'enemy_base' | 'mutants' | 'resource_point';

export interface WorldObject {
  id: string;
  kind: WorldObjectKind;
  x: number;
  y: number;
  name: string;
  faction?: FactionId;
  power: number;
  level?: number;
  threat?: 'low' | 'medium' | 'high';
  resourceType?: ResourceKey;
  amount?: number;
}

export type WorldAction = 'attack' | 'recon' | 'gather';

export interface March {
  id: string;
  targetId: string;
  action: WorldAction;
  startedAt: number;
  arrivesAt: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export interface GameReport {
  id: string;
  time: number;
  title: string;
  body: string;
  read: boolean;
  kind: 'build' | 'combat' | 'system';
}

export type Resources = Record<ResourceKey, number>;

export interface GameState {
  version: 2;
  started: boolean;
  commander: string;
  faction: FactionId | null;
  createdAt: number;
  lastTick: number;
  resources: Resources;
  buildings: PlacedBuilding[];
  reports: GameReport[];
  marches: March[];
  worldSeed: number;
  baseCoord: { x: number; y: number };
}

export const FRACTIONS: Record<FactionId, Faction> = {
  vultures: {
    id: 'vultures',
    name: 'Стервятники',
    motto: 'Что упало — то наше.',
    color: '#f5a524',
    accent: '#ffcf70',
    bonus: '+25% к скорости добычи ресурсов',
    bonusShort: '+25% добыча',
    effects: { gatherMult: 1.25, atkDefMult: 1, buildTimeMult: 1, troopSpeedMult: 1 },
  },
  legion: {
    id: 'legion',
    name: 'Железный Легион',
    motto: 'Порядок из пепла.',
    color: '#e0533a',
    accent: '#ff8a70',
    bonus: '+20% к атаке и защите войск',
    bonusShort: '+20% атака/защита',
    effects: { gatherMult: 1, atkDefMult: 1.2, buildTimeMult: 1, troopSpeedMult: 1 },
  },
  genesis: {
    id: 'genesis',
    name: 'Генезис',
    motto: 'Эволюция не ждёт.',
    color: '#7fd13b',
    accent: '#b6f080',
    bonus: '−25% ко времени строительства и +25% к скорости отрядов',
    bonusShort: '−25% стройка, +25% скорость отрядов',
    effects: { gatherMult: 1, atkDefMult: 1, buildTimeMult: 0.75, troopSpeedMult: 1.25 },
  },
};

/** Generate N balanced upgrade levels for a building. */
function levels(
  count: number,
  fn: (lvl: number) => BuildingLevel,
): BuildingLevel[] {
  return Array.from({ length: count }, (_, i) => fn(i + 1));
}

const costAt = (base: Cost, lvl: number): Cost => {
  const k = Math.pow(1.55, lvl - 1);
  return {
    fuel: Math.round(base.fuel * k),
    scrap: Math.round(base.scrap * k),
    food: base.food ? Math.round(base.food * k) : undefined,
    chips: base.chips ? Math.round(base.chips * k) : undefined,
    energy: base.energy ? Math.round(base.energy * k) : undefined,
  };
};

const secAt = (base: number, lvl: number) => Math.round(base * Math.pow(1.4, lvl - 1));

const prodAt = (base: number, lvl: number) => Math.round(base * Math.pow(1.45, lvl - 1));

const fmtProd = (v: number) => v.toLocaleString('ru-RU');

const RESOURCE_BUILDINGS: Record<string, { name: string; res: 'fuel' | 'scrap' | 'food' | 'chips' | 'energyProd'; base: number; resName: string; cost: Cost; sec: number; desc: string }> = {
  oil_pump: { name: 'Нефтяная вышка', res: 'fuel', base: 120, resName: 'топлива', cost: { fuel: 80, scrap: 100 }, sec: 20, desc: 'Добывает топливо из глубоких скважин промзоны.' },
  scrap_mine: { name: 'Рудник металлолома', res: 'scrap', base: 100, resName: 'металлолома', cost: { fuel: 100, scrap: 60 }, sec: 20, desc: 'Разбирает обломки старого мира на металлолом.' },
  hydro_farm: { name: 'Гидропонная ферма', res: 'food', base: 90, resName: 'провизии', cost: { fuel: 90, scrap: 90, energy: 30 }, sec: 20, desc: 'Выращивает провизию в герметичных куполах.' },
  junkyard: { name: 'Техно-свалка', res: 'chips', base: 40, resName: 'электроники', cost: { fuel: 200, scrap: 250 }, sec: 30, desc: 'Разбирает технику на электронику и чипы.' },
  power_gen: { name: 'Геотермальная станция', res: 'energyProd', base: 150, resName: 'энергии', cost: { fuel: 120, scrap: 150 }, sec: 25, desc: 'Геотермальный реактор. Питает все постройки базы.' },
  geothermal: { name: 'Геотермальная станция', res: 'energyProd', base: 150, resName: 'энергии', cost: { fuel: 120, scrap: 150 }, sec: 25, desc: 'Геотермальный реактор. Питает все постройки базы.' },
};

function makeResourceBuilding(id: keyof typeof RESOURCE_BUILDINGS & BuildingTypeId): BuildingType {
  const cfg = RESOURCE_BUILDINGS[id];
  return {
    id,
    name: cfg.name,
    category: 'resource',
    desc: cfg.desc,
    maxLevel: 20,
    levels: levels(20, (lvl) => {
      const p = prodAt(cfg.base, lvl);
      return {
        cost: costAt(cfg.cost, lvl),
        buildSeconds: secAt(cfg.sec, lvl),
        prod: { [cfg.res]: p } as BuildingLevel['prod'],
        desc: `Добыча: ${fmtProd(p)} ${cfg.resName}/час.`,
      };
    }),
  };
}

const CORE_BUILDINGS: Record<string, { name: string; cost: Cost; sec: number; desc: string; flavor: (lvl: number) => string }> = {
  hq: {
    name: 'Командный бункер',
    cost: { fuel: 0, scrap: 0 },
    sec: 0,
    desc: 'Сердце цитадели. Уровень бункера открывает новые технологии и повышает потолок прочих построек.',
    flavor: (l) => `Уровень ${l}: управление периметром и развитие базы.`,
  },
  military_hq: {
    name: 'Военный штаб',
    cost: { fuel: 300, scrap: 350 },
    sec: 45,
    desc: 'Планирование операций: атака, разведка и оборона.',
    flavor: (l) => `Уровень ${l}: +${(l - 1) * 4}% к атаке всех отрядов.`,
  },
  storage: {
    name: 'Складской комплекс',
    cost: { fuel: 100, scrap: 200 },
    sec: 25,
    desc: 'Ангар с контейнерами и цистернами. Увеличивает объём хранения.',
    flavor: (l) => `Уровень ${l}: вместимость +${fmtProd(5000 * Math.pow(1.4, l - 1))}.`,
  },
  trade: {
    name: 'Торговый терминал',
    cost: { fuel: 250, scrap: 180 },
    sec: 40,
    desc: 'Площадка с грузовиками и краном. Обмен ресурсами с караванами.',
    flavor: (l) => `Уровень ${l}: караваны приносят +${(l - 1) * 5}% ресурсов.`,
  },
  radar: {
    name: 'Радарная вышка',
    cost: { fuel: 220, scrap: 260 },
    sec: 35,
    desc: 'Мачта с вращающейся тарелкой. Расширяет обзор пустоши.',
    flavor: (l) => `Уровень ${l}: радиус обзора ${12 + l * 2} клеток.`,
  },
  barracks: {
    name: 'Казармы',
    cost: { fuel: 150, scrap: 180 },
    sec: 30,
    desc: 'Плац и казарменный корпус. Подготовка пехоты.',
    flavor: (l) => `Уровень ${l}: отряды на ${l * 10} бойцов больше.`,
  },
  factory: {
    name: 'Автозавод',
    cost: { fuel: 400, scrap: 450, energy: 60 },
    sec: 55,
    desc: 'Цех с бронетехникой. Производство боевых машин.',
    flavor: (l) => `Уровень ${l}: сборка техники на ${(l - 1) * 6}% быстрее.`,
  },
  diplomat: {
    name: 'Дипломатический центр',
    cost: { fuel: 350, scrap: 300, chips: 40 },
    sec: 50,
    desc: 'Стеклянная башня с садом. Переговоры и союзы.',
    flavor: (l) => `Уровень ${l}: дипломатия уровня ${l}.`,
  },
  lab: {
    name: 'Лаборатория «Рубеж»',
    cost: { fuel: 300, scrap: 320, chips: 30 },
    sec: 45,
    desc: 'Здание с куполом и синим свечением. Исследования будущего.',
    flavor: (l) => `Уровень ${l}: скорость исследований +${(l - 1) * 5}%.`,
  },
};

function makeCoreBuilding(id: keyof typeof CORE_BUILDINGS & BuildingTypeId): BuildingType {
  const cfg = CORE_BUILDINGS[id];
  return {
    id,
    name: cfg.name,
    category: 'core',
    desc: cfg.desc,
    maxLevel: 20,
    levels: levels(20, (lvl) => ({
      cost: costAt(cfg.cost, lvl),
      buildSeconds: secAt(cfg.sec, lvl),
      prod: {},
      desc: cfg.flavor(lvl),
    })),
  };
}

export const BUILDING_TYPES: Record<BuildingTypeId, BuildingType> = {
  hq: makeCoreBuilding('hq'),
  military_hq: makeCoreBuilding('military_hq'),
  storage: makeCoreBuilding('storage'),
  trade: makeCoreBuilding('trade'),
  radar: makeCoreBuilding('radar'),
  barracks: makeCoreBuilding('barracks'),
  factory: makeCoreBuilding('factory'),
  diplomat: makeCoreBuilding('diplomat'),
  lab: makeCoreBuilding('lab'),
  oil_pump: makeResourceBuilding('oil_pump'),
  scrap_mine: makeResourceBuilding('scrap_mine'),
  hydro_farm: makeResourceBuilding('hydro_farm'),
  junkyard: makeResourceBuilding('junkyard'),
  power_gen: makeResourceBuilding('power_gen'),
  geothermal: makeResourceBuilding('geothermal'),
};

export const RESOURCE_META: Record<ResourceKey, { name: string; color: string }> = {
  fuel: { name: 'Топливо', color: 'var(--fuel)' },
  scrap: { name: 'Металлолом', color: 'var(--scrap)' },
  food: { name: 'Провизия', color: 'var(--food)' },
  energy: { name: 'Энергия (МВт)', color: 'var(--energy)' },
  chips: { name: 'Электроника', color: '#c084fc' },
};

export const MAP_SIZE = 24; // 24x24 world grid
export const CITADEL_SLOTS: { type: BuildingTypeId; x: number; y: number }[] = [
  { type: 'hq', x: 0, y: 0 },
  { type: 'military_hq', x: -4, y: -3 },
  { type: 'storage', x: 4, y: -3 },
  { type: 'trade', x: -4, y: 3 },
  { type: 'radar', x: 4, y: 3 },
  { type: 'barracks', x: 0, y: -4 },
  { type: 'factory', x: 0, y: 4 },
  { type: 'diplomat', x: -6, y: 0 },
  { type: 'lab', x: 6, y: 0 },
];
