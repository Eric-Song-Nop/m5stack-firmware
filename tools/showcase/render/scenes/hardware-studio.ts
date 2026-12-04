// Tab5 and CoreP4X showing the display layouts of apps/showcase-*, on a hardware studio's desk. Millimetres under one
// scaled group (1 unit = 100 mm). Tab5: M5Stack's published STL; CoreP4X: built from M5Stack's dimension drawing.
import {
  BufferGeometry,
  Group,
  HDRIEnvironment,
  MaterialFunction,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  readAsset,
  type Object3D,
} from "@threert/scene";
import {
  card,
  engraved,
  frame,
  group,
  image,
  lathe,
  loft,
  mat,
  pane,
  prism,
  put,
  rrect,
  slab,
  tube,
  type P2,
  type P3,
} from "./hw/kit.ts";

const D = Math.PI / 180,
  UP: P3 = [-90 * D, 0, 0]; // a slab lying on the desk
const M = {
  white: mat({ color: 0xe9e9ea, roughness: 0.42 }),
  black: mat({ color: 0x0b0b0d, roughness: 0.5 }),
  dark: mat({ color: 0x24262a, roughness: 0.55 }),
  alu: mat({ color: 0xa9adb2, metalness: 0.85, roughness: 0.4 }),
  steel: mat({ color: 0xb9bcc0, metalness: 1, roughness: 0.25 }),
  brass: mat({ color: 0xd2a84c, metalness: 1, roughness: 0.28 }),
  tin: mat({ color: 0xc9cbce, metalness: 1, roughness: 0.38 }),
  pla: mat({ color: 0xf2b81c, roughness: 0.5, normalMap: image("layers.png", "linear"), normalScale: [0.35, 0.35] }),
  body: mat({ color: 0xd8d9db, roughness: 0.62 }),
  polished: mat({ color: 0xc9cbce, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 }),
  red: mat({ color: 0xb3202a, roughness: 0.45 }),
  blue: mat({ color: 0x1c57b8, roughness: 0.45 }),
  pink: mat({ color: 0xe24c86, roughness: 0.45 }),
  cyan: mat({ color: 0x35b7cf, roughness: 0.45 }),
  yellow: mat({ color: 0xe6b422, roughness: 0.45 }),
  green: mat({ color: 0x2f8a4a, roughness: 0.45 }),
  lilac: mat({ color: 0x8e74d8, roughness: 0.45 }),
  orange: mat({ color: 0xe0702a, roughness: 0.45 }),
};
const WIRES = [M.red, M.yellow, M.blue, M.green, M.orange, M.white, M.lilac];
// The display as it is built, bonded: cover glass, black ink printed on its inside, the LCD panel under that.
const GLASS = mat({
  color: 0xffffff,
  transmission: 1,
  ior: 1.52,
  roughness: 1,
  roughnessMap: image("smudge.png", "linear"),
});
const INK = mat({ color: 0x020203, roughness: 0.6, specularIntensity: 0.1 }),
  PANEL = mat({ color: 0x07080a, roughness: 0.4, specularIntensity: 0.3 });
const LCD = new MaterialFunction("lcd", {
  params: { Nits: 260, Black: 0.35 },
  textures: ["Picture"],
  code: `
    let c = msample_color(m, i, $Picture, i.uv, exp2(i.uvd)).rgb;
    let q = abs(i.uv * 2.0 - 1.0);
    let even = 1.0 - 0.07 * pow(max(q.x, q.y), 5.0) - 0.04 * dot(q, q) * 0.5;   // the backlight falls off to the edges
    let tilt = pow(clamp(dot(i.n, i.view), 0.0, 1.0), 0.55);                   // and the panel off axis
    o.base = vec3<f32>(0.012);
    o.emissive = (c * $Nits + vec3<f32>(0.75, 0.85, 1.2) * $Black) * even * tilt;`,
});
const lcd = (file: string) => {
  const m = mat({
    color: 0x030303,
    roughness: 0.4,
    specularIntensity: 0.3,
    emissive: 0xffffff,
    emissiveIntensity: 120,
  });
  m.shader = LCD.with({}, { Picture: image(file) });
  return m;
};

/** A printed stand that holds a device of half height `hh` and depth `depth`, leaning back `deg`; returns the device's frame. */
function stand(parent: Object3D, hh: number, depth: number, feet: number[], rest: number, deg: number): Group {
  const c = Math.cos(deg * D),
    s = Math.sin(deg * D),
    yc = 4.2 + hh * c + depth * s;
  const R = (y: number, z: number): P2 => [-y * s + z * c, yc + y * c + z * s];
  const b = R(-hh - 2.4, 2.6),
    tail = b[0] - depth - 34;
  for (const x of feet)
    put(
      parent,
      prism(
        [
          R(-hh + 3, 2.6),
          b,
          [b[0] + 1, 0],
          [tail, 0],
          [tail, 3],
          R(-hh + 8, -depth - 4.5),
          R(rest, -depth - 3),
          R(rest, -depth - 0.3),
          R(-hh - 0.2, -depth - 0.3),
          R(-hh - 0.2, 0.4),
          R(-hh + 3, 0.4),
        ],
        7,
      ),
      M.pla,
      [x, 0, 0],
    );
  const g = group(parent, [0, yc, 0]);
  g.rotation.x = -deg * D;
  return g;
}

function tab5(g: Object3D, brand: Brand) {
  const raw = readAsset("assets/hw/tab5.bin"),
    head = new Uint32Array(raw, 0, 8),
    parts = [M.white, M.dark, M.dark, M.red, M.white];
  let at = 32;
  for (let i = 0; i < head[0]!; i++) {
    const n = head[1 + i]! * 3,
      f = new Float32Array(raw, at, n * 6),
      p = new Float32Array(n * 3),
      m = new Float32Array(n * 3),
      idx = new Uint32Array(n);
    for (let k = 0; k < n; k++) {
      for (let a = 0; a < 3; a++) {
        p[k * 3 + a] = f[k * 6 + a]!;
        m[k * 3 + a] = f[k * 6 + 3 + a]!;
      }
      idx[k] = k;
    }
    put(g, new BufferGeometry().setData(p, m, new Float32Array(n * 2), idx), parts[i]!);
    at += n * 24;
  }
  put(g, pane(125.7, 77.7, 3.1, -1.7, 0.12, 0.4), GLASS);
  put(g, frame(125.2, 77.2, 2.9, 111.3, 63, 0.5, -0.62, -2.8), INK);
  put(g, card(113.5, 65, -1.36), PANEL, [-2.8, 0, 0]);
  put(g, card(110.5, 62.2, -1.34), lcd(`${brand}-tab5.png`), [-2.8, 0, 0]);
  put(
    g,
    lathe([
      [0, 0],
      [2.5, 0],
      [2.5, 0.02],
      [0, 0.02],
    ]),
    M.dark,
    [59.5, 0, -0.6],
    [90 * D, 0, 0],
  );
  put(
    g,
    lathe([
      [0, 0],
      [1.15, 0],
      [0.9, 0.12],
      [0, 0.16],
    ]),
    mat({ color: 0x120a22, roughness: 0.05, metalness: 0.4 }),
    [59.5, 0, -0.57],
    [90 * D, 0, 0],
  );
  put(g, slab(90, 70, 2, -10, -2.5, 0.2), M.black, [-16, 0, 0]); // what is seen through the ports
  put(g, slab(6, 9.6, 0.6, -9.6, -3.2, 0.2), M.red, [-60.8, -26, 0]);
  put(g, slab(5, 13, 0.4, -10, -3.4, 0.2), M.steel, [-61, 15, 0]);
}

function coreP4X(g: Object3D, brand: Brand) {
  const ring = (w: number, r: number, z: number) => ({ pts: rrect(w, w, r, 10), z });
  put(
    g,
    loft(
      [
        ring(54, 5, -4.2),
        ring(54, 5, -1),
        ring(53.6, 4.8, -0.35),
        ring(52.8, 4.4, 0),
        ring(50.5, 3.3, 0),
        ring(50.1, 3.1, -0.3),
        ring(50.1, 3.1, -4.2),
      ],
      false,
      false,
    ).geometry(40),
    M.alu,
  );
  put(g, pane(50, 50, 3.05, -1.75, 0.04, 0.35), GLASS);
  put(g, frame(49.6, 49.6, 2.9, 43.9, 43.9, 0.5, -0.62), INK);
  put(g, card(46, 46, -1.36), PANEL);
  put(g, card(43.2, 43.2, -1.34), lcd(`${brand}-corep4x.png`));
  put(g, slab(53.9, 53.9, 5, -11.55, -4.25, 0.12), M.body);
  // "M5", from M5Stack's dimension drawing (its pixels: 17.74 a millimetre, the case's corner at 17, 23), sunk 0.08 mm
  const mm = (q: P2[]): P2[] => q.map(([px, py]) => [(px - 17) / 17.74 - 27, -(py - 23) / 17.74]),
    bow = (rr: number, from: number, to: number): P2[] =>
      Array.from({ length: 17 }, (_, i) => {
        const t = (from + ((to - from) * i) / 16) * D;
        return [297 + rr * Math.cos(t), 356 + rr * Math.sin(t)];
      });
  const EM = mm([
    [135, 397],
    [150, 397],
    [150, 302],
    [188, 349],
    [226, 302],
    [226, 397],
    [241, 397],
    [241, 270],
    [226, 270],
    [188, 320],
    [150, 270],
    [135, 270],
  ]);
  const FIVE = mm([
    [254, 397],
    ...bow(41, 90, -90),
    [269, 315],
    [269, 286],
    [334, 286],
    [334, 270],
    [254, 270],
    [254, 331],
    ...bow(25, -90, 90),
    [254, 381],
  ]);
  const low = engraved(53.9, 53.9, 5, -23.5, -11.7, 0.35, [EM, FIVE], 0.08, 0.02);
  put(g, low.body, M.body);
  put(g, low.recess, M.polished);
  put(g, slab(53.2, 53.2, 4.7, -12, -3, 0.1), M.black);
  const label = (w: number, h: number, file: string, y: number, z: number) => {
    const s = [
      [0, -w / 2, -h / 2],
      [0, w / 2, -h / 2],
      [0, w / 2, h / 2],
      [0, -w / 2, h / 2],
    ].map(q => [27 + 0.02, y + q[1]!, z + q[2]!] as P3);
    const k = new BufferGeometry().setData(
      s.flat(),
      Array(4).fill([1, 0, 0]).flat(),
      [0, 0, 1, 0, 1, 1, 0, 1],
      [0, 1, 2, 0, 2, 3],
    );
    put(g, k, mat({ map: image(file), alphaTest: 0.5, roughness: 0.35, side: "double" }));
  };
  label(40, 15.9, "core-right.png", 0, -14.6);
}

function props(root: Object3D) {
  // desk, mat, wall
  put(
    root,
    slab(1900, 1100, 4, -30, 0, 2),
    mat({
      map: (() => {
        const t = image("oak_veneer_01_diff.jpg");
        t.repeat = [4.2, 2.4];
        return t;
      })(),
      normalMap: (() => {
        const t = image("oak_veneer_01_nor.jpg", "linear");
        t.repeat = [4.2, 2.4];
        return t;
      })(),
      roughness: 0.48,
      color: 0xd8c4ac,
    }),
    [0, 0, -180],
    UP,
  );
  put(
    root,
    slab(420, 297, 7, 0, 3, 0.6),
    mat({ map: image("mat.png"), roughness: 0.62 }),
    [10, 0, -38],
    [-90 * D, 0, 4 * D],
  );
  const peg = image("pegboard.png");
  put(root, card(1500, 750), mat({ map: peg, roughness: 0.8 }), [0, 330, -640]);

  // breadboard with jumpers
  const bb = group(root, [-172, 3, -58], 24);
  put(bb, slab(82, 55, 1.5, 0, 8.5, 0.5), mat({ map: image("breadboard.png"), roughness: 0.55 }), [0, 0, 0], UP);
  for (let i = 0; i < 9; i++) {
    const x = -32 + i * 7.3,
      z = i % 2 ? -8 : -14,
      e = Math.min(36, x + 10 + (i % 3) * 7);
    put(
      bb,
      tube(
        [
          [x, 8, z],
          [x, 17, z],
          [(x + e) / 2, 27 + (i % 4) * 4, 2],
          [e, 17, 14 + (i % 2) * 5],
          [e, 8, 14 + (i % 2) * 5],
        ],
        0.75,
        8,
        8,
      ),
      WIRES[i % WIRES.length]!,
    );
  }
  put(bb, slab(19, 7, 0.4, 8.5, 12, 0.3), M.black, [8, 0, 0], UP);

  // two bare boards
  for (const [file, w, h, x, z, yaw, y] of [
    ["pcb-a.png", 70, 46, 165, 12, -24, 3],
    ["pcb-b.png", 58, 40, 158, -54, 14, 3],
  ] as const) {
    const b = group(root, [x, y, z], yaw);
    put(b, slab(w, h, 3, 0, 1.6, 0.1), mat({ map: image(file), roughness: 0.32 }), [0, 0, 0], UP);
    put(b, slab(12, 12, 0.3, 1.6, 3, 0.15), M.black, [2, 0, -2], UP);
    put(b, slab(8, 5, 0.3, 1.6, 3.2, 0.15), M.black, [-w * 0.3, 0, 6], UP);
    put(b, slab(13, 9, 0.5, 1.6, 4.4, 0.2), M.tin, [w * 0.28, 0, -7], UP);
    for (let i = 0; i < 3; i++) {
      put(
        b,
        lathe(
          [
            [0, 0],
            [3, 0],
            [3.1, 0.6],
            [3, 6.8],
            [2.6, 7],
            [0, 7],
          ],
          24,
        ),
        [M.dark, M.blue, M.dark][i]!,
        [-w * 0.34 + i * 8, 1.6, -h * 0.3],
      );
    }
    for (let i = 0; i < 10; i++) {
      put(b, slab(2.5, 2.5, 0.2, 1.6, 4, 0.1), M.black, [-11 + i * 2.54, 0, h * 0.4], UP);
      put(b, slab(0.6, 0.6, 0.1, 1.6, 10, 0.1), M.brass, [-11 + i * 2.54, 0, h * 0.4], UP);
    }
  }

  // solder spool, standing
  const sp = group(root, [128, 3, -92], 0);
  put(
    sp,
    lathe(
      [
        [0, 0],
        [29, 0],
        [29, 2.4],
        [17, 2.4],
        [17, 25.6],
        [29, 25.6],
        [29, 28],
        [9, 28],
        [9, 26],
        [0, 26],
      ],
      56,
    ),
    M.blue,
  );
  for (let i = 0; i < 18; i++) {
    const R = 22.2,
      pts: P3[] = [];
    for (let a = 0; a <= 12; a++)
      pts.push([R * Math.cos((a / 12) * Math.PI * 2), 3.6 + i * 1.24, R * Math.sin((a / 12) * Math.PI * 2)]);
    put(sp, tube(pts, 0.62, 6, 3), M.tin);
  }

  // screwdrivers
  const driver = (x: number, z: number, yaw: number, m: MeshStandardMaterial) => {
    const d = group(root, [x, 8, z], yaw);
    put(
      d,
      lathe(
        [
          [0, 0],
          [4.6, 0],
          [5, 1.2],
          [5, 10],
          [4.2, 14],
          [5.2, 22],
          [5.2, 52],
          [3.2, 58],
          [2, 60],
          [2, 61],
          [0, 61],
        ],
        28,
      ),
      m,
      [0, 0, 0],
      [0, 0, -90 * D],
    );
    put(
      d,
      lathe(
        [
          [0, 60],
          [1.5, 60],
          [1.5, 108],
          [0.7, 112],
          [0, 112],
        ],
        16,
      ),
      M.steel,
      [0, 0, 0],
      [0, 0, -90 * D],
    );
  };
  driver(-176, 34, -8, M.pink);
  driver(-168, 54, -14, M.cyan);

  // multimeter, leaning on its stand
  const mm = group(root, [26, 3, -250], 8);
  mm.scale.set(0.74, 0.74, 0.74);
  const mb = group(mm, [0, 74, 0]);
  mb.rotation.x = -20 * D;
  put(mb, slab(78, 152, 12, -34, 0, 4), M.yellow);
  put(mb, slab(64, 138, 7, -2, 1.2, 0.8), M.dark);
  put(
    mb,
    card(52, 24.4, 1.3),
    mat({ color: 0x0, emissive: 0xffffff, emissiveMap: image("meter.png"), emissiveIntensity: 60, roughness: 0.15 }),
    [0, 47, 0],
  );
  put(
    mb,
    lathe(
      [
        [0, 0],
        [17, 0],
        [16, 7],
        [0, 7.4],
      ],
      40,
    ),
    M.black,
    [0, -8, 1.2],
    [90 * D, 0, 0],
  );
  put(mb, slab(2, 14, 0.5, 8.4, 9, 0.2), M.white, [0, -2, 0]);
  for (const [x, m] of [
    [-17, M.red],
    [0, M.black],
    [17, M.red],
  ] as const)
    put(
      mb,
      lathe(
        [
          [3, 0],
          [6, 0],
          [6, 2.5],
          [3, 2.5],
        ],
        24,
      ),
      m,
      [x, -54, 1.2],
      [90 * D, 0, 0],
    );

  // oscilloscope
  const os = group(root, [-150, 3, -330], 16);
  put(os, slab(300, 170, 12, -110, 0, 4), M.white, [0, 92, 0]);
  put(os, slab(176, 118, 5, -2, 1.5, 0.6), M.black, [-48, 98, 0]);
  put(
    os,
    card(164, 102.5, 1.6),
    mat({ color: 0x0, emissive: 0xffffff, emissiveMap: image("scope.png"), emissiveIntensity: 420, roughness: 0.15 }),
    [-48, 98, 0],
  );
  for (let i = 0; i < 8; i++)
    put(
      os,
      lathe(
        [
          [0, 0],
          [9, 0],
          [8, 12],
          [0, 12.4],
        ],
        28,
      ),
      [M.dark, M.yellow, M.dark, M.cyan][i % 4]!,
      [66 + (i % 2) * 42, 150 - Math.floor(i / 2) * 32, 0],
      [90 * D, 0, 0],
    );
  for (let i = 0; i < 4; i++)
    put(
      os,
      lathe(
        [
          [4, 0],
          [7, 0],
          [7, 10],
          [4, 10],
        ],
        24,
      ),
      M.steel,
      [-110 + i * 34, 24, 0],
      [90 * D, 0, 0],
    );

  // part drawers
  const dc = group(root, [215, 3, -400], -14);
  put(dc, slab(290, 300, 6, -150, 0, 2), M.dark, [0, 150, 0]);
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 5; c++) {
      const x = -112 + c * 56,
        y = 28 + r * 48.5;
      put(
        dc,
        slab(51, 43, 3, -1, 6, 1),
        mat({
          color: [0xb9c7d6, 0x9fc6d2, 0xd8c08a, 0xb7abd4, 0xd9a7b8][(r * 2 + c * 3) % 5]!,
          roughness: 0.3,
          clearcoat: 0.6,
        }),
        [x, y, 0],
      );
      put(dc, slab(22, 4, 1.5, 6, 11, 1), M.white, [x, y + 4, 0]);
    }

  // soldering iron in its holder
  const si = group(root, [262, 3, -175], -30);
  put(si, slab(70, 110, 6, 0, 12, 2), M.dark, [0, 0, 0], UP);
  const coil: P3[] = [];
  for (let a = 0; a <= 120; a++) {
    const t = a / 120,
      r = 13 - t * 4;
    coil.push([r * Math.cos(t * 18 * Math.PI), 34 + t * 34 + r * 0.4 * Math.sin(t * 18 * Math.PI), 30 - t * 62]);
  }
  put(si, tube(coil, 1.1, 7, 3), M.steel);
  const ir = group(si, [0, 52, 0]);
  ir.rotation.x = 28 * D;
  put(
    ir,
    lathe(
      [
        [0, -60],
        [1.6, -54],
        [3.4, -40],
        [3.6, 0],
        [0, 0],
      ],
      24,
    ),
    M.steel,
    [0, 0, 0],
    [90 * D, 0, 0],
  );
  put(
    ir,
    lathe(
      [
        [0, 0],
        [8, 0],
        [9, 10],
        [8, 40],
        [10, 100],
        [8, 112],
        [0, 114],
      ],
      32,
    ),
    M.blue,
    [0, 0, 0],
    [90 * D, 0, 0],
  );

  // loose parts
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const BANDS = [M.red, M.black, M.brass, M.orange, M.lilac, M.green];
  const SPOTS: [number, number, number][] = [
    [-58, 60, 20],
    [-46, 68, 75],
    [-52, 76, 130],
    [-34, 62, 160],
    [100, 52, 35],
    [112, 62, 100],
    [30, 72, 15],
    [44, 66, 62],
    [96, 70, 150],
    [-16, 84, 8],
  ];
  for (let i = 0; i < SPOTS.length; i++) {
    const r = group(root, [SPOTS[i]![0], 4.4, SPOTS[i]![1]], SPOTS[i]![2] + rnd() * 10);
    if (i % 5 === 4) {
      put(
        r,
        lathe(
          [
            [0, 0],
            [2.9, 0],
            [2.9, 1],
            [2.5, 1],
            [2.5, 5],
            [1.8, 7],
            [0, 7.6],
          ],
          24,
        ),
        mat({ color: [0xff5f9e, 0x3fd0e8, 0xffd23f][i % 3]!, roughness: 0.12, transmission: 0.6, ior: 1.5 }),
        [0, 1.5, 0],
        [0, 0, -90 * D],
      );
      for (const z of [-1.2, 1.2])
        put(
          r,
          tube(
            [
              [0, 1.5, z],
              [-18, 0.3, z],
            ],
            0.28,
            6,
            2,
          ),
          M.tin,
        );
    } else {
      put(
        r,
        lathe(
          [
            [0.3, -3.3],
            [1.2, -3],
            [1.25, -1.9],
            [1, -1.4],
            [1, 1.4],
            [1.25, 1.9],
            [1.2, 3],
            [0.3, 3.3],
          ],
          18,
        ),
        mat({ color: 0xd9c39a, roughness: 0.4 }),
        [0, 0, 0],
        [0, 0, -90 * D],
      );
      for (let b = 0; b < 4; b++)
        put(
          r,
          lathe(
            [
              [1.02 + (b === 0 || b === 3 ? 0.24 : 0), -0.28],
              [1.04 + (b === 0 || b === 3 ? 0.24 : 0), 0.28],
            ],
            18,
          ),
          BANDS[(i + b * 2) % BANDS.length]!,
          [-2.3 + b * 1.5, 0, 0],
          [0, 0, -90 * D],
        );
      put(
        r,
        tube(
          [
            [-14, -0.9, 0],
            [-4, 0, 0],
            [4, 0, 0],
            [14, -0.9, 0],
          ],
          0.28,
          6,
          4,
        ),
        M.tin,
      );
    }
  }
}

interface Shot {
  position: P3;
  target: P3;
  fov: number;
  fStop: number;
  /** Light the M5 engraved in the CoreP4X's side. */
  side?: boolean;
}
export const SHOTS = {
  hero: { position: [-0.02, 1.18, 4.35], target: [-0.07, 0.42, 0], fov: 21, fStop: 1.25 },
  tab5: { position: [-1.5, 1.0, 2.9], target: [-0.46, 0.43, -0.05], fov: 23, fStop: 2.6 },
  corep4x: { position: [1.62, 0.6, 2.3], target: [0.64, 0.3, 0.1], fov: 19, fStop: 4, side: true },
} satisfies Record<string, Shot>;
/** The screens: assets/hw/<brand>-tab5.png and <brand>-corep4x.png. */
export type Brand = "pocketjs" | "threert";

export function studio(shot: keyof typeof SHOTS, brand: Brand) {
  const v: Shot = SHOTS[shot];
  const scene = new Scene();
  scene.environment = new HDRIEnvironment(image("brown_photostudio_02.exr", "linear"), 70, 2.5);
  const root = new Group();
  root.scale.set(0.01, 0.01, 0.01);
  scene.add(root);
  props(root);
  const a = group(root, [-46, 3, -6], 13),
    da = stand(a, 40, 12, [-34, 34], 12, 16);
  tab5(da, brand);
  const b = group(root, [64, 3, 14], -28),
    db = stand(b, 27, 23.5, [-14, 14], 2, 13);
  coreP4X(db, brand);
  // The window each glass reflects: the glass as the mirrored camera sees it, carried on past the glass. The
  // picture's frame is the glass's own, so where it falls on the glass does not depend on the shot.
  const eye = new Vector3(...v.position);
  const reflect = (g: Object3D, w: number, h: number, file: string, nits: number) => {
    g.updateWorldMatrix(true, false);
    const at = (x: number, y: number, z = 0) => g.localToWorld(new Vector3(x, y, z)),
      o = at(0, 0),
      n = at(0, 0, 100).sub(o).normalize();
    const mirrored = eye.clone().addScaledVector(n, -2 * eye.clone().sub(o).dot(n));
    const q = [
      [-w, -h],
      [w, -h],
      [w, h],
      [-w, h],
    ].map(([x, y]) => {
      const p = at(x! / 2, y! / 2);
      return p.clone().add(p.clone().sub(mirrored).multiplyScalar(2.2));
    });
    const card = new BufferGeometry().setData(
      q.flatMap(p => [p.x, p.y, p.z]),
      q.flatMap(() => [-n.x, -n.y, -n.z]),
      [0, 0, 1, 0, 1, 1, 0, 1],
      [0, 2, 1, 0, 3, 2],
    );
    put(
      scene,
      card,
      mat({
        color: 0x0,
        map: image(file),
        alphaTest: 0.5,
        emissive: 0xf2f6ff,
        emissiveMap: image(file),
        emissiveIntensity: nits,
        side: "double",
        specularIntensity: 0,
      }),
    );
  };
  reflect(da, 125, 77, "window-a.png", 800);
  reflect(db, 50, 50, "window-b.png", 800);
  if (v.side) {
    // the light the polished M5 reflects in a close-up of that side: just out of the picture, on the right
    const at = (x: number, y: number, z: number) => db.localToWorld(new Vector3(x, y, z)),
      o = at(27, -14.6, -17.5),
      n = at(127, -14.6, -17.5).sub(o).normalize(),
      seen = eye.clone().addScaledVector(n, -2 * eye.clone().sub(o).dot(n));
    const q = [
      [-23, -23],
      [-6, -23],
      [-6, -12],
      [-23, -12],
    ].map(([y, z]) => {
      const p = at(27, y!, z!);
      return p.clone().add(p.clone().sub(seen).multiplyScalar(0.235));
    });
    put(
      scene,
      new BufferGeometry().setData(
        q.flatMap(p => [p.x, p.y, p.z]),
        q.flatMap(() => [-n.x, -n.y, -n.z]),
        [0, 0, 1, 0, 1, 1, 0, 1],
        [0, 2, 1, 0, 3, 2],
      ),
      mat({
        color: 0x0,
        emissive: 0xf2f6ff,
        emissiveMap: image("sheen.png"),
        emissiveIntensity: 1150,
        side: "double",
        specularIntensity: 0,
      }),
    );
  }
  // USB-C lead into the Tab5's left side
  const lead = group(root, [-46, 3, -6], 13),
    yc = 4.2 + 40 * Math.cos(16 * D) + 12 * Math.sin(16 * D),
    py = yc - 6 * Math.sin(16 * D),
    pz = -6 * Math.cos(16 * D);
  put(
    lead,
    tube(
      [
        [-81, py, pz],
        [-92, py - 1, pz - 1],
        [-108, py - 14, pz - 10],
        [-128, 8, -34],
        [-165, 2.2, -70],
        [-250, 2.2, -90],
      ],
      1.9,
      14,
      12,
    ),
    M.black,
  );
  put(lead, slab(19, 10.6, 2.6, -3.2, 3.2, 1), M.black, [-73.5, py, pz]);
  put(lead, slab(6, 8.4, 1.2, -1.2, 1.2, 0.3), M.steel, [-64.5, py, pz]);

  // softboxes: key from the upper left, a warm rim from behind on the right, a low fill
  const box = (w: number, h: number, at: P3, color: number, nits: number) => {
    const m = put(root, card(w, h), mat({ color: 0x0, emissive: color, emissiveIntensity: nits }), at);
    m.lookAt(0, 0.3, 0);
  };
  box(620, 460, [-560, 720, 260], 0xfff4e6, 1100);
  box(300, 420, [560, 420, -260], 0xfff3e8, 1500);
  box(900, 300, [200, 900, -300], 0xe3edff, 420);

  const camera = new PerspectiveCamera(v.fov, 16 / 9, 0.05, 100);
  camera.position.set(...v.position);
  camera.lookAt(...v.target);
  camera.setManualExposure(7.2);
  camera.dof = {
    focusDistance:
      Math.hypot(v.position[0] - v.target[0], v.position[1] - v.target[1], v.position[2] - v.target[2]) - 0.04,
    fStop: v.fStop,
    sensorWidth: 36,
  };
  scene.add(camera);
  return {
    scene,
    camera,
    options: {
      name: `${shot}-${brand}`,
      width: 1280,
      height: 720,
      overrides: {
        post: { bloom: { intensity: 0.16 }, vignette: 0.28, colorGrading: { saturation: 1.06, contrast: 1.06 } },
      },
    },
  };
}
