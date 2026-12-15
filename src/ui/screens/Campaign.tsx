import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { MapArt } from "../art/MapArt";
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
  const unlocked = (i: number) => i === 0 || profile.campaign.includes(CAMPAIGN[i - 1].id);
  const done = profile.campaign.includes(ch.id);

  return (
    <motion.div className="campaign" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="campaign-map">
        <MapArt variant="campaign">
          {/* the road between chapters */}
          <path
            d={CAMPAIGN.map((c, i) => `${i ? "L" : "M"}${c.x * 16} ${c.y * 10}`).join(" ")}
            fill="none"
            stroke="#7a2a1c"
            strokeWidth="5"
            strokeDasharray="2 14"
            strokeLinecap="round"
            opacity="0.85"
          />
          {CAMPAIGN.map((c, i) => {
            const open = unlocked(i);
            const won = profile.campaign.includes(c.id);
            return (
              <g
                key={c.id}
                className={`ch-mark ${open ? "open" : "locked"} ${won ? "won" : ""} ${sel === i ? "sel" : ""}`}
                transform={`translate(${c.x * 16} ${c.y * 10})`}
                onClick={() => {
                  audio.play("page");
                  setSel(i);
                }}
              >
                <circle r="46" className="ch-halo" />
                <circle r="30" fill={won ? "#d4a948" : open ? "#8e2224" : "#6b5a44"} stroke="#2a1d13" strokeWidth="4" />
                <circle r="24" fill="none" stroke="#f3dfa8" strokeWidth="1.6" opacity="0.8" />
                <text y="10" textAnchor="middle" className="ch-num">
                  {c.num}
                </text>
                <text y="70" textAnchor="middle" className="map-label">
                  {c.place}
                </text>
              </g>
            );
          })}
        </MapArt>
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
                {done ? "Fight this battle anew" : "Set sail"}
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
