import { useEffect, useState, useSyncExternalStore } from "react";
import { Btn, Screen, Seg } from "./common";
import { Portrait } from "../art/Portrait";
import type { Profile } from "../../data/progress";
import { PLAYER_PORTRAITS } from "../../data/story";
import type { CommandId } from "../../engine/generals";
import { COMMANDS } from "../../engine/generals";
import type { Level } from "../../ai/ai";
import { GuestLobby, HostLobby, roomCode, type LobbySeat } from "../../net/lobby";
import { openTransport } from "../../net/transport";
import type { MatchClient } from "../../game/match";

export interface HotseatOpts {
  format: "1v1" | "coop" | "2v2";
  names: string[];
  rulesId: "war" | "classic";
  level: Level;
}

const CMDS = Object.keys(COMMANDS) as CommandId[];

export function Friends({ profile, onBack, onHotseat, onOnline }: { profile: Profile; onBack: () => void; onHotseat: (o: HotseatOpts) => void; onOnline: (c: MatchClient, dispose: () => void) => void }) {
  const [tab, setTab] = useState<"local" | "online">("local");
  return (
    <Screen title="Play with Friends" onBack={onBack} className="friends">
      <Seg
        value={tab}
        onChange={setTab}
        options={[
          { v: "local", label: "Same device" },
          { v: "online", label: "Online room" },
        ]}
      />
      {tab === "local" ? <Hotseat profile={profile} onStart={onHotseat} /> : <Online profile={profile} onOnline={onOnline} />}
    </Screen>
  );
}

function Hotseat({ profile, onStart }: { profile: Profile; onStart: (o: HotseatOpts) => void }) {
  const [format, setFormat] = useState<HotseatOpts["format"]>("1v1");
  const [rulesId, setRules] = useState<"war" | "classic">(profile.defaultRules);
  const [names, setNames] = useState([profile.name, "Rival", "Ally", "Second Rival"]);
  const humans = format === "1v1" ? [0, 1] : format === "coop" ? [0, 2] : [0, 1, 2, 3];
  const label = (i: number) => (format === "coop" ? ["You", "", "Your ally"][i] : format === "2v2" ? ["Team Sol · 1st", "Team Luna · 1st", "Team Sol · 2nd", "Team Luna · 2nd"][i] : ["First general", "Second general"][i]);
  return (
    <div className="panel form">
      <h3>Format</h3>
      <Seg
        value={format}
        onChange={setFormat}
        options={[
          { v: "1v1", label: "1 v 1 duel" },
          { v: "coop", label: "2 friends vs 2 AI" },
          { v: "2v2", label: "2 v 2 · four players" },
        ]}
      />
      <h3>Generals</h3>
      <div className="names">
        {humans.map((i) => (
          <label key={i}>
            <span>{label(i)}</span>
            <input value={names[i]} maxLength={20} onChange={(e) => setNames((n) => n.map((x, j) => (j === i ? e.target.value : x)))} />
          </label>
        ))}
      </div>
      <h3>Rules</h3>
      <Seg
        value={rulesId}
        onChange={setRules}
        options={[
          { v: "war", label: "War Council" },
          { v: "classic", label: "Tabletop Classic" },
        ]}
      />
      <p className="muted">Pass the device when the screen asks — each general's hand stays hidden behind a curtain.</p>
      <Btn big onClick={() => onStart({ format, names: names.map((n, i) => n.trim() || `General ${i + 1}`), rulesId, level: "veteran" })}>
        Deal the cards
      </Btn>
    </div>
  );
}

function Online({ profile, onOnline }: { profile: Profile; onOnline: (c: MatchClient, dispose: () => void) => void }) {
  const [mode, setMode] = useState<"menu" | "host" | "join">("menu");
  const [host, setHost] = useState<HostLobby | null>(null);
  const [guest, setGuest] = useState<GuestLobby | null>(null);
  const [code, setCode] = useState("");
  const [size, setSize] = useState<2 | 4>(2);
  const [busy, setBusy] = useState(false);
  const me = { name: profile.name, portrait: PLAYER_PORTRAITS[profile.portrait] ?? PLAYER_PORTRAITS[0], command: profile.chosenCommand };

  useEffect(() => () => {
    /* lobbies are disposed by their owner (battle) or below */
  }, []);

  const hostIt = async () => {
    setBusy(true);
    const c = roomCode();
    const t = await openTransport(c);
    setHost(new HostLobby(t, c, me, profile.defaultRules, size));
    setMode("host");
    setBusy(false);
  };
  const joinIt = async () => {
    const c = code.trim().toUpperCase();
    if (c.length < 4) return;
    setBusy(true);
    const t = await openTransport(c);
    setGuest(new GuestLobby(t, me));
    setMode("join");
    setBusy(false);
  };

  if (mode === "host" && host) return <HostView lobby={host} onCancel={() => { host.dispose(); setHost(null); setMode("menu"); }} onStart={() => onOnline(host.start(), () => host.dispose())} />;
  if (mode === "join" && guest) return <GuestView lobby={guest} onCancel={() => { guest.dispose(); setGuest(null); setMode("menu"); }} onMatch={(m) => onOnline(m, () => guest.dispose())} />;

  return (
    <div className="panel form online">
      <div className="online-cols">
        <div>
          <h3>Host a table</h3>
          <Seg
            value={size}
            onChange={setSize}
            options={[
              { v: 2, label: "1 v 1" },
              { v: 4, label: "2 v 2" },
            ]}
          />
          <p className="muted">You'll get a five-letter code to share. Empty seats can be filled with AI generals.</p>
          <Btn big disabled={busy} onClick={hostIt}>
            {busy ? "Opening…" : "Host"}
          </Btn>
        </div>
        <div>
          <h3>Join a table</h3>
          <input className="code-input" placeholder="CODE" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === "Enter" && joinIt()} />
          <Btn big disabled={busy || code.trim().length < 4} onClick={joinIt}>
            {busy ? "Connecting…" : "Join"}
          </Btn>
        </div>
      </div>
      <p className="muted small">
        Inside Claude, friends you've shared this game with (as editors) meet in a private live room. Elsewhere, run <code>npm start</code> to use the bundled relay — or open two tabs of this page to try it alone.
      </p>
    </div>
  );
}

function useLobby<T extends { subscribe(f: () => void): () => void }>(l: T) {
  const [, force] = useState(0);
  useEffect(() => l.subscribe(() => force((x) => x + 1)), [l]);
}

function SeatRow({ s, i, editable, onChange }: { s: LobbySeat; i: number; editable: boolean; onChange?: (p: Partial<LobbySeat>) => void }) {
  const team = i % 2 === 0 ? "Sol" : "Luna";
  return (
    <div className={`lobby-seat ${s.kind}`}>
      <span className={`team-dot t${i % 2}`} title={`Team ${team}`} />
      <div className="ls-portrait">{s.portrait ? <Portrait p={s.portrait} /> : <div className="ls-empty">?</div>}</div>
      <div className="ls-name">
        <b>{s.kind === "open" ? "Open seat" : s.name}</b>
        <small>{s.kind === "host" ? "Host" : s.kind === "friend" ? "Friend" : s.kind === "ai" ? `AI · ${s.level}` : "Waiting for a friend…"}</small>
      </div>
      {editable && s.kind !== "host" && s.kind !== "friend" && (
        <select
          value={s.kind === "ai" ? s.level : "open"}
          onChange={(e) =>
            e.target.value === "open"
              ? onChange?.({ kind: "open", name: "Open seat", command: null, portrait: undefined })
              : onChange?.({ kind: "ai", level: e.target.value as Level, name: `${e.target.value === "warlord" ? "Warlord" : e.target.value === "veteran" ? "Veteran" : "Recruit"} ${["", "Sombra", "Ferrán", "Garza"][i]}`, command: CMDS[i % 4], portrait: PLAYER_PORTRAITS[(i + 3) % PLAYER_PORTRAITS.length] })
          }
        >
          <option value="open">Open seat</option>
          <option value="recruit">AI · Recruit</option>
          <option value="veteran">AI · Veteran</option>
          <option value="warlord">AI · Warlord</option>
        </select>
      )}
    </div>
  );
}

function HostView({ lobby, onCancel, onStart }: { lobby: HostLobby; onCancel: () => void; onStart: () => void }) {
  useLobby(lobby);
  const st = lobby.state;
  const ready = st.seats.every((s) => s.kind !== "open");
  return (
    <div className="panel form lobby">
      <p className="muted">Share this code with your friends</p>
      <div className="room-code">{st.code}</div>
      <p className="muted small">Connected via {lobby.t.kind}</p>
      <div className="lobby-seats">
        {st.seats.map((s, i) => (
          <SeatRow key={i} s={s} i={i} editable onChange={(p) => lobby.setSeat(i, p)} />
        ))}
      </div>
      <Seg
        value={st.rulesId}
        onChange={(v) => lobby.setRules(v)}
        options={[
          { v: "war", label: "War Council" },
          { v: "classic", label: "Tabletop Classic" },
        ]}
      />
      <div className="row-btns">
        <Btn tone="ghost" onClick={onCancel}>
          Close table
        </Btn>
        <Btn big disabled={!ready} onClick={onStart}>
          {ready ? "Begin the battle" : "Waiting for seats…"}
        </Btn>
      </div>
    </div>
  );
}

function GuestView({ lobby, onCancel, onMatch }: { lobby: GuestLobby; onCancel: () => void; onMatch: (m: MatchClient) => void }) {
  useLobby(lobby);
  const m = useSyncExternalStore(
    (f) => lobby.subscribe(f),
    () => lobby.match,
  );
  useEffect(() => {
    if (m) onMatch(m);
  }, [m]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="panel form lobby">
      <p className="status">{lobby.status}</p>
      {lobby.lobby && (
        <>
          <div className="room-code">{lobby.lobby.code}</div>
          <div className="lobby-seats">
            {lobby.lobby.seats.map((s, i) => (
              <SeatRow key={i} s={s} i={i} editable={false} />
            ))}
          </div>
          <p className="muted">Rules: {lobby.lobby.rulesId === "war" ? "War Council" : "Tabletop Classic"}</p>
        </>
      )}
      <Btn tone="ghost" onClick={onCancel}>
        Leave
      </Btn>
    </div>
  );
}
