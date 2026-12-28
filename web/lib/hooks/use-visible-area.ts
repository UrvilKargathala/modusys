"use client";

import { useEffect, useState, type CSSProperties } from "react";

export function useVisibleArea(on: boolean): CSSProperties | undefined {
  const [area, setArea] = useState<CSSProperties>();
  useEffect(() => {
    const view = window.visualViewport;
    if (!on || !view) return;
    const measure = () => setArea({ "--area-height": `${view.height}px`, "--area-top": `${view.offsetTop}px` } as CSSProperties);
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
      setArea(undefined);
    };
  }, [on]);
  return area;
}
