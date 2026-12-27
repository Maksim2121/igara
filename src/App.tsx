import { useMemo, useState } from 'react';
import { Home, Factory, Radar } from 'lucide-react';
import { GameProvider, useGame } from '@/game/GameContext';
import { FactionSelect } from '@/components/FactionSelect';
import { TopHud, ReportsDrawer } from '@/components/TopHud';
import { Base3D } from '@/components/Base3D';
import { WastelandMap3D } from '@/components/WastelandMap3D';
import { FRACTIONS } from '@/game/types';

type TabId = 'citadel' | 'fields' | 'wastes';

const TABS: { id: TabId; name: string; icon: React.ReactNode }[] = [
  { id: 'citadel', name: 'Цитадель', icon: <Home size={18} /> },
  { id: 'fields', name: 'Ресурсные поля', icon: <Factory size={18} /> },
  { id: 'wastes', name: 'Карта пустоши', icon: <Radar size={18} /> },
];

function Shell() {
  const { state, worldObjects, loading } = useGame();
  const [tab, setTab] = useState<TabId>('citadel');
  const [reportsOpen, setReportsOpen] = useState(false);

  const unread = useMemo(() => state?.reports.filter((r) => !r.read).length ?? 0, [state?.reports]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center isometric-grid-bg">
        <div className="text-center">
          <div className="text-toxic text-xs tracking-[0.4em] font-bold mb-2 pulse-glow inline-block px-4 py-2 border border-toxic rounded">
            УСТАНОВКА СВЯЗИ…
          </div>
        </div>
      </div>
    );
  }

  if (!state || !state.started || !state.faction) {
    return <FactionSelect />;
  }

  const faction = FRACTIONS[state.faction];

  return (
    <div className="h-screen flex flex-col">
      <TopHud onOpenReports={() => setReportsOpen(true)} unread={unread} />

      <main className="flex-1 relative overflow-hidden">
        <div className="absolute inset-0 flex flex-col">
          <div className="px-3 pt-2 flex items-center gap-2 flex-wrap z-10">
            <span className="text-xs uppercase tracking-widest font-bold" style={{ color: faction.color }}>
              {TABS.find((t) => t.id === tab)?.name}
            </span>
            <span className="text-[10px] text-steel-400">
              {tab === 'citadel' && '· укреплённая база за стенами'}
              {tab === 'fields' && '· промзона вне стен периметра'}
              {tab === 'wastes' && '· мировая карта 24×24'}
            </span>
          </div>
          <div className="flex-1 min-h-0">
            {tab === 'citadel' && <Base3D zone="citadel" state={state} key="citadel" />}
            {tab === 'fields' && <Base3D zone="fields" state={state} key="fields" />}
            {tab === 'wastes' && <WastelandMap3D state={state} objects={worldObjects} key="wastes" />}
          </div>
        </div>
      </main>

      <nav className="flex border-t border-steel-600 bg-steel-900/95 backdrop-blur px-2 py-1.5 pb-[max(6px,env(safe-area-inset-bottom))] z-40">
        {TABS.map((t) => (
          <button key={t.id} className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.icon}
            <span>{t.name}</span>
          </button>
        ))}
      </nav>

      <ReportsDrawer open={reportsOpen} onClose={() => setReportsOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <Shell />
    </GameProvider>
  );
}
