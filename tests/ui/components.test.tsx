import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Deck, type DeckCard } from '../../src/components/Deck';
import { QuestionRunner } from '../../src/components/learn';
import { ParentGate } from '../../src/components/ParentGate';
import { Button, Screen, Txt } from '../../src/components/ui';
import type { Question } from '../../src/core/questions';
import i18n from '../../src/localization';
import { useApp } from '../../src/stores/app';
import type { Lang } from '../../src/types';

const metrics = { frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const setLang = async (uiLang: Lang) => { await i18n.changeLanguage(uiLang); useApp.setState({ uiLang }); };
const styleOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style);

test('each script gets its own font and direction', async () => {
  await setLang('en');
  const names = ['বাংলা', 'English', 'العربية', 'हिन्दी'];
  await render(<>{names.map((x) => <Txt key={x} body>{x}</Txt>)}</>);
  expect(names.map((x) => [styleOf(x).fontFamily, styleOf(x).writingDirection])).toEqual([
    ['NotoBengali', 'ltr'], ['Noto', 'ltr'], ['NotoNaskh', 'rtl'], ['NotoDevanagari', 'ltr'],
  ]);
});

test('switching the interface to Arabic mirrors the page and translates it at once', async () => {
  await setLang('en');
  const Page = () => <SafeAreaProvider initialMetrics={metrics}><Screen title="T"><Button title={i18n.t('save')} onPress={() => undefined} /></Screen></SafeAreaProvider>;
  const view = await render(<Page />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  expect(JSON.stringify(view.toJSON())).toContain('"direction":"ltr"');
  await act(async () => { await setLang('ar'); });
  await view.rerender(<Page />);
  expect(screen.getByRole('button', { name: 'حفظ' })).toBeTruthy();
  expect(JSON.stringify(view.toJSON())).toContain('"direction":"rtl"');
});

test('numbers inside sentences use the language\'s own digits', async () => {
  await setLang('bn');
  expect(i18n.t('level', { n: 12 })).toContain('১২');
  await setLang('ar');
  expect(i18n.t('level', { n: 3 })).toContain('٣');
  await setLang('en');
  expect(i18n.t('level', { n: 3 })).toContain('3');
  expect(i18n.t('hello', { name: 'Mia 2' })).toContain('Mia 2');
});

test('the grown-up gate ignores a tap and opens on a long hold', async () => {
  await setLang('en');
  useApp.setState({ gateOpen: false });
  await render(<SafeAreaProvider initialMetrics={metrics}><ParentGate /></SafeAreaProvider>);
  const lock = screen.getByRole('button', { name: 'Hold the lock for 2 seconds to open' });
  await fireEvent.press(lock);
  expect(useApp.getState().gateOpen).toBe(false);
  await fireEvent(lock, 'longPress');
  expect(useApp.getState().gateOpen).toBe(true);
});

test('a quiz lets the child try again and scores the mistakes', async () => {
  jest.useFakeTimers();
  await setLang('en');
  const q = (n: number): Question => ({ prompt: { text: `Q${n}` }, options: [{ text: 'no' }, { text: 'yes' }], answer: 1 });
  const onDone = jest.fn();
  await render(<QuestionRunner questions={[q(1), q(2)]} onDone={onDone} />);
  await fireEvent.press(screen.getByRole('button', { name: 'no' }));
  expect(screen.getByText("Good try! Let's go again")).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'yes' }));
  await act(async () => { jest.advanceTimersByTime(900); });
  expect(screen.getByText('Q2')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'yes' }));
  await act(async () => { jest.advanceTimersByTime(900); });
  expect(onDone.mock.calls).toEqual([[67]]);
  jest.useRealTimers();
});

test('cards move on by themselves and a small quiz comes after five', async () => {
  jest.useFakeTimers();
  await setLang('en');
  const spoken: string[] = [];
  const cards: DeckCard[] = 'ABCDEFG'.split('').map((c) => ({
    key: c, label: c, face: <Txt>{`big ${c}`}</Txt>, tile: <Txt>{`tile ${c}`}</Txt>,
    speak: async () => { spoken.push(c); return true; }, ask: async () => true,
  }));
  const shown = jest.fn();
  await render(<Deck cards={cards} onShow={shown} />);
  expect(screen.getByText('big A')).toBeTruthy();
  for (let i = 0; i < 4; i++) await act(async () => { await jest.advanceTimersByTimeAsync(2700); });
  expect(screen.getByText('big E')).toBeTruthy();
  expect(spoken.slice(0, 5)).toEqual(['A', 'B', 'C', 'D', 'E']);
  await act(async () => { await jest.advanceTimersByTimeAsync(2700); });
  expect(screen.getByTestId('mini-quiz')).toBeTruthy();
  jest.useRealTimers();
});

test('pause keeps the same card', async () => {
  jest.useFakeTimers();
  await setLang('en');
  const cards: DeckCard[] = 'AB'.split('').map((c) => ({
    key: c, label: c, face: <Txt>{`big ${c}`}</Txt>, tile: <Txt>{c}</Txt>, speak: async () => true, ask: async () => true,
  }));
  await render(<Deck cards={cards} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
  await act(async () => { await jest.advanceTimersByTimeAsync(8000); });
  expect(screen.getByText('big A')).toBeTruthy();
  jest.useRealTimers();
});
