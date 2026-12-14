// Dev-only art gallery (open #gallery).
import { createDeck } from "./engine/cards";
import { WAR } from "./engine/rules";
import { CardBack, CardFace } from "./ui/art/CardFace";

export function Gallery() {
  const deck = createDeck();
  const pick = ["O2", "C6", "L9", "BJ", "OQ", "CK", "LA", "X1", "B5", "L3", "C9", "OA"];
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 16, padding: 16, background: "#20140d", minHeight: "100vh" }}>
      {pick.map((id) => {
        const c = deck.find((x) => x.id === id)!;
        return (
          <div key={id} style={{ width: 210 }}>
            <CardFace card={c} rules={WAR} stunned={id === "B5"} prot={id === "C9"} blessed={id === "C9"} power={id === "C9" ? 10 : undefined} conscript={id === "L3"} />
          </div>
        );
      })}
      <div style={{ width: 210 }}><CardBack /></div>
      <div style={{ width: 90 }}><CardFace card={deck.find((x) => x.id === "BK")!} rules={WAR} compact /></div>
    </div>
  );
}
