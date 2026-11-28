// Helpers that are not React: input cleaning, setup validation and share text.
// Kept separate so they are easy to test (see __tests__/match.test.ts).
import { BRAND } from '@/brand';
import { oversText, replay } from '@/engine/engine';
import type { Match } from '@/engine/types';
import { replay as kabaddiReplay, shareText as kabaddiShare, type KabaddiMatch } from '@/sports/kabaddi/engine';

/** Fields every saved match has, whatever the sport. */
interface Base {
  id: string;
  created: number; // timestamp (ms)
  updated: number;
  /** Logo ids for team 1 and team 2 (optional; older matches have none). */
  logos?: [string | null, string | null];
}
/** Cricket match. `sport` is missing on matches saved before multi-sport. */
export type CricketStored = Base & Match & { sport?: 'cricket'; toss: { team: number; dec: 'bat' | 'bowl' } };
export type KabaddiStored = Base & KabaddiMatch & { sport: 'kabaddi'; toss: { team: number; dec: 'raid' | 'court' } };
/** A match as saved on the phone. Check `isKabaddi(m)` before using sport-specific fields. */
export type StoredMatch = CricketStored | KabaddiStored;

export const isKabaddi = (m: StoredMatch): m is KabaddiStored => m.sport === 'kabaddi';
const newId = (now: number) => 'm' + now.toString(36) + Math.random().toString(36).slice(2, 6);

/** Trim, squash double spaces, max 40 characters. Used for every name typed in. */
export const clean = (v: string | null | undefined): string =>
  String(v || '').trim().replace(/\s+/g, ' ').slice(0, 40);

export interface SetupInput {
  teamA: string;
  teamB: string;
  overs: string;
  players: string;
  maxOvers: string; // '' = no limit
  tossTeam: number;
  decision: 'bat' | 'bowl';
}

/** Same checks and messages as the prototype's startMatch(). Returns error text or null. */
export function validateSetup(s: SetupInput): string | null {
  const a = clean(s.teamA), b = clean(s.teamB);
  const ov = Number(s.overs), pl = Number(s.players);
  const mx = s.maxOvers.trim() ? Number(s.maxOvers) : null;
  if (!a || !b) return 'Enter both team names.';
  if (a.toLowerCase() === b.toLowerCase()) return 'Team names must be different.';
  if (!(ov >= 1 && ov <= 50 && Number.isInteger(ov))) return 'Overs must be a whole number from 1 to 50.';
  if (!(pl >= 2 && pl <= 15 && Number.isInteger(pl))) return 'Players per side must be 2 to 15.';
  if (mx !== null && !(mx >= 1 && Number.isInteger(mx))) return 'Max overs per bowler must be a whole number.';
  return null;
}

/** Build a new match from a valid setup form. */
export function createMatch(s: SetupInput, now = Date.now(), logos: [string | null, string | null] = [null, null]): CricketStored {
  const mx = s.maxOvers.trim() ? Number(s.maxOvers) : null;
  const batFirst = s.decision === 'bat' ? s.tossTeam : 1 - s.tossTeam;
  return {
    id: newId(now),
    sport: 'cricket',
    created: now,
    updated: now,
    toss: { team: s.tossTeam, dec: s.decision },
    logos,
    config: {
      teams: [clean(s.teamA), clean(s.teamB)],
      overs: Number(s.overs),
      players: Number(s.players),
      maxOvers: mx,
      batFirst,
    },
    events: [],
  };
}

/* ---------- Kabaddi setup ---------- */
export interface KabaddiSetup {
  teamA: string;
  teamB: string;
  players: string;     // on court, standard 7
  halfMinutes: string; // standard 20
  tossTeam: number;
  decision: 'raid' | 'court';
  doOrDie: boolean;
}

export function validateKabaddiSetup(s: KabaddiSetup): string | null {
  const a = clean(s.teamA), b = clean(s.teamB);
  const pl = Number(s.players), hm = Number(s.halfMinutes);
  if (!a || !b) return 'Enter both team names.';
  if (a.toLowerCase() === b.toLowerCase()) return 'Team names must be different.';
  if (!(pl >= 3 && pl <= 7 && Number.isInteger(pl))) return 'Players on court must be 3 to 7.';
  if (!(hm >= 1 && hm <= 30 && Number.isInteger(hm))) return 'Minutes per half must be a whole number from 1 to 30.';
  return null;
}

export function createKabaddiMatch(s: KabaddiSetup, now = Date.now(), logos: [string | null, string | null] = [null, null]): KabaddiStored {
  // Toss winner chooses to raid first, or to pick the court (then the other team raids first).
  const firstRaid = s.decision === 'raid' ? s.tossTeam : 1 - s.tossTeam;
  return {
    id: newId(now), sport: 'kabaddi', created: now, updated: now, logos,
    toss: { team: s.tossTeam, dec: s.decision },
    config: {
      teams: [clean(s.teamA), clean(s.teamB)],
      players: Number(s.players), halfMinutes: Number(s.halfMinutes), firstRaid, doOrDie: s.doOrDie,
    },
    events: [],
  };
}

/** One-line status for the match list, any sport. */
export function matchSummary(m: StoredMatch): { line: string; detail: string; done: boolean } {
  const t = m.config.teams;
  if (isKabaddi(m)) {
    const S = kabaddiReplay(m);
    return {
      line: S.result ? S.result.text : `${t[0]} ${S.stats[0].points} – ${S.stats[1].points} ${t[1]}`,
      detail: `${m.config.players}-a-side · ${m.config.halfMinutes} min halves`,
      done: S.phase === 'done',
    };
  }
  const S = replay(m);
  const score = S.inns.map(I => `${t[I.bat]} ${I.runs}/${I.wkts}`).join(' · ') || 'Not started';
  return { line: S.result ? S.result.text : score, detail: `${m.config.overs} overs`, done: S.phase === 'done' };
}

/** Share text for any sport. */
export const matchShareText = (m: StoredMatch): string =>
  isKabaddi(m) ? kabaddiShare(m, BRAND.shareFooter) : shareText(m);

/** Plain-text scorecard for WhatsApp, same format as the prototype. */
export function shareText(m: Match): string {
  const S = replay(m), c = m.config;
  const L = [`${c.teams[0]} v ${c.teams[1]} (${c.overs} overs)`];
  S.inns.forEach(I => {
    L.push('', `${c.teams[I.bat]}: ${I.runs}/${I.wkts} (${oversText(I.balls)} ov)`);
    I.order.forEach(n => {
      const b = I.batters[n];
      L.push(`  ${n} ${b.r}${b.out ? '' : '*'} (${b.b})${b.out ? ' ' + b.how : ''}`);
    });
    const x = I.extras;
    L.push(`  Extras ${x.wd + x.nb + x.b + x.lb}`);
    I.bowlOrder.forEach(n => {
      const b = I.bowlers[n];
      L.push(`  ${n} ${oversText(b.balls)}-${b.m}-${b.r}-${b.w}`);
    });
  });
  if (S.result) L.push('', S.result.text);
  L.push('', BRAND.shareFooter);
  return L.join('\n');
}
