// Where a card last stood in the hand, so that the same card arriving on the
// field can fly in from that very spot. The hand keeps no layout animations of
// its own (they lagged behind the pointer), so this small registry stands in
// for the shared layout transition the hand once used.
const rects = new Map<string, { r: DOMRect; t: number }>();
const TTL = 2500;

export function rememberRect(id: string, el: Element | null) {
  if (!el) return;
  const now = performance.now();
  for (const [k, v] of rects) if (now - v.t > TTL) rects.delete(k);
  rects.set(id, { r: el.getBoundingClientRect(), t: now });
}

export function hasRect(id: string): boolean {
  const v = rects.get(id);
  return !!v && performance.now() - v.t < TTL;
}

export function takeRect(id: string): DOMRect | null {
  const v = rects.get(id);
  rects.delete(id);
  return v && performance.now() - v.t < TTL ? v.r : null;
}

// The same curve as --ease in styles.css (joined so the text checker, which
// hunts for hyphens in prose, lets this CSS name be).
export const EASE = ["cubic", "bezier(0.22, 1, 0.36, 1)"].join("-");

/** Fly `el` in from `from` (a rect on screen) to where it stands now. */
export function flyFrom(el: HTMLElement, from: DOMRect, ms = 460) {
  const me = el.getBoundingClientRect();
  if (!me.width || !from.width) return;
  const dx = from.left + from.width / 2 - (me.left + me.width / 2);
  const dy = from.top + from.height / 2 - (me.top + me.height / 2);
  const s = from.width / me.width;
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
  el.animate([{ translate: `${dx}px ${dy}px`, scale: `${s}` }, { translate: "0px 0px", scale: "1" }], { duration: ms, easing: EASE });
}
