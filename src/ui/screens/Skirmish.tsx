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
  format: 2 | 4;
}

export function Skirmish({ profile, onBack, onStart, setCommand }: { profile: Profile; onBack: () => void; onStart: (o: SkirmishOpts) => void; setCommand: (c: CommandId) => void }) {
  const [foe, setFoe] = useState("garza");
  const [level, setLevel] = useState<Level>("veteran");
  const [format, setFormat] = useState<2 | 4>(2);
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
            <b>{g.name}.</b> {g.bio}
          </p>
        </section>
        <section className="opts">
          <h3>Difficulty</h3>
          <Seg
            value={level}
            onChange={setLevel}
            options={[
              { v: "recruit", label: "Recruit", title: "Plays loosely, and is kind to the newly come" },
              { v: "veteran", label: "Veteran", title: "A seasoned hand that seldom errs" },
              { v: "warlord", label: "Warlord", title: "Weighs hundreds of fates before every move" },
            ]}
          />
          <h3>Format</h3>
          <Seg
            value={format}
            onChange={setFormat}
            options={[
              { v: 2, label: "1 v 1" },
              { v: 4, label: "2 v 2, with an ally" },
            ]}
          />
          <h3>Your Command</h3>
          <CommandPicker profile={profile} value={profile.chosenCommand} onChange={setCommand} />
          <Btn big onClick={() => onStart({ foe, level, format })}>
            To battle
          </Btn>
        </section>
      </div>
    </Screen>
  );
}
