import { useLayoutEffect, useRef } from "react";

/**
 * Keeps a box as tall as its last result while the next one loads. Without it
 * the page shrinks to the loader's height and grows back, and a visitor who had
 * scrolled down is carried up and left there. The hold ends when there is
 * something new to show, whatever its height.
 */
export function useHeldHeight<T extends HTMLElement>(loading: boolean) {
  const box = useRef<T>(null);
  const lastHeight = useRef(0);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (loading) {
      el.style.minHeight = lastHeight.current ? `${lastHeight.current}px` : "";
      return;
    }
    el.style.minHeight = "";
    // A result keeps growing after it lands, as its pictures and sections come in.
    const measure = () => {
      lastHeight.current = el.offsetHeight;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading]);

  return box;
}
