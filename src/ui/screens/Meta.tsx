// How to Play, Settings and Results screens.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Btn, Screen, Seg } from "./common";
import { CardView } from "../CardView";
import { ZoomProvider } from "../zoom";
import { Portrait } from "../art/Portrait";
import { SuitEmblem } from "../art/Emblems";
import { cardFromId } from "../../engine/cards";
import { RULESETS } from "../../engine/rules";
import { COMMANDS, type CommandId } from "../../engine/generals";
import { PLAYER_PORTRAITS } from "../../data/story";
import { MEDALS, defaultProfile, rankOf, type Profile } from "../../data/progress";
import { SoundToggles } from "../Battle";
import { audio } from "../audio";

// ── How to play ─────────────────────────────────────────────────────────────
const PAGES: { title: string; body: string; cards: string[]; extra?: Record<string, { stunned?: boolean; prot?: boolean; blessed?: boolean }> }[] = [
  {
    title: "Two of three",
    body: "Two generals each command a hand of cards. Take turns deploying them to the field. When both of you have passed, the side with more power wins the round. Win two rounds to win the war. A tie is a loss for both.",
    cards: ["B9", "O6", "C3"],
  },
  {
    title: "Your hand is all you have",
    body: "You keep your hand between rounds — in War Council you draw just one new card each round. Win a round with too many cards and you'll be outnumbered in the next. Sometimes the strongest move is to pass and let a round go.",
    cards: ["L8", "C10", "B4", "O2"],
  },
  {
    title: "Four suits, four powers",
    body: "Every Numbered card triggers its suit. Oros brings reinforcements, Copas blesses and shields, Libros studies the Draw Pile, Bastos stuns an enemy down to 1 power. Order matters: shield your Knight before Bastos can find it.",
    cards: ["O7", "C7", "L7", "B7"],
  },
  {
    title: "Royals, Spies and fire",
    body: "Medics recover the fallen. Officers strike a card from the field. Commanders decree any suit. Spies are planted on the enemy side — they gain power, you gain cards. And the Joker scorches the earth: everyone must throw cards into battle, no abilities allowed.",
    cards: ["CJ", "BQ", "OK", "LA", "X1"],
  },
  {
    title: "Stunned & Blessed",
    body: "A stunned card falls to 1 power. A Blessed card cannot be harmed and its power is doubled. Press and hold any card — here or in battle — to read it closely.",
    cards: ["B10", "C9"],
    extra: { B10: { stunned: true }, C9: { prot: true, blessed: true } },
  },
  {
    title: "Commands",
    body: "In War Council every general carries one Command, usable once per match in place of a turn. Win campaign battles to earn new ones. Then ride out — Captain Garza is waiting at the border.",
    cards: [],
  },
];

export function HowTo({ onBack, onTrain }: { onBack: () => void; onTrain: () => void }) {
  const [i, setI] = useState(0);
  const p = PAGES[i];
  const rules = RULESETS.war;
  return (
    <ZoomProvider rules={rules}>
      <Screen title="How to Play" onBack={onBack} className="howto">
        <div className="howto-page panel">
          <AnimatePresence mode="wait">
            <motion.div key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.3 }}>
              <span className="cc-num">
                {i + 1} / {PAGES.length}
              </span>
              <h2>{p.title}</h2>
              <p className="howto-body">{p.body}</p>
              <div className="howto-cards">
                {p.cards.map((id, k) => {
                  const c = cardFromId(id);
                  const x = p.extra?.[id] ?? {};
                  return (
                    <motion.div key={id} initial={{ y: 30, opacity: 0, rotate: (k - p.cards.length / 2) * 4 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 + k * 0.08 }}>
                      <CardView card={c} rules={rules} className="howto-card" layout={false} stunned={x.stunned} prot={x.prot} blessed={x.blessed} />
                    </motion.div>
                  );
                })}
                {i === PAGES.length - 1 && (
                  <div className="cmd-list">
                    {(Object.keys(COMMANDS) as CommandId[]).map((id) => (
                      <div key={id} className="cmd on">
                        <SuitEmblem suit={COMMANDS[id].suit} size={30} />
                        <b>{COMMANDS[id].name}</b>
                        <small>{COMMANDS[id].text}</small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
          <div className="row-btns">
            <Btn tone="ghost" disabled={i === 0} onClick={() => setI(i - 1)}>
              ‹ Previous
            </Btn>
            {i < PAGES.length - 1 ? (
              <Btn onClick={() => { audio.play("page"); setI(i + 1); }}>Next ›</Btn>
            ) : (
              <Btn big onClick={onTrain}>
                Training battle
              </Btn>
            )}
          </div>
        </div>
      </Screen>
    </ZoomProvider>
  );
}

// ── Settings / profile ──────────────────────────────────────────────────────
export function Settings({ profile, update, onBack }: { profile: Profile; update: (f: (p: Profile) => Profile) => void; onBack: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const r = rankOf(profile.xp);
  return (
    <Screen title="Commander" onBack={onBack} className="settings">
      <div className="two-col">
        <section className="panel">
          <h3>Your banner</h3>
          <label className="field-label">
            Name
            <input value={profile.name} maxLength={20} onChange={(e) => update((p) => ({ ...p, name: e.target.value || "Commander" }))} />
          </label>
          <div className="portrait-pick">
            {PLAYER_PORTRAITS.map((pp, i) => (
              <button key={i} className={profile.portrait === i ? "on" : ""} onClick={() => update((p) => ({ ...p, portrait: i }))} aria-label={`Portrait ${i + 1}`}>
                <Portrait p={pp} />
              </button>
            ))}
          </div>
          <div className="rank-box">
            <b>{r.title}</b> · {profile.xp} XP {r.next ? `· ${r.toNext} to ${r.next}` : ""}
            <div className="xpbar big">
              <i style={{ width: `${Math.round(r.progress * 100)}%` }} />
            </div>
          </div>
          <div className="stats">
            <span>
              <b>{profile.stats.wins}</b> wins
            </span>
            <span>
              <b>{profile.stats.losses}</b> losses
            </span>
            <span>
              <b>{profile.stats.bestStreak}</b> best streak
            </span>
            <span>
              <b>{profile.daily.best}</b> best daily streak
            </span>
          </div>
          <h3>Medals</h3>
          <div className="medals">
            {Object.entries(MEDALS).map(([id, m]) => (
              <div key={id} className={`medal ${profile.medals.includes(id) ? "got" : ""}`} title={m.text}>
                <Medal />
                <b>{m.name}</b>
                <small>{m.text}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <h3>Sound</h3>
          <SoundToggles />
          <h3>Coaching hints</h3>
          <Seg
            value={profile.hints ? 1 : 0}
            onChange={(v) => update((p) => ({ ...p, hints: !!v }))}
            options={[
              { v: 1, label: "On" },
              { v: 0, label: "Off" },
            ]}
          />
          <h3>Default rules</h3>
          <Seg
            value={profile.defaultRules}
            onChange={(v) => update((p) => ({ ...p, defaultRules: v }))}
            options={[
              { v: "war", label: "War Council" },
              { v: "classic", label: "Tabletop Classic" },
            ]}
          />
          <p className="muted small">War Council is the tuned modern ruleset (recommended). Tabletop Classic is the original paper game exactly as written.</p>
          <h3>Progress</h3>
          {confirm ? (
            <div className="row-btns">
              <Btn tone="danger" onClick={() => { update(() => defaultProfile()); setConfirm(false); }}>
                Erase everything
              </Btn>
              <Btn tone="ghost" onClick={() => setConfirm(false)}>
                Keep it
              </Btn>
            </div>
          ) : (
            <Btn tone="ghost" onClick={() => setConfirm(true)}>
              Reset progress…
            </Btn>
          )}
        </section>
      </div>
    </Screen>
  );
}

export function Medal() {
  return (
    <svg viewBox="0 0 40 52" width="34" height="44" aria-hidden>
      <path d="M12 0h16l-4 18h-8z" fill="#8e2224" stroke="#2a1d13" strokeWidth="1.5" />
      <circle cx="20" cy="33" r="15" fill="url(#gold-foil)" stroke="#2a1d13" strokeWidth="2" />
      <circle cx="20" cy="33" r="10.5" fill="none" stroke="#2a1d13" strokeWidth="1" opacity="0.6" />
      <path d="M20 25l2.4 5 5.4.6-4 3.6 1.1 5.3L20 36.8l-4.9 2.7 1.1-5.3-4-3.6 5.4-.6z" fill="#2a1d13" opacity="0.75" />
    </svg>
  );
}

// ── Results ─────────────────────────────────────────────────────────────────
export interface Reward {
  result: "win" | "loss" | "draw";
  conceded: boolean;
  xp: number;
  xpBefore: number;
  medals: string[];
  unlocked: CommandId | null;
  outro: string | null;
  lines: string[];
  rounds: string;
}

export function Results({ reward, onAgain, onMenu, againLabel }: { reward: Reward; onAgain?: () => void; onMenu: () => void; againLabel: string }) {
  const before = rankOf(reward.xpBefore);
  const after = rankOf(reward.xpBefore + reward.xp);
  const [shown, setShown] = useState(before.progress);
  useEffect(() => {
    const t = setTimeout(() => setShown(after.index > before.index ? 1 : after.progress), 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const title = reward.result === "win" ? "Victory" : reward.result === "draw" ? "Stalemate" : reward.conceded ? "Retreat" : "Defeat";
  return (
    <motion.div className={`results ${reward.result}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="results-card" initial={{ y: 40, scale: 0.95 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 180, damping: 22 }}>
        <h1>{title}</h1>
        <p className="rounds">{reward.rounds}</p>
        {reward.outro && <p className="outro">{reward.outro}</p>}
        {reward.lines.map((l, i) => (
          <p key={i} className="muted">
            {l}
          </p>
        ))}
        <div className="xp-gain">
          <span>+{reward.xp} XP</span>
          <div className="xpbar big">
            <motion.i initial={{ width: `${before.progress * 100}%` }} animate={{ width: `${shown * 100}%` }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} />
          </div>
          {after.index > before.index ? (
            <motion.p className="rank-up" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.6, type: "spring" }}>
              Promoted to <b>{after.title}</b>!
            </motion.p>
          ) : (
            <p className="muted small">{after.title}{after.next ? ` · ${after.toNext} XP to ${after.next}` : ""}</p>
          )}
        </div>
        {reward.unlocked && (
          <motion.div className="unlock" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
            <SuitEmblem suit={COMMANDS[reward.unlocked].suit} size={36} />
            <div>
              <small>New Command unlocked</small>
              <b>{COMMANDS[reward.unlocked].name}</b>
            </div>
          </motion.div>
        )}
        {reward.medals.length > 0 && (
          <div className="new-medals">
            {reward.medals.map((m, i) => (
              <motion.div key={m} className="medal got" initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 1.2 + i * 0.25, type: "spring", stiffness: 260, damping: 14 }}>
                <Medal />
                <b>{MEDALS[m].name}</b>
                <small>{MEDALS[m].text}</small>
              </motion.div>
            ))}
          </div>
        )}
        <div className="row-btns">
          <Btn tone="ghost" onClick={onMenu}>
            Main menu
          </Btn>
          {onAgain && (
            <Btn big onClick={onAgain}>
              {againLabel}
            </Btn>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
