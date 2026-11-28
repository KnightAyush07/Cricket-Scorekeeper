// Round team badge: the team's logo if it has one, otherwise its initials.
// Also the Crease app logo (same image as the app icon).
import { Image, Text, View } from 'react-native';

import { BRAND } from '@/brand';
import { fonts, useColors } from '@/theme';

export function initials(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '?';
  return (w.length === 1 ? w[0].slice(0, 2) : w[0][0] + w[1][0]).toUpperCase();
}

export function TeamLogo({ name, uri, size = 40, ring }: { name: string; uri: string | null; size?: number; ring?: string }) {
  const c = useColors();
  const box = { width: size, height: size, borderRadius: size / 2, borderWidth: ring ? 2 : 0, borderColor: ring };
  if (uri) {
    return <Image source={{ uri }} style={box} accessibilityLabel={`${name} logo`} />;
  }
  return (
    <View style={[box, { backgroundColor: c.board, alignItems: 'center', justifyContent: 'center' }]}
      accessibilityLabel={`${name} logo`}>
      <Text style={{ color: c.chalk, fontFamily: fonts.numBold, fontSize: size * 0.42 }}>{initials(name)}</Text>
    </View>
  );
}

export function AppLogo({ size = 36 }: { size?: number }) {
  return (
    <Image source={require('@/assets/images/icon.png')} accessibilityLabel={`${BRAND.name} logo`}
      style={{ width: size, height: size, borderRadius: size * 0.22 }} />
  );
}
