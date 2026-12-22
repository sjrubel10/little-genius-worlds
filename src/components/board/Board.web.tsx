import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { ActivityIndicator, View } from 'react-native';
import type { BoardProps } from './SkiaBoard';

const load = () => import('./SkiaBoard');
const opts = { locateFile: (file: string) => `/${file}` };

/** On the web Skia is a WebAssembly file, fetched only when a drawing screen opens. */
export const Board = (props: BoardProps) => (
  <WithSkiaWeb getComponent={load} opts={opts} componentProps={props}
    fallback={<View style={{ height: props.size * (props.ratio ?? 1), justifyContent: 'center' }}><ActivityIndicator /></View>} />
);
