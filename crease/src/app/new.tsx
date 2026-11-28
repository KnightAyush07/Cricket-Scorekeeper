// New match screen: route "/new".
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Page } from '@/components/Page';
import { TeamLogo } from '@/components/TeamLogo';
import { Button, Chips, ErrorText, Field, Txt } from '@/components/ui';
import { createKabaddiMatch, createMatch, validateKabaddiSetup, validateSetup, type SetupInput } from '@/lib/match';
import { pickTeamLogo } from '@/lib/pickLogo';
import { SPORTS, type SportId } from '@/sports';
import { useMatches } from '@/store/MatchStore';

export default function NewMatch() {
  const { addMatch, logo, teamLogo, saveLogo } = useMatches();
  // Logo id per team. undefined = not chosen here, so use the logo this team name had last time.
  const [chosen, setChosen] = useState<[string | null | undefined, string | null | undefined]>([undefined, undefined]);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState<SetupInput>({
    teamA: '', teamB: '', overs: '10', players: '11', maxOvers: '', tossTeam: 0, decision: 'bat',
  });
  const [sport, setSport] = useState<SportId>('cricket');
  // Kabaddi-only settings (team names, logos and toss winner are shared with cricket).
  const [k, setK] = useState({ players: '7', halfMinutes: '20', decision: 'raid' as 'raid' | 'court', doOrDie: true });
  const setKf = <K extends keyof typeof k>(key: K) => (v: (typeof k)[K]) => { setK(p => ({ ...p, [key]: v })); setErr(null); };
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof SetupInput>(k: K) => (v: SetupInput[K]) => { setF(p => ({ ...p, [k]: v })); setErr(null); };

  const logoId = (i: 0 | 1) => (chosen[i] !== undefined ? chosen[i] : teamLogo(i ? f.teamB : f.teamA)) ?? null;
  const setLogo = (i: 0 | 1, id: string | null) => setChosen(p => (i ? [p[0], id] : [id, p[1]]));
  const pick = async (i: 0 | 1) => {
    if (busy) return;
    setBusy(true);
    const r = await pickTeamLogo();
    if (r && !r.ok) setErr(r.error);
    if (r && r.ok) {
      const id = await saveLogo(r.uri);
      if (id) setLogo(i, id); else setErr('Could not save the logo on this phone.');
    }
    setBusy(false);
  };

  const start = () => {
    const logos: [string | null, string | null] = [logoId(0), logoId(1)];
    let m;
    if (sport === 'kabaddi') {
      const ks = { teamA: f.teamA, teamB: f.teamB, tossTeam: f.tossTeam, ...k };
      const e = validateKabaddiSetup(ks);
      if (e) { setErr(e); return; }
      m = createKabaddiMatch(ks, Date.now(), logos);
    } else {
      const e = validateSetup(f);
      if (e) { setErr(e); return; }
      m = createMatch(f, Date.now(), logos);
    }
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
      <Txt variant="label">Sport</Txt>
      <View style={s.sports}>
        {SPORTS.map(sp => (
          <Button key={sp.id} label={`${sp.icon} ${sp.name}${sp.ready ? '' : ' · soon'}`} onPress={() => { setSport(sp.id); setErr(null); }}
            selected={sp.id === sport} disabled={!sp.ready} style={s.sport} textStyle={{ fontSize: 14 }}
            accessibilityLabel={sp.ready ? sp.name : `${sp.name}, coming soon`} />
        ))}
      </View>
      <View style={s.row2}>
        {([0, 1] as const).map(i => {
          const id = logoId(i), name = i ? nameB : nameA;
          return (
            <View style={s.col} key={i}>
              <Field label={`Team ${i + 1}`} value={i ? f.teamB : f.teamA} onChangeText={set(i ? 'teamB' : 'teamA')}
                placeholder={i ? 'e.g. Rangers' : 'e.g. Sector 9 XI'} maxLength={30} />
              <View style={s.logoRow}>
                <Pressable onPress={() => pick(i)} accessibilityRole="button" accessibilityLabel={`Choose ${name} logo`}>
                  <TeamLogo name={name} uri={logo(id)} size={44} />
                </Pressable>
                {id
                  ? <Button kind="ghost" label="Remove" onPress={() => setLogo(i, null)} style={s.logoBtn} textStyle={{ fontSize: 14 }} accessibilityLabel={`Remove ${name} logo`} />
                  : <Button kind="ghost" label="Add logo" onPress={() => pick(i)} disabled={busy} style={s.logoBtn} textStyle={{ fontSize: 14 }} accessibilityLabel={`Add ${name} logo`} />}
              </View>
            </View>
          );
        })}
      </View>
      {sport === 'cricket' ? (
        <>
          <View style={s.row2}>
            <View style={s.col}><Field label="Overs per innings" value={f.overs} onChangeText={set('overs')} keyboardType="number-pad" maxLength={2} /></View>
            <View style={s.col}><Field label="Players per side" value={f.players} onChangeText={set('players')} keyboardType="number-pad" maxLength={2} /></View>
          </View>
          <Field label="Max overs per bowler (optional)" value={f.maxOvers} onChangeText={set('maxOvers')} keyboardType="number-pad" maxLength={2} placeholder="No limit" />
        </>
      ) : (
        <>
          <View style={s.row2}>
            <View style={s.col}><Field label="Players on court" value={k.players} onChangeText={setKf('players')} keyboardType="number-pad" maxLength={1} /></View>
            <View style={s.col}><Field label="Minutes per half" value={k.halfMinutes} onChangeText={setKf('halfMinutes')} keyboardType="number-pad" maxLength={2} /></View>
          </View>
          <Txt variant="label">Do-or-die raid (3rd raid after 2 empty raids must score)</Txt>
          <Chips options={[{ value: 1, label: 'On' }, { value: 0, label: 'Off' }]} value={k.doOrDie ? 1 : 0} onChange={v => setKf('doOrDie')(v === 1)} />
        </>
      )}
      <Txt variant="label">Toss won by</Txt>
      <Chips options={[{ value: 0, label: nameA }, { value: 1, label: nameB }]} value={f.tossTeam} onChange={set('tossTeam')} />
      <Txt variant="label">Chose to</Txt>
      {sport === 'cricket'
        ? <Chips options={[{ value: 'bat' as const, label: 'Bat' }, { value: 'bowl' as const, label: 'Bowl' }]} value={f.decision} onChange={set('decision')} />
        : <Chips options={[{ value: 'raid' as const, label: 'Raid first' }, { value: 'court' as const, label: 'Choose court' }]} value={k.decision} onChange={setKf('decision')} />}
      <ErrorText>{err}</ErrorText>
      <Button kind="pri" label="Start match" onPress={start} style={{ marginTop: 8, minHeight: 52 }} />
    </Page>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 18, paddingBottom: 6 },
  row2: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
  sports: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sport: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  logoBtn: { flex: 1, paddingHorizontal: 8 },
});
