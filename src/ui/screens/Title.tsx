import { motion } from "framer-motion";
import { MapArt } from "../art/MapArt";
import { Portrait } from "../art/Portrait";
import { SuitEmblem } from "../art/Emblems";
import { PLAYER_PORTRAITS } from "../../data/story";
import { type Profile, rankOf, today } from "../../data/progress";
import { audio } from "../audio";

export type Dest = "campaign" | "skirmish" | "daily" | "friends" | "codex" | "settings" | "howto";

export function Title({ profile, go }: { profile: Profile; go: (d: Dest) => void }) {
  const rank = rankOf(profile.xp);
  const dailyDone = profile.daily.date === today() && profile.daily.won;
  const items: { d: Dest; label: string; sub: string }[] = [
    { d: "campaign", label: "The Tale", sub: profile.campaign.length ? `Chapter ${Math.min(6, profile.campaign.length + 1)} of 6` : "Begin the journey" },
    { d: "skirmish", label: "Skirmish", sub: "Face any general you choose" },
    { d: "daily", label: "Siege of the Day", sub: dailyDone ? `Won today · ${profile.daily.streak} in a row` : `A new trial awaits${profile.daily.streak ? ` · ${profile.daily.streak} in a row` : ""}` },
    { d: "friends", label: "Play with Companions", sub: "At one table or from afar · 1v1 and 2v2" },
    { d: "howto", label: "How to Play", sub: "Learn the old art of war" },
    { d: "codex", label: "Codex", sub: "Cards, generals and laws" },
  ];
  return (
    <motion.div className="title-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="title-map">
        <MapArt variant="title" />
      </div>
      <div className="title-vignette" />
      <div className="title-col">
        <motion.div className="logo" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}>
          <div className="logo-suits">
            {(["O", "C", "L", "B"] as const).map((s, i) => (
              <motion.span key={s} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.4 + i * 0.12, type: "spring", stiffness: 220, damping: 14 }}>
                <SuitEmblem suit={s} size={38} />
              </motion.span>
            ))}
          </div>
          <h1 className="logo-word">Aspadas</h1>
          <p className="logo-sub">On the Periphery · a tale of datus, coin and cards</p>
        </motion.div>
        <nav className="title-menu">
          {items.map((it, i) => (
            <motion.button
              key={it.d}
              className={`menu-item ${it.d === "daily" && !dailyDone ? "glow" : ""}`}
              initial={{ x: -24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.5 + i * 0.07, ease: [0.22, 1, 0.36, 1], duration: 0.5 }}
              onPointerEnter={() => audio.play("hover")}
              onClick={() => {
                audio.play("click");
                go(it.d);
              }}
            >
              <span className="mi-label">{it.label}</span>
              <span className="mi-sub">{it.sub}</span>
            </motion.button>
          ))}
        </nav>
      </div>
      <button className="profile-chip" onClick={() => go("settings")} title="Your banner and settings">
        <div className="pc-portrait">
          <Portrait p={PLAYER_PORTRAITS[profile.portrait] ?? PLAYER_PORTRAITS[0]} />
        </div>
        <div className="pc-info">
          <b>{profile.name}</b>
          <span>{rank.title}</span>
          <div className="xpbar">
            <i style={{ width: `${Math.round(rank.progress * 100)}%` }} />
          </div>
        </div>
      </button>
      <div className="title-foot">Settings ⚙ beneath your banner · press and hold any card to look upon it</div>
    </motion.div>
  );
}
