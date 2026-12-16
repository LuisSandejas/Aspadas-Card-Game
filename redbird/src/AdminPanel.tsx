// The admin panel: summon any card, or move any card, in any game this browser hosts.
// Every change goes through the engine (adminApply), so the game stays consistent.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "./Card";
import { ALL_DEFS, COLOUR, COLOURS, type Colour, DEFS, deckKeys, placeColours } from "./engine/cards";
import { type AdminZone, type GameState, adminReady, adminZones } from "./engine/game";
import type { HostRoom } from "./room";

const ZONE_NAME: Record<AdminZone, string> = { hand: "Hand", bank: "Transcript", area: "Course area", draw: "Top of draw pile", discard: "Discard pile" };
const KIND_ORDER = ["course", "cross", "oh", "action", "credit"] as const;
const KIND_NAME = { course: "Courses", cross: "Cross-listed", oh: "Office Hours", action: "Actions", credit: "Credits" } as const;

// One small card button; memo keeps the catalogue from redrawing on every game update.
const Pick = memo(function Pick({ k, id, sel, off, onPick }: { k: string; id: string; sel?: boolean; off?: boolean; onPick: (id: string) => void }) {
  return <Card k={k} layout={false} className={`adm-card ${sel ? "sel" : ""} ${off ? "dim" : ""}`} onClick={() => onPick(id)} />;
});

export function AdminPanel({ client }: { client: HostRoom }) {
  const s = client.state as GameState;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"summon" | "move">("summon");
  const [p, setP] = useState(client.me);
  const [zone, setZone] = useState<AdminZone>("hand");
  const [colour, setColour] = useState<Colour | "auto">("auto");
  const [q, setQ] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  // ` toggles the panel.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "`" && !(e.target instanceof HTMLInputElement)) setOpen((o) => !o);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 2200);
    return () => clearTimeout(t);
  }, [note]);

  const mode = s.rules?.deck ?? "classic";
  const catalogue = useMemo(() => {
    const keys = new Set(deckKeys(mode));
    const ql = q.trim().toLowerCase();
    return KIND_ORDER.map((kind) => ({
      kind,
      defs: ALL_DEFS.filter((d) => d.kind === kind && keys.has(d.key) && (!ql || `${d.name} ${d.code ?? ""} ${d.colours?.map((c) => COLOUR[c].short).join(" ") ?? ""}`.toLowerCase().includes(ql))),
    })).filter((g) => g.defs.length);
  }, [mode, q]);

  const latest = useRef<{ summon: (k: string) => void; move: (id: string) => void }>({ summon: () => {}, move: () => {} });
  const onSummon = useCallback((k: string) => latest.current.summon(k), []);
  const onMove = useCallback((id: string) => latest.current.move(id), []);

  if (!client.adminAllowed) return null;
  const ready = adminReady(s);
  const fits = (key: string) => adminZones(key).includes(zone);

  const run = (op: Parameters<HostRoom["admin"]>[0], label: string) => {
    const err = client.admin(op);
    setNote(err ? { ok: false, text: err } : { ok: true, text: label });
  };
  const target = zone === "draw" || zone === "discard" ? ZONE_NAME[zone] : `${s.players[p].name} · ${ZONE_NAME[zone]}`;
  const col = zone === "area" && colour !== "auto" ? colour : undefined;
  const summon = (key: string) => run({ op: "summon", key, p, zone, colour: col }, `${DEFS[key].name} → ${target}`);
  const move = (id: string) => run({ op: "move", card: id, p, zone, colour: col }, `${DEFS[s.deck[id]].name} → ${target}`);
  latest.current = { summon, move };

  const row = (title: string, ids: string[]) => (
    <div className="adm-zone" key={title}>
      <h5>
        {title} <span>{ids.length}</span>
      </h5>
      <div className="adm-row">{ids.length ? ids.map((id) => <Pick key={id} id={id} k={s.deck[id]} off={!fits(s.deck[id])} onPick={onMove} />) : <em>empty</em>}</div>
    </div>
  );

  return (
    <>
      <button type="button" className={`adm-toggle ${open ? "on" : ""}`} onClick={() => setOpen((o) => !o)} aria-label="Admin panel">
        Admin
      </button>
      {open && (
        <aside className="adm" aria-label="Admin panel">
          <header>
            <b>Admin</b>
            <div className="adm-tabs">
              <button type="button" className={tab === "summon" ? "on" : ""} onClick={() => setTab("summon")}>
                Summon
              </button>
              <button type="button" className={tab === "move" ? "on" : ""} onClick={() => setTab("move")}>
                Move
              </button>
            </div>
            <button type="button" className="adm-x" onClick={() => setOpen(false)} aria-label="Close">
              ×
            </button>
          </header>

          <div className="adm-dest">
            <span>Send to</span>
            <select value={p} onChange={(e) => setP(+e.target.value)} disabled={zone === "draw" || zone === "discard"}>
              {s.players.map((pl, i) => (
                <option key={pl.id} value={i}>
                  {pl.name}
                  {i === client.me ? " (you)" : ""}
                </option>
              ))}
            </select>
            <select value={zone} onChange={(e) => setZone(e.target.value as AdminZone)}>
              {(Object.keys(ZONE_NAME) as AdminZone[]).map((z) => (
                <option key={z} value={z}>
                  {ZONE_NAME[z]}
                </option>
              ))}
            </select>
            {zone === "area" && (
              <select value={colour} onChange={(e) => setColour(e.target.value as Colour | "auto")}>
                <option value="auto">Its own colour</option>
                {COLOURS.map((c) => (
                  <option key={c} value={c}>
                    {COLOUR[c].short}
                  </option>
                ))}
              </select>
            )}
          </div>
          {!ready && <p className="adm-wait">A move is in progress. Changes open again in a moment.</p>}
          {note && <p className={`adm-note ${note.ok ? "ok" : "bad"}`}>{note.text}</p>}

          <div className={`adm-body ${ready ? "" : "busy"}`}>
            {tab === "summon" ? (
              <>
                <input className="adm-search" placeholder="Search cards, codes or colours" value={q} onChange={(e) => setQ(e.target.value)} />
                <p className="adm-tip">Tap a card to summon it. A spare copy comes from the piles first.</p>
                {catalogue.map((g) => (
                  <div className="adm-zone" key={g.kind}>
                    <h5>{KIND_NAME[g.kind]}</h5>
                    <div className="adm-row">
                      {g.defs.map((d) => (
                        <Pick key={d.key} id={d.key} k={d.key} off={!fits(d.key) || (zone === "area" && colour !== "auto" && !placeColours(d.key).includes(colour))} onPick={onSummon} />
                      ))}
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <>
                <p className="adm-tip">Tap any card to move it to the place chosen above.</p>
                {s.players.map((pl, i) => (
                  <div className="adm-player" key={pl.id}>
                    <h4>{pl.name}{i === client.me ? " (you)" : ""}</h4>
                    {row("Hand", pl.hand)}
                    {row("Transcript", pl.transcript)}
                    {pl.groups.map((g) => row(`${COLOUR[g.colour].short} group`, [...g.cards, ...[g.distinction, g.deans, g.pod].filter((x): x is string => !!x)]))}
                  </div>
                ))}
                {row("Draw pile (top 16)", s.draw.slice(0, 16))}
                {row("Discard pile (latest 16)", s.discard.slice(-16).reverse())}
              </>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
