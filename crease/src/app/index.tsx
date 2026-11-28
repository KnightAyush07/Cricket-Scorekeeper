// Home screen: route "/" (this file is src/app/index.tsx).
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Page } from '@/components/Page';
import { BRAND } from '@/brand';
import { AppLogo, TeamLogo } from '@/components/TeamLogo';
import { Button, Txt } from '@/components/ui';
import { replay } from '@/engine/engine';
import { sportOf } from '@/sports';
import { useMatches } from '@/store/MatchStore';
import { fonts, useColors } from '@/theme';

export default function Home() {
  const c = useColors();
  const { matches, saveError, logo } = useMatches();
  const list = Object.values(matches).sort((a, b) => b.updated - a.updated);
  const newMatch = () => router.push('/new');

  return (
    <Page>
      <View style={s.top}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <AppLogo size={38} />
          <Txt variant="h1" accessibilityLabel={BRAND.name}>
            {BRAND.nameParts[0]}<Txt variant="h1" style={{ color: c.accentText }}>{BRAND.nameParts[1]}</Txt>
          </Txt>
        </View>
        <Button kind="pri" label="New match" onPress={newMatch} />
      </View>
      <Txt variant="mute">{BRAND.tagline}</Txt>
      {saveError && <Txt style={{ color: c.red, marginTop: 8 }}>{saveError}</Txt>}
      <Txt variant="h2">Matches</Txt>

      {list.length === 0 ? (
        <View style={[s.empty, { borderColor: c.line }]}>
          <View style={{ marginBottom: 12 }}><AppLogo size={72} /></View>
          <Txt variant="bold">No matches yet</Txt>
          <Txt variant="mute" style={{ marginTop: 6, marginBottom: 16, textAlign: 'center' }}>
            Pick a sport, set up the teams, then score every point.
          </Txt>
          <Button kind="pri" label="Score your first match" onPress={newMatch} />
        </View>
      ) : (
        <View style={{ gap: 10, marginTop: 8 }}>
          {list.map(m => {
            const S = replay(m), cf = m.config;
            const score = S.inns.map(I => `${cf.teams[I.bat]} ${I.runs}/${I.wkts}`).join(' · ') || 'Not started';
            const done = S.phase === 'done';
            return (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/match/[id]', params: { id: m.id } })}
                style={({ pressed }) => [s.row, { borderColor: c.line, backgroundColor: c.bg }, pressed && { opacity: 0.7 }]}
              >
                <View style={s.badges}>
                  <TeamLogo name={cf.teams[0]} uri={logo(m.logos?.[0])} size={34} ring={c.bg} />
                  <View style={{ marginLeft: -10 }}>
                    <TeamLogo name={cf.teams[1]} uri={logo(m.logos?.[1])} size={34} ring={c.bg} />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="bold" numberOfLines={1}>{cf.teams[0]} v {cf.teams[1]}</Txt>
                  <Txt variant="mute">
                    {sportOf(m).icon} {S.result ? S.result.text : score} · {cf.overs} overs · {new Date(m.created).toLocaleDateString()}
                  </Txt>
                </View>
                <Text style={[s.tag, done
                  ? { backgroundColor: c.card, borderColor: c.line, color: c.ink }
                  : { backgroundColor: c.red, borderColor: c.red, color: '#fff' }]}>
                  {done ? 'Result' : 'Live'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </Page>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 18, paddingBottom: 14 },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20, borderWidth: 1, borderStyle: 'dashed', borderRadius: 16, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderWidth: 1, borderRadius: 14, minHeight: 64 },
  badges: { flexDirection: 'row' },
  tag: { fontFamily: fonts.textBold, fontSize: 13, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 9, borderWidth: 1, overflow: 'hidden' },
});
