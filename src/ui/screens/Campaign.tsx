import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { AtlasTown, ATLAS_RED, MAP_H, MAP_W, PLACES, routePath } from "../art/Atlas";
import { AtlasImage } from "../art/AtlasImage";
import { Portrait } from "../art/Portrait";
import { SuitEmblem } from "../art/Emblems";
import { CAMPAIGN, GENERALS, type Chapter } from "../../data/story";
import type { Profile } from "../../data/progress";
import { COMMANDS, type CommandId } from "../../engine/generals";
import { Btn, Seg } from "./common";
import { audio } from "../audio";

const LEVEL_NAME = { recruit: "Recruit", veteran: "Veteran", warlord: "Warlord" } as const;

export function CommandPicker({ profile, value, onChange }: { profile: Profile; value: CommandId; onChange: (c: CommandId) => void }) {
  return (
    <div className="cmd-picker">
      {(Object.keys(COMMANDS) as CommandId[]).map((id) => {
        const c = COMMANDS[id];
        const locked = !profile.commands.includes(id);
        return (
          <button
            key={id}
            className={`cmd ${value === id ? "on" : ""} ${locked ? "locked" : ""}`}
            disabled={locked}
            title={locked ? "Earned upon the road of the tale" : c.text}
            onClick={() => {
              audio.play("select");
              onChange(id);
            }}
          >
            <SuitEmblem suit={c.suit} size={30} mono={locked} />
            <b>{c.name}</b>
            <small>{locked ? "Not yet yours. Earn it upon the road of the tale." : c.text}</small>
          </button>
        );
      })}
    </div>
  );
}

export function Campaign({ profile, onBack, onStart, setCommand }: { profile: Profile; onBack: () => void; onStart: (ch: Chapter) => void; setCommand: (c: CommandId) => void }) {
  const firstOpen = CAMPAIGN.findIndex((c) => !profile.campaign.includes(c.id));
  const [sel, setSel] = useState<number>(firstOpen < 0 ? CAMPAIGN.length - 1 : firstOpen);
  const [story, setStory] = useState(false);
  const ch = CAMPAIGN[sel];
  const g = GENERALS[ch.foe];
  const unlocked = (i: number) => i === 0 || !!profile.dev || profile.campaign.includes(CAMPAIGN[i - 1].id);
  const done = profile.campaign.includes(ch.id);
  const reached = Math.min(CAMPAIGN.length - 1, profile.campaign.length);

  return (
    <motion.div className="campaign" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="campaign-map">
        <AtlasImage variant="campaign" />
        <svg className="atlas atlas-overlay" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="xMidYMid slice">
          {/* the road already travelled, in red ink, and the road ahead, faint */}
          <path d={routePath(CAMPAIGN.map((c) => c.id))} fill="none" stroke={ATLAS_RED} strokeWidth="2.2" strokeDasharray="2 7" strokeLinecap="round" opacity="0.35" />
          {CAMPAIGN.length > 1 && reached > 0 && (
            <motion.path
              d={routePath(CAMPAIGN.slice(0, reached + 1).map((c) => c.id))}
              fill="none"
              stroke={ATLAS_RED}
              strokeWidth="3.2"
              strokeDasharray="10 7"
              strokeLinecap="round"
              initial={{ pathLength: 0 } as any}
              animate={{ pathLength: 1 } as any}
              transition={{ duration: 2.2, ease: "easeInOut", delay: 0.4 }}
            />
          )}
          {CAMPAIGN.map((c, i) => {
            const open = unlocked(i);
            const won = profile.campaign.includes(c.id);
            const [x, y] = PLACES[c.id];
            const below = c.id !== "c5" && c.id !== "c6";
            return (
              <g
                key={c.id}
                className={`ch-mark ${open ? "open" : "locked"} ${won ? "won" : ""} ${sel === i ? "sel" : ""}`}
                transform={`translate(${x} ${y})`}
                onClick={() => {
                  audio.play("page");
                  setSel(i);
                }}
              >
                <circle r="44" fill="transparent" />
                {sel === i && <path className="ch-ring" d="M-34 -6 C-36 -30 -6 -40 16 -34 C38 -28 42 -2 34 18 C24 38 -8 40 -24 28 C-36 18 -38 2 -30 -12" fill="none" stroke={ATLAS_RED} strokeWidth="2.6" strokeLinecap="round" />}
                <AtlasTown x={0} y={6} s={1.35} red={won} />
                <text className="ch-num" y={below ? -30 : 44} textAnchor="middle">
                  {c.num}
                </text>
                <text className="ch-place" y={below ? 36 : -36} textAnchor="middle">
                  {open ? c.place : ""}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <button className="back floating" onClick={onBack}>
        ‹ Back
      </button>
      <AnimatePresence mode="wait">
        <motion.aside key={ch.id} className="chapter-card" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 20, opacity: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
          <div className="cc-head">
            <span className="cc-num">Chapter {ch.num}</span>
            <h2>{ch.title}</h2>
            <span className="cc-place">{ch.place}</span>
          </div>
          <div className="cc-foe">
            <div className="cc-portrait">
              <Portrait p={g.portrait} />
            </div>
            <div>
              <b>{g.name}</b>
              <small>{g.title}</small>
              <div className="cc-tags">
                <span className={`tag lvl-${ch.level}`}>{LEVEL_NAME[ch.level]}</span>
                <span className="tag">
                  <SuitEmblem suit={COMMANDS[g.command].suit} size={14} /> {COMMANDS[g.command].name}
                </span>
                {ch.foeBonus ? <span className="tag danger">+{ch.foeBonus} card</span> : null}
              </div>
            </div>
          </div>
          <p className="cc-bio">{g.bio}</p>
          {ch.unlocks && (
            <p className="cc-unlock">
              Victory unlocks the Command <b>{COMMANDS[ch.unlocks as CommandId].name}</b>.
            </p>
          )}
          {unlocked(sel) ? (
            <>
              <h4>Your Command</h4>
              <CommandPicker profile={profile} value={profile.chosenCommand} onChange={setCommand} />
              <Btn big onClick={() => setStory(true)}>
                {done ? "Fight this battle anew" : "March to battle"}
              </Btn>
            </>
          ) : (
            <p className="cc-locked">Win the chapter before, and the road shall lead you here.</p>
          )}
        </motion.aside>
      </AnimatePresence>
      <AnimatePresence>{story && <StoryCard ch={ch} onGo={() => onStart(ch)} onClose={() => setStory(false)} />}</AnimatePresence>
    </motion.div>
  );
}

export function StoryCard({ ch, onGo, onClose }: { ch: Chapter; onGo: () => void; onClose: () => void }) {
  const g = GENERALS[ch.foe];
  return (
    <motion.div className="storybook" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="story-page" initial={{ rotateX: 12, y: 40, opacity: 0 }} animate={{ rotateX: 0, y: 0, opacity: 1 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
        <span className="cc-num">Chapter {ch.num}</span>
        <h2>{ch.title}</h2>
        {ch.intro.map((p, i) => (
          <motion.p key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + i * 0.9, duration: 0.8 }}>
            {p}
          </motion.p>
        ))}
        <motion.blockquote initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 + ch.intro.length * 0.9 }}>
          “{g.lines.intro}”<cite>{g.name}</cite>
        </motion.blockquote>
        <div className="story-btns">
          <Btn tone="ghost" onClick={onClose}>
            Not yet
          </Btn>
          <Btn
            big
            onClick={() => {
              audio.play("horn");
              onGo();
            }}
          >
            To battle
          </Btn>
        </div>
      </motion.div>
    </motion.div>
  );
}

export { Seg };
