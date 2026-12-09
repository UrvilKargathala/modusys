import { useCallback, useContext, useRef } from 'react';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { Animated, Easing, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

export const compact = new Animated.Value(0);
let isCompact = false;

function setCompact(next: boolean) {
  if (next === isCompact) return;
  isCompact = next;
  Animated.timing(compact, {
    toValue: next ? 1 : 0,
    duration: 200,
    easing: Easing.out(Easing.quad),
    useNativeDriver: false,
  }).start();
}

export function expandTabBar() {
  setCompact(false);
}

const THRESHOLD = 12;
const TOP_ZONE = 24;

export function useTabBarScroll() {
  const last = useRef(0);
  const insideTabs = useContext(BottomTabBarHeightContext) !== undefined;
  return useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!insideTabs) return;
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const y = contentOffset.y;
    const maxY = Math.max(0, contentSize.height - layoutMeasurement.height);
    if (y <= TOP_ZONE) {
      last.current = 0;
      setCompact(false);
      return;
    }
    if (y >= maxY) return;
    const dy = y - last.current;
    if (Math.abs(dy) < THRESHOLD) return;
    setCompact(dy > 0);
    last.current = y;
  }, [insideTabs]);
}
