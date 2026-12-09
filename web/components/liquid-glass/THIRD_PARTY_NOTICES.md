# Third-party notices — liquid-glass

Parts of `web/components/liquid-glass/` are copied or ported from the projects below. Their notices live here because the codebase keeps no code comments. Keep this file with the code; it must ship with any copy of these files.

## Distortion Waves 0.1.0 — Jakub Antalik

Files: `glass-wave-model.ts`, `glass-wave-renderer.ts`. Taken whole from Distortion Waves 0.1.0 (libraries.dev/waves, github.com/Jakubantalik/Libraries.dev, `packages/distortion-waves`). Only the formatting is changed, plus one option of ours in the renderer (`release`, `uRelease` in the shader).

```
MIT License. Copyright (c) 2026 Jakub Antalik.
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge, publish, distribute,
sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions: The above copyright notice and this
permission notice shall be included in all copies or substantial portions of the Software.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Other sources (MIT unless stated)

| Source | Used in |
|---|---|
| liquid-glass kit — https://github.com/bilalgursen/liquid-glass (MIT) | `engine.ts`, `dom-snapshot.ts`, `glass-accordion.tsx` and the other `glass-*` components marked "copy verbatim" |
| Glass HQ liquid-glass 0.0.2 — https://github.com/Glass-HQ/liquid-glass (MIT) | light, pull and menu "grow" motion values in `engine.ts` |
| Liquid Glass Studio (MIT) | glass fusion / cohesion in `engine.ts` |
| Glisse — https://github.com/0kzh/glisse (MIT) | bezel bend and rim light in `engine.ts`; tint, frost and saturation in `glass-card.tsx` |
| glimm — glimm.dev, Noman Ijaz (MIT) | `glass-gather.ts`, `glass-sweep.ts`, `glass-action-button.tsx` |
| Lué Studio contact form — lue.studio/contact | input shake and error pill in `glass-input.tsx` |
| Chánh Đại's Apple Accordion — chanhdai.com/components/apple-accordion | pill motion in `glass-accordion.tsx` |
| Skiper UI "Bouncy accordion" — skiper-ui.com/v1/skiper103 | tile motion in `glass-accordion.tsx` |
