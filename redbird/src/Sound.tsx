import { useSyncExternalStore } from "react";
import { audio } from "./audio";

const MusicIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 18V5l11-2v13" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="17.5" cy="16" r="2.5" />
  </svg>
);
const SpeakerIcon = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9h4l5-4v14l-5-4H4z" />
    {on ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
  </svg>
);

export function SoundToggles() {
  const raw = useSyncExternalStore(
    (f) => audio.subscribe(f),
    () => JSON.stringify(audio.settings),
  );
  const s = JSON.parse(raw) as typeof audio.settings;
  return (
    <div className="sound">
      <button className={`icon-btn ${s.music ? "" : "off"}`} onClick={() => audio.toggle("music")} title={s.music ? "Music on" : "Music off"} aria-label="Music">
        <MusicIcon />
      </button>
      <button className={`icon-btn ${s.sfx ? "" : "off"}`} onClick={() => audio.toggle("sfx")} title={s.sfx ? "Sounds on" : "Sounds off"} aria-label="Sounds">
        <SpeakerIcon on={s.sfx} />
      </button>
    </div>
  );
}
