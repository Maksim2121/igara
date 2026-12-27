import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import type { GameReport, GameState } from '@/game/types';
import {
  SAVE_ID,
  createInitialState,
  generateWorldObjects,
  migrate,
  tickState,
} from '@/game/engine';
import { supabase } from '@/game/supabaseClient';

interface GameContextValue {
  state: GameState | null;
  worldObjects: ReturnType<typeof generateWorldObjects>;
  loading: boolean;
  startGame: (commander: string, faction: GameState['faction']) => Promise<void>;
  update: (mutator: (draft: GameState) => void, opts?: { save?: boolean }) => void;
  addReport: (report: Omit<GameReport, 'id' | 'time' | 'read'>) => void;
  saveNow: () => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

const LS_KEY = 'wasteland-2058-save';

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  const stateRef = useRef<GameState | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  stateRef.current = state;

  const worldObjects = useMemo(() => {
    if (!state) return [];
    return generateWorldObjects(state.worldSeed, state.baseCoord);
  }, [state?.worldSeed, state?.baseCoord]); // eslint-disable-line react-hooks/exhaustive-deps

  // initial load: try the database first, fall back to a local copy
  useEffect(() => {
    (async () => {
      let loaded: GameState | null = null;
      if (supabase) {
        const { data, error } = await supabase.from('game_state').select('data').eq('id', SAVE_ID).maybeSingle();
        if (error) {
          console.error('load error', error);
        }
        loaded = data?.data ? migrate(data.data) : null;
      }
      if (!loaded) {
        try {
          const raw = localStorage.getItem(LS_KEY);
          if (raw) loaded = JSON.parse(raw) as GameState;
        } catch {
          loaded = null;
        }
      }
      if (loaded && (!loaded.faction || !loaded.started)) {
        // partial state from an interrupted faction selection is discarded
        loaded = loaded.started ? loaded : null;
      }
      setState(loaded ?? createInitialState());
      setLoading(false);
    })();
  }, []);

  const saveNow = useCallback(async () => {
    const s = stateRef.current;
    if (!s || !s.started) return;
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(s));
    } catch {
      // storage full/unavailable — remote save below still applies
    }
    if (!supabase) return;
    const { error } = await supabase
      .from('game_state')
      .upsert({ id: SAVE_ID, data: s, updated_at: new Date().toISOString() });
    if (error) console.error('save error', error);
  }, []);

  const scheduleSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void saveNow();
    }, 1200);
  }, [saveNow]);

  const update = useCallback(
    (mutator: (draft: GameState) => void, opts?: { save?: boolean }) => {
      setState((prev) => {
        if (!prev) return prev;
        const draft: GameState = JSON.parse(JSON.stringify(prev));
        mutator(draft);
        return draft;
      });
      if (opts?.save !== false) scheduleSave();
    },
    [scheduleSave],
  );

  const addReport = useCallback(
    (report: Omit<GameReport, 'id' | 'time' | 'read'>) => {
      update((draft) => {
        draft.reports.unshift({
          ...report,
          id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          time: Date.now(),
          read: false,
        });
        draft.reports = draft.reports.slice(0, 50);
      });
    },
    [update],
  );

  const startGame = useCallback(
    async (commander: string, faction: GameState['faction']) => {
      const fresh = createInitialState();
      fresh.started = true;
      fresh.commander = commander.trim() || 'Командир';
      fresh.faction = faction;
      fresh.createdAt = Date.now();
      fresh.lastTick = Date.now();
      fresh.baseCoord = { x: 12, y: 12 };
      setState(fresh);
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(fresh));
      } catch {
        // ignore
      }
      if (!supabase) return;
      const { error } = await supabase
        .from('game_state')
        .upsert({ id: SAVE_ID, data: fresh, updated_at: new Date().toISOString() });
      if (error) console.error('start save error', error);
    },
    [],
  );

  // real-time tick: every second, advance resources, constructions & marches
  const worldRef = useRef(worldObjects);
  worldRef.current = worldObjects;
  useEffect(() => {
    if (!state?.started) return;
    const iv = setInterval(() => {
      setState((prev) => (prev && prev.started ? tickState(prev, worldRef.current) : prev));
      scheduleSave();
    }, 1000);
    return () => clearInterval(iv);
  }, [state?.started]); // eslint-disable-line react-hooks/exhaustive-deps

  // save on tab close / hide
  useEffect(() => {
    const handler = () => {
      void saveNow();
    };
    window.addEventListener('beforeunload', handler);
    document.addEventListener('visibilitychange', handler);
    return () => {
      window.removeEventListener('beforeunload', handler);
      document.removeEventListener('visibilitychange', handler);
    };
  }, [saveNow]);

  const value: GameContextValue = {
    state,
    worldObjects,
    loading,
    startGame,
    update,
    addReport,
    saveNow,
  };
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}
