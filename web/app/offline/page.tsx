import { BrandSymbol } from "@/components/shared/brand-logo";

// Shown by the service worker (public/sw.js) when a page can't load: no
// internet, the server is down (502/503/504, Cloudflare 52x) or it doesn't
// answer in 15 s. Precached, so it must not depend on any Next.js chunk:
// everything that moves (wording, "Try again", the "back online" check and
// the waiting game) is plain HTML + public/offline-game.js (precached too).
// It is handed to React as raw HTML so hydration never redraws it and the
// script's changes stay put.
const BODY = `
<div class="flex flex-col items-center gap-1.5">
  <h1 id="offline-title" class="font-heading text-xl font-semibold text-grey-900">You&apos;re offline</h1>
  <p id="offline-text" class="max-w-sm text-sm font-body text-grey-500">Please check your internet connection and try again.</p>
  <p id="offline-back" hidden class="rounded-full bg-success-transparent px-3 py-1 text-xs font-body font-medium text-success">Modusys is back. Tap Try again.</p>
</div>
<div class="mt-5 w-full max-w-sm overflow-hidden rounded-2xl border border-grey-100 bg-white shadow-sm">
  <div class="flex items-center justify-between px-4 pt-3 text-xs font-body text-grey-500">
    <span class="font-medium text-grey-700">Module Stack</span>
    <span>Score <b id="game-score" class="text-grey-900">0</b> · Best <b id="game-best" class="text-grey-900">0</b></span>
  </div>
  <canvas id="offline-game" class="block h-80 w-full touch-none select-none" aria-label="Module Stack: tap or press Space to place each cabinet on the stack"></canvas>
  <p id="game-hint" class="px-4 pb-3 text-xs font-body text-grey-400">While you wait: tap (or press Space) to place each cabinet. Line them up to keep them wide.</p>
</div>
<button id="offline-retry" type="button" class="mt-5 rounded-lg bg-primary px-5 py-2 text-sm font-body font-medium text-white transition-colors hover:bg-primary/90">Try again</button>
<script src="/offline-game.js"></script>
`;

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-light px-6 py-8 text-center">
      <BrandSymbol className="mb-5 h-10 text-primary" title="Modusys" />
      <div className="flex w-full flex-col items-center" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: BODY }} />
    </div>
  );
}
