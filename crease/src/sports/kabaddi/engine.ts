// Kabaddi scoring engine. Same design as cricket: a match is {config, events},
// the score is rebuilt by replaying events, undo = remove the last event.
// Team-level scoring (no player names yet). Standard rules, see tests for each one.

export interface KabaddiConfig {
  teams: [string, string];
  /** Players on court per team (standard 7). */
  players: number;
  /** Minutes per half (standard 20). */
  halfMinutes: number;
  /** Team index that raids first in the 1st half. */
  firstRaid: number;
  /** Do-or-die raid after 2 empty raids in a row (Pro Kabaddi rule). */
  doOrDie: boolean;
}

export type KabaddiEvent =
  /** One raid by the team whose turn it is. */
  | { type: 'raid'; touch: number; bonus: boolean; tackled: boolean }
  /** `n` players of `team` stepped out of the court (line out). */
  | { type: 'lineout'; team: number; n: number }
  | { type: 'clock'; action: 'start' | 'stop'; at: number }
  | { type: 'half' }
  | { type: 'end' };

export interface KabaddiMatch {
  config: KabaddiConfig;
  events: KabaddiEvent[];
}

export interface TeamStats {
  points: number;
  raidPoints: number; // touch + bonus
  bonus: number;
  tacklePoints: number;
  allOutPoints: number; // +2s earned by putting the other team all out
  lineoutPoints: number; // points earned from the other team's line outs
  superTackles: number;
  raids: number;
  successfulRaids: number;
  emptyRaids: number;
  timesAllOut: number;
}

export interface KabaddiState {
  config: KabaddiConfig;
  stats: [TeamStats, TeamStats];
  onCourt: [number, number];
  /** Empty raids in a row, per raiding team (for do-or-die). */
  emptyStreak: [number, number];
  raiding: number;
  half: 1 | 2;
  phase: 'live' | 'done';
  /** Short history labels, newest last, e.g. "Tigers +2 +B". */
  log: string[];
  clock: { running: boolean; elapsedMs: number; startedAt: number | null };
  result: { winner: number | null; text: string } | null;
}

const emptyStats = (): TeamStats => ({
  points: 0, raidPoints: 0, bonus: 0, tacklePoints: 0, allOutPoints: 0, lineoutPoints: 0,
  superTackles: 0, raids: 0, successfulRaids: 0, emptyRaids: 0, timesAllOut: 0,
});

/** True when the current raid is a do-or-die raid. */
export const isDoOrDie = (S: KabaddiState): boolean => S.config.doOrDie && S.emptyStreak[S.raiding] >= 2;
/** Bonus point is only possible with 6 or more defenders on court. */
export const bonusAllowed = (S: KabaddiState): boolean => S.onCourt[1 - S.raiding] >= 6;
/** Super tackle when 3 or fewer defenders are on court. */
export const superTackleOn = (S: KabaddiState): boolean => S.onCourt[1 - S.raiding] <= 3;

/** Clock time in this half, in ms, at moment `now`. */
export const clockMs = (S: KabaddiState, now: number): number =>
  S.clock.elapsedMs + (S.clock.running && S.clock.startedAt !== null ? Math.max(0, now - S.clock.startedAt) : 0);

function revive(S: KabaddiState, team: number, n: number) {
  S.onCourt[team] = Math.min(S.config.players, S.onCourt[team] + n);
}

/** If a team has nobody left: the other team gets +2 and everyone comes back. */
function checkAllOut(S: KabaddiState) {
  for (const t of [0, 1]) {
    if (S.onCourt[t] <= 0) {
      const o = 1 - t;
      S.stats[o].points += 2; S.stats[o].allOutPoints += 2;
      S.stats[t].timesAllOut += 1;
      S.onCourt[t] = S.config.players;
      S.log.push(`${S.config.teams[t]} ALL OUT · ${S.config.teams[o]} +2`);
    }
  }
}

function stopClock(S: KabaddiState, at: number | null) {
  if (S.clock.running && S.clock.startedAt !== null && at !== null) S.clock.elapsedMs += Math.max(0, at - S.clock.startedAt);
  S.clock.running = false; S.clock.startedAt = null;
}

function result(S: KabaddiState): KabaddiState['result'] {
  const [a, b] = [S.stats[0].points, S.stats[1].points], t = S.config.teams;
  if (a === b) return { winner: null, text: 'Match tied' };
  const w = a > b ? 0 : 1, by = Math.abs(a - b);
  return { winner: w, text: `${t[w]} won by ${by} point${by === 1 ? '' : 's'}` };
}

function apply(S: KabaddiState, e: KabaddiEvent) {
  const T = S.config.teams;
  if (e.type === 'raid') {
    const R = S.raiding, D = 1 - R, sr = S.stats[R], sd = S.stats[D];
    const dod = isDoOrDie(S), superOn = superTackleOn(S);
    sr.raids += 1;
    let label = `${T[R]} raid: `;
    if (e.bonus) { sr.points += 1; sr.raidPoints += 1; sr.bonus += 1; }
    if (e.tackled) {
      // Raider caught: touches don't count. Defenders +1 (super tackle +2). Raider out, one defender revived.
      const pts = superOn ? 2 : 1;
      sd.points += pts; sd.tacklePoints += pts; if (superOn) sd.superTackles += 1;
      S.onCourt[R] -= 1; revive(S, D, 1);
      S.emptyStreak[R] = 0;
      label += `${superOn ? 'SUPER TACKLE' : 'tackled'} · ${T[D]} +${pts}${e.bonus ? ` · ${T[R]} +1 bonus` : ''}`;
    } else if (e.touch > 0 || e.bonus) {
      // Successful raid: +1 per defender touched (they go out, raiders revived), plus bonus.
      sr.points += e.touch; sr.raidPoints += e.touch; sr.successfulRaids += 1;
      S.onCourt[D] -= e.touch; revive(S, R, e.touch);
      S.emptyStreak[R] = 0;
      label += `+${e.touch + (e.bonus ? 1 : 0)}${e.bonus ? ' (incl. bonus)' : ''}`;
    } else if (dod) {
      // Empty do-or-die raid: raider out, defenders +1.
      sr.emptyRaids += 1;
      sd.points += 1; sd.tacklePoints += 1;
      S.onCourt[R] -= 1; revive(S, D, 1);
      S.emptyStreak[R] = 0;
      label += `empty do-or-die · ${T[D]} +1`;
    } else {
      sr.emptyRaids += 1;
      S.emptyStreak[R] += 1;
      label += 'empty';
    }
    S.log.push(label);
    checkAllOut(S);
    S.raiding = D;
    return;
  }
  if (e.type === 'lineout') {
    const o = 1 - e.team;
    S.onCourt[e.team] -= e.n;
    S.stats[o].points += e.n; S.stats[o].lineoutPoints += e.n;
    revive(S, o, e.n);
    S.log.push(`${T[e.team]} line out ×${e.n} · ${T[o]} +${e.n}`);
    checkAllOut(S);
    return;
  }
  if (e.type === 'clock') {
    if (e.action === 'start' && !S.clock.running) { S.clock.running = true; S.clock.startedAt = e.at; }
    if (e.action === 'stop') stopClock(S, e.at);
    return;
  }
  if (e.type === 'half') {
    stopClock(S, null);
    S.half = 2; S.clock.elapsedMs = 0;
    S.raiding = 1 - S.config.firstRaid; // the other team starts raiding in the 2nd half
    S.emptyStreak = [0, 0];
    S.log.push('Half time');
    return;
  }
  if (e.type === 'end') {
    stopClock(S, null);
    S.phase = 'done';
    S.result = result(S);
  }
}

export function replay(m: KabaddiMatch): KabaddiState {
  const p = m.config.players;
  const S: KabaddiState = {
    config: m.config, stats: [emptyStats(), emptyStats()], onCourt: [p, p], emptyStreak: [0, 0],
    raiding: m.config.firstRaid, half: 1, phase: 'live', log: [],
    clock: { running: false, elapsedMs: 0, startedAt: null }, result: null,
  };
  for (const e of m.events) apply(S, e);
  return S;
}

/** Returns a message if the event is not allowed now, else null. */
export function check(S: KabaddiState, e: KabaddiEvent): string | null {
  if (S.phase === 'done') return 'The match is over.';
  if (e.type === 'raid') {
    const D = 1 - S.raiding;
    if (!Number.isInteger(e.touch) || e.touch < 0) return 'Touch points must be 0 or more.';
    if (e.touch > S.onCourt[D]) return `Only ${S.onCourt[D]} defender${S.onCourt[D] === 1 ? '' : 's'} on court.`;
    if (e.bonus && !bonusAllowed(S)) return 'Bonus needs 6 or more defenders on court.';
    return null;
  }
  if (e.type === 'lineout') {
    if (e.team !== 0 && e.team !== 1) return 'Pick a team.';
    if (!Number.isInteger(e.n) || e.n < 1) return 'At least 1 player.';
    if (e.n > S.onCourt[e.team]) return `Only ${S.onCourt[e.team]} on court.`;
    return null;
  }
  if (e.type === 'clock') return null;
  if (e.type === 'half') return S.half === 1 ? null : 'Already in the 2nd half.';
  if (e.type === 'end') return S.half === 2 ? null : 'Finish the 1st half first.';
  return 'Unknown action.';
}

export function add(m: KabaddiMatch, e: KabaddiEvent): string | null {
  const err = check(replay(m), e);
  if (err) return err;
  m.events.push(e);
  return null;
}
export function undo(m: KabaddiMatch) { m.events.pop(); }

/** Clock text like "12:05" for time LEFT in the half (or "+0:30" when over time). */
export function clockText(S: KabaddiState, now: number): string {
  const left = S.config.halfMinutes * 60_000 - clockMs(S, now);
  const s = Math.floor(Math.abs(left) / 1000);
  const t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return left >= 0 ? t : `+${t}`;
}

export function shareText(m: KabaddiMatch, footer: string): string {
  const S = replay(m), t = m.config.teams;
  const L = [`🤼 ${t[0]} v ${t[1]} (Kabaddi)`, '', `${t[0]} ${S.stats[0].points} – ${S.stats[1].points} ${t[1]}`];
  if (S.result) L.push(S.result.text); else L.push(`Live · ${S.half === 1 ? '1st' : '2nd'} half`);
  for (const i of [0, 1]) {
    const s = S.stats[i];
    L.push('', `${t[i]}: raid ${s.raidPoints} (bonus ${s.bonus}) · tackle ${s.tacklePoints} · all out ${s.allOutPoints} · extra ${s.lineoutPoints}`);
  }
  L.push('', footer);
  return L.join('\n');
}
