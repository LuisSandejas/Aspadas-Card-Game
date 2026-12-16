// Dragging cards from the hand. Plain pointer events rather than a motion
// library's drag: the card in the hand never moves (so nothing can be left
// behind, half-dragged or invisible, over the hand); a light copy follows
// the pointer, moved straight on the page without a render per frame.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CardFace } from "./Card";

/** Pixels a pointer may wander before a press becomes a drag. */
const SLOP = 7;

interface Press {
  card: string;
  k: string;
  id: number;
  x: number;
  y: number;
  ox: number;
  oy: number;
  w: number;
  live: boolean;
}

export interface HandDrag {
  /** The card being dragged, if any. */
  drag: string | null;
  /** The drop zone under the pointer. */
  over: string | null;
  /** Spread onto each hand slot. */
  bind: (card: string, k: string) => { onPointerDown: (e: React.PointerEvent) => void };
  /** True just after a drag, so the click that follows is not taken for a tap. */
  justDragged: () => boolean;
  ghost: JSX.Element | null;
}

/** What lies under the pointer, outside the hand. */
export function dropAt(x: number, y: number): string | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (el.closest(".hand, .drag-ghost")) continue;
    const z = el.closest("[data-drop]");
    if (z) return z.getAttribute("data-drop");
  }
  return null;
}

export function useHandDrag(enabled: boolean, onDrop: (card: string, target: string | null) => void): HandDrag {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const press = useRef<Press | null>(null);
  const ghostEl = useRef<HTMLDivElement | null>(null);
  const pos = useRef({ x: 0, y: 0 });
  const raf = useRef(0);
  const lastDrag = useRef(0);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const off = useRef<() => void>(() => {});

  const place = () => {
    const p = press.current;
    const g = ghostEl.current;
    if (!p || !g) return;
    g.style.transform = `translate3d(${pos.current.x - p.ox}px, ${pos.current.y - p.oy}px, 0) rotate(-3deg) scale(1.06)`;
  };

  const finish = useCallback((drop: boolean) => {
    off.current();
    off.current = () => {};
    cancelAnimationFrame(raf.current);
    const p = press.current;
    press.current = null;
    if (p?.live) {
      lastDrag.current = Date.now();
      const t = drop ? dropAt(pos.current.x, pos.current.y) : null;
      setDrag(null);
      setOver(null);
      if (drop) dropRef.current(p.card, t);
    }
  }, []);

  // Turn over, or the table went away: let go of anything held.
  useEffect(() => {
    if (!enabled && press.current) finish(false);
  }, [enabled, finish]);
  useEffect(() => () => finish(false), [finish]);

  useLayoutEffect(() => {
    if (drag) place();
  }, [drag]);

  const bind = (card: string, k: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (!enabled || e.button !== 0 || press.current) return;
      if ((e.target as HTMLElement).closest(".act-bar")) return;
      const el = (e.currentTarget as HTMLElement).querySelector(".card") as HTMLElement | null;
      const r = (el ?? (e.currentTarget as HTMLElement)).getBoundingClientRect();
      press.current = { card, k, id: e.pointerId, x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, w: r.width, live: false };
      pos.current = { x: e.clientX, y: e.clientY };
      const move = (ev: PointerEvent) => {
        const p = press.current;
        if (!p || ev.pointerId !== p.id) return;
        pos.current = { x: ev.clientX, y: ev.clientY };
        if (!p.live) {
          if (Math.hypot(ev.clientX - p.x, ev.clientY - p.y) < SLOP) return;
          p.live = true;
          setDrag(p.card);
        }
        ev.preventDefault();
        cancelAnimationFrame(raf.current);
        raf.current = requestAnimationFrame(() => {
          place();
          const t = dropAt(pos.current.x, pos.current.y);
          setOver((o) => (o === t ? o : t));
        });
      };
      const up = (ev: PointerEvent) => {
        if (press.current && ev.pointerId === press.current.id) finish(true);
      };
      const cancel = (ev: PointerEvent) => {
        if (press.current && ev.pointerId === press.current.id) finish(false);
      };
      const key = (ev: KeyboardEvent) => ev.key === "Escape" && finish(false);
      const blur = () => finish(false);
      window.addEventListener("pointermove", move, { passive: false });
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      window.addEventListener("keydown", key);
      window.addEventListener("blur", blur);
      off.current = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        window.removeEventListener("keydown", key);
        window.removeEventListener("blur", blur);
      };
    },
  });

  const p = press.current;
  const ghost =
    drag && p
      ? createPortal(
          <div className="drag-ghost" ref={ghostEl} style={{ ["--cw" as string]: `${p.w}px` }}>
            <div className="card">
              <CardFace k={p.k} />
            </div>
          </div>,
          document.body,
        )
      : null;

  return { drag, over, bind, justDragged: () => Date.now() - lastDrag.current < 350, ghost };
}
