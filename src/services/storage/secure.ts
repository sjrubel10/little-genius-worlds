import * as SecureStore from 'expo-secure-store';

// Some platforms refuse values over about 2 KB, so longer ones (auth sessions) are stored in parts.
const PART = 1800;
const safe = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

export async function getItem(key: string): Promise<string | null> {
  const k = safe(key);
  const count = Number((await SecureStore.getItemAsync(`${k}.n`)) ?? 0);
  if (!count) return null;
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const p = await SecureStore.getItemAsync(`${k}.${i}`);
    if (p === null) return null;
    parts.push(p);
  }
  return parts.join('');
}

export async function setItem(key: string, value: string) {
  await removeItem(key);
  const k = safe(key);
  const count = Math.max(1, Math.ceil(value.length / PART));
  for (let i = 0; i < count; i++) await SecureStore.setItemAsync(`${k}.${i}`, value.slice(i * PART, (i + 1) * PART));
  await SecureStore.setItemAsync(`${k}.n`, String(count)); // written last: a half-saved value reads as missing
}

export async function removeItem(key: string) {
  const k = safe(key);
  const count = Number((await SecureStore.getItemAsync(`${k}.n`)) ?? 0);
  await SecureStore.deleteItemAsync(`${k}.n`);
  for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(`${k}.${i}`);
}
