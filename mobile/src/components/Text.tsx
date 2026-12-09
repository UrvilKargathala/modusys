import React from 'react';
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { MAX_FONT_SCALE, fonts } from '../theme/tokens';

const DIGITS = /([0-9₹]+)/;
const digit: TextStyle = { fontFamily: fonts.number };
const digitLight: TextStyle = { fontFamily: fonts.number, fontWeight: '300' };

function split(children: React.ReactNode, style: TextStyle): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === 'number') child = String(child);
    if (typeof child !== 'string' || !DIGITS.test(child)) return child;
    return child.split(DIGITS).map((part, i) =>
      i % 2 === 1 ? <RNText key={i} style={style}>{part}</RNText> : part,
    );
  });
}

export function Text({ children, style, maxFontSizeMultiplier = MAX_FONT_SCALE, ...rest }: TextProps) {
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  if (flat?.fontFamily === fonts.number) {
    return <RNText style={style} maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest}>{children}</RNText>;
  }
  return (
    <RNText style={style} maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest}>
      {split(children, flat?.fontFamily === fonts.light ? digitLight : digit)}
    </RNText>
  );
}
