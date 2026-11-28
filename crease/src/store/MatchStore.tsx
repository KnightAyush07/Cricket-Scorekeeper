// All matches live here, shared by every screen through React Context.
// Saved on the phone with AsyncStorage (the phone's version of localStorage).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { add, replay } from '@/engine/engine';
import type { MatchEvent } from '@/engine/types';
import type { StoredMatch } from '@/lib/match';

const KEY = 'crease.v1';

interface Store {
  matches: Record<string, StoredMatch>;
  /** Player names used before, per team name, for quick-pick chips. */
  teams: Record<string, string[]>;
}
const empty: Store = { matches: {}, teams: {} };

/** Read saved data defensively: anything broken is ignored instead of crashing the app. */
function parse(raw: string | null): Store {
  if (!raw) return empty;
  try {
    const d = JSON.parse(raw);
    const matches: Record<string, StoredMatch> = {};
    for (const [id, m] of Object.entries(d?.matches ?? {})) {
      const x = m as StoredMatch;
      if (x && x.config && Array.isArray(x.events) && Array.isArray(x.config.teams)) matches[id] = x;
    }
    const teams: Record<string, string[]> = {};
    for (const [t, l] of Object.entries(d?.teams ?? {})) {
      if (Array.isArray(l)) teams[t] = l.filter(n => typeof n === 'string');
    }
    return { matches, teams };
  } catch {
    return empty;
  }
}

function remember(teams: Store['teams'], team: string, name: string): Store['teams'] {
  if (!name) return teams;
  const l = teams[team] || [];
  return l.includes(name) ? teams : { ...teams, [team]: [...l, name] };
}

interface MatchStoreValue {
  ready: boolean;
  matches: Record<string, StoredMatch>;
  teams: Record<string, string[]>;
  saveError: string | null;
  addMatch(m: StoredMatch): void;
  /** Validate with the engine and record the event. Returns error text or null. */
  act(id: string, e: MatchEvent): string | null;
  undo(id: string): void;
  deleteMatch(id: string): void;
}

const Ctx = createContext<MatchStoreValue | null>(null);

export function MatchStoreProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>(empty);
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Latest store, so act() can check an event synchronously and return the error.
  // Every change goes through update(), which keeps this in sync.
  const ref = useRef(store);
  const update = useCallback((next: Store) => { ref.current = next; setStore(next); }, []);

  // Load once when the app starts.
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(raw => update(parse(raw)))
      .catch(() => setSaveError('Could not read saved matches.'))
      .finally(() => setReady(true));
  }, [update]);

  // Save after every change (only after loading, so we never overwrite saved data with nothing).
  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(KEY, JSON.stringify(store))
      .then(() => setSaveError(null))
      .catch(() => setSaveError('Could not save on this phone. Is the storage full?'));
  }, [store, ready]);

  const addMatch = useCallback((m: StoredMatch) => {
    const s = ref.current;
    update({ ...s, matches: { ...s.matches, [m.id]: m } });
  }, [update]);

  const act = useCallback((id: string, e: MatchEvent): string | null => {
    const s = ref.current, m = s.matches[id];
    if (!m) return 'Match not found.';
    const copy: StoredMatch = { ...m, events: [...m.events] }; // never change React state in place
    const err = add(copy, e);
    if (err) return err;
    copy.updated = Date.now();
    // Remember player names for the quick-pick chips.
    const S = replay(copy), I = S.inns[S.cur], c = copy.config;
    let teams = s.teams;
    if (I) {
      if (e.type === 'open') {
        teams = remember(teams, c.teams[I.bat], e.striker);
        teams = remember(teams, c.teams[I.bat], e.non);
        teams = remember(teams, c.teams[I.bowl], e.bowler);
      }
      if (e.type === 'batter') teams = remember(teams, c.teams[I.bat], e.name);
      if (e.type === 'bowler') teams = remember(teams, c.teams[I.bowl], e.name);
    }
    update({ matches: { ...s.matches, [id]: copy }, teams });
    return null;
  }, [update]);

  const undo = useCallback((id: string) => {
    const s = ref.current, m = s.matches[id];
    if (!m || !m.events.length) return;
    const copy = { ...m, events: m.events.slice(0, -1), updated: Date.now() };
    update({ ...s, matches: { ...s.matches, [id]: copy } });
  }, [update]);

  const deleteMatch = useCallback((id: string) => {
    const s = ref.current;
    const matches = { ...s.matches };
    delete matches[id];
    update({ ...s, matches });
  }, [update]);

  const value = useMemo(
    () => ({ ready, matches: store.matches, teams: store.teams, saveError, addMatch, act, undo, deleteMatch }),
    [ready, store, saveError, addMatch, act, undo, deleteMatch],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMatches(): MatchStoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMatches must be used inside MatchStoreProvider');
  return v;
}
