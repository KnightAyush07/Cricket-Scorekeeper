import { expect, test } from '@jest/globals';

import { add } from '@/engine/engine';
import { add as kabaddiAdd } from '@/sports/kabaddi/engine';
import {
  clean, createKabaddiMatch, createMatch, matchShareText, matchSummary, shareText, validateKabaddiSetup, validateSetup, type SetupInput,
} from '../match';

const base: SetupInput = { teamA: 'Tigers', teamB: 'Lions', overs: '10', players: '11', maxOvers: '', tossTeam: 0, decision: 'bat' };

test('clean trims, squashes spaces and caps at 40 characters', () => {
  expect(clean('  Virat   Kohli ')).toBe('Virat Kohli');
  expect(clean('x'.repeat(50))).toHaveLength(40);
  expect(clean(undefined)).toBe('');
});

test('setup validation matches the prototype messages', () => {
  expect(validateSetup(base)).toBe(null);
  expect(validateSetup({ ...base, teamB: ' ' })).toBe('Enter both team names.');
  expect(validateSetup({ ...base, teamB: 'tigers' })).toBe('Team names must be different.');
  expect(validateSetup({ ...base, overs: '0' })).toBe('Overs must be a whole number from 1 to 50.');
  expect(validateSetup({ ...base, overs: '2.5' })).toBe('Overs must be a whole number from 1 to 50.');
  expect(validateSetup({ ...base, players: '1' })).toBe('Players per side must be 2 to 15.');
  expect(validateSetup({ ...base, maxOvers: '0' })).toBe('Max overs per bowler must be a whole number.');
  expect(validateSetup({ ...base, maxOvers: '2' })).toBe(null);
});

test('toss decides who bats first', () => {
  expect(createMatch({ ...base, tossTeam: 0, decision: 'bat' }).config.batFirst).toBe(0);
  expect(createMatch({ ...base, tossTeam: 0, decision: 'bowl' }).config.batFirst).toBe(1);
  expect(createMatch({ ...base, tossTeam: 1, decision: 'bat' }).config.batFirst).toBe(1);
  const m = createMatch({ ...base, maxOvers: '' });
  expect(m.config.maxOvers).toBe(null);
  expect(m.sport).toBe('cricket');
  expect(m.events).toEqual([]);
});

test('share text lists score, batters and bowlers', () => {
  const m = createMatch({ ...base, overs: '1', players: '3' });
  add(m, { type: 'open', striker: 'A', non: 'B', bowler: 'X' });
  add(m, { type: 'ball', runs: 4 });
  add(m, { type: 'ball', runs: 0, wkt: { kind: 'bowled' } });
  expect(shareText(m)).toBe([
    'Tigers v Lions (1 overs)', '',
    'Tigers: 4/1 (0.2 ov)', '  A 4 (2) b X', '  B 0* (0)', '  Extras 0', '  X 0.2-0-4-1', '',
    'Scored with ScoreKar',
  ].join('\n'));
});

test('kabaddi setup: checks, who raids first, summary and share text', () => {
  const k = { teamA: 'Tigers', teamB: 'Lions', players: '7', halfMinutes: '20', tossTeam: 1, decision: 'raid' as const, doOrDie: true };
  expect(validateKabaddiSetup(k)).toBe(null);
  expect(validateKabaddiSetup({ ...k, players: '8' })).toBe('Players on court must be 3 to 7.');
  expect(validateKabaddiSetup({ ...k, halfMinutes: '0' })).toBe('Minutes per half must be a whole number from 1 to 30.');
  expect(createKabaddiMatch(k).config.firstRaid).toBe(1);                          // toss winner raids
  expect(createKabaddiMatch({ ...k, decision: 'court' }).config.firstRaid).toBe(0); // other team raids
  const m = createKabaddiMatch({ ...k, tossTeam: 0 });
  expect(m.sport).toBe('kabaddi');
  kabaddiAdd(m, { type: 'raid', touch: 2, bonus: true, tackled: false });
  expect(matchSummary(m).line).toBe('Tigers 3 – 0 Lions');
  expect(matchShareText(m)).toContain('Tigers 3 – 0 Lions');
  expect(matchShareText(m).endsWith('Scored with ScoreKar')).toBe(true);
});
