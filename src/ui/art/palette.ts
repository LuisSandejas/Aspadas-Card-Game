import type { Suit } from "../../engine/cards";

export const INK = "#2a1d13";
export const INK_SOFT = "#5a4430";
export const PARCH = "#f1e4c6";
export const PARCH_DARK = "#d9c49a";
export const GOLD = "#c9a24a";
export const GOLD_DEEP = "#8a6420";

export interface SuitTheme {
  main: string;
  deep: string;
  light: string;
  sky: [string, string];
  name: string;
}

export const SUIT_THEME: Record<Suit | "X", SuitTheme> = {
  O: { main: "#c08a24", deep: "#6e4a10", light: "#f3d78f", sky: ["#f6e3ad", "#e9c77a"], name: "Oros" },
  C: { main: "#a3302f", deep: "#5a1517", light: "#eeb5a5", sky: ["#f3d7c4", "#e2a891"], name: "Copas" },
  L: { main: "#2f5287", deep: "#172b4d", light: "#aac2e4", sky: ["#dfe6ea", "#b7c8d8"], name: "Libros" },
  B: { main: "#46683a", deep: "#22381b", light: "#b9cfa2", sky: ["#e4e7c9", "#c3cd9a"], name: "Bastos" },
  X: { main: "#c2501c", deep: "#3a140a", light: "#f5b26b", sky: ["#f2b05e", "#8e2f12"], name: "Joker" },
};

/** Vintage island palette for the Kapuluan set: madder, ochre, indigo and olive,
 *  softened as if the plates had sat in an archive for four hundred years. */
export const VINTAGE: Record<Suit | "X", SuitTheme> = {
  O: { main: "#b5832a", deep: "#6a4615", light: "#ecd29a", sky: ["#f1e3c0", "#dcc08a"], name: "Oros" },
  C: { main: "#a33a2b", deep: "#5c1c15", light: "#e7b39c", sky: ["#f2dfc8", "#d8a98c"], name: "Copas" },
  L: { main: "#3c4f7c", deep: "#1e2a46", light: "#aab6cf", sky: ["#e6e3d4", "#bcc2c2"], name: "Libros" },
  B: { main: "#5d6b34", deep: "#2f3819", light: "#c4c99a", sky: ["#ebe4c4", "#c9c596"], name: "Bastos" },
  X: { main: "#b94a1e", deep: "#3e160a", light: "#f1b46a", sky: ["#eab15f", "#7d2a10"], name: "Joker" },
};
