// The green scoreboard, the batters/bowler box and the "This over" chips.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { oversText, rate } from '@/engine/engine';
import type { Innings, MatchConfig, MatchState } from '@/engine/types';
import { TeamLogo } from '@/components/TeamLogo';
import { fonts, useColors } from '@/theme';

export function Board({ S, config, logos }: { S: MatchState; config: MatchConfig; logos: [string | null, string | null] }) {
  const c = useColors();
  const I: Innings | undefined = S.inns[S.cur];
  const chalk = { color: c.chalk }, chalk2 = { color: c.chalk2 };

  const batIdx = I ? I.bat : config.batFirst;
  let team = `${config.teams[config.batFirst]} to bat`, total = '0/0', overs = '0.0', need: ReactNode = null;
  if (I) {
    team = config.teams[I.bat] + (S.cur ? ' · 2nd innings' : '');
    total = `${I.runs}/${I.wkts}`;
    overs = oversText(I.balls);
    need = <Text style={[s.need, chalk]}>Run rate {rate(I.runs, I.balls)}</Text>;
    if (S.cur === 1 && S.target !== null) {
      const left = config.overs * 6 - I.balls, req = S.target - I.runs;
      need = S.phase === 'done' && S.result
        ? <Text style={[s.need, { color: c.accentSoft, fontFamily: fonts.textBold }]}>{S.result.text}</Text>
        : (
          <Text style={[s.need, chalk]}>
            Need <Text style={{ color: c.accentSoft, fontFamily: fonts.textBold }}>{req}</Text> from{' '}
            <Text style={{ color: c.accentSoft, fontFamily: fonts.textBold }}>{left}</Text> ball{left === 1 ? '' : 's'}
            {' · '}Req. rate {left ? (req * 6 / left).toFixed(2) : '–'} · Target {S.target}
          </Text>
        );
    }
  }
  return (
    <View style={[s.board, { backgroundColor: c.board, borderBottomColor: c.accent }]}>
      <View style={s.teamRow}>
        <TeamLogo name={config.teams[batIdx]} uri={logos[batIdx]} size={24} ring={c.chalk2} />
        <Text style={[s.team, chalk2, { flex: 1 }]} numberOfLines={1}>{team}</Text>
        <Text style={[s.team, chalk2]}>{config.overs} overs</Text>
      </View>
      <View style={s.totalRow}>
        <Text style={[s.total, chalk]} accessibilityLabel={`Score ${total}`}>{total}</Text>
        <Text style={[s.overs, chalk2]}>({overs})</Text>
      </View>
      {need}
    </View>
  );
}

export function PlayersBox({ I }: { I: Innings }) {
  const c = useColors();
  const row = (n: string | null, onStrike: boolean) => {
    const b = n ? I.batters[n] : null;
    if (!b) return null;
    const extra = (b.f4 ? ` · ${b.f4} four${b.f4 > 1 ? 's' : ''}` : '') + (b.f6 ? ` · ${b.f6} six${b.f6 > 1 ? 'es' : ''}` : '');
    return (
      <View style={[s.p, { borderTopColor: c.line }]} key={b.name}>
        <Text style={[s.nm, { color: c.ink }]} numberOfLines={1}>
          {b.name}{onStrike && <Text style={{ color: c.accentText }}> *</Text>}
        </Text>
        <Text style={[s.st, { color: c.ink }]}>
          {b.r} <Text style={[s.small, { color: c.mute }]}>({b.b}){extra}</Text>
        </Text>
      </View>
    );
  };
  const bn = I.bowler || I.lastBowler, bw = bn ? I.bowlers[bn] : null;
  return (
    <View style={[s.players, { borderColor: c.line }]}>
      {row(I.striker, true)}
      {row(I.non, false)}
      {bw && (
        <View style={[s.p, { backgroundColor: c.card, borderTopColor: c.line }]}>
          <Text style={[s.nm, { color: c.ink }]} numberOfLines={1}>
            {bn} <Text style={[s.small, { color: c.mute }]}>bowling</Text>
          </Text>
          <Text style={[s.st, { color: c.ink }]}>
            {oversText(bw.balls)}-{bw.m}-{bw.r}-{bw.w} <Text style={[s.small, { color: c.mute }]}>econ {rate(bw.r, bw.balls)}</Text>
          </Text>
        </View>
      )}
    </View>
  );
}

/** One round chip per ball: 4/6 in green, wickets in red. */
export function OverChips({ balls }: { balls: string[] }) {
  const c = useColors();
  return (
    <>
      {balls.map((x, i) => {
        const w = x.includes('W'), big = x === '4' || x === '6';
        const bg = w ? c.red : big ? c.boardKey : c.card, fg = w ? '#fff' : big ? c.chalk : c.ink;
        return (
          <Text key={i} style={[s.ch, { backgroundColor: bg, color: fg, borderColor: w ? c.red : big ? c.boardKey : c.line }]}>{x}</Text>
        );
      })}
    </>
  );
}

const s = StyleSheet.create({
  board: { marginHorizontal: -16, paddingTop: 18, paddingBottom: 16, paddingHorizontal: 20, borderBottomWidth: 4 },
  teamRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  team: { fontSize: 15, fontFamily: fonts.text },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' },
  total: { fontFamily: fonts.numBold, fontSize: 76, lineHeight: 80 },
  overs: { fontFamily: fonts.num, fontSize: 26 },
  need: { marginTop: 6, fontSize: 15, fontFamily: fonts.text },
  players: { marginTop: 14, borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  p: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: StyleSheet.hairlineWidth },
  nm: { flex: 1, fontFamily: fonts.textBold, fontSize: 16 },
  st: { fontFamily: fonts.numSemi, fontSize: 21 },
  small: { fontFamily: fonts.text, fontSize: 13 },
  ch: {
    minWidth: 34, height: 34, lineHeight: 32, paddingHorizontal: 8, borderRadius: 17, borderWidth: 1, overflow: 'hidden',
    textAlign: 'center', fontFamily: fonts.numSemi, fontSize: 15,
  },
});
