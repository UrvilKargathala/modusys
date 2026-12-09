import * as Keychain from 'react-native-keychain';
import { Platform } from 'react-native';

const SERVICE = 'com.modusys.app.biometric-login';

export type Biometry = { label: string } | null;

export async function getBiometry(): Promise<Biometry> {
  const type = await Keychain.getSupportedBiometryType().catch(() => null);
  if (!type) return null;
  if (type === Keychain.BIOMETRY_TYPE.FACE_ID) return { label: 'Face ID' };
  if (type === Keychain.BIOMETRY_TYPE.TOUCH_ID) return { label: 'Touch ID' };
  if (type === Keychain.BIOMETRY_TYPE.FACE || type === Keychain.BIOMETRY_TYPE.IRIS) return { label: Platform.OS === 'ios' ? 'Face ID' : 'face unlock' };
  return { label: 'fingerprint' };
}

export async function hasBiometricLogin(): Promise<boolean> {
  return Keychain.hasGenericPassword({ service: SERVICE }).catch(() => false);
}

export async function saveBiometricLogin(email: string, password: string): Promise<boolean> {
  const done = await Keychain.setGenericPassword(email, password, {
    service: SERVICE,
    accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET,
    accessible: Keychain.ACCESSIBLE.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
    securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE,
  }).catch(() => false);
  return !!done;
}

export async function loadBiometricLogin(): Promise<{ email: string; password: string } | null> {
  try {
    const found = await Keychain.getGenericPassword({
      service: SERVICE,
      accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET,
      authenticationPrompt: { title: 'Sign in to Modusys', cancel: 'Use password' },
    });
    return found ? { email: found.username, password: found.password } : null;
  } catch {
    return null;
  }
}

export async function clearBiometricLogin(): Promise<void> {
  await Keychain.resetGenericPassword({ service: SERVICE }).catch(() => undefined);
}
