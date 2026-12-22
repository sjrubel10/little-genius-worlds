import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Mascot } from '../src/components/Mascot';
import { Screen, Txt } from '../src/components/ui';
import { C } from '../src/constants/theme';
import { useApp } from '../src/stores/app';

/** Branded splash, then the right place to continue. */
export default function Splash() {
  const { t } = useTranslation();
  const { languageChosen, parentReady, children, child } = useApp();
  const [shown, setShown] = useState(false);
  useEffect(() => { const id = setTimeout(() => setShown(true), 1100); return () => clearTimeout(id); }, []);
  if (shown) {
    if (!languageChosen) return <Redirect href="/onboarding/language" />;
    if (!parentReady) return <Redirect href="/onboarding" />;
    if (!children.length) return <Redirect href="/profile/create" />;
    return <Redirect href={child ? '/home' : '/profile/switch'} />;
  }
  return (
    <Screen color={C.lilac}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <Mascot id="ellie" size={76} state="happy" /><Mascot id="leo" size={92} state="dancing" /><Mascot id="bobo" size={92} state="happy" /><Mascot id="mimi" size={76} state="dancing" />
        </View>
        <Txt heading center size={36} color={C.purpleDark}>{t('appName')}</Txt>
        <Txt body center size={16}>{t('tagline')}</Txt>
      </View>
    </Screen>
  );
}
