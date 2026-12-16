import { DebtChip, HallCrest } from "./art";
import { Card } from "./Card";
import { COLOUR, COLOURS } from "./engine/cards";
import { HALL_IDS, HALLS, hallText } from "./engine/halls";

export function HowTo() {
  return (
    <div className="howto">
      <h2>How to graduate</h2>
      <p className="lead">
        Be the first to complete <b>three course groups of different colours</b>. The moment you do, you graduate and win.
      </p>

      <h3>Your turn</h3>
      <ol>
        <li>
          Draw <b>2 cards</b> (or <b>5</b> if your hand is empty).
        </li>
        <li>
          Make up to <b>3 plays</b>: enrol in a course, bank a card, or play an action.
        </li>
        <li>End your turn. Hold no more than 7 cards; discard the rest.</li>
      </ol>

      <div className="howto-cards">
        <figure>
          <Card k="CR3" layout={false} />
          <figcaption>
            <b>Credits</b> go in your transcript. They are your money.
          </figcaption>
        </figure>
        <figure>
          <Card k="C_green_0" layout={false} />
          <figcaption>
            <b>Courses</b> build groups. Fill a colour to complete it.
          </figcaption>
        </figure>
        <figure>
          <Card k="X_ai_math" layout={false} />
          <figcaption>
            <b>Cross-listed</b> courses count as either colour, and move for free on your turn.
          </figcaption>
        </figure>
        <figure>
          <Card k="OH_ai_math" layout={false} />
          <figcaption>
            <b>Office Hours</b> make everyone pay you a group's fee.
          </figcaption>
        </figure>
        <figure>
          <Card k="A_appeal" layout={false} />
          <figcaption>
            <b>Actions</b> can be played, or banked for their value.
          </figcaption>
        </figure>
      </div>

      <h3>Groups and fees</h3>
      <div className="colour-table">
        {COLOURS.map((c) => (
          <div key={c} className="ct-row">
            <span className="sw" style={{ background: COLOUR[c].hex, color: COLOUR[c].ink }}>
              {COLOUR[c].short}
            </span>
            <span className="need">{COLOUR[c].need} cards</span>
            <span className="fees">{COLOUR[c].ladder.join(" · ")} cr</span>
          </div>
        ))}
      </div>
      <p>
        A Distinction adds 3 cr to a completed group's fee, and a Dean's List 4 more. Science Labs and Research cannot hold them. An Exam Week Surge
        doubles an Office Hours fee; two make it four times.
      </p>

      <h3>Paying up</h3>
      <ul>
        <li>You choose what to pay with, from your transcript and your course area. Cards in your hand are safe.</li>
        <li>No change is given, and you may not overpay for no reason.</li>
        <li>If you cannot cover it, you hand over everything you have on the table.</li>
        <li>Courses you receive join your area; you choose where cross-listed ones go.</li>
      </ul>

      <h3>Academic Appeal</h3>
      <p>
        When a card is played against you, you may answer with an Appeal to cancel it. The other side may appeal the appeal, and so on. An odd number of
        appeals cancels the card.
      </p>

      <h3>No Mercy deck</h3>
      <p>
        Pick <b>No Mercy</b> in the game settings for a meaner term. Distinction and Dean's List leave the deck; these cards come in instead:
      </p>
      <div className="howto-cards">
        <figure>
          <Card k="A_priority" layout={false} />
          <figcaption>
            <b>Priority Enrolment</b> takes one course, even out of a completed group.
          </figcaption>
        </figure>
        <figure>
          <Card k="A_clawback" layout={false} />
          <figcaption>
            <b>Bursary Clawback</b> takes two cards of your choice from someone's transcript.
          </figcaption>
        </figure>
        <figure>
          <Card k="A_raid" layout={false} />
          <figcaption>
            <b>Locker Raid</b> takes another player's whole hand.
          </figcaption>
        </figure>
        <figure>
          <Card k="A_pod" layout={false} />
          <figcaption>
            <b>Study Pod</b> sits on any group and adds 2 cr to its fee.
          </figcaption>
        </figure>
        <figure>
          <Card k="A_surge" layout={false} />
          <figcaption>
            <b>Exam Week Surge</b>: three copies instead of two.
          </figcaption>
        </figure>
      </div>
      <ul>
        <li className="howto-debt">
          <DebtChip size={26} />
          <span>
            <b>Debt chips.</b> If you cannot cover a charge, what is left becomes a debt chip. At the start of your next turn you settle it from your
            hand before you play. Courses you hand over go straight to the creditor's area, and the rest goes to their transcript. Whatever you cannot
            cover is forgiven. If your hand has nothing that can settle, the chip is torn up.
          </span>
        </li>
        <li>
          <b>Free Elective limits.</b> A group counts only one Free Elective, and a Free Elective cannot settle a debt.
        </li>
        <li>Appeals still work against all of these.</li>
      </ul>

      <h3>Halls</h3>
      <p>
        Turn on <b>Halls</b> in the game settings and everyone joins one of the nine halls at the start of the term, from three on offer. Your crest
        sits on your mat. Tap any crest to read what it does.
      </p>
      <div className="howto-halls">
        {HALL_IDS.map((h) => (
          <div key={h} className="hh-row">
            <HallCrest h={h} size={44} />
            <div>
              <b>
                {HALLS[h].name} · {HALLS[h].title}
              </b>
              <span>{hallText(h)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
