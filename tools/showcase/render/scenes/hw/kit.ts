// Geometry helpers: everything in millimetres.
import earcut from "earcut";
import {
  BufferGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Texture,
  type MeshPhysicalMaterialParameters,
  type Object3D,
} from "@threert/scene";
export type P2 = [number, number];
export type P3 = [number, number, number];

/** A triangle soup with creased normals. */
export class Soup {
  p: number[] = [];
  uv: number[] = [];
  tri(a: P3, b: P3, c: P3, ua: P2 = [0, 0], ub: P2 = [0, 0], uc: P2 = [0, 0]) {
    this.p.push(...a, ...b, ...c);
    this.uv.push(...ua, ...ub, ...uc);
  }
  quad(a: P3, b: P3, c: P3, d: P3, ua: P2 = [0, 0], ub: P2 = [1, 0], uc: P2 = [1, 1], ud: P2 = [0, 1]) {
    this.tri(a, b, c, ua, ub, uc);
    this.tri(a, c, d, ua, uc, ud);
  }
  geometry(deg = 34): BufferGeometry {
    const p = this.p,
      n = p.length / 9,
      fn = new Float64Array(n * 3),
      len = new Float64Array(n),
      at = new Map<string, number[]>();
    for (let i = 0; i < n; i++) {
      const o = i * 9,
        ux = p[o + 3]! - p[o]!,
        uy = p[o + 4]! - p[o + 1]!,
        uz = p[o + 5]! - p[o + 2]!,
        vx = p[o + 6]! - p[o]!,
        vy = p[o + 7]! - p[o + 1]!,
        vz = p[o + 8]! - p[o + 2]!;
      const x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      fn.set([x, y, z], i * 3);
      len[i] = Math.hypot(x, y, z) || 1;
      for (let k = 0; k < 3; k++) {
        const q = key(p, o + k * 3);
        const l = at.get(q);
        if (l) l.push(i);
        else at.set(q, [i]);
      }
    }
    const cos = Math.cos((deg * Math.PI) / 180),
      nor = new Float32Array(n * 9);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 3; k++) {
        let x = 0,
          y = 0,
          z = 0;
        for (const j of at.get(key(p, i * 9 + k * 3))!)
          if (
            (fn[i * 3]! * fn[j * 3]! + fn[i * 3 + 1]! * fn[j * 3 + 1]! + fn[i * 3 + 2]! * fn[j * 3 + 2]!) /
              (len[i]! * len[j]!) >
            cos
          ) {
            x += fn[j * 3]!;
            y += fn[j * 3 + 1]!;
            z += fn[j * 3 + 2]!;
          }
        const l = Math.hypot(x, y, z) || 1;
        nor.set([x / l, y / l, z / l], i * 9 + k * 3);
      }
    const idx = new Uint32Array(n * 3);
    for (let i = 0; i < idx.length; i++) idx[i] = i;
    return new BufferGeometry().setData(p, nor, this.uv, idx);
  }
}
const key = (p: number[], o: number) =>
  `${Math.round(p[o]! * 500)},${Math.round(p[o + 1]! * 500)},${Math.round(p[o + 2]! * 500)}`;

export function rrect(w: number, h: number, r: number, n = 8): P2[] {
  const out: P2[] = [],
    R = Math.min(r, w / 2, h / 2);
  for (const [sx, sy, a0] of [
    [1, 1, 0],
    [-1, 1, 90],
    [-1, -1, 180],
    [1, -1, 270],
  ] as const)
    for (let i = 0; i <= n; i++) {
      const a = ((a0 + (90 * i) / n) * Math.PI) / 180;
      out.push([sx * (w / 2 - R) + R * Math.cos(a), sy * (h / 2 - R) + R * Math.sin(a)]);
    }
  return out;
}
/** Rings (same point count, counter-clockwise, back to front) joined by walls; convex caps. */
export function loft(
  rings: { pts: P2[]; z: number }[],
  capBack = true,
  capFront = true,
  size: P2 = [1, 1],
  skip: (ring: number, i: number) => boolean = () => false,
): Soup {
  const s = new Soup(),
    uv = (q: P2): P2 => [q[0] / size[0] + 0.5, q[1] / size[1] + 0.5];
  const at = (r: { pts: P2[]; z: number }, i: number): P3 => {
    const q = r.pts[i % r.pts.length]!;
    return [q[0], q[1], r.z];
  };
  for (let k = 0; k + 1 < rings.length; k++) {
    const a = rings[k]!,
      b = rings[k + 1]!;
    for (let i = 0; i < a.pts.length; i++)
      if (!skip(k, i))
        s.quad(
          at(a, i),
          at(a, i + 1),
          at(b, i + 1),
          at(b, i),
          uv(a.pts[i]!),
          uv(a.pts[(i + 1) % a.pts.length]!),
          uv(b.pts[(i + 1) % a.pts.length]!),
          uv(b.pts[i]!),
        );
  }
  const cap = (r: { pts: P2[]; z: number }, front: boolean) => {
    for (let i = 1; i + 1 < r.pts.length; i++) {
      const t: [P3, P3, P3] = [at(r, 0), at(r, i), at(r, i + 1)],
        u: [P2, P2, P2] = [uv(r.pts[0]!), uv(r.pts[i]!), uv(r.pts[i + 1]!)];
      if (front) s.tri(...t, ...u);
      else s.tri(t[0], t[2], t[1], u[0], u[2], u[1]);
    }
  };
  if (capBack) cap(rings[0]!, false);
  if (capFront) cap(rings[rings.length - 1]!, true);
  return s;
}
/** A rounded slab from z0 (back) to z1 (front) with bevelled edges. */
export function slab(w: number, h: number, r: number, z0: number, z1: number, bevel = 0.4, n = 8): BufferGeometry {
  const ring = (inset: number, z: number) => ({
    pts: rrect(w - 2 * inset, h - 2 * inset, Math.max(0.01, r - inset), n),
    z,
  });
  const b = Math.min(bevel, (z1 - z0) / 2.2),
    m = 0.293 * b;
  return loft(
    [ring(b, z0), ring(m, z0 + m), ring(0, z0 + b), ring(0, z1 - b), ring(m, z1 - m), ring(b, z1)],
    true,
    true,
    [w, h],
  ).geometry(48);
}
/** A profile in (z, y) extruded along x, centred. */
export function prism(profile: P2[], width: number): BufferGeometry {
  const s = new Soup(),
    h = width / 2,
    area = profile.reduce((a, q, i) => {
      const r = profile[(i + 1) % profile.length]!;
      return a + q[0] * r[1] - r[0] * q[1];
    }, 0),
    pts = area > 0 ? profile : [...profile].reverse();
  const L: P3[] = pts.map(q => [-h, q[1], q[0]]),
    R: P3[] = pts.map(q => [h, q[1], q[0]]);
  let d = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length,
      e = Math.hypot(pts[j]![0] - pts[i]![0], pts[j]![1] - pts[i]![1]);
    s.quad(
      L[i]!,
      R[i]!,
      R[j]!,
      L[j]!,
      [0, pts[i]![1] / 12],
      [1, pts[i]![1] / 12],
      [1, pts[j]![1] / 12],
      [0, pts[j]![1] / 12],
    );
    d += e;
  }
  const t = earcut(pts.flat());
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [t[i]!, t[i + 1]!, t[i + 2]!],
      u = (k: number): P2 => [pts[k]![0] / 60, pts[k]![1] / 12];
    const flip =
      (pts[b]![0] - pts[a]![0]) * (pts[c]![1] - pts[a]![1]) - (pts[c]![0] - pts[a]![0]) * (pts[b]![1] - pts[a]![1]) > 0;
    const [b2, c2] = flip ? [b, c] : [c, b];
    s.tri(L[a]!, L[b2]!, L[c2]!, u(a), u(b2), u(c2));
    s.tri(R[a]!, R[c2]!, R[b2]!, u(a), u(c2), u(b2));
  }
  return s.geometry(20);
}
/** A tube through points (Catmull-Rom). */
export function tube(pts: P3[], r: number, seg = 12, steps = 14): BufferGeometry {
  const c: P3[] = [],
    g = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i + 1 < pts.length; i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps,
        q: number[] = [];
      for (let a = 0; a < 3; a++) {
        const [p0, p1, p2, p3] = [g(i - 1)[a]!, g(i)[a]!, g(i + 1)[a]!, g(i + 2)[a]!];
        q.push(
          0.5 *
            (2 * p1 +
              (p2 - p0) * t +
              (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
              (3 * p1 - p0 - 3 * p2 + p3) * t * t * t),
        );
      }
      c.push(q as P3);
    }
  c.push(pts[pts.length - 1]!);
  const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    norm = (a: P3): P3 => {
      const l = Math.hypot(...a) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
    cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let t0 = norm(sub(c[1]!, c[0]!)),
    u = norm(cross(t0, Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const rings = c.map((q, i) => {
    const t = norm(sub(c[Math.min(c.length - 1, i + 1)]!, c[Math.max(0, i - 1)]!));
    const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2];
    u = norm([u[0] - d * t[0], u[1] - d * t[1], u[2] - d * t[2]]);
    const v = cross(t, u);
    return Array.from({ length: seg }, (_, k): P3 => {
      const a = (k / seg) * Math.PI * 2,
        x = Math.cos(a) * r,
        y = Math.sin(a) * r;
      return [q[0] + u[0] * x + v[0] * y, q[1] + u[1] * x + v[1] * y, q[2] + u[2] * x + v[2] * y];
    });
  });
  const s = new Soup();
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < seg; k++)
      s.quad(rings[i]![k]!, rings[i]![(k + 1) % seg]!, rings[i + 1]![(k + 1) % seg]!, rings[i + 1]![k]!);
  for (const [r0, f] of [
    [rings[0]!, false],
    [rings[rings.length - 1]!, true],
  ] as const)
    for (let k = 1; k + 1 < seg; k++) f ? s.tri(r0[0]!, r0[k]!, r0[k + 1]!) : s.tri(r0[0]!, r0[k + 1]!, r0[k]!);
  return s.geometry(60);
}
/** A solid of revolution about y: [radius, y] from bottom to top. */
export function lathe(profile: P2[], seg = 40): BufferGeometry {
  const s = new Soup();
  for (let i = 0; i + 1 < profile.length; i++)
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2,
        b = ((k + 1) / seg) * Math.PI * 2,
        q = (p: P2, t: number): P3 => [p[0] * Math.cos(t), p[1], -p[0] * Math.sin(t)],
        p = profile[i]!,
        r = profile[i + 1]!;
      s.quad(q(p, a), q(p, b), q(r, b), q(r, a), [k / seg, 0], [(k + 1) / seg, 0], [(k + 1) / seg, 1], [k / seg, 1]);
    }
  return s.geometry(34);
}
/** A flat picture at z, u to the right and v up. */
export function card(w: number, h: number, z = 0): BufferGeometry {
  const s = new Soup(),
    x = w / 2,
    y = h / 2;
  s.quad([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]);
  return s.geometry();
}

export const image = (name: string, space: "srgb" | "linear" = "srgb") => new Texture(`assets/hw/${name}`, space);
let mats = 0;
export const mat = (o: MeshPhysicalMaterialParameters) => new MeshPhysicalMaterial({ name: `m${mats++}`, ...o });
export function put(
  parent: Object3D,
  g: BufferGeometry,
  m: MeshStandardMaterial,
  at: P3 = [0, 0, 0],
  rot: P3 = [0, 0, 0],
): Mesh {
  const o = new Mesh(g, m);
  o.position.set(...at);
  o.rotation.set(...rot);
  parent.add(o);
  return o;
}
export function group(parent: Object3D, at: P3 = [0, 0, 0], yaw = 0): Group {
  const g = new Group();
  g.position.set(...at);
  g.rotation.y = (yaw * Math.PI) / 180;
  parent.add(g);
  return g;
}

/** A cover glass from z1 (front) back to z0: the front edge rounded over `edge` (2.5D glass), a closed solid. */
export function pane(w: number, h: number, r: number, z0: number, z1: number, edge: number): BufferGeometry {
  const ring = (inset: number, z: number) => ({
      pts: rrect(w - 2 * inset, h - 2 * inset, Math.max(0.05, r - inset), 14),
      z,
    }),
    rings = [ring(0.06, z0), ring(0, z0 + 0.06)];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    rings.push(ring(edge * (1 - Math.cos(a)) * 1.6, z1 - edge * (1 - Math.sin(a))));
  }
  return loft(rings, true, true, [w, h]).geometry(50);
}
/** A flat frame facing +z: what is between an outer and an inner rounded rectangle. */
export function frame(
  w: number,
  h: number,
  r: number,
  iw: number,
  ih: number,
  ir: number,
  z: number,
  dx = 0,
): BufferGeometry {
  const a = rrect(w, h, r, 8),
    b = rrect(iw, ih, ir, 8),
    s = new Soup();
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    s.quad(
      [a[i]![0], a[i]![1], z],
      [a[j]![0], a[j]![1], z],
      [b[j]![0] + dx, b[j]![1], z],
      [b[i]![0] + dx, b[i]![1], z],
    );
  }
  return s.geometry();
}

/** A slab as `slab` makes it, its flat +x wall engraved: `glyphs` are counter-clockwise outlines in (y, z). Returns the
 *  body, and the recess (chamfer, walls and floor) as a surface of its own. */
export function engraved(
  w: number,
  h: number,
  r: number,
  z0: number,
  z1: number,
  bevel: number,
  glyphs: P2[][],
  depth: number,
  chamfer: number,
): { body: BufferGeometry; recess: BufferGeometry } {
  const n = 8,
    ring = (inset: number, z: number) => ({ pts: rrect(w - 2 * inset, h - 2 * inset, r - inset, n), z }),
    m = 0.293 * bevel,
    last = 4 * (n + 1) - 1;
  const body = loft(
    [ring(bevel, z0), ring(m, z0 + m), ring(0, z0 + bevel), ring(0, z1 - bevel), ring(m, z1 - m), ring(bevel, z1)],
    true,
    true,
    [w, h],
    (k, i) => k === 2 && i === last,
  );
  const x = w / 2,
    Y = h / 2 - r,
    lo = z0 + bevel,
    hi = z1 - bevel,
    recess = new Soup();
  // an outline moved out by d (mitred)
  const grow = (g: P2[], d: number): P2[] =>
    g.map((p, i) => {
      const a = g[(i + g.length - 1) % g.length]!,
        b = g[(i + 1) % g.length]!,
        u = [p[0] - a[0], p[1] - a[1]],
        v = [b[0] - p[0], b[1] - p[1]],
        lu = Math.hypot(u[0]!, u[1]!),
        lv = Math.hypot(v[0]!, v[1]!),
        nu = [u[1]! / lu, -u[0]! / lu],
        nv = [v[1]! / lv, -v[0]! / lv],
        k = d / Math.max(0.35, 1 + nu[0]! * nv[0]! + nu[1]! * nv[1]!);
      return [p[0] + (nu[0]! + nv[0]!) * k, p[1] + (nu[1]! + nv[1]!) * k];
    });
  const fill = (s: Soup, rings: P2[][], at: number) => {
    const flat = rings.flat(),
      holes: number[] = [];
    let c = 0;
    for (const q of rings.slice(0, -1)) {
      c += q.length;
      holes.push(c);
    }
    const t = earcut(flat.flat(), holes);
    for (let i = 0; i < t.length; i += 3) {
      const [a, b, d] = [flat[t[i]!]!, flat[t[i + 1]!]!, flat[t[i + 2]!]!],
        ccw = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]) > 0,
        v = (q: P2): P3 => [at, q[0], q[1]];
      s.tri(v(a), v(ccw ? b : d), v(ccw ? d : b));
    }
  };
  const wide = glyphs.map(g => grow(g, chamfer));
  fill(
    body,
    [
      [
        [-Y, lo],
        [Y, lo],
        [Y, hi],
        [-Y, hi],
      ],
      ...wide,
    ],
    x,
  );
  glyphs.forEach((g, k) => {
    for (const [A, xa, B, xb] of [
      [wide[k]!, x, g, x - chamfer],
      [g, x - chamfer, g, x - depth],
    ] as const)
      for (let i = 0; i < g.length; i++) {
        const j = (i + 1) % g.length;
        recess.quad([xa, ...A[i]!], [xa, ...A[j]!], [xb, ...B[j]!], [xb, ...B[i]!]);
      }
    fill(recess, [g], x - depth);
  });
  return { body: body.geometry(40), recess: recess.geometry(28) };
}
