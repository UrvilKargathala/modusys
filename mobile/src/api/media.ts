import { api } from './client';
import { cleanType, uploadFile } from './upload';

export type MediaItem = {
  id: string;
  customerId: string;
  type: 'image' | 'video' | 'document';
  name: string;
  url: string;
  sizeBytes: number;
  durationSec?: number;
  uploadedAt: string;
};

const base = (customerId: string) => `/api/customers/${encodeURIComponent(customerId)}/media`;

export function listMedia(customerId: string) {
  return api<MediaItem[]>(base(customerId));
}

export async function uploadPhoto(
  customerId: string,
  photo: { uri: string; type?: string; fileName?: string },
  onProgress?: (fraction: number) => void,
): Promise<MediaItem> {
  const contentType = cleanType(photo.type || 'image/jpeg');
  const ext = contentType.split('/')[1]?.split(';')[0] || 'jpg';
  const name = photo.fileName || `site-photo-${Date.now()}.${ext}`;
  const key = await uploadFile(`${base(customerId)}/presign`, { uri: photo.uri, type: contentType, name }, onProgress);
  return api<MediaItem>(base(customerId), { body: { key, name } });
}

export function fileLink(ref: { message: string } | { media: string }) {
  const q = 'message' in ref ? `message=${encodeURIComponent(ref.message)}` : `media=${encodeURIComponent(ref.media)}`;
  return api<{ url: string }>(`/api/mobile/file?${q}`).then((r) => r.url);
}
