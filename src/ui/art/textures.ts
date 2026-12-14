// Procedural parchment & leather textures, rendered once to high-res canvases
// at startup (smooth multi-octave value noise — no pixel grain), exposed as
// CSS custom properties so every surface can use them.

function valueNoise(w: number, h: number, cell: number, seed: number): Float32Array {
  let t = seed;
  const rnd = () => {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), t | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const gw = Math.ceil(w / cell) + 1;
  const gh = Math.ceil(h / cell) + 1;
  const grid = new Float32Array(gw * gh).map(() => rnd());
  // make it tile seamlessly
  for (let y = 0; y < gh; y++) grid[y * gw + gw - 1] = grid[y * gw];
  for (let x = 0; x < gw; x++) grid[(gh - 1) * gw + x] = grid[x];
  const out = new Float32Array(w * h);
  const sm = (v: number) => v * v * (3 - 2 * v);
  for (let y = 0; y < h; y++) {
    const gy = y / cell, y0 = Math.floor(gy), fy = sm(gy - y0);
    for (let x = 0; x < w; x++) {
      const gx = x / cell, x0 = Math.floor(gx), fx = sm(gx - x0);
      const a = grid[y0 * gw + x0], b = grid[y0 * gw + x0 + 1];
      const c = grid[(y0 + 1) * gw + x0], d = grid[(y0 + 1) * gw + x0 + 1];
      out[y * w + x] = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    }
  }
  return out;
}

function render(size: number, base: [number, number, number], dark: [number, number, number], seed: number, fibre: number): string {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size);
  const n1 = valueNoise(size, size, size / 4, seed);
  const n2 = valueNoise(size, size, size / 16, seed + 1);
  const n3 = valueNoise(size, size, size / 64, seed + 2);
  for (let i = 0; i < size * size; i++) {
    const v = n1[i] * 0.55 + n2[i] * 0.3 + n3[i] * 0.15 * fibre;
    const k = Math.max(0, Math.min(1, (v - 0.35) * 1.4));
    img.data[i * 4] = base[0] + (dark[0] - base[0]) * k;
    img.data[i * 4 + 1] = base[1] + (dark[1] - base[1]) * k;
    img.data[i * 4 + 2] = base[2] + (dark[2] - base[2]) * k;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL("image/jpeg", 0.9);
}

export const TEX: { parchment: string } = { parchment: "" };

export function installTextures() {
  try {
    const root = document.documentElement.style;
    TEX.parchment = render(512, [244, 232, 204], [214, 191, 146], 11, 1);
    root.setProperty("--tex-parchment", `url(${TEX.parchment})`);
    root.setProperty("--tex-parchment-dark", `url(${render(512, [222, 201, 158], [170, 140, 92], 23, 1)})`);
    root.setProperty("--tex-leather", `url(${render(512, [58, 33, 24], [28, 15, 11], 37, 0.6)})`);
    root.setProperty("--tex-wood", `url(${render(512, [64, 40, 24], [33, 20, 12], 53, 0.4)})`);
  } catch {
    /* textures are decorative */
  }
}
