// Player profile and progression, kept in this browser (localStorage).
import { COMMANDS, type CommandId } from "../engine/generals";
import { CAMPAIGN, RANKS } from "./story";
import type { CardSetId } from "../ui/art/sets";

export interface Profile {
  v: 1;
  name: string;
  portrait: number;
  xp: number;
  commands: CommandId[];
  chosenCommand: CommandId;
  campaign: string[];
  stats: { matches: number; wins: number; losses: number; draws: number; roundsWon: number; flawless: number; bestStreak: number; streak: number };
  daily: { date: string; streak: number; best: number; won: boolean };
  medals: string[];
  seenTutorial: boolean;
  hints: boolean;
  /** Which deck of art to draw: the islands (default) or the old empire. */
  cardSet: CardSetId;
  /** Developer access on this browser: every chapter and every Command open. */
  dev?: boolean;
}

const KEY = "aspadas.profile.v1";

export function defaultProfile(): Profile {
  return {
    v: 1,
    name: "Traveler",
    portrait: 0,
    xp: 0,
    commands: ["archives"],
    chosenCommand: "archives",
    campaign: [],
    stats: { matches: 0, wins: 0, losses: 0, draws: 0, roundsWon: 0, flawless: 0, bestStreak: 0, streak: 0 },
    daily: { date: "", streak: 0, best: 0, won: false },
    medals: [],
    seenTutorial: false,
    hints: true,
    cardSet: "kapuluan",
  };
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const { defaultRules: _old, ...saved } = JSON.parse(raw);
      const p: Profile = { ...defaultProfile(), ...saved };
      // Commands earned under the old road of the tale.
      const earned: [string, CommandId][] = [["c1", "siege"], ["c2", "felling"], ["c6", "seal"]];
      for (const [ch, c] of earned) if (p.campaign.includes(ch) && !p.commands.includes(c)) p.commands = [...p.commands, c];
      return withDev(p);
    }
  } catch {
    /* storage unavailable */
  }
  return defaultProfile();
}

export function saveProfile(p: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export function rankOf(xp: number) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1];
  return { index: i, title: cur.title, next: next?.title ?? null, progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1, toNext: next ? next.xp - xp : 0 };
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dailySeed(date = today()): number {
  let h = 2166136261;
  for (const ch of date) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export const MEDALS: Record<string, { name: string; text: string }> = {
  first: { name: "First Blood", text: "Win your first match." },
  flawless: { name: "Unbroken", text: "Win a match by two rounds to none." },
  comeback: { name: "Against the Tide", text: "Win after losing the first round." },
  jokerWin: { name: "Through the Fire", text: "Win a round in which you played a Joker." },
  kingslayer: { name: "Kingslayer", text: "Strike down an enemy King with a Queen." },
  blessed: { name: "Twice Blessed", text: "Hold a Blessed card worth 10 power or more." },
  spymaster: { name: "Master of Whispers", text: "Send forth 3 Aces in one match." },
  regent: { name: "The New Dawn", text: "Cast down the Pale Regent." },
  daily3: { name: "Watch at Dawn", text: "Win the Daily Skirmish three days running." },
  warlord: { name: "Bane of Warlords", text: "Defeat a general of Warlord strength in Skirmish." },
  frugal: { name: "Iron Purse", text: "Win the first round while playing 3 cards or fewer." },
};

/** With developer access, every Command is open (earned ones stay recorded as they were). */
export function withDev(p: Profile): Profile {
  if (!p.dev) return p;
  const all = Object.keys(COMMANDS) as CommandId[];
  return all.every((c) => p.commands.includes(c)) ? p : { ...p, commands: [...p.commands, ...all.filter((c) => !p.commands.includes(c))] };
}

/** Turning developer access off leaves only the Commands earned on the road of the tale. */
export function withoutDev(p: Profile): Profile {
  const earned = new Set<CommandId>(["archives"]);
  for (const ch of CAMPAIGN) if (ch.unlocks && p.campaign.includes(ch.id)) earned.add(ch.unlocks as CommandId);
  const commands = [...earned];
  return { ...p, dev: false, commands, chosenCommand: commands.includes(p.chosenCommand) ? p.chosenCommand : "archives" };
}

// The developer key is checked against its SHA-256 hash, so the key itself is not in the code.
const DEV_HASH = "77b0eb2688d244ee6102f94647993560655e9ed06079a932151bd4326ff5f0a8";

/** Reads ?dev=<key> (or ?dev=off) from the address once, then removes it from the address bar. */
export async function devFromUrl(): Promise<boolean | null> {
  try {
    const url = new URL(location.href);
    const key = url.searchParams.get("dev");
    if (key === null) return null;
    url.searchParams.delete("dev");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    if (key === "off") return false;
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    return hex === DEV_HASH ? true : null;
  } catch {
    return null;
  }
}
