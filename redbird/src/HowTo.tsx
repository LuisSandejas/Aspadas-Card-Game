import { Card } from "./Card";
import { COLOUR, COLOURS } from "./engine/cards";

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
    </div>
  );
}
