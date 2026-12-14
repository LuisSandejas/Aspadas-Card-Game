import { useState } from "react";
import { Screen, Seg } from "./common";
import { createDeck, SUIT_INFO, type Suit } from "../../engine/cards";
import { RULESETS } from "../../engine/rules";
import { COMMANDS, type CommandId } from "../../engine/generals";
import { GENERALS } from "../../data/story";
import { CardView } from "../CardView";
import { ZoomProvider } from "../zoom";
import { Portrait } from "../art/Portrait";
import { SuitEmblem } from "../art/Emblems";
import { suitText } from "../text";

export function Codex({ onBack, rulesId }: { onBack: () => void; rulesId: "war" | "classic" }) {
  const [tab, setTab] = useState<"cards" | "rules" | "generals">("cards");
  const [suit, setSuit] = useState<Suit | "X">("O");
  const [rid, setRid] = useState<"war" | "classic">(rulesId);
  const rules = RULESETS[rid];
  const deck = createDeck().filter((c) => (suit === "X" ? c.suit === null : c.suit === suit));
  return (
    <ZoomProvider rules={rules}>
      <Screen title="Codex" onBack={onBack} className="codex">
        <div className="codex-tabs">
          <Seg
            value={tab}
            onChange={setTab}
            options={[
              { v: "cards", label: "Cards" },
              { v: "rules", label: "Rules" },
              { v: "generals", label: "Generals" },
            ]}
          />
          <Seg
            value={rid}
            onChange={setRid}
            options={[
              { v: "war", label: "War Council" },
              { v: "classic", label: "Classic" },
            ]}
          />
        </div>
        {tab === "cards" && (
          <>
            <div className="suit-tabs">
              {(["O", "C", "L", "B", "X"] as const).map((s) => (
                <button key={s} className={`suit-tab s-${s} ${suit === s ? "on" : ""}`} onClick={() => setSuit(s)}>
                  <SuitEmblem suit={s} size={28} />
                  <span>{s === "X" ? "Jokers" : SUIT_INFO[s].name}</span>
                </button>
              ))}
            </div>
            {suit !== "X" && (
              <p className="suit-blurb">
                <b>
                  {SUIT_INFO[suit].name} · {SUIT_INFO[suit].meaning} · {SUIT_INFO[suit].virtue}.
                </b>{" "}
                {suitText(suit, rules)}
              </p>
            )}
            <div className="codex-grid">
              {deck.map((c) => (
                <CardView key={c.id} card={c} rules={rules} className="codex-card" layout={false} />
              ))}
            </div>
            <p className="muted center">Press and hold (or right-click) a card to read it closely.</p>
          </>
        )}
        {tab === "rules" && <RulesText rid={rid} />}
        {tab === "generals" && (
          <div className="gen-list">
            {Object.values(GENERALS).map((g) => (
              <div className="gen" key={g.id}>
                <div className="gen-portrait">
                  <Portrait p={g.portrait} />
                </div>
                <div>
                  <h3>{g.name}</h3>
                  <small>
                    {g.title} · {g.house}
                  </small>
                  <p>{g.bio}</p>
                  <p className="gen-cmd">
                    <SuitEmblem suit={COMMANDS[g.command].suit} size={16} /> <b>{COMMANDS[g.command].name}</b> — {COMMANDS[g.command].text}
                  </p>
                  <blockquote>“{g.lines.intro}”</blockquote>
                </div>
              </div>
            ))}
          </div>
        )}
      </Screen>
    </ZoomProvider>
  );
}

export function RulesText({ rid }: { rid: "war" | "classic" }) {
  const r = RULESETS[rid];
  const P = r.power;
  return (
    <div className="rules-text panel">
      <h2>{r.name}</h2>
      <p className="muted">{r.blurb}</p>
      <h3>The goal</h3>
      <p>
        Win two of three rounds. A round ends when every general has passed; the side with more power on the field takes it. <b>A tie is a loss for both.</b>
      </p>
      <h3>Your hand is your army</h3>
      <p>
        Each general is dealt {r.handSize} cards and <b>keeps their hand between rounds</b>
        {r.roundDraw ? `, drawing ${r.roundDraw} fresh card at the start of rounds two and three` : " — there are no draws between rounds"}. Every card you spend to win a round is a card you won't have in the next.
        {r.muster ? ` Before the first round you may muster: send up to ${r.muster} cards back for fresh ones.` : ""}
      </p>
      <h3>Turns</h3>
      <p>
        {r.opener === "loser" ? "A coin decides who opens round one; afterwards, the loser of the previous round opens." : "A coin decides who opens round one; openers then alternate."} On your turn deploy one card{r.commands ? ", issue your general's once-per-match Command," : ""} or <b>pass</b>. Passing is permanent for the round — though a Joker can still force you to commit cards.
      </p>
      <h3>Power</h3>
      <table className="power-table">
        <tbody>
          <tr>
            <td>Infantry 2–4</td>
            <td>{P.t1}</td>
            <td>Foot Archers 5–7</td>
            <td>{P.t2}</td>
            <td>Knights 8–10</td>
            <td>{P.t3}</td>
          </tr>
          <tr>
            <td>Medic (J)</td>
            <td>{P.J}</td>
            <td>Officer (Q)</td>
            <td>{P.Q}</td>
            <td>Commander (K)</td>
            <td>{P.K}</td>
          </tr>
          <tr>
            <td>Spy (A)</td>
            <td>{P.A}</td>
            <td>Joker</td>
            <td>{P.X}</td>
            <td></td>
            <td></td>
          </tr>
        </tbody>
      </table>
      <h3>Suits — every Numbered card triggers its suit</h3>
      <ul className="suit-list">
        {(["O", "C", "L", "B"] as Suit[]).map((s) => (
          <li key={s}>
            <SuitEmblem suit={s} size={22} /> <b>{SUIT_INFO[s].name}</b> ({SUIT_INFO[s].meaning}) — {suitText(s, r)}
          </li>
        ))}
      </ul>
      <h3>Specials</h3>
      <ul>
        <li>
          <b>Medic (Jack)</b> — return any card from your discard pile to your hand.
        </li>
        <li>
          <b>Officer (Queen)</b> — discard one unprotected enemy card from the field.
        </li>
        <li>
          <b>Commander (King)</b> — decree any suit's ability and trigger it.
        </li>
        <li>
          <b>Spy (Ace)</b> — placed on your opponent's side (+{P.A} to them); you draw {r.spyDraw}.
        </li>
        <li>
          <b>Joker — Scorched Earth</b> —{" "}
          {r.jokerSelf === 2 ? "every general must deploy 2 cards from hand" : `your foes must deploy 2 cards from hand, you deploy ${r.jokerSelf}`}. These conscripts trigger no abilities. A passed general must still commit.
        </li>
      </ul>
      <h3>Stunned &amp; Protected</h3>
      <p>
        A stunned card falls to 1 power and moves to the Infantry pile. A protected card (turned sideways) can't be stunned or struck down{r.copasBless ? "; a Blessed card's power is also doubled" : ""}.
      </p>
      {r.commands && (
        <>
          <h3>Commands (once per match)</h3>
          <ul className="suit-list">
            {(Object.keys(COMMANDS) as CommandId[]).map((id) => (
              <li key={id}>
                <SuitEmblem suit={COMMANDS[id].suit} size={22} /> <b>{COMMANDS[id].name}</b> — {COMMANDS[id].text}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>2 v 2</h3>
      <p>Two decks are shuffled together. Turns alternate between teams (A1 → B1 → A2 → B2), the Draw Pile is shared, each team shares a discard pile, and abilities may target any applicable general.</p>
    </div>
  );
}
