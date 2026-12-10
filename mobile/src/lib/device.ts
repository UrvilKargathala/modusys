import { PermissionsAndroid, Platform } from 'react-native';
import { errorCodes, isErrorWithCode, keepLocalCopy, pick, types } from '@react-native-documents/picker';
import Geolocation from '@react-native-community/geolocation';
import { launchCamera, launchImageLibrary, type Asset } from 'react-native-image-picker';

Geolocation.setRNConfiguration({
  skipPermissionRequests: false,
  authorizationLevel: 'whenInUse',
  enableBackgroundLocationUpdates: false,
  locationProvider: 'auto',
});

export type Position = { latitude: number; longitude: number; accuracy: number };
export type LocationResult =
  | { ok: true; position: Position }
  | { ok: false; reason: 'denied' | 'unavailable' | 'timeout' };

async function androidPermission(): Promise<boolean> {
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, {
    title: 'Location for attendance',
    message: 'Modusys records where you are when you check in or out.',
    buttonPositive: 'Allow',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

function fix(highAccuracy: boolean, timeout: number, maximumAge: number): Promise<LocationResult> {
  return new Promise((resolve) => {
    Geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          ok: true,
          position: { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy },
        }),
      (err) =>
        resolve({ ok: false, reason: err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable' }),
      { enableHighAccuracy: highAccuracy, timeout, maximumAge },
    );
  });
}

export async function getLocation(): Promise<LocationResult> {
  if (Platform.OS === 'android' && !(await androidPermission())) return { ok: false, reason: 'denied' };
  const gps = await fix(true, 10_000, 30_000);
  if (gps.ok || gps.reason === 'denied') return gps;
  return fix(false, 15_000, 5 * 60_000);
}

export const MAX_SELFIE_BYTES = 500 * 1024;

export type SelfieResult =
  | { ok: true; photo: Asset & { uri: string } }
  | { ok: false; reason: 'cancelled' | 'no-camera' | 'denied' | 'too-big' | 'failed' };

const photoOptions = { mediaType: 'photo', maxWidth: 480, maxHeight: 640, quality: 0.7, includeBase64: false } as const;

export async function takeSelfie(): Promise<SelfieResult> {
  const res = await launchCamera({ ...photoOptions, cameraType: 'front', saveToPhotos: false });
  return toResult(res.didCancel, res.errorCode, res.assets?.[0]);
}

const sitePhotoOptions = { mediaType: 'photo', maxWidth: 1920, maxHeight: 1920, quality: 0.8, includeBase64: false } as const;
const MAX_SITE_PHOTO_BYTES = 100 * 1024 * 1024;

export type SitePhotosResult =
  | { ok: true; photos: (Asset & { uri: string })[] }
  | { ok: false; reason: 'cancelled' | 'no-camera' | 'denied' | 'too-big' | 'failed' };

export async function takeSitePhoto(): Promise<SitePhotosResult> {
  const res = await launchCamera({ ...sitePhotoOptions, cameraType: 'back', saveToPhotos: false });
  return toPhotos(res.didCancel, res.errorCode, res.assets);
}

export async function pickSitePhotos(): Promise<SitePhotosResult> {
  const res = await launchImageLibrary({ ...sitePhotoOptions, selectionLimit: 10 });
  return toPhotos(res.didCancel, res.errorCode, res.assets);
}

function toPhotos(cancelled?: boolean, errorCode?: string, assets?: Asset[]): SitePhotosResult {
  if (cancelled) return { ok: false, reason: 'cancelled' };
  if (errorCode === 'camera_unavailable') return { ok: false, reason: 'no-camera' };
  if (errorCode === 'permission') return { ok: false, reason: 'denied' };
  const photos = (assets ?? []).filter((a): a is Asset & { uri: string } => !!a.uri);
  if (!photos.length) return { ok: false, reason: 'failed' };
  if (photos.some((a) => a.fileSize && a.fileSize > MAX_SITE_PHOTO_BYTES)) return { ok: false, reason: 'too-big' };
  return { ok: true, photos };
}

export async function pickTestPhoto(): Promise<SelfieResult> {
  const res = await launchImageLibrary({ ...photoOptions, selectionLimit: 1 });
  return toResult(res.didCancel, res.errorCode, res.assets?.[0]);
}

function toResult(cancelled?: boolean, errorCode?: string, asset?: Asset): SelfieResult {
  if (cancelled) return { ok: false, reason: 'cancelled' };
  if (errorCode === 'camera_unavailable') return { ok: false, reason: 'no-camera' };
  if (errorCode === 'permission') return { ok: false, reason: 'denied' };
  if (!asset?.uri) return { ok: false, reason: 'failed' };
  if (asset.fileSize && asset.fileSize > MAX_SELFIE_BYTES) return { ok: false, reason: 'too-big' };
  return { ok: true, photo: { ...asset, uri: asset.uri } };
}

export type PickedPdf = { uri: string; name: string; size: number; type: 'application/pdf' };
export async function pickPdf(): Promise<{ ok: true; pdf: PickedPdf } | { ok: false; reason: 'cancelled' | 'too-big' | 'failed' }> {
  try {
    const [file] = await pick({ type: [types.pdf] });
    if (!file?.uri) return { ok: false, reason: 'failed' };
    if (file.size && file.size > MAX_CHAT_PDF_BYTES) return { ok: false, reason: 'too-big' };
    const name = file.name || `document-${Date.now()}.pdf`;
    const [copy] = await keepLocalCopy({ files: [{ uri: file.uri, fileName: name }], destination: 'cachesDirectory' });
    if (copy.status !== 'success') return { ok: false, reason: 'failed' };
    return { ok: true, pdf: { uri: copy.localUri, name, size: file.size ?? 0, type: 'application/pdf' } };
  } catch (e) {
    if (isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED) return { ok: false, reason: 'cancelled' };
    return { ok: false, reason: 'failed' };
  }
}

export const MAX_CHAT_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_CHAT_PDF_BYTES = 50 * 1024 * 1024;
