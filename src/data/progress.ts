// Player profile & progression, kept in this browser (localStorage).
import type { CommandId } from "../engine/generals";
import { RANKS } from "./story";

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
  defaultRules: "war" | "classic";
}

const KEY = "aspadas.profile.v1";

export function defaultProfile(): Profile {
  return {
    v: 1,
    name: "Commander",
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
    defaultRules: "war",
  };
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaultProfile(), ...JSON.parse(raw) };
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
  flawless: { name: "Flawless Campaign", text: "Win a match 2–0." },
  comeback: { name: "Against the Tide", text: "Win after losing the first round." },
  jokerWin: { name: "Scorched Victory", text: "Win a round in which you played a Joker." },
  kingslayer: { name: "Kingslayer", text: "Strike down an enemy King with an Officer." },
  blessed: { name: "Twice Blessed", text: "Have a Blessed card worth 10 or more power." },
  spymaster: { name: "Spymaster", text: "Plant 3 Spies in one match." },
  regent: { name: "The New Dawn", text: "Defeat the Pale Regent." },
  daily3: { name: "Dawn Patrol", text: "Win the Daily Skirmish 3 days in a row." },
  warlord: { name: "Warlord Slayer", text: "Defeat a Warlord-level general in Skirmish." },
  frugal: { name: "Iron Purse", text: "Win round 1 while playing 3 or fewer cards." },
};
