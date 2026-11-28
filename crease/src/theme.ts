// Colours and fonts. ScoreKar palette: deep navy + saffron (chosen 2026-11-28).
// Like CSS variables: `light` and `dark` swap automatically with the phone's theme.
import { useColorScheme } from 'react-native';

const light = {
  bg: '#ffffff', ink: '#0e1a33', mute: '#5b6478', line: '#dfe3ec', card: '#f3f5fa', key: '#ffffff',
  accentText: '#c45c00', // saffron dark enough to read as text on white
};
const dark = {
  bg: '#0a1226', ink: '#e8edf8', mute: '#9fb0d4', line: '#1e2c52', card: '#111d3a', key: '#14224a',
  accentText: '#ffa64d',
};
// Same in both themes: the scoreboard look.
const fixed = {
  board: '#0f2557',     // navy scoreboard
  boardKey: '#1f4fa8',  // brighter navy for 4 / 6 keys and selected chips
  chalk: '#ffffff',     // text on the board
  chalk2: '#b7c4e4',    // quieter text on the board
  accent: '#ff9933',    // saffron: main buttons, highlights
  accentInk: '#1a1200', // text on saffron
  accentSoft: '#ffc27a',// saffron for numbers on the navy board
  red: '#d7263d',       // wickets, errors, "Live"
};

export type Colors = typeof light & typeof fixed & { isDark: boolean };

/** Use inside a component: `const c = useColors();` then `c.bg`, `c.accent`... */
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
