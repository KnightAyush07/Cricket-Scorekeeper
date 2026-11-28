// The pop-up sheets on the match screen. Each one only collects input;
// the match screen sends the result to the engine, which says yes or returns an error.
import { useState } from 'react';
import { View } from 'react-native';

import { Actions, Button, Chips, ErrorText, Field, Txt } from '@/components/ui';
import { KINDS, ON_NOBALL, ON_WIDE } from '@/engine/engine';
import type { DismissalKind, Extra, Innings, MatchEvent } from '@/engine/types';
import { clean } from '@/lib/match';

/** Every sheet's submit returns the engine's error text, or null if it worked. */
type Submit = (e: MatchEvent) => string | null;

/* ---------- Openers (start of each innings) ---------- */
export function OpenersSheet({ batTeam, bowlTeam, batNames, bowlNames, onSubmit, onClose }: {
  batTeam: string; bowlTeam: string; batNames: string[]; bowlNames: string[]; onSubmit: Submit; onClose: () => void;
}) {
  const [striker, setStriker] = useState('');
  const [non, setNon] = useState('');
  const [bowler, setBowler] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const go = () => setErr(onSubmit({ type: 'open', striker: clean(striker), non: clean(non), bowler: clean(bowler) }));
  return (
    <View>
      <Txt variant="h2" style={{ marginTop: 0 }}>{batTeam} openers</Txt>
      <Field label="On strike" value={striker} onChangeText={setStriker} suggestions={batNames} autoFocus />
      <Field label="Non-striker" value={non} onChangeText={setNon} suggestions={batNames} />
      <Field label={`Opening bowler (${bowlTeam})`} value={bowler} onChangeText={setBowler} suggestions={bowlNames} onSubmitEditing={go} />
      <ErrorText>{err}</ErrorText>
      <Actions>
        <Button label="Cancel" onPress={onClose} />
        <Button kind="pri" label="Start innings" onPress={go} />
      </Actions>
    </View>
  );
}

/* ---------- New batter / next bowler (one name) ---------- */
export function NameSheet({ title, subtitle, label, names, primary, make, onSubmit, onUndo, undoLabel }: {
  title: string; subtitle: string; label: string; names: string[]; primary: string;
  make: (name: string) => MatchEvent; onSubmit: Submit; onUndo: () => void; undoLabel: string;
}) {
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const go = () => setErr(onSubmit(make(clean(name))));
  return (
    <View>
      <Txt variant="h2" style={{ marginTop: 0 }}>{title}</Txt>
      <Txt variant="mute">{subtitle}</Txt>
      <Field label={label} value={name} onChangeText={setName} suggestions={names} autoFocus onSubmitEditing={go} />
      <ErrorText>{err}</ErrorText>
      <Actions>
        <Button label={undoLabel} onPress={onUndo} />
        <Button kind="pri" label={primary} onPress={go} />
      </Actions>
    </View>
  );
}

/* ---------- Wicket ---------- */
const MOD_NAME: Record<Extra, string> = { wd: 'wide', nb: 'no-ball', b: 'bye', lb: 'leg bye' };

export function WicketSheet({ I, mod, onSubmit, onClose }: {
  I: Innings; mod: Extra | null; onSubmit: Submit; onClose: () => void;
}) {
  // Which dismissals are possible depends on the extra selected (Laws of Cricket).
  const allow: DismissalKind[] = mod === 'wd' ? ON_WIDE : mod === 'nb' ? ON_NOBALL
    : mod === 'b' || mod === 'lb' ? ['runout'] : (Object.keys(KINDS) as DismissalKind[]);
  const minRuns = mod === 'b' || mod === 'lb' ? 1 : 0;

  const [kind, setKind] = useState<DismissalKind>(allow.includes('bowled') ? 'bowled' : allow[0]);
  const [who, setWho] = useState<string | null>(I.striker);
  const [runs, setRuns] = useState(minRuns);
  const [fielder, setFielder] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const ro = kind === 'runout';
  const needFielder = kind === 'caught' || kind === 'stumped' || ro;
  const go = () => {
    const wkt: { kind: DismissalKind; fielder: string; who?: string } = { kind, fielder: clean(fielder) };
    if (ro && who) wkt.who = who;
    setErr(onSubmit({ type: 'ball', runs: ro ? runs : 0, extra: mod, wkt }));
  };
  const batters = [I.striker, I.non].filter((n): n is string => !!n);

  return (
    <View>
      <Txt variant="h2" style={{ marginTop: 0 }}>Wicket{mod ? ` on a ${MOD_NAME[mod]}` : ''}</Txt>
      <Txt variant="label">How out</Txt>
      <Chips options={allow.map(k => ({ value: k, label: KINDS[k] }))} value={kind} onChange={setKind} />
      {ro && (
        <>
          <Txt variant="label">Who is out</Txt>
          <Chips options={batters.map(n => ({ value: n, label: n }))} value={who} onChange={setWho} />
          <Txt variant="label">Runs completed before the run out</Txt>
          <Chips options={[0, 1, 2, 3].filter(r => r >= minRuns).map(r => ({ value: r, label: String(r) }))} value={runs} onChange={setRuns} />
        </>
      )}
      {needFielder && (
        <Field label={`${kind === 'stumped' ? 'Wicketkeeper' : 'Fielder'} (optional)`} value={fielder} onChangeText={setFielder} />
      )}
      <ErrorText>{err}</ErrorText>
      <Actions>
        <Button label="Cancel" onPress={onClose} />
        <Button kind="pri" label="Confirm wicket" onPress={go} />
      </Actions>
    </View>
  );
}

/* ---------- More: end innings / delete match ---------- */
export function MoreSheet({ onEndInnings, onDelete, onClose }: { onEndInnings: () => void; onDelete: () => void; onClose: () => void }) {
  const [confirm, setConfirm] = useState(false);
  if (confirm) {
    return (
      <View>
        <Txt variant="h2" style={{ marginTop: 0 }}>Delete this match?</Txt>
        <Txt variant="mute">This removes every ball scored. It can’t be undone.</Txt>
        <Actions>
          <Button label="Keep it" onPress={onClose} />
          <Button kind="danger" label="Delete" onPress={onDelete} />
        </Actions>
      </View>
    );
  }
  return (
    <View>
      <Txt variant="h2" style={{ marginTop: 0 }}>More</Txt>
      <Txt variant="mute">Ending the innings early is for rain, bad light or a forfeit. You can undo it.</Txt>
      <View style={{ gap: 10, marginTop: 14 }}>
        <Button label="End this innings now" onPress={onEndInnings} />
        <Button label="Delete this match" onPress={() => setConfirm(true)} />
        <Button label="Close" onPress={onClose} />
      </View>
    </View>
  );
}
