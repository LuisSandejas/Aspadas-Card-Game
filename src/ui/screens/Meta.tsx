// How to Play, Settings and Results screens.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Btn, Screen, Seg } from "./common";
import { type Pace, getPace, setPace } from "../../game/pace";
import { CardView } from "../CardView";
import { ZoomProvider } from "../zoom";
import { Portrait } from "../art/Portrait";
import { SuitEmblem } from "../art/Emblems";
import { cardFromId } from "../../engine/cards";
import { RULESETS } from "../../engine/rules";
import { COMMANDS, type CommandId } from "../../engine/generals";
import { PLAYER_PORTRAITS } from "../../data/story";
import { CARD_SETS, type CardSetId } from "../art/sets";
import { MEDALS, defaultProfile, rankOf, type Profile } from "../../data/progress";
import { SoundToggles } from "../Battle";
import { audio } from "../audio";

// How to play
const PAGES: { title: string; body: string; cards: string[]; extra?: Record<string, { stunned?: boolean; prot?: boolean; blessed?: boolean }> }[] = [
  {
    title: "Two rounds of three",
    body: "Come, traveler, and sit by the fire. Two generals each hold a hand of cards, and by turns they send them into the field. When both have passed, the side of greater power takes the round. Take two rounds and the war is yours. Should the powers stand equal, both sides have lost, for in war no field is shared.",
    cards: ["B9", "O6", "C3"],
  },
  {
    title: "Your hand is all you have",
    body: "Your hand is kept from one round to the next, and only a single fresh card comes to you at each new round. Win a round by spending too much, and you shall be outnumbered in the next. Often the wisest road is to pass and let a round go.",
    cards: ["L8", "C10", "B4", "O2"],
  },
  {
    title: "Four suits, four powers",
    body: "Every Numbered card awakens the power of its suit. Oros brings more swords to the field. Copas blesses and shields. Libros reads the Draw Pile. Bastos stuns a foe so that it falls to 1 power. Mind the order of things: shield your champion before the clubs can find it.",
    cards: ["O7", "C7", "L7", "B7"],
  },
  {
    title: "Royals, spies and fire",
    body: "The Jack raises the fallen. The Queen strikes a card from the field. The King decrees the power of any suit. The Ace is a spy, slipped into the enemy camp: they gain power, and you gain cards. Yet only one spy may be sent by each general in a round, so a hand full of spies cannot buy the war by throwing away the first battle. And the Joker sets the land aflame, so that every general must cast cards into battle, and no power awakens.",
    cards: ["CJ", "BQ", "OK", "LA", "X1"],
  },
  {
    title: "Stunned and blessed",
    body: "A stunned card falls to 1 power. A blessed card may not be harmed, and its power is doubled. Press and hold any card, here or in battle, to look upon it closely.",
    cards: ["B10", "C9"],
    extra: { B10: { stunned: true }, C9: { prot: true, blessed: true } },
  },
  {
    title: "Commands",
    body: "Every general carries one Command, given in place of a turn. Once spent, it comes back after you send 7 more cards from your hand into the field, so fight on and you may give it a second time. Win the battles of the tale to earn new ones. Now go forth. Kapitan Garza awaits you at the old watchtower by the sea.",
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
              ‹ Back a page
            </Btn>
            {i < PAGES.length - 1 ? (
              <Btn onClick={() => { audio.play("page"); setI(i + 1); }}>Onward ›</Btn>
            ) : (
              <Btn big onClick={onTrain}>
                A battle for practice
              </Btn>
            )}
          </div>
        </div>
      </Screen>
    </ZoomProvider>
  );
}

// Settings and profile
export function Settings({ profile, update, onBack }: { profile: Profile; update: (f: (p: Profile) => Profile) => void; onBack: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const r = rankOf(profile.xp);
  return (
    <Screen title="Your Banner" onBack={onBack} className="settings">
      <div className="two-col">
        <section className="panel">
          <h3>Who rides beneath it</h3>
          <label className="field-label">
            Name
            <input value={profile.name} maxLength={20} onChange={(e) => update((p) => ({ ...p, name: e.target.value || "Traveler" }))} />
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
              <b>{profile.stats.bestStreak}</b> most wins in a row
            </span>
            <span>
              <b>{profile.daily.best}</b> most days won in a row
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
          <h3>Pace of the other generals</h3>
          <PacePicker />
          <h3>Counsel during battle</h3>
          <Seg
            value={profile.hints ? 1 : 0}
            onChange={(v) => update((p) => ({ ...p, hints: !!v }))}
            options={[
              { v: 1, label: "On" },
              { v: 0, label: "Off" },
            ]}
          />
          <h3>Deck of cards</h3>
          <Seg
            value={profile.cardSet}
            onChange={(v) => update((p) => ({ ...p, cardSet: v }))}
            options={(Object.keys(CARD_SETS) as CardSetId[]).map((id) => ({ v: id, label: CARD_SETS[id].name }))}
          />
          <p className="muted small">{CARD_SETS[profile.cardSet].blurb}</p>
          <h3>Progress</h3>
          {confirm ? (
            <div className="row-btns">
              <Btn tone="danger" onClick={() => { update(() => defaultProfile()); setConfirm(false); }}>
                Forget everything
              </Btn>
              <Btn tone="ghost" onClick={() => setConfirm(false)}>
                Keep it
              </Btn>
            </div>
          ) : (
            <Btn tone="ghost" onClick={() => setConfirm(true)}>
              Forget all deeds
            </Btn>
          )}
          <h3>Those who made the music</h3>
          <p className="small credits">
            The airs that play in Aspadas are by Kevin MacLeod: <i>Teller of the Tales</i>, <i>Midnight Tale</i>, <i>Morning</i>, <i>Lord of the Land</i>, <i>Pippin the Hunchback</i>, <i>Angevin B</i>,
            <i> Tempting Secrets</i>, <i>Heroic Age</i> and <i>Dark Times</i>. They are found at incompetech.com and are shared under the Creative Commons Attribution 4.0 licence.
            The sounds of cards, coin and pages are by Kenney, given freely to all.
          </p>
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

// Results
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
  const title = reward.result === "win" ? "Victory" : reward.result === "draw" ? "Neither Side Prevails" : reward.conceded ? "Retreat" : "Defeat";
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
              You are raised to <b>{after.title}</b>!
            </motion.p>
          ) : (
            <p className="muted small">{after.title}{after.next ? ` · ${after.toNext} XP to ${after.next}` : ""}</p>
          )}
        </div>
        {reward.unlocked && (
          <motion.div className="unlock" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
            <SuitEmblem suit={COMMANDS[reward.unlocked].suit} size={36} />
            <div>
              <small>A new Command is yours</small>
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
            To the hall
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

function PacePicker() {
  const [pace, set] = useState<Pace>(getPace());
  return (
    <Seg
      value={pace}
      onChange={(v) => {
        setPace(v);
        set(v);
      }}
      options={[
        { v: "swift", label: "Swift", title: "For those who know the game well" },
        { v: "measured", label: "Measured", title: "Time enough to see each move" },
        { v: "slow", label: "Unhurried", title: "Every move lingers upon the table" },
      ]}
    />
  );
}
