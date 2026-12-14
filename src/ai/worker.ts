// Web Worker running the Warlord's Monte Carlo search off the main thread,
// so animations stay at 60 fps while the AI thinks.
import { makeRng, warlordAction } from "./ai";

self.onmessage = (e: MessageEvent) => {
  const { id, view, seat, seed, budget } = e.data;
  try {
    const action = warlordAction(view, seat, makeRng(seed), budget);
    (self as any).postMessage({ id, action });
  } catch (err) {
    (self as any).postMessage({ id, error: String(err) });
  }
};
