// Colours and fonts, taken from reference/prototype.html.
// Like CSS variables: `light` and `dark` swap automatically with the phone's theme.
import { useColorScheme } from 'react-native';

const light = {
  bg: '#ffffff', ink: '#0d1f19', mute: '#5b6b65', line: '#dde5e1', card: '#f3f6f4', key: '#ffffff',
};
const dark = {
  bg: '#061d16', ink: '#e9f1ec', mute: '#9db3aa', line: '#173a2f', card: '#0b2a21', key: '#0e3126',
};
// Same in both themes: the scoreboard look.
const fixed = { board: '#0b3b2c', chalk: '#f3f7ef', chalk2: '#a9c7b8', red: '#d7263d', redSoft: '#ffd9de' };

export type Colors = typeof light & typeof fixed & { isDark: boolean };

/** Use inside a component: `const c = useColors();` then `c.bg`, `c.red`... */
export function useColors(): Colors {
  return useColorScheme() === 'dark' ? { ...dark, ...fixed, isDark: true } : { ...light, ...fixed, isDark: false };
}

// On phones a custom font needs one name per weight (fontWeight alone does not work).
export const fonts = {
  text: 'Inter_400Regular',
  textMedium: 'Inter_500Medium',
  textBold: 'Inter_600SemiBold',
  num: 'BarlowCondensed_500Medium',
  numSemi: 'BarlowCondensed_600SemiBold',
  numBold: 'BarlowCondensed_700Bold',
};
