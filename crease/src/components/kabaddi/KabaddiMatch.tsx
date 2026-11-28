// Kabaddi match screen: scoreboard, raid entry, summary. Rules live in src/sports/kabaddi/engine.ts.
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Page } from '@/components/Page';
import { TeamLogo } from '@/components/TeamLogo';
import { Actions, Button, Chips, Sheet, Txt, useToast } from '@/components/ui';
import { matchShareText, type KabaddiStored } from '@/lib/match';
import {
  bonusAllowed, clockMs, clockText, isDoOrDie, replay, superTackleOn, type KabaddiEvent, type KabaddiState,
} from '@/sports/kabaddi/engine';
import { useMatches } from '@/store/MatchStore';
import { fonts, useColors } from '@/theme';

type SheetName = 'lineout' | 'more' | 'delete';

export function KabaddiMatch({ m }: { m: KabaddiStored }) {
  const c = useColors();
  const store = useMatches();
  const toast = useToast();
  const [tab, setTab] = useState<'score' | 'summary'>('score');
  const [touch, setTouch] = useState(0);
  const [bonus, setBonus] = useState(false);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [lineTeam, setLineTeam] = useState(0);
  const [lineN, setLineN] = useState(1);
  const [now, setNow] = useState(Date.now());

  const S = replay(m), cf = m.config, t = cf.teams;
  const logos: [string | null, string | null] = [store.logo(m.logos?.[0]), store.logo(m.logos?.[1])];

  // Tick once a second while the clock runs, so the time on screen moves.
  useEffect(() => {
    if (!S.clock.running) return;
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, [S.clock.running]);

  const send = (e: KabaddiEvent): boolean => {
    const err = store.kabaddiAct(m.id, e);
    if (err) { toast.show(err); return false; }
    return true;
  };
  const raid = (tackled: boolean) => {
    if (send({ type: 'raid', touch, bonus, tackled })) { setTouch(0); setBonus(false); }
  };
  const undo = () => { store.undo(m.id); setTouch(0); setBonus(false); setSheet(null); toast.show('Undone'); };
  const share = () => { Share.share({ message: matchShareText(m) }).catch(() => toast.show('Could not open sharing on this phone.')); };
  const toggleClock = () => {
    const at = Date.now();
    send({ type: 'clock', action: S.clock.running ? 'stop' : 'start', at });
    setNow(at);
  };
  const remove = () => {
    setSheet(null);
    if (router.canGoBack()) router.back(); else router.replace('/');
    store.deleteMatch(m.id);
  };

  const D = 1 - S.raiding, defenders = S.onCourt[D];
  const dod = isDoOrDie(S), canBonus = bonusAllowed(S), superOn = superTackleOn(S);
  const timeUp = S.config.halfMinutes * 60_000 - clockMs(S, now) <= 0;

  // ---- sheets ----
  let sheetBody: ReactNode = null;
  if (sheet === 'lineout') {
    sheetBody = (
      <View>
        <Txt variant="h2" style={{ marginTop: 0 }}>Line out</Txt>
        <Txt variant="mute">A player stepped out of the court. They are out and the other team gets 1 point each.</Txt>
        <Txt variant="label">Which team</Txt>
        <Chips options={[{ value: 0, label: t[0] }, { value: 1, label: t[1] }]} value={lineTeam} onChange={v => { setLineTeam(v); setLineN(1); }} />
        <Txt variant="label">How many players</Txt>
        <Chips options={[1, 2, 3].filter(n => n <= S.onCourt[lineTeam]).map(n => ({ value: n, label: String(n) }))} value={lineN} onChange={setLineN} />
        <Actions>
          <Button label="Cancel" onPress={() => setSheet(null)} />
          <Button kind="pri" label="Confirm" onPress={() => { if (send({ type: 'lineout', team: lineTeam, n: lineN })) setSheet(null); }} />
        </Actions>
      </View>
    );
  } else if (sheet === 'more') {
    sheetBody = (
      <View>
        <Txt variant="h2" style={{ marginTop: 0 }}>More</Txt>
        <View style={{ gap: 10, marginTop: 6 }}>
          {S.half === 1
            ? <Button kind="pri" label="End 1st half" onPress={() => { if (send({ type: 'half' })) setSheet(null); }} />
            : <Button kind="pri" label="End match" onPress={() => { if (send({ type: 'end' })) setSheet(null); }} />}
          <Button label="Delete this match" onPress={() => setSheet('delete')} />
          <Button label="Close" onPress={() => setSheet(null)} />
        </View>
      </View>
    );
  } else if (sheet === 'delete') {
    sheetBody = (
      <View>
        <Txt variant="h2" style={{ marginTop: 0 }}>Delete this match?</Txt>
        <Txt variant="mute">This removes every raid scored. It can’t be undone.</Txt>
        <Actions>
          <Button label="Keep it" onPress={() => setSheet(null)} />
          <Button kind="danger" label="Delete" onPress={remove} />
        </Actions>
      </View>
    );
  }

  const safeLabel = touch === 0 && !bonus
    ? (dod ? 'Empty raid · raider out' : 'Empty raid')
    : `Raider safe · +${touch + (bonus ? 1 : 0)}`;

  return (
    <Page overlay={<>
      <Sheet visible={!!sheetBody} onClose={() => setSheet(null)}><View key={sheet ?? ''}>{sheetBody}</View></Sheet>
      {toast.node}
    </>}>
      <View style={s.top}>
        <Button kind="ghost" label="← Matches" accessibilityLabel="All matches"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Txt variant="mute">🤼 Kabaddi</Txt>
      </View>

      <KBoard S={S} logos={logos} now={now} onClock={toggleClock} />

      <View style={[s.tabs, { borderBottomColor: c.line }]} accessibilityRole="tablist">
        {(['score', 'summary'] as const).map(k => (
          <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}
            style={[s.tab, { borderBottomColor: tab === k ? c.accent : 'transparent' }]}>
            <Text style={{ fontFamily: fonts.textBold, fontSize: 16, color: tab === k ? c.ink : c.mute }}>
              {k === 'score' ? 'Scoring' : 'Summary'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'summary' ? <Summary S={S} onShare={share} /> : S.phase === 'done' ? (
        <Banner title={S.result?.text ?? 'Match over'}>
          <Txt variant="mute">Match complete.</Txt>
          <View style={s.row2}>
            <Button label="Undo" onPress={undo} style={{ flex: 1 }} />
            <Button kind="pri" label="Share score" onPress={share} style={{ flex: 1 }} />
          </View>
        </Banner>
      ) : (
        <>
          {timeUp && (
            <Banner title={S.half === 1 ? 'Half time?' : 'Full time?'}>
              <Txt variant="mute">The {cf.halfMinutes} minutes are up. Finish the last raid, then:</Txt>
              <Button kind="pri" label={S.half === 1 ? 'End 1st half' : 'End match'} style={{ marginTop: 10 }}
                onPress={() => send(S.half === 1 ? { type: 'half' } : { type: 'end' })} />
            </Banner>
          )}
          <View style={[s.raidHead, { backgroundColor: c.card, borderColor: c.line }]}>
            <View style={{ flex: 1 }}>
              <Txt variant="mute">Raid by</Txt>
              <Text style={{ fontFamily: fonts.numBold, fontSize: 28, color: c.ink }} numberOfLines={1}>{t[S.raiding]}</Text>
            </View>
            {dod && <Text style={[s.badge, { backgroundColor: c.red }]}>DO OR DIE</Text>}
          </View>

          <Txt variant="label">Defenders touched (out) · {defenders} on court</Txt>
          <Chips options={Array.from({ length: Math.min(defenders, 7) + 1 }, (_, i) => ({ value: i, label: String(i) }))}
            value={touch} onChange={setTouch} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
            <Button label={bonus ? 'Bonus ✓' : 'Bonus'} selected={bonus} disabled={!canBonus}
              onPress={() => setBonus(b => !b)} style={{ minWidth: 110 }} />
            <Txt variant="mute" style={{ flex: 1 }}>
              {canBonus ? 'Raider crossed the bonus line (+1)' : 'Bonus needs 6+ defenders'}
            </Txt>
          </View>

          <View style={[s.row2, { marginTop: 16 }]}>
            <Button kind="board" label={safeLabel} onPress={() => raid(false)} style={s.big} textStyle={s.bigText} />
            <Button kind="danger" label={superOn ? 'Caught · SUPER +2' : 'Raider caught'} onPress={() => raid(true)}
              style={s.big} textStyle={s.bigText} />
          </View>

          <View style={[s.row3, { marginTop: 10 }]}>
            <Button label="Undo" onPress={undo} disabled={!m.events.length} style={{ flex: 1 }} textStyle={{ fontSize: 14 }} />
            <Button label="Line out" onPress={() => { setLineTeam(S.raiding); setLineN(1); setSheet('lineout'); }} style={{ flex: 1 }} textStyle={{ fontSize: 14 }} />
            <Button label="More" onPress={() => setSheet('more')} style={{ flex: 1 }} textStyle={{ fontSize: 14 }} />
          </View>

          {S.log.length > 0 && (
            <View style={{ marginTop: 18 }}>
              <Txt variant="label" style={{ marginTop: 0 }}>Recent</Txt>
              {S.log.slice(-6).reverse().map((l, i) => (
                <Text key={i} style={{ fontFamily: fonts.text, fontSize: 14, color: i === 0 ? c.ink : c.mute, paddingVertical: 3 }}>{l}</Text>
              ))}
            </View>
          )}
        </>
      )}
    </Page>
  );
}

/** Navy scoreboard: both teams side by side, players on court as dots, clock in the middle. */
function KBoard({ S, logos, now, onClock }: { S: KabaddiState; logos: [string | null, string | null]; now: number; onClock: () => void }) {
  const c = useColors();
  const t = S.config.teams;
  const side = (i: number) => (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' }}>
        <TeamLogo name={t[i]} uri={logos[i]} size={22} ring={c.chalk2} />
        <Text style={{ color: c.chalk2, fontFamily: fonts.text, fontSize: 14, flexShrink: 1 }} numberOfLines={1}>{t[i]}</Text>
      </View>
      <Text style={{ color: c.chalk, fontFamily: fonts.numBold, fontSize: 64, lineHeight: 70 }} accessibilityLabel={`${t[i]} ${S.stats[i].points} points`}>
        {S.stats[i].points}
      </Text>
      <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel={`${S.onCourt[i]} players on court`}>
        {Array.from({ length: S.config.players }, (_, k) => (
          <View key={k} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: k < S.onCourt[i] ? c.accent : 'transparent', borderWidth: 1, borderColor: c.chalk2 }} />
        ))}
      </View>
      <Text style={{ color: c.chalk2, fontFamily: fonts.text, fontSize: 12, marginTop: 4 }}>
        {S.onCourt[i]} on court{S.stats[i].timesAllOut ? ` · all out ×${S.stats[i].timesAllOut}` : ''}
      </Text>
    </View>
  );
  return (
    <View style={[s.board, { backgroundColor: c.board, borderBottomColor: c.accent }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        {side(0)}
        <View style={{ alignItems: 'center', paddingTop: 22, minWidth: 84 }}>
          <Text style={{ color: c.chalk2, fontFamily: fonts.text, fontSize: 12 }}>{S.phase === 'done' ? 'Full time' : `${S.half === 1 ? '1st' : '2nd'} half`}</Text>
          {S.phase !== 'done' && (
            <Text style={{ color: c.accentSoft, fontFamily: fonts.numBold, fontSize: 30 }} accessibilityLabel={`Time left ${clockText(S, now)}`}>
              {clockText(S, now)}
            </Text>
          )}
          {S.phase !== 'done' && (
            <Pressable onPress={onClock} accessibilityRole="button"
              style={[s.clockBtn, { borderColor: c.chalk2 }]}>
              <Text style={{ color: c.chalk, fontFamily: fonts.textBold, fontSize: 13 }}>{S.clock.running ? 'Pause' : 'Start'}</Text>
            </Pressable>
          )}
        </View>
        {side(1)}
      </View>
    </View>
  );
}

function Summary({ S, onShare }: { S: KabaddiState; onShare: () => void }) {
  const c = useColors();
  const t = S.config.teams;
  const rows: [string, (i: number) => number][] = [
    ['Total points', i => S.stats[i].points],
    ['Raid points', i => S.stats[i].raidPoints],
    ['  of which bonus', i => S.stats[i].bonus],
    ['Tackle points', i => S.stats[i].tacklePoints],
    ['Super tackles', i => S.stats[i].superTackles],
    ['All out points', i => S.stats[i].allOutPoints],
    ['Extra (line outs)', i => S.stats[i].lineoutPoints],
    ['Raids', i => S.stats[i].raids],
    ['Successful raids', i => S.stats[i].successfulRaids],
    ['Empty raids', i => S.stats[i].emptyRaids],
    ['Times all out', i => S.stats[i].timesAllOut],
  ];
  const cell = { width: 64, textAlign: 'right' as const, fontSize: 14, color: c.ink };
  return (
    <View style={{ marginTop: 12 }}>
      <View style={[s.tr, { borderBottomColor: c.line }]}>
        <Text style={{ flex: 1 }} />
        {[0, 1].map(i => <Text key={i} numberOfLines={1} style={[cell, { fontFamily: fonts.textBold, color: c.mute, fontSize: 13 }]}>{t[i]}</Text>)}
      </View>
      {rows.map(([label, f], k) => (
        <View key={label} style={[s.tr, { borderBottomColor: c.line }]}>
          <Text style={{ flex: 1, fontFamily: k === 0 ? fonts.textBold : fonts.text, fontSize: 14, color: c.ink }}>{label}</Text>
          {[0, 1].map(i => <Text key={i} style={[cell, { fontFamily: k === 0 ? fonts.textBold : fonts.text }]}>{f(i)}</Text>)}
        </View>
      ))}
      <Button label="Share score as text" onPress={onShare} style={{ marginTop: 20 }} />
    </View>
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
  board: { marginHorizontal: -16, paddingTop: 16, paddingBottom: 14, paddingHorizontal: 12, borderBottomWidth: 4 },
  clockBtn: { marginTop: 4, minHeight: 36, minWidth: 72, borderWidth: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  tabs: { flexDirection: 'row', gap: 6, marginTop: 16, borderBottomWidth: 1 },
  tab: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderBottomWidth: 3 },
  raidHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, padding: 14, borderRadius: 14, borderWidth: 1 },
  badge: { color: '#fff', fontFamily: fonts.textBold, fontSize: 13, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, overflow: 'hidden' },
  row2: { flexDirection: 'row', gap: 10, marginTop: 12 },
  row3: { flexDirection: 'row', gap: 8 },
  big: { flex: 1, minHeight: 72, borderRadius: 14, paddingHorizontal: 8 },
  bigText: { fontFamily: fonts.numSemi, fontSize: 20, textAlign: 'center' },
  banner: { marginTop: 14, padding: 16, borderRadius: 14, borderWidth: 1 },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
});
