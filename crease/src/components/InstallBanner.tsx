// "Install ScoreKar" banner — website only. Shows on every visit until the app is installed.
// Chrome only opens its real install popup after a tap, so we show our own banner with an Install button.
import { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND } from '@/brand';
import { AppLogo } from '@/components/TeamLogo';
import { Button } from '@/components/ui';
import { fonts, useColors } from '@/theme';

// The browser's install event (not in TypeScript's built-in types).
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
type W = Window & { __installPrompt?: InstallPromptEvent | null; navigator: Navigator & { standalone?: boolean } };

function isInstalled(w: W): boolean {
  return w.matchMedia?.('(display-mode: standalone)').matches || w.navigator.standalone === true;
}

export function InstallBanner() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [hidden, setHidden] = useState(true);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [ua, setUa] = useState('');

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const w = window as W;
    if (isInstalled(w)) return;            // already opened as an installed app: never show
    setUa(w.navigator.userAgent || '');
    setPrompt(w.__installPrompt ?? null);
    setHidden(false);
    const ready = () => setPrompt(w.__installPrompt ?? null);
    const installed = () => setHidden(true);
    w.addEventListener('installready', ready);
    w.addEventListener('appinstalled', installed);
    return () => { w.removeEventListener('installready', ready); w.removeEventListener('appinstalled', installed); };
  }, []);

  if (hidden) return null;

  const ios = /iphone|ipad|ipod/i.test(ua), android = /android/i.test(ua);
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    (window as W).__installPrompt = null; // Chrome allows each prompt to be used once
    setPrompt(null);
    if (outcome === 'accepted') setHidden(true);
  };

  let text: string;
  if (prompt) text = 'Install the app: opens full screen and works offline at the ground.';
  else if (ios) text = 'Install on iPhone: tap Share ⬆︎ in Safari, then “Add to Home Screen”.';
  else text = 'Install: open your browser menu ⋮ and tap “Install app” or “Add to Home screen”.';

  return (
    <View style={[s.wrap, { paddingBottom: 12 + insets.bottom }]} pointerEvents="box-none">
      <View style={[s.card, { backgroundColor: c.board, borderColor: c.accent }]} accessibilityRole="alert">
        <View style={s.row}>
          <AppLogo size={40} />
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { color: c.chalk }]}>Install {BRAND.name}</Text>
            <Text style={[s.text, { color: c.chalk2 }]}>{text}</Text>
          </View>
        </View>
        <View style={s.row}>
          <Button kind="ghost" label="Not now" onPress={() => setHidden(true)} style={{ flex: 1, borderColor: c.chalk2 }} textStyle={{ color: c.chalk }} />
          {prompt
            ? <Button kind="pri" label="Install" onPress={install} style={{ flex: 2 }} />
            : android && !ios
              ? <Button kind="pri" label="Get Android app" onPress={() => Linking.openURL(BRAND.androidApkUrl)} style={{ flex: 2 }} />
              : null}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: 12 },
  card: { width: '100%', maxWidth: 560, borderRadius: 16, borderWidth: 2, padding: 14, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: fonts.numBold, fontSize: 22 },
  text: { fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
});
