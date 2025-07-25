import React, { useState } from "react";
import { createDeck, shuffleDeck, dealCards } from "./game/deck";
import type { Card } from "./game/cardTypes";
import { CardBox } from "./components/CardBox";

const HAND_SIZE = 10;

interface PlayerState {
  hand: Card[];
  playArea: Card[];
  protectedIds: string[]; // for Copas
  passed: boolean; // for Pass feature
}

type AbilityPrompt =
  | null
  | { type: "copas"; onSelect: (cardId: string) => void }
  | { type: "libros"; cards: Card[]; onSelect: (keepIdx: number) => void }
  | { type: "bastos"; validTargets: { id: string; label: string }[]; onSelect: (cardId: string) => void }
  | { type: "jack"; cards: Card[]; onSelect: (card: Card) => void }
  | { type: "queen"; targets: { id: string; label: string }[]; onSelect: (cardId: string) => void }
  | { type: "king"; onSelect: (suit: string) => void }
  | { type: "joker"; onDone: () => void; playsLeft: number; phase: "you" | "opponent" };

function isNumberedCard(card: Card) {
  return card.type === "Numbered" && typeof card.rank === "number";
}

// Card type extension for stunned
interface PlayCard extends Card {
  stunned?: boolean;
}

function App() {
  // Initial deck setup for 2 players
  const [gameState, setGameState] = useState(() => {
    const deck = shuffleDeck(createDeck());
    const { hands, drawPile } = dealCards(deck, 2, HAND_SIZE);
    return {
      players: [
        { hand: hands[0], playArea: [] as Card[], protectedIds: [] as string[], passed: false },
        { hand: hands[1], playArea: [] as Card[], protectedIds: [] as string[], passed: false },
      ],
      drawPile,
      discardPile: [] as Card[],
      currentPlayer: 0, // 0 = you, 1 = opponent
      extraPlay: false, // for Oros chaining
      roundWins: [0, 0], // rounds won by each player
      round: 1,
      lastRoundResult: null as null | { winner: number | null; scores: [number, number] },
      matchWinner: null as null | number,
    };
  });
  const [abilityPrompt, setAbilityPrompt] = useState<AbilityPrompt>(null);

  // Helper to update player state
  const updatePlayer = (idx: number, update: Partial<PlayerState>) => {
    setGameState((prev) => {
      const players = [...prev.players];
      players[idx] = { ...players[idx], ...update };
      return { ...prev, players };
    });
  };

  // Draw a card from the draw pile for the current player
  const drawCard = () => {
    if (gameState.drawPile.length === 0) return;
    setGameState((prev) => {
      const players = [...prev.players];
      players[prev.currentPlayer] = {
        ...players[prev.currentPlayer],
        hand: [...players[prev.currentPlayer].hand, prev.drawPile[0]],
      };
      return {
        ...prev,
        players,
        drawPile: prev.drawPile.slice(1),
      };
    });
  };

  // Play a card from hand to play area for the current player
  const playCard = (cardIdx: number) => {
    // Block play if player has passed
    if (gameState.players[gameState.currentPlayer].passed) return;
    const card = gameState.players[gameState.currentPlayer].hand[cardIdx];
    // Ace: special handling, do not add to your own play area
    if (card.type === "Ace") {
      const enemyIdx = gameState.currentPlayer === 0 ? 1 : 0;
      setGameState((prev) => {
        const players = [...prev.players];
        // Remove Ace from hand, add to opponent's play area
        players[prev.currentPlayer] = {
          ...players[prev.currentPlayer],
          hand: players[prev.currentPlayer].hand.filter((_, i) => i !== cardIdx),
        };
        players[enemyIdx] = {
          ...players[enemyIdx],
          playArea: [...players[enemyIdx].playArea, card],
        };
        return { ...prev, players };
      });
      // Draw two cards for current player
      setTimeout(() => {
        setGameState((prev) => {
          const drawCount = Math.min(2, prev.drawPile.length);
          const players = [...prev.players];
          players[gameState.currentPlayer] = {
            ...players[gameState.currentPlayer],
            hand: [...players[gameState.currentPlayer].hand, ...prev.drawPile.slice(0, drawCount)],
          };
          return {
            ...prev,
            players,
            drawPile: prev.drawPile.slice(drawCount),
          };
        });
      }, 100);
      return;
    }
    setGameState((prev) => {
      const players = [...prev.players];
      players[prev.currentPlayer] = {
        ...players[prev.currentPlayer],
        hand: players[prev.currentPlayer].hand.filter((_, i) => i !== cardIdx),
        playArea: [...players[prev.currentPlayer].playArea, card],
      };
      return {
        ...prev,
        players,
      };
    });
    // If it's a numbered card, trigger suit ability
    if (isNumberedCard(card)) {
      triggerSuitAbility(card);
    } else if (card.type === "Royal") {
      if (card.rank === "Jack") {
        // Jack: Recover one card from your discard pile
        // FIX: allow both Jokers, use unique id always
        const yourDiscards = gameState.discardPile.filter((c) => c);
        if (yourDiscards.length === 0) return;
        setAbilityPrompt({
          type: "jack",
          cards: yourDiscards,
          onSelect: (chosenCard) => {
            setGameState((prev) => {
              const discardPile = prev.discardPile.filter((c) => c.id !== chosenCard.id);
              const players = [...prev.players];
              players[gameState.currentPlayer] = {
                ...players[gameState.currentPlayer],
                hand: [...players[gameState.currentPlayer].hand, { ...chosenCard }], // always add by id
              };
              return { ...prev, discardPile, players };
            });
            setAbilityPrompt(null);
          },
        });
      } else if (card.rank === "Queen") {
        // Queen: Discard one deployed opponent card
        const enemyIdx = gameState.currentPlayer === 0 ? 1 : 0;
        const enemy = gameState.players[enemyIdx];
        const valid = enemy.playArea;
        if (valid.length === 0) return;
        setAbilityPrompt({
          type: "queen",
          targets: valid.map((c) => ({ id: c.id, label: getCardLabel(c).label + getSuitSymbol(c) })),
          onSelect: (cardId) => {
            setGameState((prev) => {
              const players = [...prev.players];
              const cardToDiscard = players[enemyIdx].playArea.find((c) => c.id === cardId);
              players[enemyIdx] = {
                ...players[enemyIdx],
                playArea: players[enemyIdx].playArea.filter((c) => c.id !== cardId),
              };
              return {
                ...prev,
                players,
                discardPile: cardToDiscard ? [...prev.discardPile, cardToDiscard] : prev.discardPile,
              };
            });
            setAbilityPrompt(null);
          },
        });
      } else if (card.rank === "King") {
        // King: Choose any suit's ability
        setAbilityPrompt({
          type: "king",
          onSelect: (suit) => {
            setAbilityPrompt(null);
            triggerSuitAbility({ ...card, suit: suit as any, type: "Numbered" as any, rank: 2, power: 1 }); // fake a numbered card of that suit
          },
        });
      }
    } else if (card.type === "Joker") {
      // Joker: Both players play two cards immediately (no abilities)
      setAbilityPrompt({ type: "joker", onDone: () => setAbilityPrompt(null), playsLeft: 2, phase: gameState.currentPlayer === 0 ? "you" : "opponent" });
    } else {
      setGameState((prev) => ({ ...prev, extraPlay: false }));
    }
  };

  // Joker ability handler
  function handleJokerPlay(idx: number) {
    if (!abilityPrompt || abilityPrompt.type !== "joker") return;
    if (abilityPrompt.phase === "you") {
      playJokerCard(0, idx);
      if (abilityPrompt.playsLeft > 1) {
        setAbilityPrompt({ ...abilityPrompt, playsLeft: abilityPrompt.playsLeft - 1 });
      } else {
        setAbilityPrompt({ ...abilityPrompt, playsLeft: 2, phase: "opponent" });
      }
    } else {
      playJokerCard(1, idx);
      if (abilityPrompt.playsLeft > 1) {
        setAbilityPrompt({ ...abilityPrompt, playsLeft: abilityPrompt.playsLeft - 1 });
      } else {
        abilityPrompt.onDone();
      }
    }
  }
  function playJokerCard(playerIdx: number, handIdx: number) {
    setGameState((prev) => {
      const players = [...prev.players];
      const card = players[playerIdx].hand[handIdx];
      players[playerIdx] = {
        ...players[playerIdx],
        hand: players[playerIdx].hand.filter((_, i) => i !== handIdx),
        playArea: [...players[playerIdx].playArea, card],
      };
      return { ...prev, players };
    });
  }

  // Suit ability logic
  function triggerSuitAbility(card: Card) {
    if (!card.suit) return;
    const suit = card.suit;
    if (suit === "Oros") {
      // Oros: play another card (chainable)
      setGameState((prev) => ({ ...prev, extraPlay: true }));
    } else if (suit === "Copas") {
      // Copas: protect one of your deployed cards
      const you = gameState.players[gameState.currentPlayer];
      if (you.playArea.length === 0) return;
      setAbilityPrompt({
        type: "copas",
        onSelect: (cardId: string) => {
          updatePlayer(gameState.currentPlayer, {
            protectedIds: [...(you.protectedIds || []), cardId],
          });
          setAbilityPrompt(null);
        },
      });
    } else if (suit === "Libros") {
      // Libros: look at top 2 draw cards, keep 1, bottom 1
      if (gameState.drawPile.length < 2) return;
      const top2 = gameState.drawPile.slice(0, 2);
      setAbilityPrompt({
        type: "libros",
        cards: top2,
        onSelect: (keepIdx: number) => {
          setGameState((prev) => {
            const kept = top2[keepIdx];
            const bottomed = top2[1 - keepIdx];
            const newDraw = [kept, ...prev.drawPile.slice(2), bottomed];
            return { ...prev, drawPile: newDraw };
          });
          setAbilityPrompt(null);
        },
      });
    } else if (suit === "Bastos") {
      // Bastos: stun an enemy numbered card (set to 1 power)
      const enemyIdx = gameState.currentPlayer === 0 ? 1 : 0;
      const enemy = gameState.players[enemyIdx];
      const valid = enemy.playArea.filter((c) => isNumberedCard(c));
      if (valid.length === 0) return;
      setAbilityPrompt({
        type: "bastos",
        validTargets: valid.map((c) => ({ id: c.id, label: getCardLabel(c).label + getSuitSymbol(c) })),
        onSelect: (cardId) => {
          setGameState((prev) => {
            const players = [...prev.players];
            players[enemyIdx] = {
              ...players[enemyIdx],
              playArea: players[enemyIdx].playArea.map((c) =>
                c.id === cardId ? { ...c, power: 1, stunned: true } : c
              ),
            };
            return { ...prev, players };
          });
          setAbilityPrompt(null);
        },
      });
    }
  }

  // End turn (switch to other player)
  const endTurn = () => {
    // Only allow if not passed, not in extra play, not in ability prompt
    if (
      gameState.players[gameState.currentPlayer].passed ||
      gameState.extraPlay ||
      abilityPrompt
    ) return;
    setGameState((prev) => ({
      ...prev,
      currentPlayer: prev.currentPlayer === 0 ? 1 : 0,
    }));
  };

  // Pass feature
  const passTurn = () => {
    if (gameState.players[gameState.currentPlayer].passed) return;
    setGameState((prev) => {
      const players = [...prev.players];
      players[prev.currentPlayer] = {
        ...players[prev.currentPlayer],
        passed: true,
      };
      // If both have passed, end round
      if (players[0].passed && players[1].passed) {
        setTimeout(() => endRound(), 200);
      }
      return {
        ...prev,
        players,
        currentPlayer: prev.currentPlayer === 0 ? 1 : 0,
      };
    });
  };

  // Helper: calculate total power for a play area
  function calcPower(cards: Card[]) {
    return cards.reduce((sum, c) => sum + (c.power || 0), 0);
  }

  // Move all played cards to discard pile (end of round) and score
  const endRound = () => {
    setGameState((prev) => {
      const allPlayed = [
        ...prev.players[0].playArea,
        ...prev.players[1].playArea,
      ];
      const scores: [number, number] = [
        calcPower(prev.players[0].playArea),
        calcPower(prev.players[1].playArea),
      ];
      let winner: number | null = null;
      if (scores[0] > scores[1]) winner = 0;
      else if (scores[1] > scores[0]) winner = 1;
      // Tie: winner stays null
      const roundWins = [...prev.roundWins];
      if (winner !== null) roundWins[winner]++;
      let matchWinner = null;
      if (roundWins[0] === 2) matchWinner = 0;
      if (roundWins[1] === 2) matchWinner = 1;
      return {
        ...prev,
        players: [
          { ...prev.players[0], playArea: [], protectedIds: [], passed: false },
          { ...prev.players[1], playArea: [], protectedIds: [], passed: false },
        ],
        discardPile: [...prev.discardPile, ...allPlayed],
        roundWins,
        round: prev.round + 1,
        lastRoundResult: { winner, scores },
        matchWinner,
      };
    });
    setAbilityPrompt(null);
  };

  // Reset game (full match reset)
  const resetGame = () => {
    const deck = shuffleDeck(createDeck());
    const { hands, drawPile } = dealCards(deck, 2, HAND_SIZE);
    setGameState({
      players: [
        { hand: hands[0], playArea: [], protectedIds: [], passed: false },
        { hand: hands[1], playArea: [], protectedIds: [], passed: false },
      ],
      drawPile,
      discardPile: [],
      currentPlayer: 0,
      extraPlay: false,
      roundWins: [0, 0],
      round: 1,
      lastRoundResult: null,
      matchWinner: null,
    });
    setAbilityPrompt(null);
  };

  const you = gameState.players[0];
  const opponent = gameState.players[1];
  const isYourTurn = gameState.currentPlayer === 0;
  const canPlay = isYourTurn && (gameState.extraPlay || !abilityPrompt);

  // Card label helper (copied from CardBox)
  function getCardLabel(card: Card): { label: string; suitColor: string } {
    if (card.type === "Joker" || card.rank === "Joker") return { label: "JKR", suitColor: "#222" };
    let rankLabel = "";
    let suitColor = "#222"; // Default color
    if (typeof card.rank === "number") rankLabel = card.rank.toString();
    else if (card.rank === "Ace") rankLabel = "A";
    else if (card.rank === "Jack") rankLabel = "J";
    else if (card.rank === "Queen") rankLabel = "Q";
    else if (card.rank === "King") rankLabel = "K";
    else rankLabel = card.rank[0];
    if (card.suit) {
      suitColor = card.suit === "Copas" || card.suit === "Oros" ? "#e74c3c" : "#222";
    }
    return { label: rankLabel, suitColor };
  }
  function getSuitSymbol(card: Card): string {
    const suitSymbols: Record<string, string> = {
      Oros: "♦",
      Copas: "♥",
      Libros: "♠",
      Bastos: "♣",
    };
    return card.suit ? suitSymbols[card.suit] : "";
  }

  // Calculate current round points
  const currentPoints = [calcPower(you.playArea), calcPower(opponent.playArea)];

  return (
    <div style={{ maxWidth: 700, margin: "32px auto", fontFamily: "sans-serif" }}>
      {/* Compact, modern scoring UI */}
      <div style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: 32,
        margin: "18px 0 8px 0",
      }}>
        <div style={{
          background: "#f4f4f4",
          color: "#2ecc40",
          borderRadius: 10,
          padding: "8px 18px",
          fontSize: 22,
          fontWeight: 700,
          border: "2px solid #27ae60",
          minWidth: 70,
          textAlign: "center",
          boxShadow: "0 1px 4px #2ecc4011",
        }}>
          You<br />
          <span style={{ fontSize: 28 }}>{currentPoints[0]}</span>
        </div>
        <div style={{
          background: "#f4f4f4",
          color: "#e74c3c",
          borderRadius: 10,
          padding: "8px 18px",
          fontSize: 22,
          fontWeight: 700,
          border: "2px solid #c0392b",
          minWidth: 70,
          textAlign: "center",
          boxShadow: "0 1px 4px #e74c3c11",
        }}>
          Opponent<br />
          <span style={{ fontSize: 28 }}>{currentPoints[1]}</span>
        </div>
      </div>
      {/* Round tracker */}
      <div style={{ marginBottom: 8, fontSize: 15, display: "flex", justifyContent: "center", alignItems: "center", gap: 24 }}>
        <span>Round: <b>{gameState.round}</b></span>
        <span>
          <span style={{ color: "#2ecc40", fontWeight: 700 }}>You</span> {" "}
          {Array.from({ length: 2 }).map((_, i) => (
            <span key={i} style={{ fontSize: 18, marginLeft: 2 }}>
              {i < gameState.roundWins[0] ? "★" : "☆"}
            </span>
          ))}
        </span>
        <span>
          <span style={{ color: "#e74c3c", fontWeight: 700 }}>Opponent</span> {" "}
          {Array.from({ length: 2 }).map((_, i) => (
            <span key={i} style={{ fontSize: 18, marginLeft: 2 }}>
              {i < gameState.roundWins[1] ? "★" : "☆"}
            </span>
          ))}
        </span>
      </div>
      {/* Show last round result */}
      {gameState.lastRoundResult && (
        <div style={{
          background: gameState.lastRoundResult.winner === null ? "#ffe" : (gameState.lastRoundResult.winner === 0 ? "#e6ffe6" : "#ffe6e6"),
          border: "2px solid #ccc",
          borderRadius: 8,
          padding: 12,
          marginBottom: 12,
          fontSize: 18,
          textAlign: "center",
        }}>
          <b>Round Result:</b> {gameState.lastRoundResult.winner === null ? "Tie! No point awarded." : (gameState.lastRoundResult.winner === 0 ? "You win the round!" : "Opponent wins the round!")}
          <br />
          <span style={{ color: "#2ecc40" }}>You: {gameState.lastRoundResult.scores[0]}</span> &nbsp;|&nbsp;
          <span style={{ color: "#e74c3c" }}>Opponent: {gameState.lastRoundResult.scores[1]}</span>
        </div>
      )}
      {/* Show match winner */}
      {gameState.matchWinner !== null && (
        <div style={{
          background: gameState.matchWinner === 0 ? "#d4ffd4" : "#ffd4d4",
          border: "3px solid #222",
          borderRadius: 10,
          padding: 18,
          marginBottom: 18,
          fontSize: 22,
          fontWeight: 700,
          textAlign: "center",
        }}>
          {gameState.matchWinner === 0 ? "🏆 You win the match!" : "Opponent wins the match!"}
        </div>
      )}
      <div style={{ marginBottom: 16 }}>
        <button onClick={drawCard} disabled={!isYourTurn || gameState.drawPile.length === 0}>
          Draw Card ({gameState.drawPile.length} left)
        </button>
        <button onClick={resetGame} style={{ marginLeft: 8 }}>
          Reset
        </button>
        <button onClick={endTurn} style={{ marginLeft: 8 }} disabled={
          gameState.players[gameState.currentPlayer].passed ||
          gameState.extraPlay ||
          !!abilityPrompt
        }>
          End Turn
        </button>
        <button onClick={passTurn} style={{ marginLeft: 8 }} disabled={gameState.players[gameState.currentPlayer].passed}>
          Pass
        </button>
        <button onClick={endRound} style={{ marginLeft: 8 }}>
          End Round (move all played to discard)
        </button>
        <span style={{ marginLeft: 16 }}>
          Discard Pile: {gameState.discardPile.length} cards
        </span>
      </div>
      <div style={{ marginBottom: 24 }}>
        <strong>Opponent's Play Area:</strong>
        <div>
          {opponent.playArea.length === 0 ? (
            <span style={{ color: "#888" }}>No cards played yet</span>
          ) : (
            opponent.playArea.map((card) => (
              <span key={card.id} style={{ position: "relative", display: "inline-block" }}>
                <CardBox card={card} />
                {opponent.protectedIds.includes(card.id) && (
                  <span style={{ color: "#fff", background: "#e67e22", borderRadius: 4, padding: "0 4px", fontWeight: 700, marginLeft: 4, fontSize: 14 }}>P</span>
                )}
                {(card as any).stunned && (
                  <span style={{
                    position: "absolute",
                    top: 2,
                    right: 2,
                    background: "#222",
                    color: "#ffe600",
                    borderRadius: "50%",
                    width: 18,
                    height: 18,
                    fontSize: 13,
                    fontWeight: 900,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 1px 4px #0006",
                  }} title="Stunned (set to 1 power)">
                    ⚡
                  </span>
                )}
              </span>
            ))
          )}
        </div>
      </div>
      <div style={{ marginBottom: 24 }}>
        <strong>Your Play Area:</strong>
        <div>
          {you.playArea.length === 0 ? (
            <span style={{ color: "#888" }}>No cards played yet</span>
          ) : (
            you.playArea.map((card) => (
              <span key={card.id} style={{ position: "relative", display: "inline-block" }}>
                <CardBox card={card} />
                {you.protectedIds.includes(card.id) && (
                  <span style={{ color: "#fff", background: "#e67e22", borderRadius: 4, padding: "0 4px", fontWeight: 700, marginLeft: 4, fontSize: 14 }}>P</span>
                )}
                {(card as any).stunned && (
                  <span style={{
                    position: "absolute",
                    top: 2,
                    right: 2,
                    background: "#222",
                    color: "#ffe600",
                    borderRadius: "50%",
                    width: 18,
                    height: 18,
                    fontSize: 13,
                    fontWeight: 900,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 1px 4px #0006",
                  }} title="Stunned (set to 1 power)">
                    ⚡
                  </span>
                )}
              </span>
            ))
          )}
        </div>
      </div>
      {/* Your Hand */}
      <div style={{ marginBottom: 16 }}>
        <strong>Your Hand:</strong>
        <div>
          {you.hand.map((card, idx) => (
            <span key={card.id}>
              <CardBox card={card} onClick={
                you.passed ? undefined :
                abilityPrompt && abilityPrompt.type === "joker" && abilityPrompt.phase === "you"
                  ? () => handleJokerPlay(idx)
                  : canPlay && !abilityPrompt ? () => playCard(idx) : undefined
              } />
            </span>
          ))}
        </div>
        <small>Click a card to play it (your turn only)</small>
        {you.passed && <div style={{ color: "#e67e22", fontWeight: 700 }}>You have passed</div>}
      </div>
      {/* Opponent Hand (visible for testing) */}
      <div style={{ marginBottom: 16 }}>
        <strong>Opponent's Hand:</strong>
        <div>
          {opponent.hand.map((card, idx) => (
            <span key={card.id}>
              <CardBox card={card} onClick={
                opponent.passed ? undefined :
                abilityPrompt && abilityPrompt.type === "joker" && abilityPrompt.phase === "opponent"
                  ? () => handleJokerPlay(idx)
                  : !isYourTurn && !abilityPrompt ? () => playCard(idx) : undefined
              } />
            </span>
          ))}
        </div>
        <small>Click a card to play it (opponent's turn only)</small>
        {opponent.passed && <div style={{ color: "#e67e22", fontWeight: 700 }}>Opponent has passed</div>}
      </div>
      <div style={{ color: isYourTurn ? "green" : "#888" }}>
        {isYourTurn ? "Your turn" : "Opponent's turn (dummy)"}
      </div>
      {/* Ability prompts */}
      {abilityPrompt && abilityPrompt.type === "copas" && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          background: "rgba(0,0,0,0.6)",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}>
          <div style={{
            background: "#fffbe6",
            border: "4px solid #e67e22",
            borderRadius: 12,
            padding: 32,
            minWidth: 320,
            boxShadow: "0 4px 32px #0008",
            textAlign: "center",
          }}>
            <b style={{ fontSize: 20, color: "#e67e22" }}>Copas Ability</b>
            <div style={{ margin: "16px 0", fontSize: 16 }}>
              Select one of your deployed cards to <span style={{ color: "#e67e22", fontWeight: 700 }}>protect</span>.<br />
              (Protected cards are marked <span style={{ color: "#fff", background: "#e67e22", borderRadius: 4, padding: "0 4px", fontWeight: 700 }}>(P)</span>)
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
              {you.playArea.map((card) => (
                <button
                  key={card.id}
                  onClick={() => abilityPrompt.onSelect(card.id)}
                  style={{
                    border: "2px solid #e67e22",
                    background: "#fff",
                    color: "#e67e22",
                    fontWeight: 700,
                    fontSize: 20,
                    borderRadius: 8,
                    padding: "12px 20px",
                    margin: 4,
                    cursor: "pointer",
                    boxShadow: "0 2px 8px #e67e2244",
                    transition: "background 0.2s, color 0.2s",
                  }}
                >
                  {getCardLabel(card).label}
                  <span style={{ color: getCardLabel(card).suitColor, marginLeft: 2 }}>{getSuitSymbol(card)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {abilityPrompt && abilityPrompt.type === "libros" && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          background: "rgba(0,0,0,0.6)",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}>
          <div style={{
            background: "#e6f0ff",
            border: "4px solid #2980ef",
            borderRadius: 12,
            padding: 32,
            minWidth: 320,
            boxShadow: "0 4px 32px #0008",
            textAlign: "center",
          }}>
            <b style={{ fontSize: 20, color: "#2980ef" }}>Libros Ability</b>
            <div style={{ margin: "16px 0", fontSize: 16 }}>
              Choose one card to keep on top, the other goes to the bottom.<br />
              <span style={{ color: "#2980ef", fontWeight: 700 }}>Click a card to keep on top:</span>
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
              {abilityPrompt.cards.map((card, idx) => (
                <button
                  key={card.id}
                  onClick={() => abilityPrompt.onSelect(idx)}
                  style={{
                    border: "2px solid #2980ef",
                    background: "#fff",
                    color: "#2980ef",
                    fontWeight: 700,
                    fontSize: 20,
                    borderRadius: 8,
                    padding: "12px 20px",
                    margin: 4,
                    cursor: "pointer",
                    boxShadow: "0 2px 8px #2980ef44",
                    transition: "background 0.2s, color 0.2s",
                  }}
                >
                  {getCardLabel(card).label}
                  <span style={{ color: getCardLabel(card).suitColor, marginLeft: 2 }}>{getSuitSymbol(card)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {abilityPrompt && abilityPrompt.type === "bastos" && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          background: "rgba(0,0,0,0.6)",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}>
          <div style={{
            background: "#e6ffe6",
            border: "4px solid #27ae60",
            borderRadius: 12,
            padding: 32,
            minWidth: 320,
            boxShadow: "0 4px 32px #0008",
            textAlign: "center",
          }}>
            <b style={{ fontSize: 20, color: "#27ae60" }}>Bastos Ability</b>
            <div style={{ margin: "16px 0", fontSize: 16 }}>
              Select an opponent's numbered card to <span style={{ color: "#27ae60", fontWeight: 700 }}>stun</span> (set to 1 power).
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
              {abilityPrompt.validTargets.map((target) => (
                <button
                  key={target.id}
                  onClick={() => abilityPrompt.onSelect(target.id)}
                  style={{
                    border: "2px solid #27ae60",
                    background: "#fff",
                    color: "#27ae60",
                    fontWeight: 700,
                    fontSize: 20,
                    borderRadius: 8,
                    padding: "12px 20px",
                    margin: 4,
                    cursor: "pointer",
                    boxShadow: "0 2px 8px #27ae6044",
                    transition: "background 0.2s, color 0.2s",
                  }}
                >
                  {target.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {abilityPrompt && abilityPrompt.type === "jack" && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fffbe6", border: "4px solid #f39c12", borderRadius: 12, padding: 32, minWidth: 320, boxShadow: "0 4px 32px #0008", textAlign: "center" }}>
            <b style={{ fontSize: 20, color: "#f39c12" }}>Jack Ability</b>
            <div style={{ margin: "16px 0", fontSize: 16 }}>
              Recover one card from your discard pile.<br />
              <span style={{ color: "#f39c12", fontWeight: 700 }}>Select a card to add to your hand:</span>
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
              {abilityPrompt.cards.map((card) => (
                <button key={card.id} onClick={() => abilityPrompt.onSelect(card)} style={{ border: "2px solid #f39c12", background: "#fff", color: "#f39c12", fontWeight: 700, fontSize: 20, borderRadius: 8, padding: "12px 20px", margin: 4, cursor: "pointer", boxShadow: "0 2px 8px #f39c1244", transition: "background 0.2s, color 0.2s" }}>
                  {getCardLabel(card).label}
                  <span style={{ color: getCardLabel(card).suitColor, marginLeft: 2 }}>{getSuitSymbol(card)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {abilityPrompt && abilityPrompt.type === "queen" && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#ffe6f0", border: "4px solid #e84393", borderRadius: 12, padding: 32, minWidth: 320, boxShadow: "0 4px 32px #0008", textAlign: "center" }}>
            <b style={{ fontSize: 20, color: "#e84393" }}>Queen Ability</b>
            <div style={{ margin: "16px 0", fontSize: 16 }}>
              Discard one deployed opponent card.<br />
              <span style={{ color: "#e84393", fontWeight: 700 }}>Select a card to discard:</span>
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
              {abilityPrompt.targets.map((target) => (
                <button key={target.id} onClick={() => abilityPrompt.onSelect(target.id)} style={{ border: "2px solid #e84393", background: "#fff", color: "#e84393", fontWeight: 700, fontSize: 20, borderRadius: 8, padding: "12px 20px", margin: 4, cursor: "pointer", boxShadow: "0 2px 8px #e8439344", transition: "background 0.2s, color 0.2s" }}>
                  {target.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {abilityPrompt && abilityPrompt.type === "king" && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#e6f7ff", border: "4px solid #2980b9", borderRadius: 12, padding: 32, minWidth: 320, boxShadow: "0 4px 32px #0008", textAlign: "center" }}>
            <b style={{ fontSize: 20, color: "#2980b9" }}>King Ability</b>
            <div style={{ margin: "16px 0", fontSize: 16 }}>
              Choose any suit's ability to trigger immediately:
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
              {["Oros", "Copas", "Libros", "Bastos"].map((suit) => (
                <button key={suit} onClick={() => abilityPrompt.onSelect(suit)} style={{ border: "2px solid #2980b9", background: "#fff", color: "#2980b9", fontWeight: 700, fontSize: 20, borderRadius: 8, padding: "12px 20px", margin: 4, cursor: "pointer", boxShadow: "0 2px 8px #2980b944", transition: "background 0.2s, color 0.2s" }}>
                  {suit}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {abilityPrompt && abilityPrompt.type === "joker" && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", border: "4px solid #222", borderRadius: 12, padding: 32, minWidth: 320, boxShadow: "0 4px 32px #0008", textAlign: "center" }}>
            <b style={{ fontSize: 20, color: "#222" }}>Joker Ability</b>
            <div style={{ margin: "16px 0", fontSize: 16 }}>
              {abilityPrompt.phase === "you"
                ? `Play ${abilityPrompt.playsLeft} card${abilityPrompt.playsLeft > 1 ? "s" : ""} from your hand (no abilities triggered)`
                : `Opponent: Play ${abilityPrompt.playsLeft} card${abilityPrompt.playsLeft > 1 ? "s" : ""} from their hand (no abilities triggered)`}
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
              {(abilityPrompt.phase === "you" ? you.hand : opponent.hand).map((card, idx) => (
                <button key={card.id} onClick={() => handleJokerPlay(idx)} style={{ border: "2px solid #222", background: "#fff", color: "#222", fontWeight: 700, fontSize: 20, borderRadius: 8, padding: "12px 20px", margin: 4, cursor: "pointer", boxShadow: "0 2px 8px #2224", transition: "background 0.2s, color 0.2s" }}>
                  {getCardLabel(card).label}
                  <span style={{ color: getCardLabel(card).suitColor, marginLeft: 2 }}>{getSuitSymbol(card)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
