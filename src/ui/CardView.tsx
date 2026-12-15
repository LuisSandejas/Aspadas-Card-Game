// Animated card wrapper: shared-layout moves between hand/field, hover lift,
// targeting glow and press-and-hold zoom.
import { motion } from "framer-motion";
import { forwardRef, memo, useRef } from "react";
import type { Card } from "../engine/cards";
import type { Ruleset } from "../engine/rules";
import { CardBack, CardFace } from "./art/CardFace";
import { useZoom } from "./zoom";

export interface CardViewProps {
  card: Card;
  rules: Ruleset;
  hidden?: boolean;
  power?: number;
  stunned?: boolean;
  prot?: boolean;
  blessed?: boolean;
  conscript?: boolean;
  compact?: boolean;
  className?: string;
  target?: boolean;
  selected?: boolean;
  dim?: boolean;
  onClick?: () => void;
  layout?: boolean;
  style?: React.CSSProperties;
  enterFrom?: "top" | "bottom" | "deck" | null;
}

export const CardView = memo(
  forwardRef<HTMLDivElement, CardViewProps>(function CardView(p, ref) {
  const zoom = useZoom();
  const hold = useRef<number | null>(null);
  const held = useRef(false);
  const origin = useRef<[number, number] | null>(null);
  const start = (e: React.PointerEvent) => {
    held.current = false;
    origin.current = [e.clientX, e.clientY];
    if (p.hidden) return;
    hold.current = window.setTimeout(() => {
      held.current = true;
      zoom.show(p.card, { power: p.power, stunned: p.stunned, prot: p.prot, blessed: p.blessed });
    }, 420);
  };
  const end = () => {
    if (hold.current) clearTimeout(hold.current);
    hold.current = null;
  };
  const initial =
    p.enterFrom === "top" ? { y: -260, opacity: 0, rotateY: 180, scale: 0.8 } : p.enterFrom === "deck" ? { x: 300, y: 80, opacity: 0, scale: 0.6, rotate: 12 } : p.enterFrom === "bottom" ? { y: 240, opacity: 0, scale: 0.8 } : false;
  return (
    <motion.div
      ref={ref}
      layout={p.layout !== false}
      layoutId={p.hidden || p.layout === false ? undefined : p.card.id}
      data-cid={p.card.id}
      className={`cardv ${p.className ?? ""} ${p.target ? "is-target" : ""} ${p.selected ? "is-selected" : ""} ${p.dim ? "is-dim" : ""} ${p.onClick ? "is-click" : ""}`}
      style={p.style as any}
      initial={initial}
      animate={{ x: 0, y: 0, opacity: 1, rotateY: 0, scale: 1, rotate: 0 }}
      exit={p.layout === false ? undefined : { opacity: 0, scale: 0.7, filter: "blur(3px)", transition: { duration: 0.35 } }}
      transition={{ type: "spring", stiffness: 260, damping: 28, mass: 0.9 }}
      onPointerDown={start}
      onPointerUp={end}
      onPointerMove={(e) => {
        // Moving the card (a drag) is not a press-and-hold.
        const o = origin.current;
        if (hold.current && o && Math.hypot(e.clientX - o[0], e.clientY - o[1]) > 6) end();
      }}
      onPointerLeave={end}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!p.hidden) zoom.show(p.card, { power: p.power, stunned: p.stunned, prot: p.prot, blessed: p.blessed });
      }}
      onClick={() => {
        if (held.current) return;
        p.onClick?.();
      }}
    >
      {p.hidden ? <CardBack /> : <CardFace card={p.card} rules={p.rules} power={p.power} stunned={p.stunned} prot={p.prot} blessed={p.blessed} conscript={p.conscript} compact={p.compact} />}
    </motion.div>
  );
}),
);
