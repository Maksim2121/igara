import { useState } from 'react';
import { Fuel, Cog, Wheat, Zap, Inbox, X, ChevronUp, User, Cpu } from 'lucide-react';
import type { ResourceKey } from '@/game/types';
import { FRACTIONS } from '@/game/types';
import { computeProduction } from '@/game/engine';
import { useGame } from '@/game/GameContext';
import { FactionEmblem } from '@/components/FactionSelect';

const META: Record<ResourceKey, { name: string; color: string }> = {
  fuel: { name: 'Топливо', color: 'var(--fuel)' },
  scrap: { name: 'Металлолом', color: 'var(--scrap)' },
  food: { name: 'Провизия', color: 'var(--food)' },
  energy: { name: 'Энергия', color: 'var(--energy)' },
  chips: { name: 'Электроника', color: '#c084fc' },
};

const ICONS: Record<ResourceKey, React.ReactNode> = {
  fuel: <Fuel size={14} />,
  scrap: <Cog size={14} />,
  food: <Wheat size={14} />,
  energy: <Zap size={14} />,
  chips: <Cpu size={14} />,
};

export function TopHud({
  onOpenReports,
  unread,
}: {
  onOpenReports: () => void;
  unread: number;
}) {
  const { state } = useGame();
  const [profileOpen, setProfileOpen] = useState(false);
  if (!state) return null;

  const prod = computeProduction(state);
  const rates = prod.perHour;
  const faction = state.faction ? FRACTIONS[state.faction] : null;
  const keys: ResourceKey[] = ['fuel', 'scrap', 'food', 'chips', 'energy'];

  return (
    <>
      <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 border-b border-steel-600 bg-steel-900/95 backdrop-blur sticky top-0 z-40">
        {/* profile */}
        <button
          className="btn !p-1.5 shrink-0"
          onClick={() => setProfileOpen(true)}
          aria-label="Профиль командира"
          title="Профиль командира"
        >
          <User size={16} />
        </button>

        <div className="flex-1 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          {keys.map((k) => (
            <div key={k} className="flex items-center gap-1.5 panel-solid px-2 py-1 shrink-0">
              <span style={{ color: META[k].color }}>{ICONS[k]}</span>
              <div className="leading-tight">
                <div className="text-xs font-bold text-steel-100 tabular-nums">{Math.floor(state.resources[k]).toLocaleString('ru-RU')}</div>
                <div className="text-[10px] tabular-nums" style={{ color: rates[k] < 0 ? 'var(--danger)' : 'var(--toxic)' }}>
                  {rates[k] >= 0 ? '+' : ''}
                  {Math.round(rates[k])}/ч
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* reports inbox */}
        <button className="btn !p-2 relative shrink-0" onClick={onOpenReports} aria-label="Тактический терминал">
          <Inbox size={16} />
          {unread > 0 && <span className="badge-dot">{unread}</span>}
        </button>
      </div>

      {/* profile drawer */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 anim-fade-in" onClick={() => setProfileOpen(false)}>
          <div
            className="panel absolute top-14 left-2 right-2 sm:left-auto sm:right-4 sm:w-80 p-4 anim-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="font-bold text-amber uppercase tracking-wider text-sm">Профиль командира</div>
              <button className="btn !p-1.5" onClick={() => setProfileOpen(false)} aria-label="Закрыть">
                <X size={14} />
              </button>
            </div>
            <div className="flex items-center gap-3 mb-3">
              {faction && <FactionEmblem id={faction.id} size={64} />}
              <div>
                <div className="text-lg font-black text-steel-100">{state.commander}</div>
                {faction && (
                  <div className="text-sm font-bold" style={{ color: faction.color }}>
                    {faction.name}
                  </div>
                )}
                <div className="text-[11px] text-steel-300">База: {state.baseCoord.x}:{state.baseCoord.y} · Пустошь</div>
              </div>
            </div>
            {faction && (
              <div className="panel-solid p-3">
                <div className="text-[10px] uppercase tracking-wider text-steel-300 mb-1">Активный бонус фракции</div>
                <div className="text-sm font-bold" style={{ color: faction.color }}>
                  {faction.bonus}
                </div>
                <div className="text-xs text-steel-300 italic mt-1">«{faction.motto}»</div>
              </div>
            )}
            <div className="mt-3 text-[11px] text-steel-300 leading-relaxed">
              Построек возведено: {state.buildings.length}. Донесений в терминале: {state.reports.length}.
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function ReportsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update } = useGame();
  if (!open || !state) return null;
  const reports = state.reports;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 anim-fade-in" onClick={onClose}>
      <div
        className="panel absolute top-12 right-2 left-2 sm:left-auto sm:w-96 max-h-[70vh] overflow-y-auto p-4 anim-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="font-bold text-amber uppercase tracking-wider text-sm">Тактический терминал</div>
          <div className="flex items-center gap-2">
            {reports.some((r) => !r.read) && (
              <button
                className="btn !py-1 !px-2 text-[11px]"
                onClick={() => update((d) => { d.reports.forEach((r) => (r.read = true)); })}
              >
                <ChevronUp size={12} /> Прочитать все
              </button>
            )}
            <button className="btn !p-1.5" onClick={onClose} aria-label="Закрыть">
              <X size={14} />
            </button>
          </div>
        </div>
        {reports.length === 0 ? (
          <div className="text-sm text-steel-300 py-6 text-center">
            Входящих донесений нет. Здесь появятся отчёты о завершении строительства и события в пустоши.
          </div>
        ) : (
          <div className="space-y-2">
            {reports.map((r) => (
              <div key={r.id} className={`panel-solid p-3 ${r.read ? 'opacity-60' : ''}`} style={r.read ? {} : { borderColor: 'var(--amber-dim)' }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-steel-100">{r.title}</div>
                  {!r.read && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--danger)' }} />}
                </div>
                <div className="text-xs text-steel-300 mt-0.5">{r.body}</div>
                <div className="text-[10px] text-steel-400 mt-1">{new Date(r.time).toLocaleTimeString('ru-RU')}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
