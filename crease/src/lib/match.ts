// Helpers that are not React: input cleaning, setup validation and share text.
// Kept separate so they are easy to test (see __tests__/match.test.ts).
import { BRAND } from '@/brand';
import { oversText, replay } from '@/engine/engine';
import type { Match } from '@/engine/types';
import type { SportId } from '@/sports';

/** A match as saved on the phone: the engine's Match plus a few labels. */
export interface StoredMatch extends Match {
  id: string;
  /** Which sport. Missing on matches saved before multi-sport = cricket. */
  sport?: SportId;
  created: number; // timestamp (ms)
  updated: number;
  toss: { team: number; dec: 'bat' | 'bowl' };
  /** Logo ids for team 1 and team 2 (optional; older matches have none). */
  logos?: [string | null, string | null];
}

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
export function createMatch(s: SetupInput, now = Date.now(), logos: [string | null, string | null] = [null, null]): StoredMatch {
  const mx = s.maxOvers.trim() ? Number(s.maxOvers) : null;
  const batFirst = s.decision === 'bat' ? s.tossTeam : 1 - s.tossTeam;
  return {
    id: 'm' + now.toString(36) + Math.random().toString(36).slice(2, 6),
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
