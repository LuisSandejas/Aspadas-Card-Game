import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Logo, RedBird, TOKENS, TokenIcon } from "./art";
import { Card } from "./Card";
import { audio } from "./audio";
import { type Client, GuestRoom, HostRoom, myName, myPid, saveName } from "./room";
import { Table } from "./Table";
import { SEAT_COLOURS } from "./seats";
import { SoundToggles } from "./Sound";
import { HowTo } from "./HowTo";

type Screen = "menu" | "friends" | "bots" | "rules";

function useClient(c: Client | null) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!c) return;
    return c.subscribe(() => set((x) => x + 1));
  }, [c]);
}

const urlRoom = () => (new URLSearchParams(location.search).get("room") ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
function setUrlRoom(code: string | null) {
  const u = new URL(location.href);
  if (code) u.searchParams.set("room", code);
  else u.searchParams.delete("room");
  history.replaceState(null, "", u.toString());
}

export function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [client, setClient] = useState<Client | null>(null);
  const [name, setName] = useState(myName());
  const [joinCode, setJoinCode] = useState(urlRoom());
  useClient(client);

  const pid = useMemo(() => myPid(), []);
  const savedHost = useMemo(() => HostRoom.saved(), [client]);
  const savedGuest = useMemo(() => GuestRoom.saved(), [client]);

  // Arriving by an invite link, or after a refresh.
  useEffect(() => {
    const code = urlRoom();
    if (!code) return;
    const h = HostRoom.saved();
    if (h && h.code === code) {
      setClient(new HostRoom(h.online, { pid, name: myName() || "Host" }, { restore: h }));
      return;
    }
    if (myName()) setClient(new GuestRoom(code, { pid, name: myName() }));
    else setScreen("friends");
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
              <button className="btn gold" onClick={() => go(new GuestRoom(savedGuest, { pid, name: nm }))}>
                Rejoin room {savedGuest}
              </button>
            )}
            <button className="btn red big" onClick={() => (audio.play("click"), setScreen("friends"))}>
              Play with Friends
            </button>
            <button className="btn blue" onClick={() => (audio.play("click"), setScreen("bots"))}>
              Play against Bots
            </button>
            <button className="btn plain" onClick={() => (audio.play("click"), setScreen("rules"))}>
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
              className="btn red big"
              onClick={() => {
                remember();
                HostRoom.forget();
                go(new HostRoom(true, { pid, name: nm }));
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
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
              />
              <button
                className="btn blue"
                disabled={joinCode.length !== 5}
                onClick={() => {
                  remember();
                  go(new GuestRoom(joinCode, { pid, name: nm }));
                }}
              >
                Join
              </button>
            </div>
            <button className="btn plain" onClick={() => (audio.play("back"), setScreen("menu"))}>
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
            <p className="hint">How many classmates?</p>
            <div className="bot-pick">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  className="btn blue"
                  onClick={() => {
                    remember();
                    HostRoom.forget();
                    const h = new HostRoom(false, { pid, name: nm }, { bots: n });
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
            <button className="btn plain" onClick={() => (audio.play("back"), setScreen("menu"))}>
              Back
            </button>
          </motion.div>
        )}

        {screen === "rules" && (
          <motion.div key="r" className="panel wide" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <HowTo />
            <button className="btn plain" onClick={() => (audio.play("back"), setScreen("menu"))}>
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
      <div className="sun" />
      <div className="hills" />
      <div className="sea">
        <i />
        <i />
        <i />
      </div>
      <div className="clouds">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

function Credits() {
  return (
    <p className="credits">
      Music by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0. Sounds by Kenney (CC0). A fan-made campus game.
    </p>
  );
}

// ── lobby ──────────────────────────────────────────────────────────────────
function Lobby({ client, onLeave }: { client: Client; onLeave: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = useMemo(() => {
    const u = new URL(location.href);
    u.search = "";
    u.searchParams.set("room", client.code);
    const net = new URLSearchParams(location.search).get("net");
    if (net) u.searchParams.set("net", net);
    return u.toString();
  }, [client.code]);
  const copy = async () => {
    try {
      if (navigator.share && /Mobi/.test(navigator.userAgent)) await navigator.share({ title: "Red Bird Diaries", text: `Join my Red Bird Diaries room: ${client.code}`, url: link });
      else await navigator.clipboard.writeText(link);
      setCopied(true);
      audio.play("select");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* cancelled */
    }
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
        <button className="btn gold" onClick={copy}>
          {copied ? "Link copied!" : "Share the invite link"}
        </button>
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
                <button className="x" onClick={() => client.removeSeat?.(i)} title="Remove">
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
              <button className="btn blue" disabled={seats.length >= 5} onClick={() => (audio.play("click"), client.addBot?.())}>
                + Add a bot
              </button>
              <button className="btn red big" disabled={seats.length < 2} onClick={() => client.start?.()}>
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
