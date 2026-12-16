import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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
import { clearGuest, saveGuest, type GuestSave } from "../../game/save";

export type OnlineStart = (c: MatchClient, dispose: () => void, lobby: HostLobby | GuestLobby) => void;

export interface HotseatOpts {
  format: "1v1" | "coop" | "2v2";
  names: string[];
  level: Level;
}

const CMDS = Object.keys(COMMANDS) as CommandId[];

export function Friends({ profile, onBack, onHotseat, onOnline, rejoin }: { profile: Profile; onBack: () => void; onHotseat: (o: HotseatOpts) => void; onOnline: OnlineStart; rejoin?: GuestSave | null }) {
  const [tab, setTab] = useState<"local" | "online">(rejoin ? "online" : "local");
  return (
    <Screen title="Play with Companions" onBack={onBack} className="friends">
      <Seg
        value={tab}
        onChange={setTab}
        options={[
          { v: "local", label: "One table" },
          { v: "online", label: "From afar" },
        ]}
      />
      {tab === "local" ? <Hotseat profile={profile} onStart={onHotseat} /> : <Online profile={profile} onOnline={onOnline} rejoin={rejoin} />}
    </Screen>
  );
}

function Hotseat({ profile, onStart }: { profile: Profile; onStart: (o: HotseatOpts) => void }) {
  const [format, setFormat] = useState<HotseatOpts["format"]>("1v1");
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
          { v: "coop", label: "2 companions against 2 generals" },
          { v: "2v2", label: "2 v 2 · four at the table" },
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
      <p className="muted">Pass the device from hand to hand when the screen bids you. Each general's cards stay hidden behind a curtain.</p>
      <Btn big onClick={() => onStart({ format, names: names.map((n, i) => n.trim() || `General ${i + 1}`), level: "veteran" })}>
        Deal the cards
      </Btn>
    </div>
  );
}

function Online({ profile, onOnline, rejoin }: { profile: Profile; onOnline: OnlineStart; rejoin?: GuestSave | null }) {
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
    setHost(new HostLobby(t, c, me, "war", size));
    setMode("host");
    setBusy(false);
  };
  const joinIt = async (again?: GuestSave) => {
    const c = (again?.code ?? code).trim().toUpperCase();
    if (c.length < 4) return;
    setBusy(true);
    const t = await openTransport(c);
    const g = new GuestLobby(t, me, again ? { token: again.token } : undefined);
    // Keep the seat's token for this tab, so a refresh can take the seat again.
    g.onSeated = (seat) => saveGuest({ code: c, token: g.token, seat });
    setGuest(g);
    setMode("join");
    setBusy(false);
  };
  // A refresh in the middle of a battle: go back to the same table.
  const tried = useRef(false);
  useEffect(() => {
    if (rejoin && !tried.current) {
      tried.current = true;
      joinIt(rejoin);
    }
  }, [rejoin]); // eslint-disable-line react-hooks/exhaustive-deps

  if (mode === "host" && host) return <HostView lobby={host} onCancel={() => { host.dispose(); setHost(null); setMode("menu"); }} onStart={() => onOnline(host.start(), () => host.dispose(), host)} />;
  if (mode === "join" && guest)
    return (
      <GuestView
        lobby={guest}
        onCancel={() => {
          clearGuest();
          guest.dispose();
          setGuest(null);
          setMode("menu");
        }}
        onMatch={(m) => onOnline(m, () => guest.dispose(), guest)}
      />
    );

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
          <p className="muted">You shall receive a code of five letters to share. Empty seats may be filled by generals of the realm.</p>
          <Btn big disabled={busy} onClick={hostIt}>
            {busy ? "Laying the mat" : "Host"}
          </Btn>
        </div>
        <div>
          <h3>Join a table</h3>
          <input className="code-input" placeholder="CODE" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === "Enter" && joinIt()} />
          <Btn big disabled={busy || code.trim().length < 4} onClick={() => joinIt()}>
            {busy ? "Seeking the table" : "Join"}
          </Btn>
        </div>
      </div>
      <p className="muted small">
        Share the code with your companions, and they may take their seats from afar. To try it alone, open this page in two tabs.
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
        <small>{s.kind === "host" ? "Host" : s.kind === "friend" ? "Companion" : s.kind === "ai" ? `AI · ${s.level}` : "Awaiting a companion"}</small>
      </div>
      {editable && s.kind !== "host" && s.kind !== "friend" && (
        <select
          value={s.kind === "ai" ? s.level : "open"}
          onChange={(e) =>
            e.target.value === "open"
              ? onChange?.({ kind: "open", name: "Open seat", command: null, portrait: undefined })
              : onChange?.({ kind: "ai", level: e.target.value as Level, name: `${e.target.value === "warlord" ? "Warlord" : e.target.value === "veteran" ? "Veteran" : "Recruit"} ${["", "Sombra", "Kidlat", "Garza"][i]}`, command: CMDS[i % 4], portrait: PLAYER_PORTRAITS[(i + 3) % PLAYER_PORTRAITS.length] })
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
      <p className="muted">Share this code with your companions</p>
      <div className="room-code">{st.code}</div>
      <p className="muted small">Bound by way of the {lobby.t.kind}</p>
      <div className="lobby-seats">
        {st.seats.map((s, i) => (
          <SeatRow key={i} s={s} i={i} editable onChange={(p) => lobby.setSeat(i, p)} />
        ))}
      </div>
      <div className="row-btns">
        <Btn tone="ghost" onClick={onCancel}>
          Close table
        </Btn>
        <Btn big disabled={!ready} onClick={onStart}>
          {ready ? "Begin the battle" : "Awaiting every seat"}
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
        </>
      )}
      <Btn tone="ghost" onClick={onCancel}>
        Leave
      </Btn>
    </div>
  );
}
