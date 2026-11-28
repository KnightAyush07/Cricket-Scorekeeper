// Shapes of the data the scoring engine works with.
// Only `Match` (config + events) is ever saved. Everything else
// (`MatchState`, `Innings`, ...) is rebuilt by replaying the events.

/** wd = wide, nb = no-ball, b = bye, lb = leg bye */
export type Extra = 'wd' | 'nb' | 'b' | 'lb';

export type DismissalKind = 'bowled' | 'caught' | 'lbw' | 'stumped' | 'runout' | 'hitwicket';

export interface Wicket {
  kind: DismissalKind;
  /** Run outs only: which batter is out (striker or non-striker). */
  who?: string;
  /** Catcher, wicketkeeper or run-out fielder (optional). */
  fielder?: string;
}

/** One thing that happened in the match. The match is just a list of these. */
export type MatchEvent =
  | { type: 'open'; striker: string; non: string; bowler: string }
  | { type: 'ball'; runs?: number; extra?: Extra | null; wkt?: Wicket | null }
  | { type: 'batter'; name: string }
  | { type: 'bowler'; name: string }
  | { type: 'swap' }
  | { type: 'close' };

export interface MatchConfig {
  /** Team names. Teams are referred to by index: 0 or 1. */
  teams: [string, string];
  /** Overs per innings. */
  overs: number;
  /** Players per side. All out = players - 1 wickets. */
  players: number;
  /** Index of the team that bats first. */
  batFirst: number;
  /** Max overs per bowler, or null/undefined for no limit. */
  maxOvers?: number | null;
}

export interface Match {
  config: MatchConfig;
  events: MatchEvent[];
}

export interface BatterStats {
  name: string;
  r: number; // runs
  b: number; // balls faced
  f4: number;
  f6: number;
  out: boolean;
  how: string; // e.g. "c Z b X"
}

export interface BowlerStats {
  name: string;
  balls: number; // legal balls bowled
  r: number; // runs conceded
  w: number; // wickets
  m: number; // maidens
  wd: number;
  nb: number;
}

export interface FallOfWicket {
  score: string; // e.g. "23-2"
  name: string;
  over: string; // e.g. "3.4"
}

export interface Innings {
  bat: number; // batting team index
  bowl: number; // bowling team index
  runs: number;
  wkts: number;
  balls: number; // legal balls
  extras: { wd: number; nb: number; b: number; lb: number };
  batters: Record<string, BatterStats>;
  order: string[]; // batting order
  bowlers: Record<string, BowlerStats>;
  bowlOrder: string[];
  striker: string | null;
  non: string | null;
  bowler: string | null;
  lastBowler: string | null;
  overs: string[][]; // ball labels per over, e.g. ['1', '•', 'wd', '4']
  overConceded: number; // runs charged to the bowler this over (for maidens)
  fow: FallOfWicket[];
  done: boolean;
  closed?: boolean;
  needBatter: boolean;
  needBowler: boolean;
}

export type Phase = 'open' | 'live' | 'break' | 'done';

export interface MatchResult {
  winner: number | null; // team index, null for a tie
  text: string;
}

export interface MatchState {
  config: MatchConfig;
  inns: Innings[];
  cur: number; // current innings: 0 or 1
  phase: Phase;
  target: number | null;
  result: MatchResult | null;
}
