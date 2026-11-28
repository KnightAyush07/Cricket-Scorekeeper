// Crease scoring engine (TypeScript port of reference/engine.js — same logic).
// A match is {config, events}. The score is never stored: it is rebuilt by
// replaying every event, so undo = remove the last event and replay.
import type {
  BatterStats,
  BowlerStats,
  DismissalKind,
  Innings,
  Match,
  MatchEvent,
  MatchResult,
  MatchState,
} from './types';

type BallEvent = Extract<MatchEvent, { type: 'ball' }>;

export const KINDS: Record<DismissalKind, string> = {
  bowled: 'Bowled', caught: 'Caught', lbw: 'LBW', stumped: 'Stumped',
  runout: 'Run out', hitwicket: 'Hit wicket',
};
// Which dismissals are allowed on a wide / no-ball (Laws of Cricket).
export const ON_WIDE: DismissalKind[] = ['stumped', 'runout', 'hitwicket'];
export const ON_NOBALL: DismissalKind[] = ['runout'];
const BOWLER_CREDIT: DismissalKind[] = ['bowled', 'caught', 'lbw', 'stumped', 'hitwicket'];

function innings(bat: number, bowl: number): Innings {
  return {
    bat, bowl, runs: 0, wkts: 0, balls: 0,
    extras: { wd: 0, nb: 0, b: 0, lb: 0 },
    batters: {}, order: [], bowlers: {}, bowlOrder: [],
    striker: null, non: null, bowler: null, lastBowler: null,
    overs: [[]], overConceded: 0, fow: [], done: false,
    needBatter: false, needBowler: false,
  };
}
function batter(I: Innings, name: string): BatterStats {
  if (!I.batters[name]) {
    I.batters[name] = { name, r: 0, b: 0, f4: 0, f6: 0, out: false, how: 'not out' };
    I.order.push(name);
  }
  return I.batters[name];
}
function bowler(I: Innings, name: string): BowlerStats {
  if (!I.bowlers[name]) {
    I.bowlers[name] = { name, balls: 0, r: 0, w: 0, m: 0, wd: 0, nb: 0 };
    I.bowlOrder.push(name);
  }
  return I.bowlers[name];
}
/** 14 balls -> "2.2" */
export const oversText = (balls: number): string => `${Math.floor(balls / 6)}.${balls % 6}`;

/** The short label shown in "This over", e.g. "4", "•", "2wd", "nb+1", "W". */
function label(e: BallEvent, total: number): string {
  const r = e.runs || 0;
  let t: string;
  if (e.extra === 'wd') t = total === 1 ? 'wd' : `${total}wd`;
  else if (e.extra === 'nb') t = r ? `nb+${r}` : 'nb';
  else if (e.extra === 'b') t = `${r}b`;
  else if (e.extra === 'lb') t = `${r}lb`;
  else t = r === 0 ? '•' : String(r);
  if (e.wkt) t = (t === '•' ? 'W' : `${t} W`);
  return t;
}

function checkEnd(S: MatchState): void {
  const I = S.inns[S.cur], c = S.config;
  const allOut = I.wkts >= c.players - 1;
  const oversDone = I.balls >= c.overs * 6;
  // In the 2nd innings the target is always set (see apply 'open').
  const chased = S.cur === 1 && I.runs >= (S.target as number);
  if (allOut || oversDone || chased || I.closed) {
    I.done = true; I.needBatter = false; I.needBowler = false;
    if (S.cur === 0) S.phase = 'break';
    else { S.phase = 'done'; S.result = result(S); }
  }
}

function result(S: MatchState): MatchResult {
  const [A, B] = S.inns, c = S.config;
  const target = S.target as number;
  if (B.runs >= target) {
    const left = c.players - 1 - B.wkts;
    return { winner: B.bat, text: `${c.teams[B.bat]} won by ${left} wicket${left === 1 ? '' : 's'}` };
  }
  if (B.runs === target - 1) return { winner: null, text: 'Match tied' };
  const by = A.runs - B.runs;
  return { winner: A.bat, text: `${c.teams[A.bat]} won by ${by} run${by === 1 ? '' : 's'}` };
}

function applyBall(S: MatchState, e: BallEvent): void {
  const I = S.inns[S.cur];
  // check() guarantees a striker and a bowler are set before a ball is allowed.
  const s = I.batters[I.striker as string], bw = I.bowlers[I.bowler as string];
  const r = e.runs || 0, x = e.extra || null;
  const legal = x !== 'wd' && x !== 'nb';
  let total = r, charged = 0;
  if (x === 'wd') { total = 1 + r; I.extras.wd += total; charged = total; bw.wd += 1; }
  else if (x === 'nb') {
    total = 1 + r; I.extras.nb += 1; charged = total; bw.nb += 1;
    s.r += r; s.b += 1; if (r === 4) s.f4++; if (r === 6) s.f6++;
  } else if (x === 'b' || x === 'lb') { I.extras[x] += r; s.b += 1; }
  else { s.r += r; s.b += 1; charged = r; if (r === 4) s.f4++; if (r === 6) s.f6++; }
  I.runs += total; bw.r += charged; I.overConceded += charged;
  if (legal) { I.balls++; bw.balls++; }
  I.overs[I.overs.length - 1].push(label(e, total));

  // Who is out is fixed before the batters cross.
  let outName: string | null = null;
  if (e.wkt) outName = (e.wkt.kind === 'runout' ? e.wkt.who : I.striker) as string;
  if (r % 2 === 1) [I.striker, I.non] = [I.non, I.striker];

  if (e.wkt && outName !== null) {
    const ob = I.batters[outName], k = e.wkt.kind, f = e.wkt.fielder ? e.wkt.fielder.trim() : '';
    ob.out = true;
    ob.how = {
      bowled: `b ${I.bowler}`, lbw: `lbw b ${I.bowler}`,
      caught: f ? `c ${f} b ${I.bowler}` : `c & b ${I.bowler}`,
      stumped: `st ${f || 'keeper'} b ${I.bowler}`,
      hitwicket: `hit wicket b ${I.bowler}`,
      runout: f ? `run out (${f})` : 'run out',
    }[k];
    if (k === 'caught' && f && f === I.bowler) ob.how = `c & b ${I.bowler}`;
    if (BOWLER_CREDIT.includes(k)) bw.w++;
    I.wkts++;
    I.fow.push({ score: `${I.runs}-${I.wkts}`, name: outName, over: oversText(I.balls) });
    if (I.striker === outName) I.striker = null; else I.non = null;
    I.needBatter = true;
  }
  if (legal && I.balls % 6 === 0) {
    if (I.overConceded === 0) bw.m++;
    I.overConceded = 0;
    [I.striker, I.non] = [I.non, I.striker];
    I.lastBowler = I.bowler; I.bowler = null; I.needBowler = true;
    I.overs.push([]);
  }
  checkEnd(S);
}

/** Returns a message if the event is not allowed in this state, else null. */
export function check(S: MatchState, e: MatchEvent): string | null {
  const I: Innings | undefined = S.inns[S.cur];
  if (S.phase === 'done') return 'The match is over.';
  if (e.type === 'open') {
    if (S.phase !== 'open' && S.phase !== 'break') return 'Openers are already set.';
    if (!e.striker || !e.non || !e.bowler) return 'Enter both openers and the bowler.';
    if (e.striker === e.non) return 'The two openers must be different players.';
    return null;
  }
  if (!I || S.phase !== 'live') return 'Start the innings first.';
  if (e.type === 'batter') {
    if (!I.needBatter) return 'No batter is needed now.';
    if (!e.name) return 'Enter the new batter’s name.';
    const b = I.batters[e.name];
    if (b && b.out) return `${e.name} is already out.`;
    if (e.name === I.striker || e.name === I.non) return `${e.name} is already batting.`;
    return null;
  }
  if (e.type === 'bowler') {
    if (!I.needBowler) return 'The over is not finished yet.';
    if (!e.name) return 'Enter the bowler’s name.';
    if (e.name === I.lastBowler) return `${e.name} bowled the last over. Pick another bowler.`;
    const cap = S.config.maxOvers;
    if (cap && I.bowlers[e.name] && I.bowlers[e.name].balls >= cap * 6) return `${e.name} has used all ${cap} overs.`;
    return null;
  }
  if (I.needBatter) return 'Add the new batter first.';
  if (I.needBowler) return 'Choose the bowler for the next over first.';
  if (e.type === 'swap' || e.type === 'close') return null;
  if (e.type === 'ball') {
    const r = e.runs || 0;
    if (r < 0 || r > 7) return 'Runs must be between 0 and 7.';
    if ((e.extra === 'b' || e.extra === 'lb') && r < 1) return 'Byes and leg byes need at least 1 run.';
    if (e.wkt) {
      const k = e.wkt.kind;
      if (!KINDS[k]) return 'Pick how the batter got out.';
      if (e.extra === 'wd' && !ON_WIDE.includes(k)) return `${KINDS[k]} is not possible on a wide.`;
      if (e.extra === 'nb' && !ON_NOBALL.includes(k)) return `${KINDS[k]} is not possible on a no-ball.`;
      if (k !== 'runout' && r > 0) return 'Only a run out can have runs on the same ball.';
      if (k === 'runout' && e.wkt.who !== I.striker && e.wkt.who !== I.non) return 'Pick which batter is out.';
    }
    return null;
  }
  // Saved data could contain an event type this version does not know.
  return 'Unknown action.';
}

function apply(S: MatchState, e: MatchEvent): void {
  if (e.type === 'open') {
    if (S.phase === 'break') { S.cur = 1; S.target = S.inns[0].runs + 1; }
    const bat = S.cur === 0 ? S.config.batFirst : 1 - S.config.batFirst;
    const I = innings(bat, 1 - bat);
    S.inns[S.cur] = I;
    batter(I, e.striker); batter(I, e.non); bowler(I, e.bowler);
    I.striker = e.striker; I.non = e.non; I.bowler = e.bowler;
    S.phase = 'live';
    return;
  }
  const I = S.inns[S.cur];
  if (e.type === 'ball') applyBall(S, e);
  else if (e.type === 'batter') {
    batter(I, e.name);
    if (I.striker === null) I.striker = e.name; else I.non = e.name;
    I.needBatter = false;
  } else if (e.type === 'bowler') { bowler(I, e.name); I.bowler = e.name; I.needBowler = false; }
  else if (e.type === 'swap') [I.striker, I.non] = [I.non, I.striker];
  else if (e.type === 'close') { I.closed = true; checkEnd(S); }
}

/** Rebuild the whole match state from its events. */
export function replay(match: Match): MatchState {
  const S: MatchState = { config: match.config, inns: [], cur: 0, phase: 'open', target: null, result: null };
  for (const e of match.events) apply(S, e);
  return S;
}

/** Validate against the current state, then append. Returns error text or null. */
export function add(match: Match, e: MatchEvent): string | null {
  const S = replay(match);
  const err = check(S, e);
  if (err) return err;
  match.events.push(e);
  return null;
}
export function undo(match: Match): void { match.events.pop(); }

/** Runs per over, e.g. rate(13, 6) -> "13.00" */
export const rate = (runs: number, balls: number): string => balls ? (runs * 6 / balls).toFixed(2) : '0.00';
/** Strike rate, e.g. sr(13, 6) -> "216.7" */
export const sr = (r: number, b: number): string => b ? (r * 100 / b).toFixed(1) : '0.0';

const Engine = { replay, add, undo, check, oversText, rate, sr, KINDS, ON_WIDE, ON_NOBALL };
export default Engine;
