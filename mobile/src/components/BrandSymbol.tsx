// The Modusys symbol (two modules, overlap and handle cut out), copied from the brand kit's generated paths
// (web/components/shared/brand-paths.ts, built by docs/brand/kit/source/build-logos.js). Size it by height.
import React from 'react';
import Svg, { Path } from 'react-native-svg';

const VIEWBOX = "0 0 120 100";
const PATH = "M22 0H58A22 22 0 0 1 80 22V58A22 22 0 0 1 58 80H22A22 22 0 0 1 0 58V22A22 22 0 0 1 22 0Z M62 20H98A22 22 0 0 1 120 42V78A22 22 0 0 1 98 100H62A22 22 0 0 1 40 78V42A22 22 0 0 1 62 20Z M99.5 48A2.5 2.5 0 0 1 102 50.5V71.5A2.5 2.5 0 0 1 97 71.5V50.5A2.5 2.5 0 0 1 99.5 48Z";

export function BrandSymbol({ height, color }: { height: number; color: string }) {
  return (
    <Svg viewBox={VIEWBOX} height={height} width={height * 1.2} accessibilityLabel="Modusys">
      <Path d={PATH} fill={color} fillRule="evenodd" />
    </Svg>
  );
}
