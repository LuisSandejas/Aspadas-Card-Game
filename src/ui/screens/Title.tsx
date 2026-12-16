import { motion } from "framer-motion";
import { AtlasImage } from "../art/AtlasImage";
import { Portrait } from "../art/Portrait";
import { PLAYER_PORTRAITS } from "../../data/story";
import { type Profile, rankOf, today } from "../../data/progress";
import { audio } from "../audio";

export type Dest = "campaign" | "skirmish" | "daily" | "friends" | "codex" | "settings" | "howto" | "resume";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Motes of dust drifting through candlelight. */
function Motes() {
  return (
    <div className="motes" aria-hidden>
      {Array.from({ length: 26 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            top: `${(i * 53) % 100}%`,
            animationDuration: `${14 + ((i * 7) % 12)}s`,
            animationDelay: `${-((i * 3) % 14)}s`,
            opacity: 0.25 + ((i * 13) % 50) / 100,
            transform: `scale(${0.5 + ((i * 17) % 10) / 10})`,
          }}
        />
      ))}
    </div>
  );
}

export function Title({ profile, go, resume }: { profile: Profile; go: (d: Dest) => void; resume?: string | null }) {
  const rank = rankOf(profile.xp);
  const dailyDone = profile.daily.date === today() && profile.daily.won;
  const begun = profile.campaign.length > 0;
  const items: { d: Dest; label: string; sub: string; lead?: boolean }[] = [
    ...(resume ? [{ d: "resume" as Dest, label: "Resume the Battle", sub: resume, lead: true }] : []),
    { d: "campaign", label: begun ? "Continue the Tale" : "Begin the Tale", sub: begun ? `Chapter ${Math.min(6, profile.campaign.length + 1)} of six awaits you` : "Six chapters, six generals, one throne", lead: !resume },
    { d: "skirmish", label: "Skirmish", sub: "Face any general of the isles" },
    { d: "daily", label: "Siege of the Day", sub: dailyDone ? `Won this day · ${profile.daily.streak} in a row` : `A fresh trial each dawn${profile.daily.streak ? ` · ${profile.daily.streak} in a row` : ""}` },
    { d: "friends", label: "Play with Companions", sub: "At one table, or from afar" },
    { d: "howto", label: "How to Play", sub: "The old art of war, taught slowly" },
    { d: "codex", label: "The Codex", sub: "Cards, generals and laws" },
  ];
  return (
    <motion.div className="title-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }}>
      <div className="title-map">
        <AtlasImage variant="title" />
      </div>
      <div className="title-shade" />
      <a className="nm-back" href="/" aria-label="Back to Night Market">
        &larr; Night Market
      </a>
      <div className="candle" />
      <Motes />

      <div className="title-col">
        <motion.header className="logo" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.4, ease: EASE }}>
          <span className="logo-over">A tale from the Periphery</span>
          <h1 className="logo-word">Aspadas</h1>
          <div className="logo-rule">
            <i />
            <svg viewBox="0 0 40 12" width="40" height="12" aria-hidden>
              <path d="M2 6 H14 M26 6 H38 M20 1 L25 6 L20 11 L15 6 Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
            </svg>
            <i />
          </div>
          <p className="logo-sub">The game of the four suits, as it was played by datus and governors in the days of the Regent</p>
        </motion.header>

        <nav className="title-menu">
          {items.map((it, i) => (
            <motion.button
              key={it.d}
              className={`menu-item ${it.lead ? "lead" : ""} ${it.d === "daily" && !dailyDone ? "fresh" : ""}`}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.7 + i * 0.08, ease: EASE, duration: 0.7 }}
              onPointerEnter={() => audio.play("hover")}
              onClick={() => {
                audio.play("click");
                go(it.d);
              }}
            >
              <span className="mi-label">
                <svg className="mi-mark" viewBox="0 0 10 10" width="10" height="10" aria-hidden>
                  <path d="M5 0 L10 5 L5 10 L0 5 Z" />
                </svg>
                {it.label}
              </span>
              <span className="mi-sub">{it.sub}</span>
            </motion.button>
          ))}
        </nav>

        <motion.button
          className="profile-chip"
          onClick={() => go("settings")}
          title="Your banner and settings"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.4, duration: 1 }}
        >
          <div className="pc-portrait">
            <Portrait p={PLAYER_PORTRAITS[profile.portrait] ?? PLAYER_PORTRAITS[0]} />
          </div>
          <div className="pc-info">
            <b>{profile.name}</b>
            <span>
              {rank.title}
              {profile.dev && <em className="dev-chip">Developer</em>}
            </span>
            <div className="xpbar">
              <i style={{ width: `${Math.round(rank.progress * 100)}%` }} />
            </div>
          </div>
          <span className="pc-gear" aria-hidden>
            Settings
          </span>
        </motion.button>
      </div>

      <div className="title-foot">
        Music by Kevin MacLeod (incompetech.com), under Creative Commons Attribution 4.0 · Sounds by Kenney
      </div>
    </motion.div>
  );
}
