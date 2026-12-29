import React, { useState } from 'react';
import { FlatList, Image, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { imageSource } from '../api/client';
import { formatDay, formatTime, istToday } from '../lib/format';
import { colors, fonts, radius, space } from '../theme/tokens';
import { Text } from './Text';

export type ViewerPhoto = { id: string; url: string; name: string; at: string };

export function PhotoViewer({ photos, index, onClose }: { photos: ViewerPhoto[]; index: number | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const [current, setCurrent] = useState(0);
  const shown = index !== null && index >= 0;
  const item = photos[current];

  return (
    <Modal visible={shown} animationType="fade" onRequestClose={onClose} onShow={() => setCurrent(index ?? 0)} statusBarTranslucent>
      <View style={styles.viewer}>
        {shown ? (
          <FlatList
            data={photos}
            keyExtractor={(p) => p.id}
            horizontal
            pagingEnabled
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setCurrent(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item: p }) => (
              <View style={{ width, height }}>
                <Image source={imageSource(p.url)} style={styles.full} resizeMode="contain" accessibilityLabel={p.name || 'Photo'} />
              </View>
            )}
          />
        ) : null}
        <SafeAreaView style={styles.viewerChrome} edges={['top', 'bottom']} pointerEvents="box-none">
          <View style={styles.viewerTop}>
            {photos.length ? <Text style={styles.viewerCount}>{`${current + 1} / ${photos.length}`}</Text> : <View />}
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.viewerClose}>
              <X size={22} color={colors.white} />
            </Pressable>
          </View>
          {item ? (
            <View style={styles.viewerBottom}>
              {item.name ? <Text style={styles.viewerText} numberOfLines={1}>{item.name}</Text> : null}
              <Text style={styles.viewerSub}>
                {formatDay(istToday(new Date(item.at)))} · {formatTime(item.at)}
              </Text>
            </View>
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  viewer: { flex: 1, backgroundColor: colors.black },
  full: { width: '100%', height: '100%' },
  viewerChrome: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'space-between' },
  viewerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.lg },
  viewerCount: { color: colors.white, fontSize: 15, fontFamily: fonts.number, backgroundColor: colors.photoCaption, borderRadius: radius.pill, overflow: 'hidden', paddingHorizontal: space.md, paddingVertical: space.xs },
  viewerClose: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.photoCaption, alignItems: 'center', justifyContent: 'center' },
  viewerBottom: { margin: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md, gap: 2, borderRadius: radius.md, backgroundColor: colors.photoCaption },
  viewerText: { color: colors.white, fontSize: 15, fontWeight: '600' },
  viewerSub: { color: colors.onPrimaryMuted, fontSize: 13 },
});
