const E = require('./engine.js');
const assert = require('assert');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const m = (over = {}) => ({ config: { teams: ['Tigers', 'Lions'], overs: 2, players: 4, batFirst: 0, ...over }, events: [] });
const go = (M, e) => { const err = E.add(M, e); if (err) throw new Error(err); };
const ball = (M, runs, extra, wkt) => go(M, { type: 'ball', runs, extra, wkt });
const open = (M, s = 'A', n2 = 'B', b = 'X') => go(M, { type: 'open', striker: s, non: n2, bowler: b });

t('runs, singles rotate strike', () => {
  const M = m(); open(M);
  ball(M, 1); let S = E.replay(M), I = S.inns[0];
  assert.equal(I.runs, 1); assert.equal(I.striker, 'B'); assert.equal(I.batters.A.r, 1);
  ball(M, 4); I = E.replay(M).inns[0];
  assert.equal(I.batters.B.f4, 1); assert.equal(I.striker, 'B');
});

t('wide: 1 extra, not a legal ball, bowler charged', () => {
  const M = m(); open(M); ball(M, 0, 'wd');
  const I = E.replay(M).inns[0];
  assert.equal(I.runs, 1); assert.equal(I.balls, 0); assert.equal(I.bowlers.X.r, 1); assert.equal(I.batters.A.b, 0);
  ball(M, 1, 'wd'); // wide + ran 1 => 2 runs, strike changes
  const J = E.replay(M).inns[0];
  assert.equal(J.runs, 3); assert.equal(J.extras.wd, 3); assert.equal(J.striker, 'B');
});

t('no-ball: penalty to extras, bat runs to batter, ball faced, not legal', () => {
  const M = m(); open(M); ball(M, 4, 'nb');
  const I = E.replay(M).inns[0];
  assert.equal(I.runs, 5); assert.equal(I.extras.nb, 1); assert.equal(I.batters.A.r, 4);
  assert.equal(I.batters.A.b, 1); assert.equal(I.balls, 0); assert.equal(I.bowlers.X.r, 5);
});

t('byes and leg byes: not charged to bowler or batter', () => {
  const M = m(); open(M); ball(M, 2, 'lb'); ball(M, 1, 'b');
  const I = E.replay(M).inns[0];
  assert.equal(I.runs, 3); assert.equal(I.bowlers.X.r, 0); assert.equal(I.batters.A.r, 0);
  assert.equal(I.batters.A.b, 2); assert.equal(I.balls, 2); assert.equal(I.striker, 'B');
  assert.ok(E.check(E.replay(M), { type: 'ball', runs: 0, extra: 'b' }));
});

t('over ends after 6 legal balls: strike swaps, new bowler needed, maiden counted', () => {
  const M = m(); open(M);
  for (let i = 0; i < 5; i++) ball(M, 0);
  ball(M, 0);
  let S = E.replay(M), I = S.inns[0];
  assert.equal(I.balls, 6); assert.equal(I.needBowler, true); assert.equal(I.striker, 'B');
  assert.equal(I.bowlers.X.m, 1);
  assert.ok(E.check(S, { type: 'ball', runs: 1 }));               // blocked until bowler chosen
  assert.ok(E.check(S, { type: 'bowler', name: 'X' }));            // same bowler twice in a row
  go(M, { type: 'bowler', name: 'Y' });
  assert.equal(E.replay(M).inns[0].bowler, 'Y');
});

t('single off last ball of over keeps the striker on strike', () => {
  const M = m(); open(M);
  for (let i = 0; i < 5; i++) ball(M, 0);
  ball(M, 1);
  assert.equal(E.replay(M).inns[0].striker, 'A');
});

t('bowled: wicket to bowler, new batter takes strike', () => {
  const M = m(); open(M); ball(M, 0, null, { kind: 'bowled' });
  let I = E.replay(M).inns[0];
  assert.equal(I.wkts, 1); assert.equal(I.bowlers.X.w, 1); assert.equal(I.striker, null);
  assert.equal(I.batters.A.how, 'b X');
  go(M, { type: 'batter', name: 'C' });
  I = E.replay(M).inns[0]; assert.equal(I.striker, 'C'); assert.equal(I.non, 'B');
});

t('caught on last ball of the over: new batter at non-striker end', () => {
  const M = m(); open(M);
  for (let i = 0; i < 5; i++) ball(M, 0);
  ball(M, 0, null, { kind: 'caught', fielder: 'Z' });
  const I = E.replay(M).inns[0];
  assert.equal(I.striker, 'B'); assert.equal(I.non, null); assert.equal(I.batters.A.how, 'c Z b X');
});

t('run out of non-striker after 1 run: no wicket to bowler, run counts', () => {
  const M = m(); open(M); ball(M, 1, null, { kind: 'runout', who: 'B', fielder: 'Q' });
  const I = E.replay(M).inns[0];
  assert.equal(I.runs, 1); assert.equal(I.bowlers.X.w, 0); assert.equal(I.batters.A.r, 1);
  assert.equal(I.batters.B.out, true); assert.equal(I.striker, null); assert.equal(I.non, 'A');
});

t('illegal dismissals are refused', () => {
  const M = m(); open(M); const S = E.replay(M);
  assert.ok(E.check(S, { type: 'ball', runs: 0, extra: 'wd', wkt: { kind: 'bowled' } }));
  assert.ok(E.check(S, { type: 'ball', runs: 0, extra: 'nb', wkt: { kind: 'caught' } }));
  assert.ok(E.check(S, { type: 'ball', runs: 2, wkt: { kind: 'caught' } }));
  assert.equal(E.check(S, { type: 'ball', runs: 0, extra: 'wd', wkt: { kind: 'stumped' } }), null);
});

t('out batter cannot return; all out ends innings (players-1 wickets)', () => {
  const M = m(); open(M);
  ball(M, 0, null, { kind: 'bowled' });
  assert.ok(E.check(E.replay(M), { type: 'batter', name: 'A' }));
  go(M, { type: 'batter', name: 'C' });
  ball(M, 0, null, { kind: 'bowled' }); go(M, { type: 'batter', name: 'D' });
  ball(M, 0, null, { kind: 'lbw' });
  const S = E.replay(M);
  assert.equal(S.inns[0].wkts, 3); assert.equal(S.phase, 'break'); assert.equal(S.inns[0].needBatter, false);
});

t('full match: chase succeeds, result in wickets; undo reopens', () => {
  const M = m({ overs: 1 }); open(M);
  [4, 1, 0, 6, 0, 2].forEach(r => ball(M, r)); // 13 off 1 over
  let S = E.replay(M);
  assert.equal(S.phase, 'break'); assert.equal(S.inns[0].runs, 13);
  open(M, 'P', 'Q', 'A');
  S = E.replay(M); assert.equal(S.target, 14); assert.equal(S.inns[1].bat, 1);
  ball(M, 6); ball(M, 6); ball(M, 2);
  S = E.replay(M);
  assert.equal(S.phase, 'done'); assert.equal(S.result.text, 'Lions won by 3 wickets');
  E.undo(M); S = E.replay(M); assert.equal(S.phase, 'live'); assert.equal(S.inns[1].runs, 12);
});

t('defending team wins by runs; tie detected', () => {
  const M = m({ overs: 1 }); open(M);
  for (let i = 0; i < 6; i++) ball(M, 1); // 6
  open(M, 'P', 'Q', 'A');
  for (let i = 0; i < 6; i++) ball(M, i < 2 ? 1 : 0); // 2
  assert.equal(E.replay(M).result.text, 'Tigers won by 4 runs');
  const T = m({ overs: 1 }); open(T);
  for (let i = 0; i < 6; i++) ball(T, 1);
  open(T, 'P', 'Q', 'A');
  for (let i = 0; i < 6; i++) ball(T, 1);
  assert.equal(E.replay(T).result.text, 'Match tied');
});

t('bowler over cap enforced', () => {
  const M = m({ overs: 3, maxOvers: 1 }); open(M);
  for (let i = 0; i < 6; i++) ball(M, 0);
  go(M, { type: 'bowler', name: 'Y' });
  for (let i = 0; i < 6; i++) ball(M, 0);
  assert.ok(E.check(E.replay(M), { type: 'bowler', name: 'X' }));
});

t('close innings early', () => {
  const M = m(); open(M); ball(M, 3); go(M, { type: 'close' });
  const S = E.replay(M); assert.equal(S.phase, 'break'); assert.equal(S.inns[0].runs, 3);
});

console.log(`\n${n} tests passed`);
