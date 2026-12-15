// How long the AI generals take over each move. Kept apart from the profile so
// the match controller can read it without the UI.
export type Pace = "swift" | "measured" | "slow";
const KEY = "aspadas.pace";
export const PACE_FACTOR: Record<Pace, number> = { swift: 0.55, measured: 1, slow: 1.6 };

export function getPace(): Pace {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "swift" || v === "measured" || v === "slow") return v;
  } catch {
    /* storage unavailable */
  }
  return "measured";
}

export function setPace(p: Pace) {
  try {
    localStorage.setItem(KEY, p);
  } catch {
    /* ignore */
  }
}
