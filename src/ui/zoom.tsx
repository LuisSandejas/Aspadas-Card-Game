// Card zoom (press and hold, or right click): a large card with its lore.
import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { type Card, cardName, SUIT_INFO, kindOf } from "../engine/cards";
import type { Ruleset } from "../engine/rules";
import { CardFace } from "./art/CardFace";
import { unitLore, unitMeaning, unitTitle, useCardSet } from "./art/sets";

type Extra = { power?: number; stunned?: boolean; prot?: boolean; blessed?: boolean };
const Ctx = createContext<{ show: (c: Card, x?: Extra) => void }>({ show: () => {} });
export const useZoom = () => useContext(Ctx);

export function ZoomProvider({ rules, children }: { rules: Ruleset; children: React.ReactNode }) {
  const [z, setZ] = useState<{ c: Card; x: Extra } | null>(null);
  const set = useCardSet();
  const show = useCallback((c: Card, x: Extra = {}) => setZ({ c, x }), []);
  // A steady value, or every card on the table would draw itself anew on each move.
  const value = useMemo(() => ({ show }), [show]);
  return (
    <Ctx.Provider value={value}>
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
                {unitTitle(z.c, set)}
                {z.c.suit && kindOf(z.c) === "numbered" ? ` · ${SUIT_INFO[z.c.suit].virtue}` : ""}
              </p>
              <p className="zoom-meaning">{unitMeaning(z.c, set)}</p>
              <p className="zoom-lore">{unitLore(z.c, set)}</p>
              {z.x.stunned && <p className="zoom-state">Stunned, and fallen to 1 power.</p>}
              {z.x.blessed && <p className="zoom-state">Blessed. Its power is doubled and no harm may touch it.</p>}
              {z.x.prot && !z.x.blessed && <p className="zoom-state">Shielded. No harm may touch it this round.</p>}
              <p className="zoom-hint">Touch anywhere to set it down</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}
