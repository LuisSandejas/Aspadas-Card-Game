// Top-level app: screens, match setup, rewards and progression.
import { AnimatePresence } from "framer-motion";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { CAMPAIGN, GENERALS, PLAYER_PORTRAITS, type Chapter } from "../data/story";
import { dailySeed, devFromUrl, loadProfile, saveProfile, today, withDev, withoutDev, type Profile } from "../data/progress";
import { LocalMatch, type MatchClient, type MatchMeta, type SeatInfo } from "../game/match";
import { clearBattle, clearGuest, loadBattle, loadGuest, saveBattle, wasLive, type GuestSave, type SavedBattle, type SavedCtx } from "../game/save";
import { HostLobby } from "../net/lobby";
import { openTransport } from "../net/transport";
import type { CommandId } from "../engine/generals";
import type { Level } from "../ai/ai";
import { Battle, type BattleStats, type Outcome } from "./Battle";
import { Title, type Dest } from "./screens/Title";
import { Campaign } from "./screens/Campaign";
import { Skirmish, type SkirmishOpts } from "./screens/Skirmish";
import { Friends, type HotseatOpts } from "./screens/Friends";
import { Codex } from "./screens/Codex";
import { HowTo, Results, Settings, type Reward } from "./screens/Meta";
import { audio } from "./audio";
import { CardSetProvider } from "./art/sets";
import { AtlasImage } from "./art/AtlasImage";

type Ctx =
  | { kind: "campaign"; ch: Chapter }
  | { kind: "skirmish"; o: SkirmishOpts }
  | { kind: "daily" }
  | { kind: "training" }
  | { kind: "hotseat"; o: HotseatOpts }
  | { kind: "online" };

type ScreenState =
  | { k: "title" | "campaign" | "skirmish" | "codex" | "settings" | "howto" }
  | { k: "friends"; rejoin?: GuestSave | null }
  | { k: "battle"; client: MatchClient; ctx: Ctx; dispose?: () => void; id: number; stats?: BattleStats | null }
  | { k: "results"; reward: Reward; ctx: Ctx };

const LEVEL_XP: Record<Level, number> = { recruit: 1, veteran: 1.3, warlord: 1.7 };
const DAILY_FOES = ["garza", "rodrigo", "ysabel", "ines", "anselmo", "sombra"];

function toSaved(ctx: Ctx): SavedCtx {
  switch (ctx.kind) {
    case "campaign":
      return { kind: "campaign", chapterId: ctx.ch.id };
    case "skirmish":
      return { kind: "skirmish", o: ctx.o };
    case "hotseat":
      return { kind: "hotseat", o: ctx.o };
    default:
      return { kind: ctx.kind };
  }
}

function fromSaved(c: SavedCtx): Ctx | null {
  if (c.kind === "campaign") {
    const ch = CAMPAIGN.find((x) => x.id === c.chapterId);
    return ch ? { kind: "campaign", ch } : null;
  }
  return c as Ctx;
}

/** A line for the title screen about the battle that waits to be resumed. */
function resumeLine(b: SavedBattle): string {
  const foes = b.meta.seats.filter((_, i) => b.state.seats[i]?.team !== b.state.seats[b.me]?.team);
  const who = foes.length === 1 ? foes[0].name : foes.map((x) => x.name.split(" ")[0]).join(" & ");
  return `Against ${who} · round ${b.state.round} of ${b.state.rules.maxRounds}`;
}

function yesterday(): string {
  const d = new Date(Date.now() - 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function App() {
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [screen, setScreen] = useState<ScreenState>({ k: "title" });
  const bid = useRef(0);
  // A battle left unfinished in this browser (offered on the title screen).
  const [saved, setSaved] = useState<SavedBattle | null>(() => {
    const b = loadBattle();
    return b && b.ctx.kind !== "online" ? b : null;
  });
  // The medal tally of the battle on the table, saved along with it.
  const ui = useRef<BattleStats | null>(null);
  const writer = useRef<(() => void) | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const update = useCallback((f: (p: Profile) => Profile) => {
    setProfile((p) => {
      const n = f(p);
      saveProfile(n);
      return n;
    });
  }, []);

  // Developer access: open the game once with ?dev=<key> (or ?dev=off to turn it off).
  useEffect(() => {
    devFromUrl().then((on) => {
      if (on === true) update((p) => withDev({ ...p, dev: true }));
      else if (on === false) update((p) => withoutDev(p));
    });
  }, [update]);

  // unlock audio on the first gesture
  useEffect(() => {
    const go = () => {
      audio.unlock();
      audio.setMusic(true);
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
    window.addEventListener("pointerdown", go);
    window.addEventListener("keydown", go);
    return () => {
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
  }, []);

  // the music follows the scene: calm airs on the menus and the map, others at war
  useEffect(() => {
    if (screen.k === "results") return;
    if (screen.k === "battle") {
      const c = screen.ctx;
      const boss = (c.kind === "campaign" && c.ch.foe === "sombra") || (c.kind === "skirmish" && c.o.foe === "sombra" && c.o.level === "warlord");
      audio.setScene(boss ? "boss" : "battle");
    } else audio.setScene(screen.k === "campaign" ? "map" : "menu");
  }, [screen]);

  const me = (): SeatInfo => ({
    name: profile.name,
    portrait: PLAYER_PORTRAITS[profile.portrait] ?? PLAYER_PORTRAITS[0],
    command: profile.chosenCommand,
    ctl: { kind: "local" },
  });
  const general = (id: string, level: Level): SeatInfo => {
    const g = GENERALS[id];
    return { name: g.name, portrait: g.portrait, generalId: id, command: g.command, ctl: { kind: "ai", level } };
  };

  /** Save the battle after every move, so a refresh can pick it up again. */
  const keep = (m: LocalMatch, ctx: Ctx, host?: HostLobby) => {
    const write = () => saveBattle({ state: m.s, meta: m.meta, me: m.me, ctx: toSaved(ctx), ui: ui.current, host: host?.saveInfo() });
    m.onChange = write;
    if (host) host.onSeatsChanged = write;
    writer.current = write;
    return write;
  };

  const launch = (meta: MatchMeta, ctx: Ctx) => {
    const m = new LocalMatch(meta);
    ui.current = null;
    keep(m, ctx);
    setSaved(null);
    m.start();
    audio.play("shuffle");
    setScreen({ k: "battle", client: m, ctx, id: ++bid.current });
  };

  const resume = (b: SavedBattle) => {
    const ctx = fromSaved(b.ctx);
    if (!ctx) {
      clearBattle();
      setSaved(null);
      return;
    }
    try {
      const m = new LocalMatch(b.meta, { state: b.state, me: b.me });
      ui.current = (b.ui as BattleStats) ?? null;
      keep(m, ctx);
      setSaved(null);
      m.start();
      audio.play("shuffle");
      setScreen({ k: "battle", client: m, ctx, id: ++bid.current, stats: ui.current });
    } catch (e) {
      console.warn("the saved battle could not be restored", e);
      clearBattle();
      setSaved(null);
    }
  };

  const resumeHost = async (b: SavedBattle) => {
    const h = b.host!;
    try {
      const t = await openTransport(h.code);
      const lobby = await HostLobby.resume(t, h, b.meta, b.state, b.me);
      const m = lobby.match!;
      const ctx: Ctx = { kind: "online" };
      ui.current = (b.ui as BattleStats) ?? null;
      keep(m, ctx, lobby)();
      setScreen({ k: "battle", client: m, ctx, dispose: () => lobby.dispose(), id: ++bid.current, stats: ui.current });
    } catch (e) {
      console.warn("the hosted battle could not be restored", e);
      clearBattle();
    }
  };

  // A refresh in the middle of a battle: go straight back to it.
  useEffect(() => {
    if (!wasLive()) {
      const g = loadGuest();
      if (g) setScreen({ k: "friends", rejoin: g });
      return;
    }
    const b = loadBattle();
    if (b && b.ctx.kind === "online" && b.host) resumeHost(b);
    else if (b && b.ctx.kind !== "online") resume(b);
    else {
      const g = loadGuest();
      if (g) setScreen({ k: "friends", rejoin: g });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const start = (ctx: Ctx) => {
    switch (ctx.kind) {
      case "campaign": {
        const ch = ctx.ch;
        launch({ mode: "campaign", rulesId: "war", seats: [me(), general(ch.foe, ch.level)], chapterId: ch.id, foeBonus: ch.foeBonus }, ctx);
        break;
      }
      case "training":
        launch({ mode: "tutorial", rulesId: "war", seats: [me(), general("garza", "recruit")] }, ctx);
        break;
      case "daily": {
        const seed = dailySeed();
        const foe = DAILY_FOES[seed % DAILY_FOES.length];
        launch({ mode: "daily", rulesId: "war", seats: [me(), general(foe, "veteran")], seed }, ctx);
        break;
      }
      case "skirmish": {
        const o = ctx.o;
        const others = Object.keys(GENERALS).filter((x) => x !== o.foe);
        const seats = o.format === 2 ? [me(), general(o.foe, o.level)] : [me(), general(o.foe, o.level), general(others[0], o.level === "warlord" ? "veteran" : o.level), general(others[1], o.level)];
        launch({ mode: "skirmish", rulesId: "war", seats }, ctx);
        break;
      }
      case "hotseat": {
        const o = ctx.o;
        const cmds: CommandId[] = ["archives", "siege", "tribute", "sanctuary"];
        const hum = (i: number): SeatInfo => ({ name: o.names[i], portrait: PLAYER_PORTRAITS[(profile.portrait + i) % PLAYER_PORTRAITS.length], command: cmds[i], ctl: { kind: "local" } });
        const seats =
          o.format === "1v1"
            ? [hum(0), hum(1)]
            : o.format === "2v2"
              ? [hum(0), hum(1), hum(2), hum(3)]
              : [hum(0), general("rodrigo", "veteran"), hum(2), general("ysabel", "veteran")];
        launch({ mode: "hotseat", rulesId: "war", seats }, ctx);
        break;
      }
      case "online":
        break;
    }
  };

  const finish = (o: Outcome, ctx: Ctx) => {
    // The battle is over: nothing is left to resume.
    writer.current = null;
    clearBattle();
    if (ctx.kind === "online") clearGuest();
    ui.current = null;
    const v = o.view;
    const won = o.result === "win";
    const myRounds = v.results.filter((r) => r.winner === o.myTeam).length;
    const theirRounds = v.results.filter((r) => r.winner !== null && r.winner !== o.myTeam).length;
    const rounds = `Rounds won: ${myRounds} to ${theirRounds}`;
    const level: Level = ctx.kind === "campaign" ? ctx.ch.level : ctx.kind === "skirmish" ? ctx.o.level : ctx.kind === "daily" ? "veteran" : "recruit";
    let xp = 0;
    const lines: string[] = [];
    let outro: string | null = null;
    let unlocked: CommandId | null = null;
    const newMedals: string[] = [];
    const scored = ctx.kind !== "hotseat";
    if (ctx.kind === "hotseat") xp = 25;
    else {
      xp = (won ? 100 : o.result === "draw" ? 40 : o.conceded ? 10 : 30) + o.stats.roundsWon * 15;
      xp = Math.round(xp * (ctx.kind === "online" ? 1.3 : LEVEL_XP[level]) * (ctx.kind === "daily" && won ? 1.5 : 1));
    }
    const foeSeat = v.seats.find((p) => p.team !== o.myTeam)!;
    const meta = (screen as { client?: MatchClient }).client?.snap().meta;
    const gid = meta?.seats[foeSeat.seat]?.generalId;
    if (gid && !o.conceded) outro = `“${won ? GENERALS[gid].lines.lose : GENERALS[gid].lines.win}” So speaks ${GENERALS[gid].name}.`;

    const p = profileRef.current;
    {
      const n: Profile = { ...p, xp: p.xp + xp, stats: { ...p.stats }, daily: { ...p.daily }, medals: [...p.medals], campaign: [...p.campaign], commands: [...p.commands] };
      const award = (id: string, cond: boolean) => {
        if (cond && scored && !n.medals.includes(id)) {
          n.medals.push(id);
          newMedals.push(id);
        }
      };
      if (scored) {
        n.stats.matches++;
        if (won) {
          n.stats.wins++;
          n.stats.streak++;
          n.stats.bestStreak = Math.max(n.stats.bestStreak, n.stats.streak);
          if (theirRounds === 0) n.stats.flawless++;
        } else {
          if (o.result === "draw") n.stats.draws++;
          else n.stats.losses++;
          n.stats.streak = 0;
        }
        n.stats.roundsWon += o.stats.roundsWon;
      }
      if (ctx.kind === "campaign" && won) {
        if (!n.campaign.includes(ctx.ch.id)) n.campaign.push(ctx.ch.id);
        const u = ctx.ch.unlocks as CommandId | undefined;
        if (u && !n.commands.includes(u)) {
          n.commands.push(u);
          unlocked = u;
        }
        outro = ctx.ch.outro;
        const next = CAMPAIGN[CAMPAIGN.findIndex((c) => c.id === ctx.ch.id) + 1];
        if (next) lines.push(`The road leads on to ${next.place}.`);
        else lines.push("The tale is told, and the islands greet a new dawn.");
      }
      if (ctx.kind === "daily") {
        const t = today();
        if (won && !(n.daily.date === t && n.daily.won)) {
          n.daily.streak = n.daily.won && n.daily.date === yesterday() ? n.daily.streak + 1 : 1;
          n.daily.best = Math.max(n.daily.best, n.daily.streak);
          n.daily.won = true;
          n.daily.date = t;
          lines.push(`Days won in a row: ${n.daily.streak}. A new siege begins at dawn.`);
        } else if (!won && n.daily.date !== t) {
          lines.push("You may try the siege of the day as often as you wish until nightfall.");
        }
      }
      award("first", won);
      award("flawless", won && theirRounds === 0);
      award("comeback", won && o.stats.lostFirst);
      award("jokerWin", o.stats.jokerRoundWin);
      award("kingslayer", o.stats.kingslayer);
      award("blessed", o.stats.blessed10);
      award("spymaster", o.stats.spies >= 3);
      award("regent", won && ctx.kind === "campaign" && ctx.ch.id === "c6");
      award("daily3", n.daily.streak >= 3);
      award("warlord", won && ctx.kind === "skirmish" && ctx.o.level === "warlord");
      award("frugal", o.stats.frugal);
      update(() => n);
    }
    if (screen.k === "battle") screen.dispose?.();
    setScreen({
      k: "results",
      ctx,
      reward: { result: o.result, conceded: o.conceded, xp, xpBefore: p.xp, medals: newMedals, unlocked, outro, lines, rounds },
    });
  };

  const go = (d: Dest) => {
    if (d === "resume") {
      if (saved) resume(saved);
    } else if (d === "daily") start({ kind: "daily" });
    else setScreen({ k: d });
  };

  const setCommand = (c: CommandId) => update((p) => ({ ...p, chosenCommand: c }));
  const back = () => setScreen({ k: "title" });

  let body: React.ReactNode = null;
  switch (screen.k) {
    case "title":
      body = <Title key="title" profile={profile} go={go} resume={saved ? resumeLine(saved) : null} />;
      break;
    case "campaign":
      body = <Campaign key="campaign" profile={profile} onBack={back} setCommand={setCommand} onStart={(ch) => start({ kind: "campaign", ch })} />;
      break;
    case "skirmish":
      body = <Skirmish key="skirmish" profile={profile} onBack={back} setCommand={setCommand} onStart={(o) => start({ kind: "skirmish", o })} />;
      break;
    case "friends":
      body = (
        <Friends
          key="friends"
          profile={profile}
          rejoin={screen.rejoin}
          onBack={back}
          onHotseat={(o) => start({ kind: "hotseat", o })}
          onOnline={(client, dispose, lobby) => {
            const ctx: Ctx = { kind: "online" };
            ui.current = null;
            writer.current = null;
            // The host keeps the whole battle; a guest keeps only its seat token.
            if (lobby instanceof HostLobby && client instanceof LocalMatch) keep(client, ctx, lobby)();
            setScreen({ k: "battle", client, ctx, dispose, id: ++bid.current });
          }}
        />
      );
      break;
    case "codex":
      body = <Codex key="codex" onBack={back} />;
      break;
    case "settings":
      body = <Settings key="settings" profile={profile} update={update} onBack={back} />;
      break;
    case "howto":
      body = <HowTo key="howto" onBack={back} onTrain={() => start({ kind: "training" })} />;
      break;
    case "battle": {
      const s = screen;
      body = (
        <Battle
          key={`b${s.id}`}
          client={s.client}
          hints={profile.hints && (s.ctx.kind !== "online" || true)}
          resumeStats={s.stats}
          onStats={(st) => {
            ui.current = st;
            writer.current?.();
          }}
          onEnd={(o) => {
            s.client.dispose();
            finish(o, s.ctx);
          }}
        />
      );
      break;
    }
    case "results": {
      const s = screen;
      const ctx = s.ctx;
      let again: (() => void) | undefined;
      let label = "Play once more";
      if (ctx.kind === "campaign") {
        const i = CAMPAIGN.findIndex((c) => c.id === ctx.ch.id);
        if (s.reward.result === "win" && CAMPAIGN[i + 1]) {
          label = "Onward";
          again = () => setScreen({ k: "campaign" });
        } else if (s.reward.result !== "win") {
          label = "Try once more";
          again = () => start(ctx);
        }
      } else if (ctx.kind === "training") {
        label = "To the Campaign";
        again = () => setScreen({ k: "campaign" });
      } else if (ctx.kind === "online") {
        label = "Back to your companions";
        again = () => setScreen({ k: "friends" });
      } else again = () => start(ctx);
      body = <Results key="results" reward={s.reward} onMenu={back} onAgain={again} againLabel={label} />;
      break;
    }
  }

  return (
    <CardSetProvider value={profile.cardSet ?? "kapuluan"}>
      <PresenceGuard bodyKey={String((body as any)?.key ?? "")} cardSet={profile.cardSet ?? "kapuluan"}>
        {body}
      </PresenceGuard>
    </CardSetProvider>
  );
}

// If a screen's leave animation ever fails to finish (a framer motion edge
// case with cards that vanish mid way), the next screen would never appear and
// the game would seem frozen. After a short grace, start afresh without it.
function PresenceGuard({ bodyKey, cardSet, children }: { bodyKey: string; cardSet: string; children: ReactNode }) {
  const [rescue, setRescue] = useState(0);
  const waiting = useRef(false);
  const prev = useRef(bodyKey);
  useEffect(() => {
    if (prev.current === bodyKey) return;
    prev.current = bodyKey;
    waiting.current = true;
    const t = window.setTimeout(() => {
      if (waiting.current) {
        waiting.current = false;
        setRescue((r) => r + 1);
      }
    }, 1800);
    return () => window.clearTimeout(t);
  }, [bodyKey]);
  return (
    <div className={`app set-${cardSet}`}>
      <div className="app-bg" aria-hidden>
        <AtlasImage variant="table" />
      </div>
      <div className="app-shade" aria-hidden />
      <AnimatePresence key={rescue} mode="wait" onExitComplete={() => (waiting.current = false)}>
        {children}
      </AnimatePresence>
    </div>
  );
}
