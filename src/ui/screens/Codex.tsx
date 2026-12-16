import { useState } from "react";
import { Screen, Seg } from "./common";
import { type Card, cardFromId, createDeck, SUIT_INFO, type Suit } from "../../engine/cards";
import { tierTitle, unitTitle, useCardSet } from "../art/sets";
import { RULESETS } from "../../engine/rules";
import { COMMANDS, type CommandId } from "../../engine/generals";
import { GENERALS } from "../../data/story";
import { CardView } from "../CardView";
import { ZoomProvider } from "../zoom";
import { Portrait } from "../art/Portrait";
import { SuitEmblem } from "../art/Emblems";
import { suitText } from "../text";

export function Codex({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<"cards" | "rules" | "generals">("cards");
  const [suit, setSuit] = useState<Suit | "X">("O");
  const rules = RULESETS.war;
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
            <p className="muted center">Press and hold a card, or touch it with the right hand of the mouse, to look upon it closely.</p>
          </>
        )}
        {tab === "rules" && <RulesText />}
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
                    <SuitEmblem suit={COMMANDS[g.command].suit} size={16} /> <b>{COMMANDS[g.command].name}.</b> {COMMANDS[g.command].text}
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

export function RulesText() {
  const r = RULESETS.war;
  const P = r.power;
  const set = useCardSet();
  const N = (role: Card) => unitTitle(role, set);
  const J = cardFromId("OJ"), Q = cardFromId("OQ"), K = cardFromId("OK"), A = cardFromId("OA"), X = cardFromId("X1");
  return (
    <div className="rules-text panel">
      <h2>The Laws of War</h2>
      <p className="muted">{r.blurb}</p>
      <h3>The goal</h3>
      <p>
        Win two rounds of three. A round ends when every general has passed, and the side with the greater power upon the field takes it. <b>Should the powers stand equal, both sides have lost.</b>
      </p>
      <h3>Your hand is your host</h3>
      <p>
        Each general is dealt {r.handSize} cards and <b>keeps that hand from one round to the next</b>
        {r.roundDraw ? `, taking up ${r.roundDraw} fresh card as the second and third rounds begin` : ", with no fresh cards between rounds"}. Every card you spend to win a round is a card you shall lack in the next.
        {r.muster ? ` Before the first round you may muster your host, and send as many as ${r.muster} cards away for fresh ones.` : ""}
      </p>
      <h3>Turns</h3>
      <p>
        {r.opener === "loser" ? "A coin decides who leads the first round. Thereafter, whoever lost the round before leads the next." : "A coin decides who leads the first round, and thereafter the lead passes back and forth."} On your turn, send one card into the field, give the Command of your general, or <b>pass</b>. Once you pass, you are done for the round, though a Joker may yet force cards from your hand.
      </p>
      <h3>Power</h3>
      <table className="power-table">
        <tbody>
          <tr>
            <td>{tierTitle(1, set)}, 2 to 4</td>
            <td>{P.t1}</td>
            <td>{tierTitle(2, set)}, 5 to 7</td>
            <td>{P.t2}</td>
            <td>{tierTitle(3, set)}, 8 to 10</td>
            <td>{P.t3}</td>
          </tr>
          <tr>
            <td>{N(J)} (J)</td>
            <td>{P.J}</td>
            <td>{N(Q)} (Q)</td>
            <td>{P.Q}</td>
            <td>{N(K)} (K)</td>
            <td>{P.K}</td>
          </tr>
          <tr>
            <td>{N(A)} (A)</td>
            <td>{P.A}</td>
            <td>Joker</td>
            <td>{P.X}</td>
            <td></td>
            <td></td>
          </tr>
        </tbody>
      </table>
      <h3>The suits, and the power each Numbered card awakens</h3>
      <ul className="suit-list">
        {(["O", "C", "L", "B"] as Suit[]).map((s) => (
          <li key={s}>
            <SuitEmblem suit={s} size={22} /> <b>{SUIT_INFO[s].name}</b> ({SUIT_INFO[s].meaning}). {suitText(s, r)}
          </li>
        ))}
      </ul>
      <h3>The special cards</h3>
      <ul>
        <li>
          <b>{N(J)}, the Jack.</b> Raise any card from your discard pile and return it to your hand.
        </li>
        <li>
          <b>{N(Q)}, the Queen.</b> Strike one unshielded enemy card from the field.
        </li>
        <li>
          <b>{N(K)}, the King.</b> Decree the power of any suit and call it forth.
        </li>
        <li>
          <b>{N(A)}, the Ace.</b> Slipped into the camp of your foe, where it lends them {P.A}. You draw {r.spyDraw}.
        </li>
        <li>
          <b>{N(X)}, the Joker.</b>{" "}
          {r.jokerSelf === 2 ? "Every general must cast 2 cards from hand into the field" : `Your foes must cast 2 cards from hand into the field, and you ${r.jokerSelf}`}. No power awakens in cards so cast, and even a general who has passed must give them up.
        </li>
      </ul>
      <h3>Stunned and shielded</h3>
      <p>
        A stunned card falls to 1 power and joins the lowest pile. A shielded card, turned upon its side, may be neither stunned nor struck down{r.copasBless ? ", and a blessed card has its power doubled besides" : ""}.
      </p>
      <h3>Commands</h3>
      <p>
        Every general carries one Command, given in place of a turn.
        {r.commandRecharge
          ? ` Once given, it is spent, but it comes back after you send ${r.commandRecharge} more cards into the field from your hand${r.commandRecharges === 1 ? ", and so a Command may be given twice in a match" : r.commandRecharges ? `, as many as ${r.commandRecharges} times a match` : ", again and again"}. The count carries over from round to round, and at a table of four each general counts their own. Cards hired from the Draw Pile or forced out by a Joker do not count.`
          : " It may be given once in a match."}
      </p>
      <ul className="suit-list">
        {(Object.keys(COMMANDS) as CommandId[]).map((id) => (
          <li key={id}>
            <SuitEmblem suit={COMMANDS[id].suit} size={22} /> <b>{COMMANDS[id].name}.</b> {COMMANDS[id].text}
          </li>
        ))}
      </ul>
      <h3>Two against two</h3>
      <p>Two decks are shuffled together. Turns pass between the teams in order, first one side and then the other. The Draw Pile is shared by all, each team shares one discard pile, and powers may reach any general they could rightly touch.</p>
    </div>
  );
}
