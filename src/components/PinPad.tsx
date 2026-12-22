import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { C, R } from '../constants/theme';
import { Tap, Txt } from './ui';

/** Four digits, handed over as soon as the last one is tapped. */
export function PinPad({ label, error, onPin, disabled }: { label: string; error?: string | null; onPin(pin: string): void; disabled?: boolean }) {
  const { t } = useTranslation();
  const [pin, setPin] = useState('');
  const press = (key: string) => {
    if (key === '⌫') return setPin(pin.slice(0, -1));
    const next = pin + key;
    if (next.length < 4) return setPin(next);
    setPin('');
    onPin(next);
  };
  return (
    <View style={{ alignItems: 'center', gap: 14 }}>
      <Txt center size={20}>{label}</Txt>
      <View accessible accessibilityLabel={`${t('pin')} ${pin.length}/4`} style={{ flexDirection: 'row', gap: 14, direction: 'ltr' }}>
        {[0, 1, 2, 3].map((i) => <View key={i} style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: C.purple, backgroundColor: i < pin.length ? C.purple : C.white }} />)}
      </View>
      <View accessibilityLiveRegion="polite" style={{ minHeight: 26 }}>{error ? <Txt body center size={15} color={C.red}>{error}</Txt> : null}</View>
      <View style={{ width: 252, flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'flex-end', direction: 'ltr' }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'].map((k) => (
          <Tap key={k} label={k === '⌫' ? t('undo') : k} onPress={() => press(k)} disabled={disabled}
            style={{ width: 76, height: 58, borderRadius: R.m, backgroundColor: C.white, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
            <Txt center size={24}>{k}</Txt>
          </Tap>
        ))}
      </View>
    </View>
  );
}
