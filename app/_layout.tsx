import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { BalooBhaijaan2_700Bold } from '@expo-google-fonts/baloo-bhaijaan-2/700Bold';
import { BalooDa2_700Bold } from '@expo-google-fonts/baloo-da-2/700Bold';
import { NotoNaskhArabic_400Regular } from '@expo-google-fonts/noto-naskh-arabic/400Regular';
import { NotoSans_400Regular } from '@expo-google-fonts/noto-sans/400Regular';
import { NotoSansBengali_400Regular } from '@expo-google-fonts/noto-sans-bengali/400Regular';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { useFonts } from 'expo-font';
import * as Network from 'expo-network';
import { router, Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, I18nManager, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Confetti } from '../src/components/Confetti';
import { Mascot } from '../src/components/Mascot';
import { SceneName } from '../src/components/Scene';
import { Button, Card, Emoji, Message, Screen, Txt } from '../src/components/ui';
import { C } from '../src/constants/theme';
import '../src/localization';
import { BADGES } from '../src/core/rules';
import { hush } from '../src/services/audio';
import { useApp, useTimeUp } from '../src/stores/app';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
// Direction is set per screen from the chosen language, so the device language must not flip it again.
I18nManager.allowRTL(false);

const TICK = 15;

export default function RootLayout() {
  const [fonts, fontError] = useFonts({
    Baloo: Baloo2_700Bold, BalooDa: BalooDa2_700Bold, BalooBhaijaan: BalooBhaijaan2_700Bold, Noto: NotoSans_400Regular,
    NotoBengali: NotoSansBengali_400Regular, NotoDevanagari: NotoSansDevanagari_400Regular, NotoNaskh: NotoNaskhArabic_400Regular,
  });
  const status = useApp((s) => s.status);
  const boot = useApp((s) => s.boot);
  useEffect(() => { void boot(); }, [boot]);

  const ready = (fonts || fontError !== null) && status !== 'loading';
  useEffect(() => { if (ready) SplashScreen.hide(); }, [ready]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {!ready ? null : status === 'error' ? <StartError /> : <Shell />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function StartError() {
  const { t } = useTranslation();
  const boot = useApp((s) => s.boot);
  return <Screen><Message state="sad" text={t('somethingWrong')} action={<Button title={t('retry')} onPress={() => void boot()} />} /></Screen>;
}

/** One broken screen shows a friendly message instead of closing the app. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  return <Screen><Message state="sad" text={t('somethingWrong')} action={<Button title={t('retry')} onPress={() => void retry()} />} /></Screen>;
}

function Shell() {
  const path = usePathname();
  const child = useApp((s) => s.child);
  const tick = useApp((s) => s.tick);
  const runSync = useApp((s) => s.runSync);
  const timeUp = useTimeUp();
  const grownUp = /^\/(parent|onboarding|auth|profile\/create)/.test(path);
  const learning = child !== null && !grownUp && path !== '/';

  // Links and page reloads can open a learning screen before a child is chosen.
  useEffect(() => { if (!child && !grownUp && path !== '/' && path !== '/profile/switch') router.replace('/'); }, [child, grownUp, path]);
  useEffect(() => hush, [path]);
  // Leaving the parent area locks it again.
  useEffect(() => { if (!/^\/(parent|auth)/.test(path)) useApp.setState({ gateOpen: false }); }, [path]);
  useEffect(() => {
    if (!learning || timeUp) return;
    const id = setInterval(() => { if (AppState.currentState !== 'background') void tick(TICK); }, TICK * 1000);
    return () => clearInterval(id);
  }, [learning, timeUp, tick]);
  useEffect(() => {
    const net = Network.addNetworkStateListener((n) => { if (n.isInternetReachable) void runSync(); });
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') void runSync(); else hush(); });
    return () => { net.remove(); app.remove(); };
  }, [runSync]);

  return (
    <SceneName.Provider value={/^\/(parent|auth)/.test(path) ? '' : path.split('/')[1] || 'home'}>
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'fade' }} />
      {learning && timeUp ? <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}><RestTime /></View> : null}
      <Cheer />
      <VoiceNote />
    </View>
    </SceneName.Provider>
  );
}

function RestTime() {
  const { t } = useTranslation();
  return (
    <Screen color={C.lilac}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
        <Emoji size={60}>🌙</Emoji>
        <Mascot id="mimi" size={170} />
        <Txt heading center size={28}>{t('timeUpTitle')}</Txt>
        <Txt body center>{t('timeUpBody')}</Txt>
        <Button kind="soft" icon="🔒" title={t('parentGate')} onPress={() => router.push('/parent')} />
      </View>
    </Screen>
  );
}

function Cheer() {
  const { t } = useTranslation();
  const party = useApp((s) => s.celebration);
  const still = useApp((s) => s.reduceMotion);
  useEffect(() => {
    if (!party) return;
    const id = setTimeout(() => useApp.setState({ celebration: null }), 2800);
    return () => clearTimeout(id);
  }, [party]);
  if (!party) return null;
  return (
    <View key={party.key} pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}>
      {still ? null : <Confetti />}
      <Card style={{ position: 'absolute', top: 70, alignSelf: 'center', paddingVertical: 12, alignItems: 'center' }}>
        {party.stars ? <Txt center size={22}>{`+${party.stars} ⭐`}</Txt> : null}
        {party.badges.map((b) => <Txt key={b} center size={18}>{`${BADGES.find((x) => x.id === b)?.emoji} ${t(`b_${b}`)}`}</Txt>)}
      </Card>
    </View>
  );
}

function VoiceNote() {
  const { t } = useTranslation();
  const lang = useApp((s) => s.voiceMissing);
  useEffect(() => {
    if (!lang) return;
    const id = setTimeout(() => useApp.setState({ voiceMissing: null }), 6000);
    return () => clearTimeout(id);
  }, [lang]);
  return lang ? (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', bottom: 24, left: 16, right: 16, alignItems: 'center' }}>
      <Card color={C.yellow} style={{ maxWidth: 520, padding: 12 }}><Txt body center size={14}>{t('noVoice')}</Txt></Card>
    </View>
  ) : null;
}
