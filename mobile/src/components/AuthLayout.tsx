import React, { createContext, useCallback, useEffect, useRef } from 'react';
import { BrandSymbol } from './BrandSymbol';
import { Keyboard, KeyboardAvoidingView, ScrollView, StatusBar, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { Text } from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, space } from '../theme/tokens';

export const RevealFocusedField = createContext<(() => void) | null>(null);

export const AuthStyle = createContext(false);

const REVEAL_GAP = 96;

export function AuthLayout({ children }: { children: React.ReactNode }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const reveal = useCallback(() => {
    setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      const inner = scrollRef.current?.getInnerViewRef();
      if (!input || !inner) return;
      input.measureLayout(
        inner,
        (_x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - REVEAL_GAP), animated: true }),
        () => undefined,
      );
    }, 120);
  }, []);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', reveal);
    return () => sub.remove();
  }, [reveal]);

  return (
    <KeyboardAvoidingView style={styles.fill} behavior="padding">
      <StatusBar barStyle="dark-content" />
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl, minHeight: height },
        ]}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <View style={styles.brand} accessibilityElementsHidden importantForAccessibility="no">
          <View style={styles.logo}>
            <BrandSymbol height={24} color={colors.white} />
          </View>
          <View>
            <Text style={styles.wordmark}>Modusys</Text>
            <Text style={styles.company}>The Furn Projects LLP</Text>
          </View>
        </View>
        <AuthStyle.Provider value={true}>
          <RevealFocusedField.Provider value={reveal}>{children}</RevealFocusedField.Provider>
        </AuthStyle.Provider>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.xl, gap: space.lg },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl },
  logo: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: { color: colors.text, fontSize: 18, fontWeight: '700', fontFamily: fonts.body },
  company: { color: colors.textSecondary, fontSize: 12, fontFamily: fonts.body },
});
