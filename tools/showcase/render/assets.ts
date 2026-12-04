// Writes what the scene reads besides the downloads into <ThreeRT>/assets/hw: the Tab5's case as a mesh with smooth
// normals, and every drawn texture (the desk's mat, boards, instrument screens, the CoreP4X's label, the glass's
// smudges and the window it reflects).
//
//   bun tools/showcase/render/assets.ts <ThreeRT checkout> <Tab5.stl>
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createCanvas, GlobalFonts } from "../../../third_party/pocketjs/node_modules/@napi-rs/canvas";
const [threert, stl] = process.argv.slice(2);
if (!threert || !stl) throw new Error("usage: assets.ts <ThreeRT checkout> <Tab5.stl>");
const out = join(resolve(threert), "assets/hw"),
  fonts = join(import.meta.dir, "../../../apps/corep4x-factory/fonts");

// ---- Tab5.stl: the assembled parts, creased normals, as position+normal floats per part
const b = readFileSync(stl),
  n = b.readUInt32LE(80);
const key = (x: number, y: number, z: number) => `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
const parent = new Map<string, string>();
const find = (a: string): string => {
  let r = a;
  while (parent.get(r) !== r) r = parent.get(r)!;
  while (parent.get(a) !== r) {
    const t = parent.get(a)!;
    parent.set(a, r);
    a = t;
  }
  return r;
};
const tris: number[][] = [];
for (let i = 0; i < n; i++) {
  const t: number[] = [];
  for (let k = 0; k < 9; k++) t.push(b.readFloatLE(84 + 50 * i + 12 + k * 4));
  tris.push(t);
  const ks = [0, 3, 6].map(o => key(t[o]!, t[o + 1]!, t[o + 2]!));
  ks.forEach(q => parent.has(q) || parent.set(q, q));
  const r = find(ks[0]!);
  for (const q of ks.slice(1)) parent.set(find(q), r);
}
const groups = new Map<string, number[][]>();
for (const t of tris) {
  const g = find(key(t[0]!, t[1]!, t[2]!));
  (groups.get(g) ?? groups.set(g, []).get(g)!).push(t);
}
const parts = [...groups.values()]
  .filter(g => Math.min(...g.map(t => Math.min(t[1]!, t[4]!, t[7]!))) > 0)
  .sort((a, c) => c.length - a.length);
const crease = Math.cos((32 * Math.PI) / 180);
const blobs: Buffer[] = [];
const head: number[] = [parts.length];
for (const g of parts) {
  const fn = g.map(t => {
    const u = [t[3]! - t[0]!, t[4]! - t[1]!, t[5]! - t[2]!],
      w = [t[6]! - t[0]!, t[7]! - t[1]!, t[8]! - t[2]!];
    return [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
  });
  const unit = (v: number[]) => {
    const l = Math.hypot(...v) || 1;
    return v.map(x => x / l);
  };
  const fu = fn.map(unit),
    at = new Map<string, number[]>();
  g.forEach((t, i) =>
    [0, 3, 6].forEach(o => {
      const q = key(t[o]!, t[o + 1]!, t[o + 2]!);
      (at.get(q) ?? at.set(q, []).get(q)!).push(i);
    }),
  );
  const data = new Float32Array(g.length * 18);
  g.forEach((t, i) =>
    [0, 3, 6].forEach((o, c) => {
      const s = [0, 0, 0];
      for (const j of at.get(key(t[o]!, t[o + 1]!, t[o + 2]!))!)
        if (fu[j]![0]! * fu[i]![0]! + fu[j]![1]! * fu[i]![1]! + fu[j]![2]! * fu[i]![2]! > crease)
          for (let a = 0; a < 3; a++) s[a]! += fn[j]![a]!;
      const m = unit(s),
        p = i * 18 + c * 6;
      data.set([t[o]! - 64, t[o + 1]! - 40.89, t[o + 2]!, m[0]!, m[1]!, m[2]!], p);
    }),
  );
  head.push(g.length);
  blobs.push(Buffer.from(data.buffer));
}
writeFileSync(
  `${out}/tab5.bin`,
  Buffer.concat([Buffer.from(new Uint32Array([...head, ...Array(8 - head.length).fill(0)]).buffer), ...blobs]),
);

// ---- drawn textures
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const tex = (name: string, w: number, h: number, draw: (g: any) => void) => {
  const c = createCanvas(w, h),
    g = c.getContext("2d");
  draw(g);
  writeFileSync(`${out}/${name}.png`, c.toBuffer("image/png"));
};
for (const w of ["Medium", "SemiBold"]) GlobalFonts.registerFromPath(join(fonts, `Montserrat-${w}.ttf`), `Mont${w}`);
const F = '"Helvetica Neue", Arial, sans-serif';
tex("mat", 4200, 2970, g => {
  // 10 px per mm, 420 x 297
  g.fillStyle = "#25433f";
  g.fillRect(0, 0, 4200, 2970);
  for (let i = 0; i < 60000; i++) {
    g.fillStyle = `rgba(${rnd() > 0.5 ? "255,255,255" : "0,0,0"},${rnd() * 0.035})`;
    g.fillRect(rnd() * 4200, rnd() * 2970, 3 + rnd() * 5, 3 + rnd() * 5);
  }
  const x0 = 100,
    y0 = 85,
    W = 4000,
    H = 2800;
  for (let i = 0; i <= 400; i += 1) {
    const x = x0 + i * 10;
    if (i % 10 === 0) {
      g.strokeStyle = i % 50 === 0 ? "rgba(214,226,190,.62)" : "rgba(214,226,190,.26)";
      g.lineWidth = i % 50 === 0 ? 4 : 2.5;
      g.beginPath();
      g.moveTo(x, y0);
      g.lineTo(x, y0 + H);
      g.stroke();
    } else {
      g.strokeStyle = "rgba(214,226,190,.6)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y0 + H);
      g.lineTo(x, y0 + H - (i % 5 === 0 ? 40 : 25));
      g.stroke();
    }
  }
  for (let i = 0; i <= 280; i += 10) {
    const y = y0 + i * 10;
    g.strokeStyle = i % 50 === 0 ? "rgba(214,226,190,.62)" : "rgba(214,226,190,.26)";
    g.lineWidth = i % 50 === 0 ? 4 : 2.5;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x0 + W, y);
    g.stroke();
  }
  g.fillStyle = "rgba(214,226,190,.8)";
  g.font = `500 42px ${F}`;
  for (let i = 0; i <= 40; i++) g.fillText(String(i), x0 + i * 100 - 12, y0 + H + 52);
});
tex("core-right", 1600, 636, g => {
  // the M5-Bus side's label: its outline from M5Stack's drawing (40 x 15.9 mm), its content as on the product
  const k = 1600 / 710,
    P = (x: number, y: number): [number, number] => [(x - 141) * k, (y - 141) * k];
  g.beginPath();
  g.moveTo(...P(150, 141));
  g.lineTo(...P(842, 141));
  g.quadraticCurveTo(...P(851, 141), ...P(851, 150));
  g.lineTo(...P(851, 414));
  g.quadraticCurveTo(...P(851, 423), ...P(842, 423));
  g.lineTo(...P(391, 423));
  g.lineTo(...P(372, 404));
  g.lineTo(...P(372, 272));
  g.lineTo(...P(347, 247));
  g.lineTo(...P(150, 247));
  g.quadraticCurveTo(...P(141, 247), ...P(141, 238));
  g.lineTo(...P(141, 150));
  g.quadraticCurveTo(...P(141, 141), ...P(150, 141));
  g.closePath();
  g.fillStyle = "#f4f4f5";
  g.fill();
  const fit = (t: string, x: number, y: number, w: number, size: number, font: string) => {
    g.font = `${size}px ${font}`;
    const m = g.measureText(t).width;
    g.save();
    g.translate(x, y);
    g.scale(w / m, 1);
    g.fillText(t, 0, 0);
    g.restore();
  };
  g.fillStyle = "#231f20";
  fit("CORE", 66, 172, 440, 150, "MontMedium");
  g.lineWidth = 14;
  g.lineJoin = "miter";
  g.font = "372px MontSemiBold";
  {
    const m = g.measureText("P4X").width,
      gr = g.createLinearGradient(0, 0, m, 0);
    gr.addColorStop(0, "#a2048a");
    gr.addColorStop(0.45, "#b91a7c");
    gr.addColorStop(1, "#ee5a6f");
    g.fillStyle = gr;
    g.strokeStyle = gr;
    g.save();
    g.translate(566, 338);
    g.scale(780 / m, 1);
    g.fillText("P4X", 0, 0);
    g.strokeText("P4X", 0, 0);
    g.restore();
  }
  // the crossed-out bin over its bar
  g.strokeStyle = "#231f20";
  g.fillStyle = "#231f20";
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(1404, 100);
  g.lineTo(1418, 226);
  g.lineTo(1484, 226);
  g.lineTo(1500, 100);
  g.moveTo(1392, 92);
  g.lineTo(1512, 92);
  g.moveTo(1430, 92);
  g.lineTo(1434, 76);
  g.lineTo(1476, 76);
  g.lineTo(1480, 92);
  g.moveTo(1354, 54);
  g.lineTo(1556, 256);
  g.moveTo(1556, 54);
  g.lineTo(1354, 256);
  g.stroke();
  g.beginPath();
  g.arc(1490, 224, 14, 0, 7);
  g.stroke();
  g.fillRect(1370, 300, 170, 40);
  // CE (two arcs and a bar), FCC's monogram, RoHS
  g.lineWidth = 26;
  const arc = (x: number, y: number, r: number, o = 0.5 * Math.PI) => {
    g.beginPath();
    g.arc(x, y, r, o, 2 * Math.PI - o);
    g.stroke();
  };
  arc(676, 488, 88);
  arc(850, 488, 88);
  g.fillRect(766, 475, 76, 26);
  g.lineWidth = 16;
  g.fillRect(900, 466, 16, 124);
  g.fillRect(900, 466, 74, 16);
  g.fillRect(900, 518, 56, 16);
  arc(1002, 528, 56, 0.28 * Math.PI);
  arc(1006, 528, 28, 0.28 * Math.PI);
  fit("RoHS", 1104, 586, 452, 176, "MontMedium");
});
const board = (name: string, base: string, w: number, h: number) =>
  tex(name, w * 20, h * 20, g => {
    const W = w * 20,
      H = h * 20;
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    g.lineCap = "round";
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = "rgba(255,255,255,.09)";
      g.lineWidth = 5;
      let x = rnd() * W,
        y = rnd() * H;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        const d = 40 + rnd() * 180;
        if (k % 2) x += (rnd() > 0.5 ? 1 : -1) * d;
        else y += (rnd() > 0.5 ? 1 : -1) * d;
        g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = "#d9b45a";
      g.beginPath();
      g.arc(x, y, 8, 0, 7);
      g.fill();
    }
    g.strokeStyle = "rgba(255,255,255,.75)";
    g.fillStyle = "rgba(255,255,255,.85)";
    g.lineWidth = 3;
    g.font = `600 30px ${F}`;
    for (let i = 0; i < 16; i++) {
      const x = rnd() * (W - 120) + 20,
        y = rnd() * (H - 90) + 40;
      g.strokeRect(x, y, 60, 30);
      g.fillText(`${"RCUQ"[i % 4]}${i + 1}`, x, y - 6);
    }
    for (const x of [50, W - 50])
      for (const y of [50, H - 50]) {
        g.fillStyle = "#d9b45a";
        g.beginPath();
        g.arc(x, y, 34, 0, 7);
        g.fill();
        g.fillStyle = "#0b0b0b";
        g.beginPath();
        g.arc(x, y, 20, 0, 7);
        g.fill();
      }
  });
board("pcb-a", "#3a1f63", 70, 46);
board("pcb-b", "#0d4a30", 58, 40);
tex("breadboard", 1640, 1100, g => {
  g.fillStyle = "#f0efe9";
  g.fillRect(0, 0, 1640, 1100);
  g.fillStyle = "#d8d6cd";
  g.fillRect(0, 530, 1640, 40);
  g.lineWidth = 6;
  for (const [y, c] of [
    [45, "#c8322b"],
    [165, "#2a56b8"],
    [935, "#c8322b"],
    [1055, "#2a56b8"],
  ] as const) {
    g.strokeStyle = c;
    g.beginPath();
    g.moveTo(30, y);
    g.lineTo(1610, y);
    g.stroke();
  }
  g.fillStyle = "#2c2c2c";
  for (let c = 0; c < 30; c++) {
    for (let r = 0; r < 5; r++) for (const y0 of [250, 630]) g.fillRect(50 + c * 52, y0 + r * 52, 18, 18);
    if (c % 6 < 5) for (const y of [80, 125, 970, 1015]) g.fillRect(50 + c * 52, y, 18, 18);
  }
});
tex("scope", 1024, 640, g => {
  g.fillStyle = "#05090c";
  g.fillRect(0, 0, 1024, 640);
  g.strokeStyle = "rgba(120,150,160,.4)";
  g.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    g.beginPath();
    g.moveTo(30 + i * 96, 50);
    g.lineTo(30 + i * 96, 590);
    g.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    g.beginPath();
    g.moveTo(30, 50 + i * 67.5);
    g.lineTo(990, 50 + i * 67.5);
    g.stroke();
  }
  g.lineWidth = 7;
  g.strokeStyle = "#ffd23f";
  g.beginPath();
  for (let x = 30; x <= 990; x += 2) g.lineTo(x, 210 - 85 * Math.sin(x / 62));
  g.stroke();
  g.strokeStyle = "#3fd0e8";
  g.beginPath();
  for (let x = 30; x <= 990; x += 2) g.lineTo(x, 430 + (Math.floor((x + 30) / 96) % 2 ? -60 : 60));
  g.stroke();
  g.font = `600 30px ${F}`;
  g.fillStyle = "#ffd23f";
  g.fillText("CH1 1.00V", 40, 625);
  g.fillStyle = "#3fd0e8";
  g.fillText("CH2 3.30V", 260, 625);
});
tex("meter", 640, 300, g => {
  g.fillStyle = "#b9c4ae";
  g.fillRect(0, 0, 640, 300);
  g.fillStyle = "#1c211a";
  g.font = "700 168px Menlo, monospace";
  g.fillText("3.300", 8, 215);
  g.font = `700 64px ${F}`;
  g.fillText("V", 540, 215);
});
tex("pegboard", 2048, 1024, g => {
  g.fillStyle = "#d9d5cc";
  g.fillRect(0, 0, 2048, 1024);
  g.fillStyle = "#4b4842";
  for (let y = 16; y < 1024; y += 32)
    for (let x = 16; x < 2048; x += 32) {
      g.beginPath();
      g.arc(x, y, 4.2, 0, 7);
      g.fill();
    }
});
tex("layers", 64, 512, g => {
  const im = g.createImageData(64, 512);
  for (let y = 0; y < 512; y++) {
    const s = Math.sin((y / 8) * Math.PI * 2) * 0.42,
      l = Math.hypot(s, 1);
    for (let x = 0; x < 64; x++) im.data.set([128, 128 + (s / l) * 127, 128 + (1 / l) * 127, 255], (y * 64 + x) * 4);
  }
  g.putImageData(im, 0, 0);
});
// ---- the cover glass's roughness (G): clean glass, a few wiped streaks, finger marks and dust. Read as 0..1.
tex("smudge", 2048, 1280, g => {
  const R = (r: number) => `rgb(0,${Math.round(r * 255)},0)`;
  g.fillStyle = R(0.012);
  g.fillRect(0, 0, 2048, 1280);
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 2048,
      y = rnd() * 1280,
      a = -0.5 + rnd() * 0.5,
      L = 300 + rnd() * 700;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const l = g.createLinearGradient(0, -50, 0, 50);
    l.addColorStop(0, "rgba(0,0,0,0)");
    l.addColorStop(0.5, `rgba(0,${2 + Math.round(rnd() * 4)},0,1)`);
    l.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = l;
    g.fillRect(-L / 2, -50, L, 100);
    g.restore();
  }
  for (const [x, y, t] of [
    [1560, 930, 0.5],
    [1630, 1010, 0.4],
    [420, 1080, -0.3],
    [1180, 260, 0.8],
    [1740, 340, 0.2],
  ] as const) {
    // finger marks: ridges in an oval
    g.save();
    g.translate(x, y);
    g.rotate(t);
    g.beginPath();
    g.ellipse(0, 0, 62, 84, 0, 0, 7);
    g.clip();
    g.strokeStyle = "rgba(0,17,0,1)";
    g.lineWidth = 3.2;
    for (let r = 4; r < 120; r += 7.5) {
      g.beginPath();
      g.ellipse(6, 18, r * 0.8, r, 0.15, 0, 7);
      g.stroke();
    }
    g.restore();
  }
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(0,${20 + Math.round(rnd() * 40)},0,1)`;
    g.beginPath();
    g.arc(rnd() * 2048, rnd() * 1280, 0.7 + rnd() * 1.3, 0, 7);
    g.fill();
  }
});

// ---- what the glass reflects, drawn in the glass's own frame: a tall window's panes, leaning, brighter to its top
const panes = (name: string, quads: number[][]) =>
  tex(name, 1280, 800, g => {
    const l = g.createLinearGradient(0, 0, 0, 800);
    l.addColorStop(0, "#ffffff");
    l.addColorStop(1, "#8f9db0");
    g.fillStyle = l;
    for (const q of quads) {
      g.beginPath();
      g.moveTo(q[0], q[1]);
      for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]);
      g.fill();
    }
  });
const lean = (x0: number, x1: number, y0: number, y1: number, k: number) => [
  x0 - k * y0,
  y0,
  x1 - k * y0,
  y0,
  x1 - k * y1,
  y1,
  x0 - k * y1,
  y1,
];
panes(
  "window-a",
  [
    [860, 1010],
    [1034, 1184],
    [1208, 1420],
  ].flatMap(([a, b]) => [lean(a, b, -40, 250, 0.42), lean(a, b, 276, 560, 0.42)]),
);
panes(
  "window-b",
  [
    [-60, 130],
    [156, 340],
  ].flatMap(([a, b]) => [lean(a, b, -40, 250, 0.6), lean(a, b, 276, 560, 0.6)]),
);

tex("sheen", 512, 256, g => {
  const l = g.createLinearGradient(0, 0, 512, 110);
  l.addColorStop(0, "#ffffff");
  l.addColorStop(0.55, "#9aa3ad");
  l.addColorStop(1, "#20242a");
  g.fillStyle = l;
  g.fillRect(0, 0, 512, 256);
});
