import { useState } from "react";
import { Portrait } from "../art/Portrait";
import { GENERALS } from "../../data/story";
import type { Profile } from "../../data/progress";
import type { Level } from "../../ai/ai";
import type { CommandId } from "../../engine/generals";
import { Btn, Screen, Seg } from "./common";
import { CommandPicker } from "./Campaign";
import { audio } from "../audio";

export interface SkirmishOpts {
  foe: string;
  level: Level;
  rulesId: "war" | "classic";
  format: 2 | 4;
}

export function Skirmish({ profile, onBack, onStart, setCommand, setRules }: { profile: Profile; onBack: () => void; onStart: (o: SkirmishOpts) => void; setCommand: (c: CommandId) => void; setRules: (r: "war" | "classic") => void }) {
  const [foe, setFoe] = useState("garza");
  const [level, setLevel] = useState<Level>("veteran");
  const [format, setFormat] = useState<2 | 4>(2);
  const rulesId = profile.defaultRules;
  const g = GENERALS[foe];
  return (
    <Screen title="Skirmish" onBack={onBack} className="skirmish">
      <div className="two-col">
        <section>
          <h3>Choose your foe</h3>
          <div className="foe-grid">
            {Object.values(GENERALS).map((x) => (
              <button
                key={x.id}
                className={`foe ${foe === x.id ? "on" : ""}`}
                onClick={() => {
                  audio.play("select");
                  setFoe(x.id);
                }}
              >
                <div className="foe-portrait">
                  <Portrait p={x.portrait} />
                </div>
                <b>{x.name}</b>
                <small>{x.title}</small>
              </button>
            ))}
          </div>
          <p className="foe-bio">
            <b>{g.name}</b> — {g.bio}
          </p>
        </section>
        <section className="opts">
          <h3>Difficulty</h3>
          <Seg
            value={level}
            onChange={setLevel}
            options={[
              { v: "recruit", label: "Recruit", title: "Plays loosely; good for learning" },
              { v: "veteran", label: "Veteran", title: "Solid heuristic play" },
              { v: "warlord", label: "Warlord", title: "Searches hundreds of futures each turn" },
            ]}
          />
          <h3>Format</h3>
          <Seg
            value={format}
            onChange={setFormat}
            options={[
              { v: 2, label: "1 v 1" },
              { v: 4, label: "2 v 2 (AI ally)" },
            ]}
          />
          <h3>Rules</h3>
          <Seg
            value={rulesId}
            onChange={setRules}
            options={[
              { v: "war", label: "War Council", title: "Recommended: balanced powers, Commands, a card each round" },
              { v: "classic", label: "Tabletop Classic", title: "The original paper rules" },
            ]}
          />
          {rulesId === "war" && (
            <>
              <h3>Your Command</h3>
              <CommandPicker profile={profile} value={profile.chosenCommand} onChange={setCommand} />
            </>
          )}
          <Btn big onClick={() => onStart({ foe, level, rulesId, format })}>
            To battle
          </Btn>
        </section>
      </div>
    </Screen>
  );
}
