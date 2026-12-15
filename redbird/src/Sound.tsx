import { useSyncExternalStore } from "react";
import { audio } from "./audio";

export function SoundToggles() {
  const raw = useSyncExternalStore(
    (f) => audio.subscribe(f),
    () => JSON.stringify(audio.settings),
  );
  const s = JSON.parse(raw) as typeof audio.settings;
  return (
    <div className="sound">
      <button className={`chip-btn ${s.music ? "" : "off"}`} onClick={() => audio.toggle("music")} title={s.music ? "Music on" : "Music off"} aria-label="Music">
        ♫
      </button>
      <button className={`chip-btn ${s.sfx ? "" : "off"}`} onClick={() => audio.toggle("sfx")} title={s.sfx ? "Sounds on" : "Sounds off"} aria-label="Sounds">
        {s.sfx ? "🔊" : "🔈"}
      </button>
    </div>
  );
}
