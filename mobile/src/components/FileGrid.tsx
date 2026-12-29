import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { FileText, Play } from 'lucide-react-native';
import type { CardFile } from '@shared/team-chat';
import { imageSource } from '../api/client';
import { openFile } from '../lib/files';
import { colors, radius, space, type } from '../theme/tokens';
import { PhotoViewer } from './PhotoViewer';
import { Text } from './Text';

export function FileGrid({ files, at }: { files: CardFile[]; at: string }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const photos = files.filter((f) => f.type === 'image');
  return (
    <View style={styles.grid}>
      {files.map((f) => {
        const Icon = f.type === 'video' ? Play : FileText;
        return (
          <Pressable
            key={f.id}
            accessibilityRole="button"
            accessibilityLabel={`Open ${f.name}`}
            onPress={() => (f.type === 'image' ? setViewing(photos.indexOf(f)) : openFile({ path: f.url }))}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
          >
            {f.type === 'image' ? (
              <Image source={imageSource(f.url)} style={styles.image} />
            ) : (
              <>
                <Icon size={20} color={colors.primary} strokeWidth={1.5} />
                <Text style={[type.small, styles.name]} numberOfLines={2}>{f.name}</Text>
              </>
            )}
          </Pressable>
        );
      })}
      <PhotoViewer photos={photos.map((f) => ({ id: f.id, url: f.url, name: f.name, at }))} index={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs + 2 },
  tile: { width: 84, height: 84, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.greyTint, alignItems: 'center', justifyContent: 'center', gap: space.xs, padding: space.xs },
  image: { ...StyleSheet.absoluteFill },
  name: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
