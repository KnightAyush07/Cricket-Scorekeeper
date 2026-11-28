// All matches live here, shared by every screen through React Context.
// Saved on the phone with AsyncStorage (the phone's version of localStorage).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { add, replay } from '@/engine/engine';
import type { MatchEvent } from '@/engine/types';
import { clean, isKabaddi, type CricketStored, type KabaddiStored, type StoredMatch } from '@/lib/match';
import { add as kabaddiAdd, type KabaddiEvent } from '@/sports/kabaddi/engine';
import { isLogoData } from '@/lib/pickLogo';

const KEY = 'crease.v1';
// Each team logo is stored under its own key, so the main match data stays small.
const LOGO_PREFIX = 'crease.logo.';

interface Store {
  matches: Record<string, StoredMatch>;
  /** Player names used before, per team name, for quick-pick chips. */
  teams: Record<string, string[]>;
  /** Last logo used per team name (lower case) -> logo id. */
  teamLogos: Record<string, string>;
}
const empty: Store = { matches: {}, teams: {}, teamLogos: {} };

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
    const teamLogos: Record<string, string> = {};
    for (const [t, id] of Object.entries(d?.teamLogos ?? {})) {
      if (typeof id === 'string') teamLogos[t] = id;
    }
    return { matches, teams, teamLogos };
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
  /** Logo image (data URI) for a logo id, or null. */
  logo(id: string | null | undefined): string | null;
  /** Logo id last used by a team with this name, or null. */
  teamLogo(teamName: string): string | null;
  /** Save a picked logo; resolves to its id, or null if saving failed. */
  saveLogo(uri: string): Promise<string | null>;
  addMatch(m: StoredMatch): void;
  /** Cricket: validate with the engine and record the event. Returns error text or null. */
  act(id: string, e: MatchEvent): string | null;
  /** Kabaddi: same, with the kabaddi engine. */
  kabaddiAct(id: string, e: KabaddiEvent): string | null;
  undo(id: string): void;
  deleteMatch(id: string): void;
}

const Ctx = createContext<MatchStoreValue | null>(null);

export function MatchStoreProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>(empty);
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [logos, setLogos] = useState<Record<string, string>>({});
  // Latest store, so act() can check an event synchronously and return the error.
  // Every change goes through update(), which keeps this in sync.
  const ref = useRef(store);
  const update = useCallback((next: Store) => { ref.current = next; setStore(next); }, []);

  // Load once when the app starts: matches, then all team logos.
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(raw => update(parse(raw)))
      .then(() => AsyncStorage.getAllKeys())
      .then(keys => AsyncStorage.multiGet(keys.filter(k => k.startsWith(LOGO_PREFIX))))
      .then(pairs => {
        const l: Record<string, string> = {};
        for (const [k, v] of pairs) if (isLogoData(v)) l[k.slice(LOGO_PREFIX.length)] = v;
        setLogos(l);
      })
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

  const logo = useCallback((id: string | null | undefined) => (id && logos[id]) || null, [logos]);
  const teamLogo = useCallback((name: string) => store.teamLogos[clean(name).toLowerCase()] ?? null, [store.teamLogos]);

  const saveLogo = useCallback(async (uri: string): Promise<string | null> => {
    if (!isLogoData(uri)) return null;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try {
      await AsyncStorage.setItem(LOGO_PREFIX + id, uri);
      setLogos(l => ({ ...l, [id]: uri }));
      return id;
    } catch {
      return null;
    }
  }, []);

  const addMatch = useCallback((m: StoredMatch) => {
    const s = ref.current;
    // Remember each team's logo choice (or that it has none) for next time.
    const teamLogos = { ...s.teamLogos };
    m.config.teams.forEach((t, i) => {
      const id = m.logos?.[i];
      if (id) teamLogos[t.toLowerCase()] = id; else delete teamLogos[t.toLowerCase()];
    });
    update({ ...s, matches: { ...s.matches, [m.id]: m }, teamLogos });
  }, [update]);

  const act = useCallback((id: string, e: MatchEvent): string | null => {
    const s = ref.current, m = s.matches[id];
    if (!m || isKabaddi(m)) return 'Match not found.';
    const copy: CricketStored = { ...m, events: [...m.events] }; // never change React state in place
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
    update({ ...s, matches: { ...s.matches, [id]: copy }, teams });
    return null;
  }, [update]);

  const kabaddiAct = useCallback((id: string, e: KabaddiEvent): string | null => {
    const s = ref.current, m = s.matches[id];
    if (!m || !isKabaddi(m)) return 'Match not found.';
    const copy: KabaddiStored = { ...m, events: [...m.events] };
    const err = kabaddiAdd(copy, e);
    if (err) return err;
    copy.updated = Date.now();
    update({ ...s, matches: { ...s.matches, [id]: copy } });
    return null;
  }, [update]);

  const undo = useCallback((id: string) => {
    const s = ref.current, m = s.matches[id];
    if (!m || !m.events.length) return;
    // Same for every sport: drop the last event.
    const copy = { ...m, events: m.events.slice(0, -1), updated: Date.now() } as StoredMatch;
    update({ ...s, matches: { ...s.matches, [id]: copy } });
  }, [update]);

  const deleteMatch = useCallback((id: string) => {
    const s = ref.current;
    const matches = { ...s.matches };
    delete matches[id];
    update({ ...s, matches });
  }, [update]);

  const value = useMemo(
    () => ({ ready, matches: store.matches, teams: store.teams, saveError, logo, teamLogo, saveLogo, addMatch, act, kabaddiAct, undo, deleteMatch }),
    [ready, store, saveError, logo, teamLogo, saveLogo, addMatch, act, kabaddiAct, undo, deleteMatch],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMatches(): MatchStoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMatches must be used inside MatchStoreProvider');
  return v;
}
