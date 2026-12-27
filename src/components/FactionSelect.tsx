import { useState } from 'react';
import { ChevronRight, Gauge, Swords, Hammer, Footprints } from 'lucide-react';
import type { FactionId } from '@/game/types';
import { FRACTIONS } from '@/game/types';
import { useGame } from '@/game/GameContext';

export function FactionEmblem({ id, size = 96 }: { id: FactionId; size?: number }) {
  const c = FRACTIONS[id].color;
  const a = FRACTIONS[id].accent;
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100">
      <defs>
        <radialGradient id={`em-${id}`} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor={a} stopOpacity="0.35" />
          <stop offset="100%" stopColor={c} stopOpacity="0.08" />
        </radialGradient>
      </defs>
      <circle r="46" fill={`url(#em-${id})`} stroke={c} strokeWidth="2.5" />
      <circle r="38" fill="none" stroke={c} strokeWidth="1" strokeDasharray="4 4" opacity="0.6" />
      {id === 'vultures' && (
        <g stroke={c} strokeWidth="3" fill="none" strokeLinecap="round">
          <path d="M -26 -6 L 0 -20 L 26 -6" />
          <path d="M -20 4 L 0 -6 L 20 4" />
          <path d="M -13 14 L 0 6 L 13 14" />
          <path d="M 0 -20 L 0 6" />
          <circle cx="0" cy="22" r="3" fill={c} />
        </g>
      )}
      {id === 'legion' && (
        <g>
          <path d="M 0 -30 L 10 -18 L 10 6 L 0 16 L -10 6 L -10 -18 Z" fill={c} opacity="0.9" />
          <path d="M -16 -22 L -16 8 L -8 14" stroke={a} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M 16 -22 L 16 8 L 8 14" stroke={a} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <circle cx="0" cy="-4" r="5" fill="#0a0e12" />
          <circle cx="0" cy="-4" r="2.4" fill={a} />
        </g>
      )}
      {id === 'genesis' && (
        <g fill="none" stroke={c} strokeWidth="3" strokeLinecap="round">
          <path d="M -8 -26 C 12 -14, -12 2, 8 14 C 18 20, 10 28, 2 30" />
          <path d="M 4 -22 C -14 -12, 10 0, -6 12 C -14 18, -8 26, -2 28" stroke={a} />
          <circle cx="8" cy="-30" r="3" fill={c} stroke="none" />
        </g>
      )}
    </svg>
  );
}

export function FactionSelect() {
  const { startGame } = useGame();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<FactionId | null>(null);

  const effectIcons = {
    gatherMult: <Gauge size={12} />,
    atkDefMult: <Swords size={12} />,
    buildTimeMult: <Hammer size={12} />,
    troopSpeedMult: <Footprints size={12} />,
  };

  const describeEffects = (id: FactionId) => {
    const f = FRACTIONS[id].effects;
    const rows: { icon: React.ReactNode; text: string }[] = [];
    if (f.gatherMult !== 1) rows.push({ icon: effectIcons.gatherMult, text: `Добыча ресурсов ${f.gatherMult > 1 ? '+' : ''}${Math.round((f.gatherMult - 1) * 100)}%` });
    if (f.atkDefMult !== 1) rows.push({ icon: effectIcons.atkDefMult, text: `Атака и защита войск +${Math.round((f.atkDefMult - 1) * 100)}%` });
    if (f.buildTimeMult !== 1) rows.push({ icon: effectIcons.buildTimeMult, text: `Время строительства ${f.buildTimeMult < 1 ? '−' : '+'}${Math.round(Math.abs(1 - f.buildTimeMult) * 100)}%` });
    if (f.troopSpeedMult !== 1) rows.push({ icon: effectIcons.troopSpeedMult, text: `Скорость отрядов +${Math.round((f.troopSpeedMult - 1) * 100)}%` });
    return rows;
  };

  return (
    <div className="min-h-screen w-full isometric-grid-bg flex flex-col items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl py-6">
        <div className="text-center mb-6">
          <div className="text-toxic text-xs tracking-[0.4em] font-bold mb-1">СИМУЛЯЦИЯ ВОЕННЫХ ДЕЙСТВИЙ · 2058</div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-wide text-steel-100" style={{ textShadow: '0 0 24px rgba(127,209,59,0.35)' }}>
            ПУСТОШЬ <span className="text-amber">2058</span>
          </h1>
          <p className="text-steel-300 mt-2 text-sm">Выберите фракцию. От неё зависит судьба вашей цитадели.</p>
        </div>

        <div className="panel p-4 mb-4">
          <label className="text-xs text-steel-300 uppercase tracking-wider font-bold">Позывной командира</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 20))}
            placeholder="Введите имя…"
            className="mt-1 w-full bg-steel-900 border border-steel-500 rounded px-3 py-2 text-steel-100 outline-none focus:border-amber transition-colors"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          {(Object.keys(FRACTIONS) as FactionId[]).map((id) => {
            const f = FRACTIONS[id];
            const active = picked === id;
            return (
              <button
                key={id}
                onClick={() => setPicked(id)}
                className={`panel text-left p-4 transition-all relative ${active ? 'ring-2' : 'hover:-translate-y-0.5'}`}
                style={{ borderColor: active ? f.color : undefined, boxShadow: active ? `0 0 24px ${f.color}44` : undefined, ['--tw-ring-color' as string]: f.color }}
              >
                {active && (
                  <div className="absolute top-2 right-2 text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: f.color, color: '#0a0e12' }}>
                    ВЫБРАНО
                  </div>
                )}
                <div className="flex justify-center mb-2">
                  <FactionEmblem id={id} />
                </div>
                <div className="text-center font-black text-lg" style={{ color: f.color }}>
                  {f.name}
                </div>
                <div className="text-center text-xs text-steel-300 italic mb-3">«{f.motto}»</div>
                <div className="space-y-1.5">
                  {describeEffects(id).map((r, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-xs text-steel-100">
                      <span style={{ color: f.color }}>{r.icon}</span> {r.text}
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        <button
          className="btn btn-primary w-full mt-5 !py-3 text-base tracking-widest"
          disabled={!picked}
          onClick={() => picked && startGame(name, picked)}
        >
          НАЧАТЬ КАМПАНИЮ <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
