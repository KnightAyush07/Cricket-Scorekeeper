// New match screen: route "/new".
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Page } from '@/components/Page';
import { Button, Chips, ErrorText, Field, Txt } from '@/components/ui';
import { createMatch, validateSetup, type SetupInput } from '@/lib/match';
import { useMatches } from '@/store/MatchStore';

export default function NewMatch() {
  const { addMatch } = useMatches();
  const [f, setF] = useState<SetupInput>({
    teamA: '', teamB: '', overs: '10', players: '11', maxOvers: '', tossTeam: 0, decision: 'bat',
  });
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof SetupInput>(k: K) => (v: SetupInput[K]) => { setF(p => ({ ...p, [k]: v })); setErr(null); };

  const start = () => {
    const e = validateSetup(f);
    if (e) { setErr(e); return; }
    const m = createMatch(f);
    addMatch(m);
    // replace = the back button from the match goes Home, not back to this form.
    router.replace({ pathname: '/match/[id]', params: { id: m.id } });
  };

  const nameA = f.teamA.trim() || 'Team 1', nameB = f.teamB.trim() || 'Team 2';
  return (
    <Page>
      <View style={s.top}>
        <Txt variant="h1">New match</Txt>
        <Button kind="ghost" label="Cancel" onPress={() => router.back()} />
      </View>
      <View style={s.row2}>
        <View style={s.col}><Field label="Team 1" value={f.teamA} onChangeText={set('teamA')} placeholder="e.g. Sector 9 XI" maxLength={30} /></View>
        <View style={s.col}><Field label="Team 2" value={f.teamB} onChangeText={set('teamB')} placeholder="e.g. Rangers" maxLength={30} /></View>
      </View>
      <View style={s.row2}>
        <View style={s.col}><Field label="Overs per innings" value={f.overs} onChangeText={set('overs')} keyboardType="number-pad" maxLength={2} /></View>
        <View style={s.col}><Field label="Players per side" value={f.players} onChangeText={set('players')} keyboardType="number-pad" maxLength={2} /></View>
      </View>
      <Field label="Max overs per bowler (optional)" value={f.maxOvers} onChangeText={set('maxOvers')} keyboardType="number-pad" maxLength={2} placeholder="No limit" />
      <Txt variant="label">Toss won by</Txt>
      <Chips options={[{ value: 0, label: nameA }, { value: 1, label: nameB }]} value={f.tossTeam} onChange={set('tossTeam')} />
      <Txt variant="label">Chose to</Txt>
      <Chips options={[{ value: 'bat' as const, label: 'Bat' }, { value: 'bowl' as const, label: 'Bowl' }]} value={f.decision} onChange={set('decision')} />
      <ErrorText>{err}</ErrorText>
      <Button kind="pri" label="Start match" onPress={start} style={{ marginTop: 8, minHeight: 52 }} />
    </Page>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 18, paddingBottom: 6 },
  row2: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
});
