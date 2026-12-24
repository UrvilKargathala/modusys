"use client";

import { useEffect, useRef } from "react";
import { useSnow } from "@/lib/layout/snow";
import { flakeCount } from "@/lib/layout/snow-season";

const BURST_SECONDS = 10;
const FADE_SECONDS = 2;

type Flake = { x: number; y: number; r: number; speed: number; sway: number; phase: number; alpha: number; spin: number; crystal: boolean };

function crystalPath() {
  const path = new Path2D();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const at = (d: number, turn: number, length: number) => [Math.cos(a) * d + Math.cos(a + turn) * length, Math.sin(a) * d + Math.sin(a + turn) * length] as const;
    path.moveTo(0, 0);
    path.lineTo(...at(1, 0, 0));
    for (const d of [0.42, 0.7]) {
      for (const turn of [Math.PI / 3, -Math.PI / 3]) {
        path.moveTo(...at(d, 0, 0));
        path.lineTo(...at(d, turn, 0.28));
      }
    }
  }
  return path;
}

function SnowCanvas({ burst }: { burst: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    let elapsed = 0;
    let played = false;
    let width = 0;
    let height = 0;
    let colour = "";
    let colourAt = -1;
    let flakes: Flake[] = [];
    const crystal = crystalPath();

    const flake = (): Flake => {
      const depth = Math.random();
      const big = Math.random() < 0.35;
      return {
        x: Math.random() * width,
        y: burst ? -Math.random() * height * 0.7 : Math.random() * height,
        r: big ? 6 + depth * 6 : 1 + depth * 1.8,
        speed: (45 + depth * 75) * (burst ? 1.6 : 1),
        sway: 8 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        alpha: big ? 0.7 + depth * 0.3 : 0.4 + depth * 0.5,
        spin: (Math.random() - 0.5) * 0.9,
        crystal: big,
      };
    };
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const before = width;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const count = flakeCount(width, height);
      if (before) for (const f of flakes) f.x *= width / before;
      flakes = flakes.slice(0, count);
      while (flakes.length < count) flakes.push(flake());
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      flakes = [];
      canvas.style.display = "none";
    };
    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;
      if (reduced.matches || (burst && elapsed >= BURST_SECONDS)) return stop();
      if (elapsed - colourAt > 0.5 || colourAt < 0) {
        colour = getComputedStyle(canvas).color;
        colourAt = elapsed;
      }
      const fade = burst ? Math.min(1, (BURST_SECONDS - elapsed) / FADE_SECONDS) : 1;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = colour;
      ctx.strokeStyle = colour;
      ctx.lineCap = "round";
      for (const f of flakes) {
        f.y += f.speed * dt;
        if (f.y > height + 14) {
          f.y = -14;
          f.x = Math.random() * width;
        }
        ctx.globalAlpha = f.alpha * fade;
        const x = f.x + Math.sin(elapsed + f.phase) * f.sway;
        if (f.crystal) {
          ctx.save();
          ctx.translate(x, f.y);
          ctx.rotate(f.phase + elapsed * f.spin);
          ctx.scale(f.r, f.r);
          ctx.lineWidth = 1.3 / f.r;
          ctx.stroke(crystal);
          ctx.restore();
          continue;
        }
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    const start = () => {
      if (frame || document.hidden || reduced.matches || (burst && played)) return;
      played = true;
      elapsed = 0;
      colourAt = -1;
      canvas.style.display = "block";
      resize();
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const onResize = () => {
      if (frame) resize();
    };

    start();
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", start);
    reduced.addEventListener("change", start);
    return () => {
      stop();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", start);
      reduced.removeEventListener("change", start);
    };
  }, [burst]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      data-snowfall
      style={{ display: "none" }}
      className="pointer-events-none fixed inset-0 z-40 h-full w-full text-primary-400 dark:text-white print:hidden"
    />
  );
}

export function Snowfall({ burst = false }: { burst?: boolean }) {
  const { on } = useSnow();
  return on ? <SnowCanvas burst={burst} /> : null;
}
