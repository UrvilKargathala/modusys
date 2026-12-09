import { Linking } from 'react-native';
import { fileLink } from '../api/media';

export async function openFile(ref: { message: string } | { media: string }): Promise<void> {
  try {
    await Linking.openURL(await fileLink(ref));
  } catch {
  }
}
