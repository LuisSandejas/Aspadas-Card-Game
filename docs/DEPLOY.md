# Putting Aspadas beside B-Side on one site

Aspadas is built to live on the same Vercel site as B-Side, under `/aspadas/`,
and to share B-Side's Supabase project for online play. A split page, half
Aspadas and half B-Side, greets visitors at the door.

## 1. Build Aspadas for the web

```bash
npm install
npm run build:web      # writes dist-web/, every path beginning with /aspadas/
```

`dist-web/` holds `index.html`, the fonts, the stylesheet, the script and the
Warlord's worker as plain files. Nothing is loaded from another origin, so it
keeps B-Side's content policy as it stands today:

| B-Side policy | What Aspadas needs |
|---|---|
| `script-src 'self' 'unsafe-inline'` | its own script and worker file |
| `style-src 'self' 'unsafe-inline'` | its own stylesheet and inline styles |
| `font-src 'self'` | its own woff2 fonts |
| `img-src 'self' data:` | parchment textures as `data:` images |
| `connect-src ... supabase.co` | Supabase Realtime for tables from afar |

No change to `vercel.json` is needed.

## 2. Lay out the site

Copy the build into the B-Side repository so the folders sit like this:

```
index.html          the portal (from portal/index.html), or B-Side itself
aspadas/            the contents of dist-web/
bside/              B-Side, if the portal takes the root
```

There are two ways to arrange the root:

**A. The portal at the root (recommended for "a website with two games"; this is what is live now).**
Move B-Side's `index.html` into `bside/index.html`, put `portal/index.html` at
the root, and copy `dist-web/` into `aspadas/`. Then:

- In B-Side, check any absolute paths (`/assets/...`, `/sw.js`, the manifest,
  `?vs=` share links made from `location.origin`) and point them at `/bside/`.
- B-Side's service worker is registered at the root. Either register it with
  `{ scope: "/bside/" }`, or make sure it lets requests under `/aspadas/` pass
  straight to the network, so it never serves a stale copy of the other game.

**B. Keep B-Side at the root.** Copy `dist-web/` into `aspadas/` and put the
portal at `/play/index.html`, changing its right hand link from `/bside/` to
`/`. Nothing in B-Side moves.

## 3. Supabase

Aspadas uses Realtime **broadcast** only, on public channels named
`aspadas-v1-<CODE>`, so it never meets B-Side's channels (`bside-...`). It needs
no tables and no new policies. The URL and publishable key are in
`src/net/config.ts`; to point at another project, build with:

```bash
VITE_SUPABASE_URL=https://<project>.supabase.co VITE_SUPABASE_KEY=sb_publishable_... npm run build:web
```

Every move is encrypted from player to player before it is broadcast, so the
channel never carries a readable hand.

## 4. Try it before you push

```bash
npm run build:web
npx vite preview --mode web --outDir dist-web --base /aspadas/
```

Open the printed address with `/aspadas/` at the end. For tables from afar,
open it in two browsers, host in one, and join with the code in the other.

## Updating the live site

The B-Side repository deploys on every push to `main`. To ship a new Aspadas build:

```
npm run build:web
rm -rf ../b-side/aspadas && cp -r dist-web ../b-side/aspadas
cp portal/index.html ../b-side/index.html
```

then commit and push B-Side's `main`. The portal also needs `assets/portal/`
(the map picture and three fonts) which is already in that repository.

## Red Bird Diaries

The third game lives in `redbird/` and is served beneath `/redbird/`:

```
npm run build:redbird
rm -rf ../b-side/redbird && cp -r dist-redbird ../b-side/redbird
cp portal/index.html ../b-side/index.html
```

The portal's middle door uses `assets/portal/lilita.woff2` (Lilita One, from
`node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2`).
Rooms ride the same Supabase project as Aspadas, on channels named
`redbird-v1-<CODE>`. Add `?net=local` to try two tabs on one machine without it.
