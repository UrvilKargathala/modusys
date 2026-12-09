import type { CSSProperties } from "react";
import localFont from "next/font/local";

const raleway = localFont({
  variable: "--font-heading",
  src: [{ path: "./fonts/Raleway-Regular.ttf", weight: "400", style: "normal" }],
});

const ralewayLight = localFont({
  variable: "--font-body",
  src: [{ path: "./fonts/Raleway-Light.ttf", weight: "300", style: "normal" }],
});

const outfitLight = localFont({
  variable: "--font-number",
  src: [{ path: "./fonts/Outfit-Variable.ttf", weight: "300 400", style: "normal" }],
});

const manropeDigits = localFont({
  src: [{ path: "./fonts/Manrope-Variable.ttf", weight: "200 800", style: "normal" }],
  declarations: [{ prop: "unicode-range", value: "U+0030-0039, U+20B9" }],
  display: "swap",
  adjustFontFallback: false,
});
const withDigits = (f: { style: { fontFamily: string } }) => `${manropeDigits.style.fontFamily}, ${f.style.fontFamily}`;

const manrope = localFont({
  variable: "--font-manrope",
  src: [{ path: "./fonts/Manrope-Variable.ttf", weight: "400 600", style: "normal" }],
});

export const fontClassName = `${raleway.variable} ${ralewayLight.variable} ${outfitLight.variable} ${manrope.variable}`;
export const fontStyle = {
  "--font-heading": withDigits(raleway),
  "--font-body": withDigits(ralewayLight),
  "--font-number": withDigits(outfitLight),
} as CSSProperties;
