// Shared pieces for menu screens.
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { audio } from "../audio";

export function Screen({ title, onBack, children, className = "" }: { title: string; onBack?: () => void; children: ReactNode; className?: string }) {
  return (
    <motion.div className={`screen ${className}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
      <header className="screen-head">
        {onBack && (
          <button
            className="back"
            onClick={() => {
              audio.play("click");
              onBack();
            }}
          >
            ‹ Back
          </button>
        )}
        <h1>{title}</h1>
      </header>
      <div className="screen-body">{children}</div>
    </motion.div>
  );
}

export function Btn({ children, onClick, tone = "gold", disabled, className = "", big }: { children: ReactNode; onClick?: () => void; tone?: "gold" | "ghost" | "danger"; disabled?: boolean; className?: string; big?: boolean }) {
  return (
    <button
      className={`btn ${tone} ${big ? "big" : ""} ${className}`}
      disabled={disabled}
      onPointerEnter={() => audio.play("hover")}
      onClick={() => {
        audio.play("click");
        onClick?.();
      }}
    >
      {children}
    </button>
  );
}

export function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button
          key={String(o.v)}
          role="radio"
          aria-checked={o.v === value}
          title={o.title}
          className={o.v === value ? "on" : ""}
          onClick={() => {
            audio.play("select");
            onChange(o.v);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
