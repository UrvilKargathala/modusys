import AsyncStorage from '@react-native-async-storage/async-storage';

const key = (userId: string) => `live-read:${userId}`;
const KEEP = 500;

export async function loadLiveRead(userId: string): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export async function saveLiveRead(userId: string, ids: Set<string>): Promise<void> {
  await AsyncStorage.setItem(key(userId), JSON.stringify([...ids].slice(-KEEP)));
}
