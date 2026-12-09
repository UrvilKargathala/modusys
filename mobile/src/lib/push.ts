import { PermissionsAndroid, Platform } from 'react-native';
import type { Messaging, RemoteMessage } from '@react-native-firebase/messaging';
import { registerPushToken, unregisterPushToken } from '../api/push';

export const pushOn = Platform.OS === 'android';

type FirebaseMessaging = typeof import('@react-native-firebase/messaging');

function fm(): { lib: FirebaseMessaging; m: Messaging } | null {
  if (!pushOn) return null;
  const lib = require('@react-native-firebase/messaging') as FirebaseMessaging;
  return { lib, m: lib.getMessaging() };
}

async function askPermission(): Promise<boolean> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) return true;
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  return r === PermissionsAndroid.RESULTS.GRANTED;
}

export function startPush(onOpen: (msg: RemoteMessage) => void, onArrive: (msg: RemoteMessage) => void): () => void {
  const f = fm();
  if (!f) return () => undefined;
  const { lib, m } = f;
  let stopped = false;
  (async () => {
    if (!(await askPermission())) return;
    const token = await lib.getToken(m);
    if (!stopped) await registerPushToken(token, 'android');
    const initial = await lib.getInitialNotification(m);
    if (initial && !stopped) onOpen(initial);
  })().catch(() => undefined);
  const offRefresh = lib.onTokenRefresh(m, (token) => {
    registerPushToken(token, 'android').catch(() => undefined);
  });
  const offOpened = lib.onNotificationOpenedApp(m, onOpen);
  const offMessage = lib.onMessage(m, onArrive);
  return () => {
    stopped = true;
    offRefresh();
    offOpened();
    offMessage();
  };
}

export async function stopPush(tellServer: boolean): Promise<void> {
  const f = fm();
  if (!f) return;
  const { lib, m } = f;
  try {
    if (tellServer) await unregisterPushToken(await lib.getToken(m));
  } catch {
  }
  await lib.deleteToken(m).catch(() => undefined);
}

export function setBackgroundHandler() {
  const f = fm();
  if (f) f.lib.setBackgroundMessageHandler(f.m, async () => undefined);
}
