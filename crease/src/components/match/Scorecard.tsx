// Scorecard tab: batting and bowling tables for each innings.
import { StyleSheet, Text, View } from 'react-native';

import { TeamLogo } from '@/components/TeamLogo';
import { Button, Txt } from '@/components/ui';
import { oversText, rate, sr } from '@/engine/engine';
import type { MatchConfig, MatchState } from '@/engine/types';
import { fonts, useColors } from '@/theme';

// Column widths for the numbers; the name column takes the rest.
const W = { n: 34, sr: 52 };

export function Scorecard({ S, config, logos, onShare }: {
  S: MatchState; config: MatchConfig; logos: [string | null, string | null]; onShare: () => void;
}) {
  const c = useColors();
  if (!S.inns.length) {
    return <Txt variant="mute" style={{ marginTop: 16 }}>The scorecard appears once the first innings starts.</Txt>;
  }
  const cell = (t: string | number, w: number, bold = false) => (
    <Text style={[s.cell, { width: w, color: c.ink, fontFamily: bold ? fonts.textBold : fonts.text }]}>{t}</Text>
  );
  const head = (t: string, w: number) => <Text style={[s.cell, s.th, { width: w, color: c.mute }]}>{t}</Text>;
  const line = { borderBottomColor: c.line };

  return (
    <View>
      {S.inns.map((I, i) => {
        const x = I.extras, xt = x.wd + x.nb + x.b + x.lb;
        return (
          <View key={i}>
            <View style={s.head}>
              <TeamLogo name={config.teams[I.bat]} uri={logos[I.bat]} size={30} />
              <Txt variant="h2" style={{ marginTop: 0, marginBottom: 0, flex: 1 }}>{config.teams[I.bat]} · {i ? '2nd' : '1st'} innings</Txt>
            </View>
            <View style={[s.tr, line]}>
              <Text style={[s.name, s.th, { color: c.mute }]}>Batter</Text>
              {head('R', W.n)}{head('B', W.n)}{head('4s', W.n)}{head('6s', W.n)}{head('SR', W.sr)}
            </View>
            {I.order.map(n => {
              const b = I.batters[n];
              const how = b.out ? b.how : (n === I.striker || n === I.non) && !I.done ? 'batting' : 'not out';
              return (
                <View key={n} style={[s.tr, line]}>
                  <View style={s.name}>
                    <Text style={{ color: c.ink, fontFamily: fonts.text, fontSize: 14 }}>{n}</Text>
                    <Text style={{ color: c.mute, fontFamily: fonts.text, fontSize: 13 }}>{how}</Text>
                  </View>
                  {cell(b.r, W.n, true)}{cell(b.b, W.n)}{cell(b.f4, W.n)}{cell(b.f6, W.n)}{cell(sr(b.r, b.b), W.sr)}
                </View>
              );
            })}
            <View style={s.sum}>
              <Text style={{ color: c.ink, fontFamily: fonts.text, fontSize: 14 }}>
                Extras {xt} <Text style={{ color: c.mute }}>(wd {x.wd}, nb {x.nb}, b {x.b}, lb {x.lb})</Text>
              </Text>
              <Text style={{ color: c.ink, fontFamily: fonts.textBold, fontSize: 14 }}>
                Total {I.runs}/{I.wkts} ({oversText(I.balls)} ov)
              </Text>
            </View>
            {I.fow.length > 0 && (
              <Text style={[s.fow, { color: c.mute }]}>
                Fall of wickets: {I.fow.map(f => `${f.score} (${f.name}, ${f.over})`).join(' · ')}
              </Text>
            )}
            <View style={[s.tr, line, { marginTop: 12 }]}>
              <Text style={[s.name, s.th, { color: c.mute }]}>Bowler</Text>
              {head('O', W.n)}{head('M', W.n)}{head('R', W.n)}{head('W', W.n)}{head('Econ', W.sr)}
            </View>
            {I.bowlOrder.map(n => {
              const b = I.bowlers[n];
              return (
                <View key={n} style={[s.tr, line]}>
                  <Text style={[s.name, { color: c.ink, fontFamily: fonts.text, fontSize: 14 }]}>{n}</Text>
                  {cell(oversText(b.balls), W.n)}{cell(b.m, W.n)}{cell(b.r, W.n)}{cell(b.w, W.n, true)}{cell(rate(b.r, b.balls), W.sr)}
                </View>
              );
            })}
          </View>
        );
      })}
      <Button label="Share scorecard as text" onPress={onShare} style={{ marginTop: 20 }} />
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 24, marginBottom: 8 },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { flex: 1, paddingRight: 6 },
  cell: { textAlign: 'right', fontSize: 14 },
  th: { fontFamily: fonts.textBold, fontSize: 13 },
  sum: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, paddingVertical: 10 },
  fow: { fontSize: 13, fontFamily: fonts.text, paddingTop: 4 },
});
