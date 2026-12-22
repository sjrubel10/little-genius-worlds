import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Pressable, View } from 'react-native';
import { C } from '../constants/theme';
import { useApp } from '../stores/app';
import { Icon } from './Art';
import { Card, Screen, Txt } from './ui';

const HOLD_MS = 2000;

/**
 * No PIN: a grown-up opens the parent area by holding the lock for two seconds.
 * A quick tap from a small child does nothing, so settings and "erase everything" are not opened by accident.
 */
export function ParentGate() {
  const { t } = useTranslation();
  const [fill] = useState(() => new Animated.Value(0));
  const open = () => useApp.setState({ gateOpen: true });
  const start = () => Animated.timing(fill, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start();
  const stop = () => { fill.stopAnimation(); Animated.timing(fill, { toValue: 0, duration: 200, useNativeDriver: false }).start(); };
  return (
    <Screen title={t('parentGate')} color={C.lilac}>
      <Card style={{ gap: 16, alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('holdToOpen')} onPressIn={start} onPressOut={stop}
          delayLongPress={HOLD_MS} onLongPress={open}
          // Screen readers cannot hold; a double tap with the reader on is already a deliberate act.
          accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={open}
          style={{ width: 150, height: 150, borderRadius: 75, backgroundColor: C.purple, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.purpleDark,
            height: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
          <View pointerEvents="none"><Icon name="🔒" size={64} color={C.white} /></View>
        </Pressable>
        <Txt body center size={17}>{t('holdToOpen')}</Txt>
      </Card>
    </Screen>
  );
}
