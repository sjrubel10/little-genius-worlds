import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QuestionRunner } from '../../src/components/learn';
import { PinPad } from '../../src/components/PinPad';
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

test('PIN pad hands over four digits, and delete works', async () => {
  await setLang('en');
  const onPin = jest.fn();
  await render(<PinPad label="PIN" onPin={onPin} />);
  for (const k of ['1', '9', 'Undo', '2', '3']) await fireEvent.press(screen.getByRole('button', { name: k }));
  expect(onPin).not.toHaveBeenCalled();
  expect(screen.getByLabelText('PIN 3/4')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: '4' }));
  expect(onPin).toHaveBeenCalledWith('1234');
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
