// Match screen: route "/match/<id>". [id] in the file name = a URL parameter, like /match/:id in React Router.
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Board, OverChips, PlayersBox } from '@/components/match/Board';
import { Scorecard } from '@/components/match/Scorecard';
import { MoreSheet, NameSheet, OpenersSheet, WicketSheet } from '@/components/match/sheets';
import { KabaddiMatch } from '@/components/kabaddi/KabaddiMatch';
import { Page } from '@/components/Page';
import { Button, Sheet, Txt, useToast } from '@/components/ui';
import { replay } from '@/engine/engine';
import type { Extra, Innings, MatchEvent } from '@/engine/types';
import { isKabaddi, shareText } from '@/lib/match';
import { useMatches } from '@/store/MatchStore';
import { fonts, useColors } from '@/theme';

type SheetName = 'openers' | 'wicket' | 'more';

const HINTS: Record<Extra, string> = {
  wd: 'Wide: tap the runs taken on top of the 1 wide (0 if none).',
  nb: 'No-ball: tap the runs off the bat (1 no-ball run is added).',
  b: 'Byes: tap how many runs were run.',
  lb: 'Leg byes: tap how many runs were run.',
};

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const store = useMatches();
  const toast = useToast();
  const [tab, setTab] = useState<'score' | 'card'>('score');
  const [mod, setMod] = useState<Extra | null>(null); // Wide / No ball / Bye / Leg bye toggle
  const [sheet, setSheet] = useState<SheetName | null>(null);

  const m = id ? store.matches[id] : undefined;
  if (!m) {
    return (
      <Page>
        <Txt variant="h2">Match not found</Txt>
        <Txt variant="mute">It may have been deleted.</Txt>
        <Button label="← Matches" onPress={() => router.replace('/')} style={{ marginTop: 16 }} />
      </Page>
    );
  }
  // Each sport has its own match screen; this file is the cricket one.
  if (isKabaddi(m)) return <KabaddiMatch m={m} />;

  const S = replay(m), cf = m.config;
  const logos: [string | null, string | null] = [store.logo(m.logos?.[0]), store.logo(m.logos?.[1])];
  const I: Innings | undefined = S.inns[S.cur];
  // After a wicket or at the end of an over the engine needs a name before anything else,
  // so those sheets open by themselves (same as the prototype).
  const live = S.phase === 'live' && !!I;
  const forced = live && I.needBatter ? 'batter' : live && I.needBowler ? 'bowler' : null;
  const active = forced ?? sheet;

  // ---- actions ----
  const send = (e: MatchEvent): string | null => {
    const err = store.act(m.id, e);
    if (!err) { setSheet(null); if (e.type === 'ball') setMod(null); }
    return err;
  };
  const sendOrToast = (e: MatchEvent) => { const err = send(e); if (err) toast.show(err); };
  const undo = () => { store.undo(m.id); setMod(null); setSheet(null); toast.show('Undone'); };
  const share = () => {
    Share.share({ message: shareText(m) }).catch(() => toast.show('Could not open sharing on this phone.'));
  };
  const remove = () => {
    setSheet(null);
    if (router.canGoBack()) router.back(); else router.replace('/');
    store.deleteMatch(m.id);
  };
  const names = (team: string, exclude: (string | null)[]) => (store.teams[team] || []).filter(n => !exclude.includes(n));

  // ---- which sheet content ----
  let sheetBody = null;
  if (active === 'openers') {
    const bat = S.phase === 'break' ? 1 - cf.batFirst : cf.batFirst;
    sheetBody = (
      <OpenersSheet batTeam={cf.teams[bat]} bowlTeam={cf.teams[1 - bat]}
        batNames={names(cf.teams[bat], [])} bowlNames={names(cf.teams[1 - bat], [])}
        onSubmit={e => { const err = send(e); if (!err) setTab('score'); return err; }} onClose={() => setSheet(null)} />
    );
  } else if (active === 'batter' && I) {
    const busy = I.order.filter(n => I.batters[n].out || n === I.striker || n === I.non);
    sheetBody = (
      <NameSheet title="New batter" subtitle={`${I.wkts} down. Who comes in for ${cf.teams[I.bat]}?`}
        label="Batter name" names={names(cf.teams[I.bat], busy)} primary="Send in"
        make={name => ({ type: 'batter', name })} onSubmit={send} onUndo={undo} undoLabel="Undo wicket" />
    );
  } else if (active === 'bowler' && I) {
    const cap = cf.maxOvers;
    const used = cap ? I.bowlOrder.filter(n => I.bowlers[n].balls >= cap * 6) : [];
    sheetBody = (
      <NameSheet title={`Over ${Math.floor(I.balls / 6) + 1}: who bowls?`}
        subtitle={`End of over. ${I.lastBowler} can't bowl two in a row.`}
        label="Bowler name" names={names(cf.teams[I.bowl], [I.lastBowler, ...used])} primary="Start over"
        make={name => ({ type: 'bowler', name })} onSubmit={send} onUndo={undo} undoLabel="Undo" />
    );
  } else if (active === 'wicket' && I) {
    sheetBody = <WicketSheet I={I} mod={mod} onSubmit={send} onClose={() => setSheet(null)} />;
  } else if (active === 'more') {
    sheetBody = <MoreSheet onEndInnings={() => sendOrToast({ type: 'close' })} onDelete={remove} onClose={() => setSheet(null)} />;
  }

  // The Scoring tab content (a plain function, called below).
  const scorePane = () => {
    if (S.phase === 'open') {
      return (
        <Banner title={`${cf.teams[cf.batFirst]} bat first`}>
          <Txt variant="mute">{cf.teams[m.toss.team]} won the toss and chose to {m.toss.dec}.</Txt>
          <Button kind="pri" label="Choose openers and bowler" onPress={() => setSheet('openers')} style={{ marginTop: 12 }} />
        </Banner>
      );
    }
    if (S.phase === 'break') {
      const A = S.inns[0];
      return (
        <>
          <PlayersBox I={I!} />
          <Banner title="Innings break">
            <Txt>{cf.teams[A.bowl]} need <Txt variant="bold">{A.runs + 1}</Txt> to win from {cf.overs * 6} balls.</Txt>
            <View style={s.row2}>
              <Button label="Undo" onPress={undo} style={{ flex: 1 }} />
              <Button kind="pri" label="Start 2nd innings" onPress={() => setSheet('openers')} style={{ flex: 1 }} />
            </View>
          </Banner>
        </>
      );
    }
    if (S.phase === 'done') {
      return (
        <Banner title={S.result?.text ?? 'Match over'}>
          <Txt variant="mute">Match complete.</Txt>
          <View style={s.row2}>
            <Button label="Undo" onPress={undo} style={{ flex: 1 }} />
            <Button kind="pri" label="Share score" onPress={share} style={{ flex: 1 }} />
          </View>
        </Banner>
      );
    }
    // Live scoring
    const inn = I!;
    const cur = inn.overs[inn.overs.length - 1], prev = inn.overs.length > 1 ? inn.overs[inn.overs.length - 2] : [];
    const key = (n: number) => (
      <Button key={n} label={String(n)} kind={n === 4 || n === 6 ? 'board' : 'default'}
        disabled={n === 0 && (mod === 'b' || mod === 'lb')}
        onPress={() => sendOrToast({ type: 'ball', runs: n, extra: mod })}
        style={s.key} textStyle={s.keyText} accessibilityLabel={`${n} run${n === 1 ? '' : 's'}`} />
    );
    const modBtn = (x: Extra, label: string) => (
      <Button key={x} label={label} selected={mod === x} onPress={() => setMod(mod === x ? null : x)}
        style={{ flex: 1, paddingHorizontal: 4 }} textStyle={{ fontSize: 14 }} />
    );
    return (
      <>
        <PlayersBox I={inn} />
        <View style={s.over} accessibilityLabel="This over">
          <Txt variant="mute" style={{ marginRight: 4 }}>{cur.length ? 'This over' : 'Last over'}</Txt>
          <OverChips balls={cur.length ? cur : prev} />
        </View>
        <View style={s.row4}>{modBtn('wd', 'Wide')}{modBtn('nb', 'No ball')}{modBtn('b', 'Bye')}{modBtn('lb', 'Leg bye')}</View>
        <Txt variant="mute" style={s.hint}>{mod ? HINTS[mod] : ' '}</Txt>
        <View style={s.row4}>{[0, 1, 2, 3].map(key)}</View>
        <View style={[s.row4, { marginTop: 8 }]}>
          {[4, 6, 5].map(key)}
          <Button kind="danger" label="Out" onPress={() => setSheet('wicket')} style={s.key} textStyle={[s.keyText, { fontSize: 24 }]} />
        </View>
        <View style={[s.row4, { marginTop: 8 }]}>
          <Button label="Undo" onPress={undo} disabled={!m.events.length} style={{ flex: 1 }} textStyle={{ fontSize: 14 }} />
          <Button label="Swap strike" onPress={() => sendOrToast({ type: 'swap' })} style={{ flex: 1 }} textStyle={{ fontSize: 14 }} />
          <Button label="More" onPress={() => setSheet('more')} style={{ flex: 1 }} textStyle={{ fontSize: 14 }} />
        </View>
      </>
    );
  };

  return (
    <Page overlay={<>
      {/* key: a fresh sheet (empty inputs) each time a different one opens */}
      <Sheet visible={!!sheetBody} onClose={() => { if (!forced) setSheet(null); }}>
        <View key={`${active}-${m.events.length}`}>{sheetBody}</View>
      </Sheet>
      {toast.node}
    </>}>
      <View style={s.top}>
        <Button kind="ghost" label="← Matches" accessibilityLabel="All matches"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Txt variant="mute" numberOfLines={1} style={{ flexShrink: 1 }}>{cf.teams[0]} v {cf.teams[1]}</Txt>
      </View>

      <Board S={S} config={cf} logos={logos} />

      <View style={[s.tabs, { borderBottomColor: c.line }]} accessibilityRole="tablist">
        {(['score', 'card'] as const).map(t => (
          <Pressable key={t} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}
            style={[s.tab, { borderBottomColor: tab === t ? c.accent : 'transparent' }]}>
            <Text style={{ fontFamily: fonts.textBold, fontSize: 16, color: tab === t ? c.ink : c.mute }}>
              {t === 'score' ? 'Scoring' : 'Scorecard'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'card' ? <Scorecard S={S} config={cf} logos={logos} onShare={share} /> : (
        scorePane()
      )}
    </Page>
  );
}

function Banner({ title, children }: { title: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[s.banner, { backgroundColor: c.card, borderColor: c.line }]}>
      <Text style={{ fontFamily: fonts.numBold, fontSize: 28, lineHeight: 32, color: c.ink, marginBottom: 6 }}>{title}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 10, paddingBottom: 10 },
  tabs: { flexDirection: 'row', gap: 6, marginTop: 16, borderBottomWidth: 1 },
  tab: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderBottomWidth: 3 },
  over: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 12, marginBottom: 4, minHeight: 34 },
  row4: { flexDirection: 'row', gap: 8, marginTop: 12 },
  row2: { flexDirection: 'row', gap: 10, marginTop: 12 },
  hint: { fontSize: 13, minHeight: 20, marginTop: 6, marginHorizontal: 2, marginBottom: -6 },
  key: { flex: 1, minHeight: 64, borderRadius: 14, paddingHorizontal: 0 },
  keyText: { fontFamily: fonts.numSemi, fontSize: 30 },
  banner: { marginTop: 14, padding: 16, borderRadius: 14, borderWidth: 1 },
});
