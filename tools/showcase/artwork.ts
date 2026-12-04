// Draws the display layouts' artwork into apps/showcase-*/assets: the wallpaper
// (a sky with clouds and two hills, original) and the PocketJS and ThreeRT
// logos. The wallpaper is ordered-dithered to RGB565, the panels' format.
//
//   bun tools/showcase/artwork.ts [<ThreeRT>/site/brand <Geist SemiBold .ttf>]
//
// Without arguments the ThreeRT logo is left as it is.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, GlobalFonts, loadImage } from "../../third_party/pocketjs/node_modules/@napi-rs/canvas";
import { encodePng, type Picture } from "../../apps/tab5-factory/tools/png.ts";

const root = join(import.meta.dir, "../..");
const asset = (app: string, name: string) => join(root, `apps/${app}/assets/${name}`);

function wallpaper(w: number, h: number, horizon: number): Uint8ClampedArray {
  const g = createCanvas(w, h).getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, h * horizon * 1.15);
  sky.addColorStop(0, "#1f62c9");
  sky.addColorStop(0.55, "#5c9df0");
  sky.addColorStop(1, "#cfe6ff");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const side = Math.max(w, h);
  const PUFFS = [[-0.11, 0.01, 0.05, 0.5], [-0.05, -0.015, 0.07, 0.6], [0.02, -0.02, 0.08, 0.6], [0.09, 0, 0.06, 0.5], [0.15, 0.015, 0.04, 0.4], [0, 0.02, 0.09, 0.35]] as const;
  for (const [cx, cy, k] of [[0.14, 0.16, 1], [0.62, 0.09, 0.8], [0.9, 0.3, 1.1], [0.36, 0.42, 0.7]] as const) {
    for (const [dx, dy, r, a] of PUFFS) {
      const x = cx * w + dx * side * k;
      const y = cy * h + dy * side * k;
      const p = g.createRadialGradient(x, y, 0, x, y, r * side * k);
      p.addColorStop(0, `rgba(255,255,255,${a})`);
      p.addColorStop(0.6, `rgba(255,255,255,${a * 0.45})`);
      p.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = p;
      g.beginPath();
      g.arc(x, y, r * side * k, 0, Math.PI * 2);
      g.fill();
    }
  }
  const hill = (y0: number, y1: number, y2: number, top: string, foot: string) => {
    const f = g.createLinearGradient(0, h * Math.min(y0, y1, y2), 0, h);
    f.addColorStop(0, top);
    f.addColorStop(1, foot);
    g.fillStyle = f;
    g.beginPath();
    g.moveTo(0, h * y0);
    g.bezierCurveTo(w * 0.3, h * y1, w * 0.62, h * y1, w, h * y2);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.fill();
  };
  hill(horizon - 0.02, horizon + 0.16, horizon - 0.1, "#8fc34a", "#4d8f22");
  hill(horizon + 0.12, horizon - 0.06, horizon + 0.17, "#7cb93a", "#2f7416");
  return g.getImageData(0, 0, w, h).data;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** A tile of the picture in colours RGB565 holds; outside it the edge repeats. */
function tile(data: Uint8ClampedArray, w: number, h: number, x0: number, y0: number, tw: number, th: number): Picture {
  const rgba = new Uint8Array(tw * th * 4);
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const sx = Math.min(w - 1, x0 + x);
      const sy = Math.min(h - 1, y0 + y);
      const from = (sy * w + sx) * 4;
      const to = (y * tw + x) * 4;
      const t = (BAYER[(sy & 3) * 4 + (sx & 3)]! + 0.5) / 16;
      [5, 6, 5].forEach((bits, c) => {
        const max = (1 << bits) - 1;
        const q = Math.min(max, Math.floor((data[from + c]! / 255) * max + t));
        rgba[to + c] = (q << (8 - bits)) | (q >> (2 * bits - 8));
      });
      rgba[to + 3] = 255;
    }
  }
  return { width: tw, height: th, rgba };
}

/** The 1x file the build takes sizes from: every other pixel. */
function half(p: Picture): Picture {
  const width = p.width / 2;
  const height = p.height / 2;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * 2 * p.width + x * 2) * 4;
      rgba.set(p.rgba.subarray(from, from + 4), (y * width + x) * 4);
    }
  }
  return { width, height, rgba };
}

function tiles(app: string, w: number, h: number, horizon: number, xs: [number, number][], ys: [number, number][]): void {
  const data = wallpaper(w, h, horizon);
  const manifest: Record<string, object> = {};
  ys.forEach(([y, th], row) =>
    xs.forEach(([x, tw], column) => {
      const picture = tile(data, w, h, x, y, tw, th);
      writeFileSync(asset(app, `wall-${row}-${column}@2x.png`), encodePng(picture));
      writeFileSync(asset(app, `wall-${row}-${column}.png`), encodePng(half(picture)));
      manifest[`assets/wall-${row}-${column}.png`] = { psm: 0 };
    }),
  );
  writeFileSync(join(root, `apps/${app}/images.json`), JSON.stringify(manifest, null, 2) + "\n");
}
tiles("showcase-tab5", 1280, 720, 0.62, [[0, 512], [512, 512], [1024, 256]], [[0, 512], [512, 256]]);
tiles("showcase-corep4x", 480, 480, 0.66, [[0, 512]], [[0, 512]]);

// PocketJS: the startup screens' lockup (168 of its 256 units wide), refitted.
const lockup = readFileSync(asset("corep4x-factory", "pocketjs.svg"), "utf8");
const shapes = lockup.split("\n").slice(1, 6).join("\n"); // the mark's five shapes
const unit = 40.82 / 30.6; // the mark's units in the lockup's
for (const [app, art] of [["showcase-tab5", 236], ["showcase-corep4x", 184]] as const) {
  const vw = (168 * 256) / art;
  const head = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="64" viewBox="${128 - vw / 2} ${32 - vw / 8} ${vw} ${vw / 4}">`;
  writeFileSync(asset(app, "lockup.svg"), lockup.replace(/<svg[^>]*>/, head));
  const box = `${44 - 0.7 * unit} ${32 - 16 * unit} ${32 * unit} ${32 * unit}`;
  writeFileSync(asset(app, "mark.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="${box}">\n${shapes}\n</svg>\n`);
}

// ThreeRT: its site header's lockup (28 px mark, 10 px gap, Geist SemiBold at
// 20 px, -0.035 em) in the light page's colours, and the small mark on a dark
// plate. The panel's brightness lifts orange toward yellow in the renders, so
// the light's stops are drawn deeper than the brand's.
const [brand, geist] = process.argv.slice(2);
if (brand && geist) {
  const DEEP: Record<string, string> = { "#C2410C": "#A82E06", "#EA7A0C": "#CF5606", "#F5A524": "#DF7C10" };
  GlobalFonts.registerFromPath(geist, "Geist600");
  const mark = (file: string, size: number) => {
    const svg = readFileSync(join(brand, file), "utf8").replace(/#(C2410C|EA7A0C|F5A524)/g, c => DEEP[c]!);
    return loadImage(Buffer.from(svg.replace("<svg ", `<svg width="${size}" height="${size}" `)));
  };
  for (const [app, art] of [["showcase-tab5", 214], ["showcase-corep4x", 180]] as const) {
    for (const d of [1, 2]) {
      const suffix = d === 2 ? "@2x.png" : ".png";
      const c = createCanvas(256 * d, 64 * d);
      const g = c.getContext("2d");
      g.font = "100px Geist600";
      g.letterSpacing = "-3.5px";
      const k = (art * d) / (38 + g.measureText("ThreeRT").width / 5);
      const left = ((256 - art) * d) / 2;
      g.drawImage(await mark("mark-light.svg", Math.round(28 * k)), left, 32 * d - 14 * k, 28 * k, 28 * k);
      g.font = `${20 * k}px Geist600`;
      g.letterSpacing = `${-0.7 * k}px`;
      const x = left + 38 * k;
      const y = 32 * d + 7.1 * k;
      g.fillStyle = "#111215";
      g.fillText("Three", x, y);
      const at = x + g.measureText("Three").width;
      const light = g.createLinearGradient(at, 0, at + g.measureText("RT").width, 0);
      Object.values(DEEP).forEach((color, i) => light.addColorStop(i / 2, color));
      g.fillStyle = light;
      g.fillText("RT", at, y);
      writeFileSync(asset(app, `threert-lockup${suffix}`), c.toBuffer("image/png"));
      const plate = createCanvas(16 * d, 16 * d);
      const p = plate.getContext("2d");
      p.fillStyle = "#0b0c10";
      p.beginPath();
      p.roundRect(0, 0, 16 * d, 16 * d, 3.6 * d);
      p.fill();
      p.drawImage(await mark("mark-small.svg", 12 * d), 2.2 * d, 2.2 * d, 12 * d, 12 * d);
      writeFileSync(asset(app, `threert-mark${suffix}`), plate.toBuffer("image/png"));
    }
  }
}
