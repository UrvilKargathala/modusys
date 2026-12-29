import { Alert, Linking } from 'react-native';
import { fileLink, type FileRef } from '../api/media';

export async function openFile(ref: FileRef): Promise<void> {
  try {
    await Linking.openURL(await fileLink(ref));
  } catch {
    Alert.alert("Couldn't open the file", 'Check your connection and try again.');
  }
}
