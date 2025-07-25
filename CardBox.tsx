import React from "react";
import type { Card } from "../game/cardTypes";

interface CardBoxProps {
  card: Card;
  onClick?: () => void;
}

const suitSymbols: Record<string, string> = {
  Oros: "♦",
  Copas: "♥",
  Libros: "♠",
  Bastos: "♣",
};

const suitColors: Record<string, string> = {
  Oros: "#e74c3c", // red for diamonds
  Copas: "#e74c3c", // red for hearts
  Libros: "#222",   // black for spades
  Bastos: "#222",   // black for clubs
};

function getCardLabel(card: Card): { label: string; suit: string | null; suitColor: string | null } {
  if (card.type === "Joker" || card.rank === "Joker") return { label: "JKR", suit: null, suitColor: null };
  let rankLabel = "";
  if (typeof card.rank === "number") rankLabel = card.rank.toString();
  else if (card.rank === "Ace") rankLabel = "A";
  else if (card.rank === "Jack") rankLabel = "J";
  else if (card.rank === "Queen") rankLabel = "Q";
  else if (card.rank === "King") rankLabel = "K";
  else rankLabel = card.rank[0];
  if (card.suit) {
    return {
      label: rankLabel,
      suit: suitSymbols[card.suit],
      suitColor: suitColors[card.suit],
    };
  }
  return { label: rankLabel, suit: null, suitColor: null };
}

export const CardBox: React.FC<CardBoxProps> = ({ card, onClick }) => {
  const { label, suit, suitColor } = getCardLabel(card);
  return (
    <div
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        border: "1px solid #888",
        borderRadius: 6,
        width: 40,
        height: 60,
        margin: 4,
        background: "#fff",
        fontSize: 22,
        fontWeight: 600,
        color: "#000",
        cursor: onClick ? "pointer" : "default",
        userSelect: "none",
      }}
      title={card.ability}
    >
      <span>{label}</span>
      {suit && (
        <span style={{ color: suitColor || "#000", marginLeft: 2 }}>{suit}</span>
      )}
    </div>
  );
}; 