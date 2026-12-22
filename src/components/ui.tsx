/** Design system: every screen is built from these pieces. */
import { router } from 'expo-router';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
  useWindowDimensions, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { bright, C, FONT, LANG_INFO, R, TOUCH } from '../constants/theme';
import { isRtl, scriptOf } from '../core/text';
import { play } from '../services/audio';
import { useApp } from '../stores/app';
import type { Lang, MascotState } from '../types';
import { hasIcon, Icon, Star } from './Art';
import { Mascot } from './Mascot';
import { PHOTOS } from './photos';
import { PICTURES } from './pictures';
import { Backdrop, SceneName, useCalm } from './Scene';

export function useSize() {
  const { width, height } = useWindowDimensions();
  const content = Math.min(width, 760);
  return { width, height, content, scale: width < 350 ? 0.88 : width >= 700 ? 1.18 : 1, columns: width >= 700 ? 4 : width < 340 ? 1 : 2 };
}

interface TxtProps {
  children: ReactNode; size?: number; color?: string; body?: boolean; center?: boolean; lines?: number;
  style?: StyleProp<TextStyle>; heading?: boolean; fit?: boolean;
}
const flat = (n: ReactNode): string => (Array.isArray(n) ? n.map(flat).join('') : typeof n === 'string' || typeof n === 'number' ? String(n) : '');

/** Picks the font and direction that belong to the script of the text itself. */
export function Txt({ children, size = 18, color = C.ink, body, center, lines, style, heading, fit }: TxtProps) {
  const { scale } = useSize();
  const uiLang = useApp((s) => s.uiLang);
  const text = flat(children);
  const script = scriptOf(text);
  const s = Math.round(size * scale);
  // Bengali, Hindi and Arabic have marks above and below the line and need more room.
  const lineHeight = Math.round(s * (script === 'en' ? 1.4 : 1.65));
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined} numberOfLines={lines} adjustsFontSizeToFit={fit} maxFontSizeMultiplier={1.3}
      style={[{
        fontFamily: (body ? FONT.body : FONT.display)[script], fontSize: s, lineHeight, color,
        writingDirection: script === 'ar' || (script === 'en' && /^[^A-Za-z]*$/.test(text) && isRtl(uiLang)) ? 'rtl' : 'ltr',
        textAlign: center ? 'center' : isRtl(uiLang) ? 'right' : 'left',
      }, style]}
    >
      {children}
    </Text>
  );
}

/**
 * A word's real photo (`photo`: its id) when we ship one, shown round; else a big 3D picture for the emoji;
 * else the emoji in the system font.
 */
export const Emoji = ({ children, size = 40, style, photo }: { children: string; size?: number; style?: StyleProp<TextStyle>; photo?: string }) => {
  const real = photo ? PHOTOS[photo] : undefined;
  if (real) {
    const side = Math.round(size * 1.25);
    return <Image source={real} accessibilityIgnoresInvertColors style={{ width: side, height: side, borderRadius: side / 2, alignSelf: 'center' }} resizeMode="cover" />;
  }
  const picture = PICTURES[children.replace(/\uFE0F/g, '')];
  if (picture) {
    const side = Math.round(size * 1.2);
    return <Image source={picture} accessibilityIgnoresInvertColors style={{ width: side, height: side, alignSelf: 'center' }} resizeMode="contain" />;
  }
  return <Text allowFontScaling={false} style={[{ fontSize: size, lineHeight: size * 1.3, textAlign: 'center' }, style]}>{children}</Text>;
};

interface TapProps {
  onPress(): void; children: ReactNode; label?: string; style?: StyleProp<ViewStyle>; disabled?: boolean; selected?: boolean; silent?: boolean;
  role?: 'button' | 'radio' | 'checkbox' | 'tab'; testID?: string;
}
export function Tap({ onPress, children, label, style, disabled, selected, silent, role = 'button', testID }: TapProps) {
  return (
    <Pressable
      testID={testID} accessibilityRole={role} accessibilityLabel={label} disabled={disabled}
      accessibilityState={{ disabled: !!disabled, ...(role === 'checkbox' || role === 'radio' ? { checked: !!selected } : { selected: !!selected }) }}
      onPress={() => { if (!silent) play('tap'); onPress(); }}
      style={({ pressed }) => [{ minWidth: 44, minHeight: 44, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }, style]}
    >
      {children}
    </Pressable>
  );
}

const Picture = ({ name, size, color }: { name: string; size: number; color: string }) =>
  (hasIcon(name) ? <Icon name={name} size={size} color={color} /> : <Emoji size={size * 0.85}>{name}</Emoji>);

export function Button({ title, onPress, kind = 'main', icon, disabled, busy, style }: {
  title: string; onPress(): void; kind?: 'main' | 'soft' | 'danger'; icon?: string; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const look = { main: [C.purple, C.purpleDark, C.white], soft: [C.white, C.line, C.ink], danger: [C.red, '#8E2A1F', C.white] }[kind];
  return (
    <Tap onPress={onPress} disabled={disabled || busy} label={title}
      style={[s.button, { backgroundColor: look[0], borderColor: look[1] }, style]}>
      {busy ? <ActivityIndicator color={look[2]} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          {icon ? <Picture name={icon} size={24} color={look[2]!} /> : null}
          <Txt size={21} color={look[2]} center style={{ flexShrink: 1 }}>{title}</Txt>
        </View>
      )}
    </Tap>
  );
}

export const IconButton = ({ icon, label, onPress, selected, disabled, size = TOUCH, color = C.white }: {
  icon: string; label: string; onPress(): void; selected?: boolean; disabled?: boolean; size?: number; color?: string;
}) => (
  <Tap onPress={onPress} label={label} disabled={disabled} selected={selected}
    style={[s.icon, { width: size, height: size, backgroundColor: selected ? C.yellow : color, borderColor: selected ? C.purple : C.line }]}>
    <Picture name={icon} size={size * 0.52} color={C.purpleDark} />
  </Tap>
);

export const Card = ({ children, color = C.white, style }: { children: ReactNode; color?: string; style?: StyleProp<ViewStyle> }) => (
  <View style={[s.card, { backgroundColor: color }, style]}>{children}</View>
);

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Page frame: safe area, language direction, header and scrolling. */
export function Screen({ title, children, back = true, right, scroll = true, color }: {
  title?: string; children: ReactNode; back?: boolean; right?: ReactNode; scroll?: boolean; color?: string;
}) {
  const { t } = useTranslation();
  const rtl = useApp((x) => isRtl(x.uiLang));
  const scene = useContext(SceneName);
  const { content } = useSize();
  const inner = { width: content, maxWidth: '100%' as const, alignSelf: 'center' as const, padding: 16, gap: 16 };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color ?? C.bg, direction: rtl ? 'rtl' : 'ltr' }}>
      {scene && !color ? <Backdrop name={scene} /> : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {title !== undefined && (
          <View style={[s.header, { width: content }]}>
            {back ? <IconButton icon={rtl ? '➡️' : '⬅️'} label={t('back')} onPress={goBack} size={48} /> : <View style={{ width: 48 }} />}
            <Txt heading size={26} center lines={1} style={{ flex: 1 }}>{title}</Txt>
            {right ?? <View style={{ width: 48 }} />}
          </View>
        )}
        {scroll
          ? <ScrollView contentContainerStyle={[inner, { paddingBottom: 40, flexGrow: 1 }]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          : <View style={[inner, { flex: 1 }]}>{children}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Rows of equal cards that adapt to the screen width. */
export function Grid({ children, min = 150 }: { children: ReactNode[]; min?: number }) {
  const { content } = useSize();
  const gap = 14;
  const columns = Math.max(1, Math.floor((content - 32 + gap) / (min + gap)));
  const width = Math.floor((content - 32 - gap * (columns - 1)) / columns);
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>{children.map((c, i) => <View key={i} style={{ width }}>{c}</View>)}</View>;
}

/** Pops up softly when it appears, and squeezes when touched. */
export function Bouncy({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const still = useApp((x) => x.reduceMotion);
  const size = useSharedValue(still ? 1 : 0.8);
  useEffect(() => {
    if (still) { size.value = 1; return; }
    const id = setTimeout(() => { size.value = withSequence(withTiming(1.05, { duration: 160 }), withSpring(1, { damping: 9 })); }, delay);
    return () => clearTimeout(id);
  }, [size, delay, still]);
  const look = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Animated.View style={[look, style]}>{children}</Animated.View>;
}

interface TileProps { emoji: string; title: string; note?: string; color: string; onPress(): void; done?: boolean }
export function Tile({ emoji, title, note, color, onPress, done }: TileProps) {
  const calm = useCalm();
  const label = [title, note].filter(Boolean).join(', ');
  if (calm)
    return (
      <Tap onPress={onPress} label={label} style={[s.card, s.tile, { backgroundColor: color }]}>
        <Emoji size={46}>{emoji}</Emoji>
        <Txt center size={18} lines={2}>{title}</Txt>
        {note ? <Txt body center size={13} color={C.soft} lines={1}>{note}</Txt> : null}
      </Tap>
    );
  const { face, edge } = bright(color);
  return (
    <Bouncy>
      <Tap onPress={onPress} label={label} style={[s.card, s.tile, { minHeight: 172, backgroundColor: face, borderBottomWidth: 8, borderColor: edge }]}>
        <View style={s.bubble}>{/\p{L}/u.test(emoji) ? <Txt center size={44} color={face}>{emoji}</Txt> : hasIcon(emoji) ? <Icon name={emoji} size={52} color={face} /> : <Emoji size={48}>{emoji}</Emoji>}</View>
        <Txt center size={20} lines={2} color={C.white}>{title}</Txt>
        {note ? <Txt center size={15} color={C.white} lines={1}>{note}</Txt> : null}
        {done ? <View style={{ position: 'absolute', top: 8, end: 8 }}><Star size={34} /></View> : null}
      </Tap>
    </Bouncy>
  );
}

export const Bar = ({ value, color = C.purple }: { value: number; color?: string }) => (
  <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }} style={s.bar}>
    <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', borderRadius: 9, backgroundColor: color }} />
  </View>
);

export function Field({ label, error, hint, ...input }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const uiLang = useApp((x) => x.uiLang);
  return (
    <View style={{ gap: 6 }}>
      <Txt size={17}>{label}</Txt>
      <TextInput
        accessibilityLabel={label} placeholderTextColor={C.soft} {...input}
        style={[s.input, { borderColor: error ? C.red : C.line, textAlign: isRtl(uiLang) ? 'right' : 'left', fontFamily: FONT.body[scriptOf(input.value ?? '')] }, input.style]}
      />
      {error ? <Txt body size={14} color={C.red}>{error}</Txt> : hint ? <Txt body size={14} color={C.soft}>{hint}</Txt> : null}
    </View>
  );
}

export function Check({ label, value, onChange }: { label: string; value: boolean; onChange(v: boolean): void }) {
  return (
    <Tap role="checkbox" selected={value} label={label} onPress={() => onChange(!value)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 6 }}>
      <View style={[s.check, value && { backgroundColor: C.purple, borderColor: C.purple }]}>{value ? <Txt size={17} color={C.white}>✓</Txt> : null}</View>
      <Txt body size={15} style={{ flex: 1 }}>{label}</Txt>
    </Tap>
  );
}

export function Chips<T extends string | number>({ items, value, onChange }: { items: { id: T; label: string }[]; value: NoInfer<T>; onChange(v: NoInfer<T>): void }) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {items.map((i) => (
        <Tap key={i.id} role="radio" selected={i.id === value} label={i.label} onPress={() => onChange(i.id)}
          style={[s.chip, i.id === value && { backgroundColor: C.purple, borderColor: C.purpleDark }]}>
          <Txt size={17} center color={i.id === value ? C.white : C.ink}>{i.label}</Txt>
        </Tap>
      ))}
    </View>
  );
}

export const LangCard = ({ lang, selected, onPress }: { lang: Lang; selected?: boolean; onPress(): void }) => {
  const l = LANG_INFO[lang];
  return (
    <Tap role="radio" selected={selected} label={l.native} onPress={onPress} style={[s.card, s.tile, { backgroundColor: l.color, borderWidth: 4, borderColor: selected ? C.purple : 'transparent' }]}>
      <Mascot id={l.mascot} size={84} state={selected ? 'happy' : 'idle'} />
      <Txt center size={22}>{l.native}</Txt>
      <Txt body center size={16} color={l.deep}>{l.sample}</Txt>
    </Tap>
  );
};

export function Dialog({ visible, title, children, onClose }: { visible: boolean; title: string; children: ReactNode; onClose(): void }) {
  const rtl = useApp((x) => isRtl(x.uiLang));
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[s.shade, { direction: rtl ? 'rtl' : 'ltr' }]} accessibilityViewIsModal>
        <Card style={{ width: '100%', maxWidth: 440, gap: 14 }}><Txt heading center size={22}>{title}</Txt>{children}</Card>
      </View>
    </Modal>
  );
}

export const Confirm = ({ visible, title, body, onYes, onNo }: { visible: boolean; title: string; body: string; onYes(): void; onNo(): void }) => {
  const { t } = useTranslation();
  return (
    <Dialog visible={visible} title={title} onClose={onNo}>
      <Txt body center size={16}>{body}</Txt>
      <Button title={t('cancel')} kind="soft" onPress={onNo} />
      <Button title={t('delete')} kind="danger" onPress={onYes} />
    </Dialog>
  );
};

export function Message({ text, state = 'thinking', action }: { text: string; state?: MascotState; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 14, padding: 20 }}>
      <Mascot id="bobo" state={state} size={120} />
      <Txt center>{text}</Txt>
      {action}
    </View>
  );
}

/** Loads data for a screen with loading, error and retry handled in one place. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data?: T; error?: boolean }>({});
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let alive = true;
    load().then((data) => alive && set({ data }), (e) => { console.warn(e); if (alive) set({ error: true }); });
    return () => { alive = false; };
    // The caller lists what `load` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, turn]);
  return { ...state, reload: () => setTurn((n) => n + 1) };
}
export function Loading({ error, retry }: { error?: boolean; retry(): void }) {
  const { t } = useTranslation();
  return error
    ? <Message state="sad" text={t('somethingWrong')} action={<Button title={t('retry')} onPress={retry} />} />
    : <ActivityIndicator accessibilityLabel={t('loading')} size="large" color={C.purple} style={{ padding: 40 }} />;
}

const shadow = { shadowColor: '#5B4A7A', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 };
const s = StyleSheet.create({
  button: { minHeight: TOUCH, borderRadius: R.l, borderWidth: 1, borderBottomWidth: 7, paddingHorizontal: 22, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  icon: { borderRadius: 999, borderWidth: 2, borderBottomWidth: 5, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: R.l, padding: 18, ...shadow },
  tile: { alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 140, padding: 12 },
  header: { maxWidth: '100%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  bar: { height: 18, borderRadius: 9, backgroundColor: C.white, borderWidth: 2, borderColor: 'rgba(37,50,75,0.12)', overflow: 'hidden' },
  bubble: { width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: TOUCH, borderWidth: 2, borderRadius: R.s, backgroundColor: C.white, paddingHorizontal: 16, fontSize: 18, color: C.ink },
  check: { width: 32, height: 32, borderRadius: 10, borderWidth: 2, borderColor: C.soft, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white },
  chip: { minHeight: 48, minWidth: 52, paddingHorizontal: 16, borderRadius: R.m, borderWidth: 2, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  shade: { flex: 1, backgroundColor: 'rgba(37,50,75,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 },
});
