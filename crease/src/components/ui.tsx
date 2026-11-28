// Small building blocks used by every screen.
// Web → phone: <p>/<span> = <Text>, <div> = <View>, <button> = <Pressable>, <input> = <TextInput>.
import { useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type KeyboardTypeOptions, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';

import { fonts, useColors } from '@/theme';

/* ---------- Text ---------- */
type Variant = 'body' | 'mute' | 'h1' | 'h2' | 'label' | 'bold';
export function Txt({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  const c = useColors();
  const v: Record<Variant, TextStyle> = {
    body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: c.ink },
    bold: { fontFamily: fonts.textBold, fontSize: 16, lineHeight: 24, color: c.ink },
    mute: { fontFamily: fonts.text, fontSize: 14, lineHeight: 21, color: c.mute },
    label: { fontFamily: fonts.text, fontSize: 14, color: c.mute, marginTop: 14, marginBottom: 6 },
    h1: { fontFamily: fonts.numBold, fontSize: 34, lineHeight: 38, color: c.ink },
    h2: { fontFamily: fonts.numSemi, fontSize: 24, lineHeight: 30, color: c.ink, marginTop: 24, marginBottom: 8 },
  };
  return <Text {...rest} style={[v[variant], style]} />;
}

/* ---------- Button ---------- */
type Kind = 'default' | 'pri' | 'ghost' | 'board' | 'danger';
interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: Kind;
  disabled?: boolean;
  selected?: boolean; // for toggle buttons (Wide / No ball ...)
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}
export function Button({ label, onPress, kind = 'default', disabled, selected, style, textStyle, accessibilityLabel }: ButtonProps) {
  const c = useColors();
  const k = selected ? 'board' : kind;
  let bg = { default: c.key, pri: c.accent, ghost: 'transparent', board: c.boardKey, danger: c.red }[k];
  let border = { default: c.line, pri: c.accent, ghost: c.line, board: c.boardKey, danger: c.red }[k];
  let fg = { default: c.ink, pri: c.accentInk, ghost: c.ink, board: c.chalk, danger: '#ffffff' }[k];
  // In dark mode a selected chip is inverted (white) so it clearly stands out from the navy background.
  if (selected && c.isDark) { bg = c.chalk; border = c.chalk; fg = c.board; }
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      style={({ pressed }) => [
        s.btn, { backgroundColor: bg, borderColor: border },
        disabled && { opacity: 0.35 }, pressed && { opacity: 0.7 }, style,
      ]}
    >
      <Text style={[{ color: fg, fontFamily: kind === 'pri' || kind === 'danger' ? fonts.textBold : fonts.textMedium, fontSize: 16 }, textStyle]}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ---------- Choice chips (like radio buttons) ---------- */
export function Chips<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <View style={s.chips}>
      {options.map(o => (
        <Button key={String(o.value)} label={o.label} onPress={() => onChange(o.value)}
          selected={o.value === value} style={s.chip} textStyle={{ fontSize: 14 }} />
      ))}
    </View>
  );
}

/* ---------- Labelled text input, with optional quick-pick name chips ---------- */
interface FieldProps {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  suggestions?: string[];
}
export function Field({ label, value, onChangeText, placeholder, keyboardType, maxLength = 40, autoFocus, onSubmitEditing, suggestions }: FieldProps) {
  const c = useColors();
  return (
    <View>
      <Txt variant="label">{label}</Txt>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.mute}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoFocus={autoFocus}
        autoCorrect={false}
        autoCapitalize="words"
        returnKeyType="done"
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={label}
        style={[s.input, { borderColor: c.line, color: c.ink, backgroundColor: c.bg }]}
      />
      {suggestions && suggestions.length > 0 && (
        <View style={s.chips}>
          {suggestions.slice(-24).map(n => (
            <Button key={n} label={n} onPress={() => onChangeText(n)} style={s.chip} textStyle={{ fontSize: 14 }} />
          ))}
        </View>
      )}
    </View>
  );
}

/* ---------- Bottom sheet (slides up, like the prototype's sheets) ---------- */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const c = useColors();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={s.scrimWrap}>
        <Pressable style={s.scrim} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.sheet, { backgroundColor: c.bg }]}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 28 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Red error line under a form. */
export function ErrorText({ children }: { children: string | null }) {
  const c = useColors();
  return <Text style={{ color: c.red, fontFamily: fonts.text, fontSize: 14, minHeight: 20, marginTop: 10 }}>{children ?? ''}</Text>;
}

/** Cancel + main action, side by side (1 : 2). */
export function Actions({ children }: { children: [ReactNode, ReactNode] }) {
  return (
    <View style={s.acts}>
      <View style={{ flex: 1 }}>{children[0]}</View>
      <View style={{ flex: 2 }}>{children[1]}</View>
    </View>
  );
}

/* ---------- Toast: short message at the bottom ---------- */
export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  };
  return { show, node: msg ? <ToastView msg={msg} /> : null };
}
function ToastView({ msg }: { msg: string }) {
  const c = useColors();
  return (
    <View pointerEvents="none" style={s.toastWrap}>
      <Text accessibilityLiveRegion="polite" style={[s.toast, { backgroundColor: c.ink, color: c.bg }]}>{msg}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, fontFamily: fonts.text },
  scrimWrap: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(3,15,11,0.55)' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 20, paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  acts: { flexDirection: 'row', gap: 10, marginTop: 20 },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 40, alignItems: 'center' },
  toast: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, overflow: 'hidden', fontSize: 14, fontFamily: fonts.text, maxWidth: '90%' },
});
