// The atlas holds thousands of strokes. Drawing them live on every frame is
// slow on modest machines, so each version of the map is drawn once, into a
// picture, and that picture is what the screens show. Until it is ready (a
// moment after the game opens), plain paper stands in its place.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Atlas, MAP_H, MAP_W, type AtlasVariant } from "./Atlas";
import { TEX } from "./textures";
import almendra from "../../assets/fonts/almendra.woff2?url";
import almendraItalic from "../../assets/fonts/almendra-italic.woff2?url";
import almendraSc from "../../assets/fonts/almendra-sc.woff2?url";

const cache = new Map<string, Promise<string | null>>();
let fontCss: Promise<string> | null = null;

function b64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fonts(): Promise<string> {
  if (!fontCss) {
    const get = (u: string) =>
      fetch(u)
        .then((r) => r.arrayBuffer())
        .then((b) => `data:font/woff2;base64,${b64(b)}`);
    fontCss = Promise.all([get(almendra), get(almendraItalic), get(almendraSc)])
      .then(
        ([a, ai, sc]) =>
          `@font-face{font-family:"Almendra";font-style:normal;src:url(${a}) format("woff2")}` +
          `@font-face{font-family:"Almendra";font-style:italic;src:url(${ai}) format("woff2")}` +
          `@font-face{font-family:"Almendra SC";src:url(${sc}) format("woff2")}`,
      )
      .catch(() => "");
  }
  return fontCss;
}

function markup(variant: AtlasVariant): string {
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() => root.render(<Atlas variant={variant} />));
  const svg = host.innerHTML;
  root.unmount();
  return svg;
}

function render(variant: AtlasVariant, scale: number): Promise<string | null> {
  return fonts().then(
    (css) =>
      new Promise<string | null>((resolve) => {
        try {
          let svg = markup(variant);
          const W = Math.round(MAP_W * scale), H = Math.round(MAP_H * scale);
          const defs =
            `<style>${css}.atlas-label{font-family:"Almendra",Georgia,serif}.atlas-label.italic{font-style:italic}.atlas-label.sc{font-family:"Almendra SC","Almendra",Georgia,serif}</style>` +
            `<defs><pattern id="parchment" width="256" height="256" patternUnits="userSpaceOnUse">` +
            (TEX.parchment ? `<image href="${TEX.parchment}" width="256" height="256"/>` : `<rect width="256" height="256" fill="#f1e4c6"/>`) +
            `</pattern></defs>`;
          svg = svg.replace(/^<svg([^>]*)>/, (_m, attrs: string) => {
            const a = attrs.replace(/preserveAspectRatio="[^"]*"/, "");
            return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}"${a}>${defs}`;
          });
          const img = new Image();
          img.onload = () => {
            try {
              const c = document.createElement("canvas");
              c.width = W;
              c.height = H;
              const g = c.getContext("2d")!;
              g.drawImage(img, 0, 0, W, H);
              resolve(c.toDataURL("image/jpeg", 0.88));
            } catch {
              resolve(null);
            }
          };
          img.onerror = () => resolve(null);
          img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
        } catch {
          resolve(null);
        }
      }),
  );
}

export function atlasPicture(variant: AtlasVariant): Promise<string | null> {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const big = Math.max(window.innerWidth, window.innerHeight * 1.6) * dpr;
  const scale = Math.min(2, Math.max(1, big / MAP_W));
  const key = `${variant}@${scale.toFixed(1)}`;
  let p = cache.get(key);
  if (!p) {
    p = render(variant, scale);
    cache.set(key, p);
  }
  return p;
}

/** Draw the common maps in the background, soon after the game opens. */
export function prepareAtlases() {
  const go = () => {
    atlasPicture("title").then(() => atlasPicture("table"));
  };
  if ("requestIdleCallback" in window) (window as any).requestIdleCallback(go, { timeout: 600 });
  else setTimeout(go, 200);
}

/** The map as a picture, filling its box the way the live map would (cover). */
export function AtlasImage({ variant, className }: { variant: AtlasVariant; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    atlasPicture(variant).then((s) => {
      if (!live) return;
      if (s) setSrc(s);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [variant]);
  if (failed) return <Atlas variant={variant} />;
  return (
    <div className={`atlas-img ${className ?? ""} ${src ? "ready" : ""}`} style={src ? { backgroundImage: `url(${src})` } : undefined} aria-hidden />
  );
}
