import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Logo, RedBird, TOKENS, TokenIcon } from "./art";
import { Card } from "./Card";
import { audio } from "./audio";
import { type Client, GuestRoom, HostRoom, hostedElsewhere, myName, myPid, parseCode, pidFor, saveName, saveRules, savedRules } from "./room";
import type { Rules } from "./engine/game";
import { Table } from "./Table";
import { SEAT_COLOURS } from "./seats";
import { SoundToggles } from "./Sound";
import { HowTo } from "./HowTo";

type Screen = "menu" | "friends" | "bots" | "rules" | "invite";

function useClient(c: Client | null) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!c) return;
    return c.subscribe(() => set((x) => x + 1));
  }, [c]);
}

/** The room in the address: ?room=CODE, or #room=CODE / #CODE from apps that move the query. */
const urlRoom = () => {
  const q = new URLSearchParams(location.search).get("room");
  if (q) return parseCode(q);
  const h = location.hash.replace(/^#/, "");
  if (/^(room=)?[A-Za-z]{5}$/.test(h)) return parseCode(h.replace(/^room=/, ""));
  return "";
};
function setUrlRoom(code: string | null) {
  const u = new URL(location.href);
  if (code) u.searchParams.set("room", code);
  else u.searchParams.delete("room");
  u.hash = "";
  history.replaceState(null, "", u.toString());
}

/** The invite link for a room: this page's address, with nothing but the room (and a test network, if one is set). */
export function inviteLink(code: string) {
  const u = new URL(location.origin + location.pathname);
  u.searchParams.set("room", code);
  const net = new URLSearchParams(location.search).get("net");
  if (net) u.searchParams.set("net", net);
  return u.toString();
}

/** Copy text, falling back to the old way where the clipboard API is missing (plain http, older phones, some in-app browsers). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Deck and Halls, as two rows of choices. */
export function RulesPicker({ rules, onChange, disabled }: { rules: Rules; onChange?: (r: Partial<Rules>) => void; disabled?: boolean }) {
  const opt = (on: boolean, label: string, sub: string, id: string, f: () => void) => (
    <button type="button" className={`rule-opt ${on ? "on" : ""}`} data-testid={id} disabled={disabled} aria-pressed={on} onClick={() => (audio.play("select"), f())}>
      <b>{label}</b>
      <small>{sub}</small>
    </button>
  );
  return (
    <div className="rules-pick">
      <div className="rp-row">
        <span className="rp-name">Deck</span>
        {opt(rules.deck === "classic", "Classic", "the 106 card term", "deck-classic", () => onChange?.({ deck: "classic" }))}
        {opt(rules.deck === "nomercy", "No Mercy", "debt chips and harsher cards", "deck-nomercy", () => onChange?.({ deck: "nomercy" }))}
      </div>
      <div className="rp-row">
        <span className="rp-name">Halls</span>
        {opt(!rules.halls, "Off", "no power-ups", "halls-off", () => onChange?.({ halls: false }))}
        {opt(rules.halls, "On", "each player joins a hall", "halls-on", () => onChange?.({ halls: true }))}
      </div>
    </div>
  );
}

export function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [client, setClient] = useState<Client | null>(null);
  const [name, setName] = useState(myName());
  const [joinCode, setJoinCode] = useState(urlRoom());
  const [rules, setRulesState] = useState<Rules>(savedRules());
  const setRules = (r: Partial<Rules>) => {
    const n = { ...rules, ...r };
    setRulesState(n);
    saveRules(n);
  };
  useClient(client);

  const pid = useMemo(() => myPid(), []);
  const savedHost = useMemo(() => HostRoom.saved(), [client]);
  const savedGuest = useMemo(() => GuestRoom.saved(), [client]);

  // Arriving by an invite link, or after a refresh. (Once only, even under StrictMode's double run.)
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current) return;
    arrived.current = true;
    const code = urlRoom();
    if (!code) return;
    setUrlRoom(code);
    const h = HostRoom.saved();
    // Our own room after a refresh, unless another tab of this browser is hosting it right now.
    if (h && h.code === code && !hostedElsewhere(code)) {
      setClient(new HostRoom(h.online, { pid, name: myName() || "Host" }, { restore: h }));
      return;
    }
    if (myName() && GuestRoom.saved() === code) setClient(new GuestRoom(code, { pid: pidFor(code), name: myName() }));
    else {
      setJoinCode(code);
      setScreen("invite");
    }
  }, []);

  useEffect(() => {
    audio.setScene(client?.started ? "game" : "menu");
  }, [client?.started]);

  const go = (c: Client) => {
    audio.play("open");
    setClient(c);
    if (c.online) setUrlRoom(c.code);
  };
  const leave = () => {
    audio.play("back");
    client?.leave();
    setClient(null);
    setUrlRoom(null);
    setScreen("menu");
  };

  const nm = (name.trim() || "Student").slice(0, 16);
  const remember = () => saveName(nm);

  if (client && client.started && client.view) return <Table client={client} onLeave={leave} />;
  if (client) return <Lobby client={client} onLeave={leave} />;

  return (
    <div className="screen menu" onPointerDown={() => audio.unlock()}>
      <Backdrop />
      <div className="menu-top">
        <a className="home-link" href="/">
          ← Night Market
        </a>
        <SoundToggles />
      </div>
      <AnimatePresence mode="wait">
        {screen === "menu" && (
          <motion.div key="m" className="panel menu-panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <Logo size={1.1} />
            <p className="tag">A game of credits, courses and cunning, for 2 to 5 classmates.</p>
            <FannedCards />
            {savedHost && (
              <button
                className="btn gold"
                onClick={() => go(new HostRoom(savedHost.online, { pid, name: myName() || "You" }, { restore: savedHost }))}
              >
                Resume your game {savedHost.online ? `(room ${savedHost.code})` : "with the bots"}
              </button>
            )}
            {!savedHost && savedGuest && (
              <button className="btn gold" onClick={() => go(new GuestRoom(savedGuest, { pid: pidFor(savedGuest), name: nm }))}>
                Rejoin room {savedGuest}
              </button>
            )}
            <button className="btn primary big" onClick={() => (audio.play("click"), setScreen("friends"))}>
              Play with Friends
            </button>
            <button className="btn secondary" onClick={() => (audio.play("click"), setScreen("bots"))}>
              Play against Bots
            </button>
            <button className="btn ghost" onClick={() => (audio.play("click"), setScreen("rules"))}>
              How to play
            </button>
            <Credits />
          </motion.div>
        )}

        {screen === "friends" && (
          <motion.div key="f" className="panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <h2>Play with Friends</h2>
            <label className="field">
              <span>Your name</span>
              <input value={name} maxLength={16} placeholder="e.g. Wing" onChange={(e) => setName(e.target.value)} />
            </label>
            <button
              className="btn primary big"
              onClick={() => {
                remember();
                HostRoom.forget();
                go(new HostRoom(true, { pid, name: nm }, { rules }));
              }}
            >
              Create a room
            </button>
            <div className="or">or join one</div>
            <div className="join">
              <input
                className="code-in"
                value={joinCode}
                placeholder="CODE"
                maxLength={5}
                onChange={(e) => setJoinCode(parseCode(e.target.value))}
                onPaste={(e) => {
                  const c = parseCode(e.clipboardData.getData("text"));
                  if (c) {
                    e.preventDefault();
                    setJoinCode(c);
                  }
                }}
              />
              <button
                className="btn secondary"
                disabled={joinCode.length !== 5}
                onClick={() => {
                  remember();
                  go(new GuestRoom(joinCode, { pid: pidFor(joinCode), name: nm }));
                }}
              >
                Join
              </button>
            </div>
            <button className="btn ghost" onClick={() => (audio.play("back"), setScreen("menu"))}>
              Back
            </button>
          </motion.div>
        )}

        {screen === "bots" && (
          <motion.div key="b" className="panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <h2>Play against Bots</h2>
            <label className="field">
              <span>Your name</span>
              <input value={name} maxLength={16} placeholder="e.g. Wing" onChange={(e) => setName(e.target.value)} />
            </label>
            <RulesPicker rules={rules} onChange={setRules} />
            <p className="hint">How many classmates?</p>
            <div className="bot-pick">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  className="btn secondary"
                  onClick={() => {
                    remember();
                    HostRoom.forget();
                    const h = new HostRoom(false, { pid, name: nm }, { bots: n, rules });
                    h.start();
                    go(h);
                  }}
                >
                  <span className="n">{n}</span>
                  <span className="tokens">
                    {Array.from({ length: n }, (_, i) => (
                      <TokenIcon key={i} token={TOKENS[(i + 1) % TOKENS.length]} size={22} />
                    ))}
                  </span>
                </button>
              ))}
            </div>
            <button className="btn ghost" onClick={() => (audio.play("back"), setScreen("menu"))}>
              Back
            </button>
          </motion.div>
        )}

        {screen === "invite" && (
          <motion.div key="i" className="panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <h2>You're invited</h2>
            <p className="hint">
              Room <b className="room-inline">{joinCode}</b> is waiting for you.
            </p>
            <form
              className="invite-form"
              onSubmit={(e) => {
                e.preventDefault();
                remember();
                go(new GuestRoom(joinCode, { pid: pidFor(joinCode), name: nm }));
              }}
            >
              <label className="field">
                <span>Your name</span>
                <input value={name} maxLength={16} placeholder="e.g. Wing" autoFocus onChange={(e) => setName(e.target.value)} />
              </label>
              <button className="btn primary big" type="submit" disabled={joinCode.length !== 5}>
                Join room {joinCode}
              </button>
            </form>
            <button
              className="btn ghost"
              onClick={() => {
                audio.play("back");
                setUrlRoom(null);
                setScreen("menu");
              }}
            >
              Not now
            </button>
          </motion.div>
        )}

        {screen === "rules" && (
          <motion.div key="r" className="panel wide" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <HowTo />
            <button className="btn ghost" onClick={() => (audio.play("back"), setScreen("menu"))}>
              Back
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FannedCards() {
  const keys = ["CR5", "C_darkblue_0", "A_typhoon", "OH_tutor", "X_eng_bus"];
  return (
    <div className="fan">
      {keys.map((k, i) => (
        <motion.div
          key={k}
          className="fan-card"
          initial={{ rotate: 0, y: 40, opacity: 0 }}
          animate={{ rotate: (i - 2) * 9, y: Math.abs(i - 2) * 8, opacity: 1 }}
          transition={{ delay: 0.15 + i * 0.07, type: "spring", stiffness: 200, damping: 18 }}
          whileHover={{ y: -16, zIndex: 5 }}
        >
          <Card k={k} layout={false} />
        </motion.div>
      ))}
    </div>
  );
}

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden>
      <svg className="arches" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice">
        <g fill="none" stroke="#c9d6ee" strokeWidth="1">
          {/* the campus stepping down the hillside to the sea */}
          <path d="M0 470 L120 470 L120 430 L260 430 L260 395 L420 395 L420 360 L560 360 L560 410 L700 410 L700 445 L860 445 L860 470 L1200 470" />
          <path d="M140 430 L140 470 M200 430 L200 470 M300 395 L300 430 M360 395 L360 430 M460 360 L460 395 M510 360 L510 395 M600 410 L600 445 M650 410 L650 445 M760 445 L760 470" />
          <path d="M470 360 L470 300 L540 300 L540 360 M480 310 L530 310 M480 320 L530 320 M480 330 L530 330 M480 340 L530 340" />
          <path d="M40 496 Q600 470 1160 496" opacity="0.5" />
        </g>
      </svg>
      <div className="horizon" />
      <div className="sea" />
      <RedBird size={300} className="sculpture" />
      <RedBird size={300} className="reflect" />
    </div>
  );
}

function Credits() {
  return (
    <p className="credits">
      Sounds by Kenney (CC0). A fan-made campus game.
    </p>
  );
}

// ── lobby ──────────────────────────────────────────────────────────────────
function Lobby({ client, onLeave }: { client: Client; onLeave: () => void }) {
  const [copied, setCopied] = useState<"" | "copied" | "manual">("");
  const link = useMemo(() => inviteLink(client.code), [client.code]);
  const linkRef = useRef<HTMLInputElement>(null);
  const share = async () => {
    // A phone's share sheet first; else the clipboard; else select the link so it can be copied by hand.
    if (navigator.share && /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent)) {
      try {
        await navigator.share({ title: "Red Bird Diaries", text: `Join my Red Bird Diaries room ${client.code}:`, url: link });
        return;
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    const ok = await copyText(link);
    setCopied(ok ? "copied" : "manual");
    audio.play(ok ? "select" : "error");
    if (!ok) linkRef.current?.select();
    setTimeout(() => setCopied(""), 2200);
  };
  const seats = client.seats;
  return (
    <div className="screen menu" onPointerDown={() => audio.unlock()}>
      <Backdrop />
      <div className="menu-top">
        <button className="home-link" onClick={onLeave}>
          ← Leave
        </button>
        <SoundToggles />
      </div>
      <motion.div className="panel lobby" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
        <div className="lobby-head">
          <RedBird size={54} />
          <div>
            <div className="small-cap">Room code</div>
            <div className="room-code" data-testid="room-code">
              {client.code}
            </div>
          </div>
        </div>
        <button className="btn gold" onClick={share} data-testid="share">
          {copied === "copied" ? "Link copied!" : copied === "manual" ? "Copy the link below" : "Share the invite link"}
        </button>
        <input className="invite-link" ref={linkRef} readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Invite link" data-testid="invite-link" />
        <RulesPicker rules={client.rules} onChange={client.isHost ? (r) => client.setRules?.(r) : undefined} disabled={!client.isHost} />
        <ul className="seats">
          {seats.map((s, i) => (
            <motion.li key={s.pid} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className={i === client.me ? "self" : ""}>
              <span className="tok" style={{ background: SEAT_COLOURS[i % SEAT_COLOURS.length] }}>
                <TokenIcon token={TOKENS[i % TOKENS.length]} size={30} />
              </span>
              <span className="nm">{s.name}</span>
              {s.host && <span className="badge">host</span>}
              {s.bot && <span className="badge bot">bot</span>}
              {i === client.me && <span className="badge you">you</span>}
              {client.isHost && i !== client.me && (
                <button className="x" onClick={() => client.removeSeat?.(i)} aria-label="Remove">
                  ×
                </button>
              )}
            </motion.li>
          ))}
          {Array.from({ length: Math.max(0, 5 - seats.length) }, (_, i) => (
            <li key={"e" + i} className="empty">
              <span className="tok" />
              <span className="nm">Empty seat</span>
            </li>
          ))}
        </ul>
        {client.isHost ? (
          <>
            <div className="row">
              <button className="btn secondary" disabled={seats.length >= 5} onClick={() => (audio.play("click"), client.addBot?.())}>
                + Add a bot
              </button>
              <button className="btn primary big" disabled={seats.length < 2} onClick={() => client.start?.()}>
                Start the term
              </button>
            </div>
            <p className="hint">{seats.length < 2 ? "Send the link to friends, or add a bot." : `${seats.length} players ready.`}</p>
          </>
        ) : (
          <p className="hint pulse">{client.status || (client.me >= 0 ? "You're in! Waiting for the host to start…" : "Knocking on the door…")}</p>
        )}
        {client.status && client.isHost && <p className="hint warn">{client.status}</p>}
        {client.error && <p className="hint warn">{client.error}</p>}
      </motion.div>
    </div>
  );
}
