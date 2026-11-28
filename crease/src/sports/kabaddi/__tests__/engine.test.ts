import { expect, test } from '@jest/globals';

import { add, bonusAllowed, check, clockText, isDoOrDie, replay, undo, type KabaddiEvent, type KabaddiMatch } from '../engine';

const m = (over: Partial<KabaddiMatch['config']> = {}): KabaddiMatch => ({
  config: { teams: ['Tigers', 'Lions'], players: 7, halfMinutes: 20, firstRaid: 0, doOrDie: true, ...over },
  events: [],
});
const go = (M: KabaddiMatch, e: KabaddiEvent) => { const err = add(M, e); if (err) throw new Error(err); };
const raid = (M: KabaddiMatch, touch: number, bonus = false, tackled = false) => go(M, { type: 'raid', touch, bonus, tackled });

test('successful raid: touch points, defenders out, raid passes to other team', () => {
  const M = m(); raid(M, 2);
  const S = replay(M);
  expect(S.stats[0].points).toBe(2); expect(S.onCourt).toEqual([7, 5]); expect(S.raiding).toBe(1);
});

test('revival: points from putting players out bring your own out players back', () => {
  const M = m(); raid(M, 2);          // Lions 5 on court
  raid(M, 1);                         // Lions raid, touch 1 Tiger: Tigers 6, Lions revive 1 -> 6
  const S = replay(M);
  expect(S.onCourt).toEqual([6, 6]); expect(S.stats[1].points).toBe(1);
});

test('bonus point counts only with 6+ defenders', () => {
  const M = m(); raid(M, 0, true);    // 7 defenders: bonus ok
  expect(replay(M).stats[0].points).toBe(1);
  expect(replay(M).onCourt).toEqual([7, 7]); // bonus alone puts nobody out
  const M2 = m(); raid(M2, 2); raid(M2, 0); // Lions now 5 on court, Tigers raid again
  const S2 = replay(M2);
  expect(bonusAllowed(S2)).toBe(false);
  expect(check(S2, { type: 'raid', touch: 0, bonus: true, tackled: false })).toBeTruthy();
});

test('tackle: defenders +1, raider out, one defender revived, touches ignored', () => {
  const M = m(); raid(M, 2);          // Lions 5
  raid(M, 0);                         // Lions empty raid
  raid(M, 1, false, true);            // Tigers raid, touched 1 but got caught
  const S = replay(M);
  expect(S.stats[1].points).toBe(1); expect(S.onCourt).toEqual([6, 6]); expect(S.stats[0].points).toBe(2);
});

test('super tackle with 3 or fewer defenders: +2', () => {
  const M = m(); raid(M, 4); raid(M, 0); // Lions 3 on court
  raid(M, 0, false, true);               // Lions tackle Tigers' raider with 3 defenders
  const S = replay(M);
  expect(S.stats[1].points).toBe(2); expect(S.stats[1].superTackles).toBe(1); expect(S.onCourt).toEqual([6, 4]);
});

test('bonus still counts when the raider is tackled', () => {
  const M = m(); raid(M, 0, true, true);
  const S = replay(M);
  expect(S.stats[0].points).toBe(1); expect(S.stats[1].points).toBe(1);
});

test('do-or-die: third raid after two empty raids must score or raider is out', () => {
  const M = m();
  raid(M, 0); raid(M, 0);             // Tigers empty, Lions empty
  raid(M, 0); raid(M, 0);             // again: Tigers 2 empty in a row
  expect(isDoOrDie(replay(M))).toBe(true);
  raid(M, 0);                         // Tigers empty do-or-die
  const S = replay(M);
  expect(S.stats[1].points).toBe(1); expect(S.onCourt[0]).toBe(6); expect(S.emptyStreak[0]).toBe(0);
  const N = m({ doOrDie: false }); for (let i = 0; i < 5; i++) raid(N, 0);
  expect(replay(N).stats[1].points).toBe(0);
});

test('all out: +2 to the other team and the whole team comes back', () => {
  const M = m({ players: 4 });
  raid(M, 4);                         // Tigers touch all 4 Lions
  const S = replay(M);
  expect(S.stats[0].points).toBe(6);  // 4 touch + 2 all out
  expect(S.stats[0].allOutPoints).toBe(2); expect(S.stats[1].timesAllOut).toBe(1);
  expect(S.onCourt).toEqual([4, 4]);
});

test('line out: player out, other team +1 and revives', () => {
  const M = m(); raid(M, 1);          // Lions 6
  go(M, { type: 'lineout', team: 0, n: 1 }); // a Tiger steps out
  const S = replay(M);
  expect(S.stats[1].points).toBe(1); expect(S.onCourt).toEqual([6, 7]);
  expect(S.raiding).toBe(1);          // line out does not change whose raid it is
});

test('cannot touch more defenders than are on court', () => {
  const M = m(); raid(M, 5); raid(M, 0);
  expect(check(replay(M), { type: 'raid', touch: 3, bonus: false, tackled: false })).toBeTruthy();
});

test('halves: other team raids first in 2nd half; result and tie', () => {
  const M = m(); raid(M, 2);
  expect(check(replay(M), { type: 'end' })).toBeTruthy(); // can't end in 1st half
  go(M, { type: 'half' });
  expect(replay(M).raiding).toBe(1);
  go(M, { type: 'end' });
  expect(replay(M).result?.text).toBe('Tigers won by 2 points');
  expect(check(replay(M), { type: 'raid', touch: 0, bonus: false, tackled: false })).toBeTruthy();
  const T = m(); go(T, { type: 'half' }); go(T, { type: 'end' });
  expect(replay(T).result?.text).toBe('Match tied');
});

test('clock: start/stop accumulate; new half resets', () => {
  const M = m({ halfMinutes: 1 });
  go(M, { type: 'clock', action: 'start', at: 0 });
  expect(clockText(replay(M), 15_000)).toBe('0:45');
  go(M, { type: 'clock', action: 'stop', at: 20_000 });
  expect(clockText(replay(M), 99_000)).toBe('0:40'); // stopped: time does not move
  go(M, { type: 'clock', action: 'start', at: 100_000 });
  expect(clockText(replay(M), 150_000)).toBe('+0:10'); // 70 s played in a 60 s half
  go(M, { type: 'half' });
  expect(clockText(replay(M), 999_999)).toBe('1:00');
});

test('undo removes the last event', () => {
  const M = m(); raid(M, 3); undo(M);
  expect(replay(M).stats[0].points).toBe(0); expect(replay(M).raiding).toBe(0);
});
