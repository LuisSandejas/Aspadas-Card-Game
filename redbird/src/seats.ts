import { TOKENS } from "./art";

export const SEAT_COLOURS = ["#e0262f", "#2f86d6", "#2f9a55", "#f39a35", "#8f5bdc"];
export const seatColour = (i: number) => SEAT_COLOURS[i % SEAT_COLOURS.length];
export const seatToken = (i: number) => TOKENS[i % TOKENS.length];
