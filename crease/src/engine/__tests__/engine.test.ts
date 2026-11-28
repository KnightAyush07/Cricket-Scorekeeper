// Jest port of reference/test.js — the same 15 tests and the same checks.
import E from '../engine';
import { expect, test } from '@jest/globals';
import type { Extra, Match, MatchConfig, Wicket } from '../types';

const m = (over: Partial<MatchConfig> = {}): Match => ({
  config: { teams: ['Tigers', 'Lions'], overs: 2, players: 4, batFirst: 0, ...over },
  events: [],
});
const go = (M: Match, e: Parameters<typeof E.add>[1]) => {
  const err = E.add(M, e);
  if (err) throw new Error(err);
};
const ball = (M: Match, runs: number, extra?: Extra | null, wkt?: Wicket) =>
  go(M, { type: 'ball', runs, extra, wkt });
const open = (M: Match, s = 'A', n2 = 'B', b = 'X') =>
  go(M, { type: 'open', striker: s, non: n2, bowler: b });

test('runs, singles rotate strike', () => {
  const M = m(); open(M);
  ball(M, 1); const S = E.replay(M); let I = S.inns[0];
  expect(I.runs).toBe(1); expect(I.striker).toBe('B'); expect(I.batters.A.r).toBe(1);
  ball(M, 4); I = E.replay(M).inns[0];
  expect(I.batters.B.f4).toBe(1); expect(I.striker).toBe('B');
});

test('wide: 1 extra, not a legal ball, bowler charged', () => {
  const M = m(); open(M); ball(M, 0, 'wd');
  const I = E.replay(M).inns[0];
  expect(I.runs).toBe(1); expect(I.balls).toBe(0); expect(I.bowlers.X.r).toBe(1); expect(I.batters.A.b).toBe(0);
  ball(M, 1, 'wd'); // wide + ran 1 => 2 runs, strike changes
  const J = E.replay(M).inns[0];
  expect(J.runs).toBe(3); expect(J.extras.wd).toBe(3); expect(J.striker).toBe('B');
});

test('no-ball: penalty to extras, bat runs to batter, ball faced, not legal', () => {
  const M = m(); open(M); ball(M, 4, 'nb');
  const I = E.replay(M).inns[0];
  expect(I.runs).toBe(5); expect(I.extras.nb).toBe(1); expect(I.batters.A.r).toBe(4);
  expect(I.batters.A.b).toBe(1); expect(I.balls).toBe(0); expect(I.bowlers.X.r).toBe(5);
});

test('byes and leg byes: not charged to bowler or batter', () => {
  const M = m(); open(M); ball(M, 2, 'lb'); ball(M, 1, 'b');
  const I = E.replay(M).inns[0];
  expect(I.runs).toBe(3); expect(I.bowlers.X.r).toBe(0); expect(I.batters.A.r).toBe(0);
  expect(I.batters.A.b).toBe(2); expect(I.balls).toBe(2); expect(I.striker).toBe('B');
  expect(E.check(E.replay(M), { type: 'ball', runs: 0, extra: 'b' })).toBeTruthy();
});

test('over ends after 6 legal balls: strike swaps, new bowler needed, maiden counted', () => {
  const M = m(); open(M);
  for (let i = 0; i < 5; i++) ball(M, 0);
  ball(M, 0);
  const S = E.replay(M), I = S.inns[0];
  expect(I.balls).toBe(6); expect(I.needBowler).toBe(true); expect(I.striker).toBe('B');
  expect(I.bowlers.X.m).toBe(1);
  expect(E.check(S, { type: 'ball', runs: 1 })).toBeTruthy();          // blocked until bowler chosen
  expect(E.check(S, { type: 'bowler', name: 'X' })).toBeTruthy();      // same bowler twice in a row
  go(M, { type: 'bowler', name: 'Y' });
  expect(E.replay(M).inns[0].bowler).toBe('Y');
});

test('single off last ball of over keeps the striker on strike', () => {
  const M = m(); open(M);
  for (let i = 0; i < 5; i++) ball(M, 0);
  ball(M, 1);
  expect(E.replay(M).inns[0].striker).toBe('A');
});

test('bowled: wicket to bowler, new batter takes strike', () => {
  const M = m(); open(M); ball(M, 0, null, { kind: 'bowled' });
  let I = E.replay(M).inns[0];
  expect(I.wkts).toBe(1); expect(I.bowlers.X.w).toBe(1); expect(I.striker).toBe(null);
  expect(I.batters.A.how).toBe('b X');
  go(M, { type: 'batter', name: 'C' });
  I = E.replay(M).inns[0]; expect(I.striker).toBe('C'); expect(I.non).toBe('B');
});

test('caught on last ball of the over: new batter at non-striker end', () => {
  const M = m(); open(M);
  for (let i = 0; i < 5; i++) ball(M, 0);
  ball(M, 0, null, { kind: 'caught', fielder: 'Z' });
  const I = E.replay(M).inns[0];
  expect(I.striker).toBe('B'); expect(I.non).toBe(null); expect(I.batters.A.how).toBe('c Z b X');
});

test('run out of non-striker after 1 run: no wicket to bowler, run counts', () => {
  const M = m(); open(M); ball(M, 1, null, { kind: 'runout', who: 'B', fielder: 'Q' });
  const I = E.replay(M).inns[0];
  expect(I.runs).toBe(1); expect(I.bowlers.X.w).toBe(0); expect(I.batters.A.r).toBe(1);
  expect(I.batters.B.out).toBe(true); expect(I.striker).toBe(null); expect(I.non).toBe('A');
});

test('illegal dismissals are refused', () => {
  const M = m(); open(M); const S = E.replay(M);
  expect(E.check(S, { type: 'ball', runs: 0, extra: 'wd', wkt: { kind: 'bowled' } })).toBeTruthy();
  expect(E.check(S, { type: 'ball', runs: 0, extra: 'nb', wkt: { kind: 'caught' } })).toBeTruthy();
  expect(E.check(S, { type: 'ball', runs: 2, wkt: { kind: 'caught' } })).toBeTruthy();
  expect(E.check(S, { type: 'ball', runs: 0, extra: 'wd', wkt: { kind: 'stumped' } })).toBe(null);
});

test('out batter cannot return; all out ends innings (players-1 wickets)', () => {
  const M = m(); open(M);
  ball(M, 0, null, { kind: 'bowled' });
  expect(E.check(E.replay(M), { type: 'batter', name: 'A' })).toBeTruthy();
  go(M, { type: 'batter', name: 'C' });
  ball(M, 0, null, { kind: 'bowled' }); go(M, { type: 'batter', name: 'D' });
  ball(M, 0, null, { kind: 'lbw' });
  const S = E.replay(M);
  expect(S.inns[0].wkts).toBe(3); expect(S.phase).toBe('break'); expect(S.inns[0].needBatter).toBe(false);
});

test('full match: chase succeeds, result in wickets; undo reopens', () => {
  const M = m({ overs: 1 }); open(M);
  [4, 1, 0, 6, 0, 2].forEach(r => ball(M, r)); // 13 off 1 over
  let S = E.replay(M);
  expect(S.phase).toBe('break'); expect(S.inns[0].runs).toBe(13);
  open(M, 'P', 'Q', 'A');
  S = E.replay(M); expect(S.target).toBe(14); expect(S.inns[1].bat).toBe(1);
  ball(M, 6); ball(M, 6); ball(M, 2);
  S = E.replay(M);
  expect(S.phase).toBe('done'); expect(S.result?.text).toBe('Lions won by 3 wickets');
  E.undo(M); S = E.replay(M); expect(S.phase).toBe('live'); expect(S.inns[1].runs).toBe(12);
});

test('defending team wins by runs; tie detected', () => {
  const M = m({ overs: 1 }); open(M);
  for (let i = 0; i < 6; i++) ball(M, 1); // 6
  open(M, 'P', 'Q', 'A');
  for (let i = 0; i < 6; i++) ball(M, i < 2 ? 1 : 0); // 2
  expect(E.replay(M).result?.text).toBe('Tigers won by 4 runs');
  const T = m({ overs: 1 }); open(T);
  for (let i = 0; i < 6; i++) ball(T, 1);
  open(T, 'P', 'Q', 'A');
  for (let i = 0; i < 6; i++) ball(T, 1);
  expect(E.replay(T).result?.text).toBe('Match tied');
});

test('bowler over cap enforced', () => {
  const M = m({ overs: 3, maxOvers: 1 }); open(M);
  for (let i = 0; i < 6; i++) ball(M, 0);
  go(M, { type: 'bowler', name: 'Y' });
  for (let i = 0; i < 6; i++) ball(M, 0);
  expect(E.check(E.replay(M), { type: 'bowler', name: 'X' })).toBeTruthy();
});

test('close innings early', () => {
  const M = m(); open(M); ball(M, 3); go(M, { type: 'close' });
  const S = E.replay(M); expect(S.phase).toBe('break'); expect(S.inns[0].runs).toBe(3);
});
