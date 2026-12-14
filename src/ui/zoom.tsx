// Card zoom (press-and-hold / right-click): a big, readable card with lore.
import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useState } from "react";
import { type Card, cardName, unitName, SUIT_INFO, kindOf } from "../engine/cards";
import type { Ruleset } from "../engine/rules";
import { CardFace } from "./art/CardFace";
import { KIND_LORE } from "./text";

type Extra = { power?: number; stunned?: boolean; prot?: boolean; blessed?: boolean };
const Ctx = createContext<{ show: (c: Card, x?: Extra) => void }>({ show: () => {} });
export const useZoom = () => useContext(Ctx);

export function ZoomProvider({ rules, children }: { rules: Ruleset; children: React.ReactNode }) {
  const [z, setZ] = useState<{ c: Card; x: Extra } | null>(null);
  const show = useCallback((c: Card, x: Extra = {}) => setZ({ c, x }), []);
  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <AnimatePresence>
        {z && (
          <motion.div className="zoom" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setZ(null)}>
            <motion.div className="zoom-card" initial={{ scale: 0.7, rotateX: 18 }} animate={{ scale: 1, rotateX: 0 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ type: "spring", stiffness: 240, damping: 22 }}>
              <CardFace card={z.c} rules={rules} power={z.x.power} stunned={z.x.stunned} prot={z.x.prot} blessed={z.x.blessed} />
            </motion.div>
            <motion.div className="zoom-text" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.08 }}>
              <h3>{cardName(z.c)}</h3>
              <p className="zoom-kind">
                {unitName(z.c)}
                {z.c.suit && kindOf(z.c) === "numbered" ? ` · ${SUIT_INFO[z.c.suit].virtue}` : ""}
              </p>
              <p className="zoom-lore">{KIND_LORE[unitName(z.c)]}</p>
              {z.x.stunned && <p className="zoom-state">Stunned — reduced to 1 power.</p>}
              {z.x.blessed && <p className="zoom-state">Blessed — power doubled, cannot be harmed.</p>}
              {z.x.prot && !z.x.blessed && <p className="zoom-state">Protected — cannot be harmed this round.</p>}
              <p className="zoom-hint">Tap anywhere to close</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}
