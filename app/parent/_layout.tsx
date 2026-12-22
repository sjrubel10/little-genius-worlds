import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { ParentGate } from '../../src/components/ParentGate';
import { C } from '../../src/constants/theme';
import { useApp } from '../../src/stores/app';

/** Everything under /parent and /auth is behind the grown-up gate (hold the lock). The root layout locks it when the area is left. */
export default function ParentLayout() {
  const open = useApp((s) => s.gateOpen);
  useEffect(() => {
    const lock = () => useApp.setState({ gateOpen: false });
    const sub = AppState.addEventListener('change', (s) => { if (s === 'background') lock(); });
    return () => sub.remove();
  }, []);
  if (!open) return <ParentGate />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />;
}
