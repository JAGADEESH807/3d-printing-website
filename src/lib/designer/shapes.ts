import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import type { BaseShapeType } from "./types";

type Pt = [number, number];

/** Keeps track of WASM objects so they can all be freed at once. */
export class Scope {
  private items: { delete(): void }[] = [];
  t<T extends { delete(): void }>(x: T): T {
    this.items.push(x);
    return x;
  }
  free() {
    for (const x of this.items.splice(0)) {
      try {
        x.delete();
      } catch {
        /* already freed */
      }
    }
  }
}

export interface Geo {
  wasm: ManifoldToplevel;
  s: Scope;
}

const ROUND = "Round" as const;

function poly(g: Geo, pts: Pt[]): CrossSection {
  // Positive fill rule: outlines must run counter-clockwise.
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] - pts[i][0]) * (pts[j][1] + pts[i][1]);
  return g.s.t(new g.wasm.CrossSection([a < 0 ? [...pts].reverse() : pts]));
}

function circle(g: Geo, r: number, x = 0, y = 0, segments = 64): CrossSection {
  return g.s.t(g.s.t(g.wasm.CrossSection.circle(r, segments)).translate([x, y]));
}

function rect(g: Geo, w: number, h: number, x = 0, y = 0): CrossSection {
  return g.s.t(g.s.t(g.wasm.CrossSection.square([w, h], true)).translate([x, y]));
}

/** Ellipse with radii rx, ry, turned by rot degrees, centred at x, y. */
function ell(g: Geo, rx: number, ry: number, x = 0, y = 0, rot = 0, segments = 64): CrossSection {
  let cs = g.s.t(g.s.t(g.wasm.CrossSection.circle(1, segments)).scale([rx, ry]));
  if (rot) cs = g.s.t(cs.rotate(rot));
  return g.s.t(cs.translate([x, y]));
}

function union(g: Geo, parts: CrossSection[]): CrossSection {
  return g.s.t(g.wasm.CrossSection.union(parts));
}

function difference(g: Geo, a: CrossSection, b: CrossSection): CrossSection {
  return g.s.t(g.wasm.CrossSection.difference(a, b));
}

/** Rounds convex corners (opening) and concave corners (closing). */
function soften(g: Geo, cs: CrossSection, convex: number, concave = 0): CrossSection {
  let out = cs;
  if (convex > 0) out = g.s.t(g.s.t(out.offset(-convex, ROUND, 2, 48)).offset(convex, ROUND, 2, 48));
  if (concave > 0) out = g.s.t(g.s.t(out.offset(concave, ROUND, 2, 48)).offset(-concave, ROUND, 2, 48));
  return out;
}

/** Scales and centres a shape so its bounding box is exactly w × h around the origin. */
function fit(g: Geo, cs: CrossSection, w: number, h: number): CrossSection {
  const b = cs.bounds();
  const bw = b.max[0] - b.min[0];
  const bh = b.max[1] - b.min[1];
  const centred = g.s.t(cs.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2]));
  return g.s.t(centred.scale([w / bw, h / bh]));
}

function heartPoints(n = 120): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([x, y]);
  }
  // Parametric curve runs clockwise; CrossSection wants counter-clockwise.
  return pts.reverse();
}

function starPoints(points: number, outer: number, inner: number, rotation = 90): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((rotation + (i * 180) / points) * Math.PI) / 180;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
}

/** The keychain's main body outline. */
export function baseShape(g: Geo, shape: { type: BaseShapeType; width: number; height: number; cornerRadius?: number; points?: number }): CrossSection {
  const { width: w, height: h } = shape;
  switch (shape.type) {
    case "roundedRect": {
      const r = Math.min(shape.cornerRadius ?? 4, w / 2 - 0.01, h / 2 - 0.01);
      return g.s.t(rect(g, w - 2 * r, h - 2 * r).offset(r, ROUND, 2, 64));
    }
    case "circle":
      return fit(g, circle(g, 10, 0, 0, 128), w, w);
    case "oval":
      return fit(g, circle(g, 10, 0, 0, 128), w, h);
    case "hexagon":
      return fit(g, soften(g, poly(g, starPoints(3, 10, 10, 0)), 1.5), w, h);
    case "heart":
      return fit(g, soften(g, poly(g, heartPoints()), 0, 1.5), w, h);
    case "star": {
      const n = shape.points ?? 5;
      return fit(g, soften(g, poly(g, starPoints(n, 10, n === 5 ? 4.6 : 5.6)), 0.9, 0.5), w, h);
    }
    case "tree": {
      // Three stacked tiers and a trunk, softened so tips are printable.
      const tiers = [
        poly(g, [[-10, -4], [10, -4], [0, 6]]),
        poly(g, [[-8, 1], [8, 1], [0, 10]]),
        poly(g, [[-6, 5.5], [6, 5.5], [0, 14]]),
      ];
      const trunk = rect(g, 4, 4, 0, -5.5);
      return fit(g, soften(g, union(g, [...tiers, trunk]), 0.8, 0.4), w, h);
    }
    case "tag": {
      const notch = Math.min(h / 2, w * 0.25);
      const pts: Pt[] = [
        [-w / 2, 0],
        [-w / 2 + notch, -h / 2],
        [w / 2, -h / 2],
        [w / 2, h / 2],
        [-w / 2 + notch, h / 2],
      ];
      const r = Math.min(shape.cornerRadius ?? 3, h / 4);
      return soften(g, poly(g, pts), r);
    }
    case "bone": {
      const r = h * 0.28;
      const shaft = rect(g, w - 2 * r, h * 0.55);
      const knobs = [
        circle(g, r, -w / 2 + r, h / 2 - r),
        circle(g, r, -w / 2 + r, -h / 2 + r),
        circle(g, r, w / 2 - r, h / 2 - r),
        circle(g, r, w / 2 - r, -h / 2 + r),
      ];
      return soften(g, union(g, [shaft, ...knobs]), 0, 1.2);
    }
    case "house": {
      // Roof and walls, like a little home.
      const pts: Pt[] = [[-10, -8], [10, -8], [10, 2], [12, 2], [0, 10], [-12, 2], [-10, 2]];
      return fit(g, soften(g, poly(g, pts), 1.2, 0.6), w, h);
    }
    case "cloud": {
      const puffs = [circle(g, 5, -7, -1.5), circle(g, 6.5, -1.5, 2), circle(g, 5.5, 5, 1), circle(g, 4.5, 9.5, -2.5), rect(g, 20, 6, 1, -4.5)];
      return fit(g, soften(g, union(g, puffs), 0, 1.2), w, h);
    }
    case "shield": {
      const pts: Pt[] = [[-10, 10], [0, 11.5], [10, 10], [10, 0], [7, -7], [0, -11.5], [-7, -7], [-10, 0]];
      return fit(g, soften(g, poly(g, pts), 1.5, 0.5), w, h);
    }
    case "puzzle": {
      // A jigsaw piece: knob on the right, socket on the left. Two make a pair.
      const r = h * 0.16;
      const body = rect(g, w - 2 * r - 1, h, -r - 0.5, 0);
      const knob = circle(g, r, w / 2 - r, 0);
      const neck = rect(g, r * 1.2, r * 1.1, w / 2 - 2 * r - 0.5, 0);
      const socket = circle(g, r + 0.3, -w / 2 + r - 0.5, 0);
      return soften(g, difference(g, union(g, [body, knob, neck]), socket), 0.8, 0.8);
    }
    case "dogtag": {
      // Military-style tag: rounded ends with notched corners.
      const pts: Pt[] = [[-w / 2, -h * 0.3], [-w / 2 + h * 0.2, -h / 2], [w / 2 - h * 0.2, -h / 2], [w / 2, -h * 0.3], [w / 2, h * 0.3], [w / 2 - h * 0.2, h / 2], [-w / 2 + h * 0.2, h / 2], [-w / 2, h * 0.3]];
      return soften(g, poly(g, pts), Math.min(4, h * 0.18), 0);
    }
    case "ghost": {
      // Round head, straight sides and a scalloped hem.
      const hem = [-6.67, 0, 6.67].map((x) => circle(g, 3.34, x, -8));
      return fit(g, soften(g, union(g, [circle(g, 10, 0, 2), rect(g, 20, 10, 0, -3), ...hem]), 0.6, 0.8), w, h);
    }
    case "cat": {
      // Lucky-cat head: round face with two pointed ears.
      const ears = [poly(g, [[-9.5, 2], [-8.5, 12.5], [-1.5, 7.5]]), poly(g, [[9.5, 2], [8.5, 12.5], [1.5, 7.5]])];
      return fit(g, soften(g, union(g, [ell(g, 10.5, 9, 0, 0), ...ears]), 1, 1.2), w, h);
    }
    case "dog": {
      // Puppy head with floppy ears.
      const ears = [ell(g, 3.6, 7, -9, 0, -18), ell(g, 3.6, 7, 9, 0, 18)];
      return fit(g, soften(g, union(g, [ell(g, 9, 9.5, 0, 0), ...ears]), 0.6, 1.2), w, h);
    }
    case "dino": {
      // Cute dinosaur facing right: big head, round body, tail and back spikes.
      const head = ell(g, 6.5, 5.5, 3.5, 6.5);
      const body = ell(g, 8, 7, -1, -3);
      const tail = poly(g, [[-6, -8.5], [-15, -9], [-7, -1.5]]);
      const legs = [rect(g, 3.5, 4, -4.5, -9), rect(g, 3.5, 4, 3, -9)];
      const spikes = [poly(g, [[-2, 8], [-5, 12], [0, 10.5]]), poly(g, [[-5, 3], [-9.5, 6.5], [-3, 6.5]]), poly(g, [[-7.5, -2], [-12, 1], [-6, 2]])];
      return fit(g, soften(g, union(g, [head, body, tail, ...legs, ...spikes]), 0.6, 1.2), w, h);
    }
    case "astronaut": {
      // Big round helmet on a small suit.
      const helmet = circle(g, 9, 0, 3);
      const suit = g.s.t(rect(g, 12, 7, 0, -8).offset(2, ROUND, 2, 32));
      const pack = [ell(g, 2.2, 3.2, -8.5, -5), ell(g, 2.2, 3.2, 8.5, -5)];
      return fit(g, soften(g, union(g, [helmet, suit, ...pack]), 0.5, 1), w, h);
    }
    case "ninja": {
      // Round head with spiky hair on top.
      const head = circle(g, 9, 0, 0);
      const spikes = [poly(g, [[-8.5, 3], [-11.5, 7.5], [-5, 7]]), poly(g, [[-6, 6], [-5, 12], [0, 8.5]]), poly(g, [[-1, 8.5], [3, 12.5], [5, 7]]), poly(g, [[4.5, 6.5], [10.5, 8.5], [8.5, 3]])];
      return fit(g, soften(g, union(g, [head, ...spikes]), 0.6, 0.8), w, h);
    }
    case "fox": {
      // Kitsune mask: wide cheeks, tall ears, pointed chin.
      const pts: Pt[] = [[-10, 5], [-9, 13], [-3.5, 7.5], [3.5, 7.5], [9, 13], [10, 5], [9, -2], [3, -8], [0, -9.5], [-3, -8], [-9, -2]];
      return fit(g, soften(g, poly(g, pts), 1, 0.8), w, h);
    }
    case "paw": {
      // Big paw print as one solid piece: toes joined to the pad.
      const toes = [ell(g, 3, 3.5, -8, 3, 20), ell(g, 3.2, 3.8, -3, 7.5, 5), ell(g, 3.2, 3.8, 3, 7.5, -5), ell(g, 3, 3.5, 8, 3, -20)];
      const pad = ell(g, 8, 6.5, 0, -4);
      const joined = g.s.t(g.s.t(union(g, [pad, ...toes]).offset(2.2, ROUND, 2, 48)).offset(-1.2, ROUND, 2, 48));
      return fit(g, joined, w, h);
    }
    case "controller": {
      // Game pad: wide body with two grips.
      const body = g.s.t(rect(g, 18, 8, 0, 1.5).offset(3, ROUND, 2, 48));
      const grips = [ell(g, 4.5, 6.5, -8.5, -3.5, -25), ell(g, 4.5, 6.5, 8.5, -3.5, 25)];
      return fit(g, soften(g, union(g, [body, ...grips]), 0.5, 1.5), w, h);
    }
    case "rings": {
      // Two overlapping rings with a gem on top (solid, so text fits across).
      const gem = poly(g, [[-3, 9], [3, 9], [4.2, 11], [0, 14.5], [-4.2, 11]]);
      return fit(g, soften(g, union(g, [circle(g, 8.5, -5, 0), circle(g, 8.5, 5, 0), rect(g, 2, 3, 0, 8.5), gem]), 0.5, 1.5), w, h);
    }
    case "rakhi": {
      // Flower centre with a thread loop on each side.
      const petals: CrossSection[] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        petals.push(circle(g, 2.2, 7 * Math.cos(a), 7 * Math.sin(a), 32));
      }
      const sides = [ell(g, 6, 3.2, -12, 0), ell(g, 6, 3.2, 12, 0)];
      return fit(g, soften(g, union(g, [circle(g, 7.5), ...petals, ...sides]), 0.4, 1), w, h);
    }
    case "lotus": {
      const petals = [ell(g, 3.6, 8, 0, 3), ell(g, 3.3, 7, -4.5, 1.5, 32), ell(g, 3.3, 7, 4.5, 1.5, -32), ell(g, 3, 6, -8.5, -1, 62), ell(g, 3, 6, 8.5, -1, -62)];
      const base = ell(g, 11, 2.6, 0, -4.5);
      return fit(g, soften(g, union(g, [...petals, base]), 0.5, 1), w, h);
    }
    case "diya": {
      // Oil lamp bowl with a flame.
      const bowl = difference(g, ell(g, 12, 7, 0, 0), rect(g, 30, 10, 0, 5));
      const rim = g.s.t(rect(g, 24, 1.6, 0, 0.3).offset(0.6, ROUND, 2, 24));
      const flame = poly(g, [[0, 12], [2.2, 8.5], [3.4, 5.2], [2.8, 2.6], [1, 1.2], [-1, 1.2], [-2.8, 2.6], [-3.4, 5.2], [-2.2, 8.5]]);
      return fit(g, soften(g, union(g, [bowl, rim, flame]), 0.8, 1), w, h);
    }
    case "gradcap": {
      const board = poly(g, [[-13, 5], [0, 11], [13, 5], [0, -1]]);
      const band = g.s.t(rect(g, 13, 6, 0, -2.5).offset(1, ROUND, 2, 24));
      const tassel = union(g, [rect(g, 1.6, 9, 11.2, 0.5), poly(g, [[9.7, -4], [12.7, -4], [13.2, -7], [9.2, -7]])]);
      return fit(g, soften(g, union(g, [board, band, tassel]), 0.5, 0.8), w, h);
    }
    case "books": {
      // A stack of three books.
      const book = (bw: number, x: number, y: number) => g.s.t(rect(g, bw - 2, 3.2, x, y).offset(1, ROUND, 2, 24));
      return fit(g, soften(g, union(g, [book(24, 0, -5.5), book(21, 1, 0), book(18, -1, 5.5)]), 0.3, 0.6), w, h);
    }
    case "dome": {
      // Rounded-top badge, like a tent or mountain window.
      const top = difference(g, circle(g, 11, 0, 0, 96), rect(g, 30, 15, 0, -7.5));
      const bottom = g.s.t(rect(g, 18, 8, 0, -3).offset(2, ROUND, 2, 32));
      return fit(g, union(g, [top, bottom]), w, h);
    }
    case "crescent": {
      // Moon crescent opening to the right (thin tips are rounded off).
      const moon = difference(g, circle(g, 11, 0, 0, 96), circle(g, 8.5, 5, 2, 96));
      return fit(g, soften(g, moon, 1.2, 0), w, h);
    }
    case "flower": {
      // Five round petals (hibiscus) around a centre.
      const petals: CrossSection[] = [];
      for (let i = 0; i < 5; i++) {
        const a = Math.PI / 2 + (i * 2 * Math.PI) / 5;
        petals.push(circle(g, 5.2, 6 * Math.cos(a), 6 * Math.sin(a), 48));
      }
      return fit(g, soften(g, union(g, [circle(g, 7), ...petals]), 0.5, 1.2), w, h);
    }
    case "pumpkin": {
      const lobes = [ell(g, 6, 8, -5, -1), ell(g, 6, 8, 5, -1), ell(g, 6.5, 8.5, 0, -1)];
      const stem = g.s.t(rect(g, 2.6, 4, 0.8, 8).offset(0.5, ROUND, 2, 16));
      return fit(g, soften(g, union(g, [...lobes, stem]), 0.5, 1.2), w, h);
    }
    case "gear": {
      const teeth: CrossSection[] = [];
      for (let i = 0; i < 10; i++) teeth.push(g.s.t(rect(g, 3.4, 4, 0, 9.6).rotate(i * 36)));
      return fit(g, soften(g, union(g, [circle(g, 9.5, 0, 0, 96), ...teeth]), 0.5, 0.6), w, h);
    }
    case "guitar": {
      // Acoustic guitar standing up, body at the bottom.
      const body = union(g, [circle(g, 6.5, 0, -6, 64), circle(g, 5, 0, 2, 64)]);
      const neck = rect(g, 2.4, 10, 0, 11);
      const head = g.s.t(rect(g, 3.6, 3.6, 0, 17).offset(0.5, ROUND, 2, 16));
      return fit(g, soften(g, union(g, [body, neck, head]), 0.4, 1.4), w, h);
    }
    case "car": {
      const bodyPts: Pt[] = [[-12, -3], [12, -3], [12, 1.5], [7, 2.5], [4, 7], [-5, 7], [-8, 2.5], [-12, 1.5]];
      const wheels = [circle(g, 3.2, -7, -3.2), circle(g, 3.2, 7, -3.2)];
      return fit(g, soften(g, union(g, [poly(g, bodyPts), ...wheels]), 1, 0.8), w, h);
    }
    case "bike": {
      // Motorbike side view: two wheels, tank and seat.
      const wheels = [circle(g, 4.5, -8, -3), circle(g, 4.5, 8, -3)];
      const frame = poly(g, [[-8, -1], [-3, 4.5], [5, 5], [9, 2.5], [8, -1], [0, -3]]);
      const bars = rect(g, 2, 4.5, 6.8, 5.5);
      return fit(g, soften(g, union(g, [...wheels, frame, bars]), 0.6, 1.4), w, h);
    }
    case "mug": {
      const cup = g.s.t(rect(g, 15, 16, -2.5, 0).offset(1.5, ROUND, 2, 32));
      const handle = difference(g, circle(g, 5, 6, 0), circle(g, 2.6, 6, 0));
      return fit(g, union(g, [cup, handle]), w, h);
    }
    case "suitcase": {
      const box = g.s.t(rect(g, 22, 13, 0, -1).offset(2, ROUND, 2, 32));
      const handle = difference(g, g.s.t(rect(g, 9, 6, 0, 8).offset(1, ROUND, 2, 16)), rect(g, 6, 4, 0, 7.5));
      return fit(g, union(g, [box, handle]), w, h);
    }
    case "bird": {
      // Parrot sitting on a branch: round head, body and long tail.
      const head = circle(g, 6, 2, 7);
      const beak = poly(g, [[7, 9], [10.5, 6.5], [7, 3.5]]);
      const body = ell(g, 6.5, 8, -0.5, -2, -15);
      const tail = poly(g, [[-4, -6], [-7, -15], [-2, -14], [1, -8]]);
      const branch = g.s.t(rect(g, 22, 2.6, -1, -10).offset(0.6, ROUND, 2, 16));
      return fit(g, soften(g, union(g, [head, beak, body, tail, branch]), 0.6, 1.2), w, h);
    }
    case "outline":
      // Built around the text by the engine; this is only a fallback.
      return g.s.t(rect(g, w - 8, h - 8).offset(4, ROUND, 2, 48));
  }
}

/* --------------------------------------------------------------- decorations */

export interface DecorationDef {
  id: string;
  name: string;
  /** Builds the outline at unit size 10 mm, centred on the origin. */
  build: (g: Geo) => CrossSection;
}

const deco = (id: string, name: string, build: (g: Geo) => CrossSection): DecorationDef => ({ id, name, build });

export const DECORATIONS: DecorationDef[] = [
  deco("heart", "Heart", (g) => fit(g, poly(g, heartPoints()), 10, 9)),
  deco("star", "Star", (g) => fit(g, soften(g, poly(g, starPoints(5, 10, 4.6)), 0.6), 10, 9.5)),
  deco("sparkle", "Sparkle", (g) => fit(g, soften(g, poly(g, starPoints(4, 10, 2.8)), 0, 1), 10, 10)),
  deco("snowflake", "Snowflake", (g) => {
    const arms: CrossSection[] = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 60;
      arms.push(g.s.t(rect(g, 1.3, 9.6, 0, 4.8).rotate(a)));
      // Little branches on each arm.
      for (const side of [-1, 1]) {
        arms.push(g.s.t(g.s.t(g.s.t(rect(g, 1.1, 3, 0, 1.5).rotate(side * 45)).translate([0, 5])).rotate(a)));
      }
    }
    arms.push(circle(g, 1.6));
    return fit(g, union(g, arms), 10, 10 * (Math.sqrt(3) / 2) * 1.12);
  }),
  deco("balloon", "Balloon", (g) => {
    const body = g.s.t(circle(g, 4, 0, 1.5, 64).scale([0.85, 1]));
    const knot = poly(g, [[-1.2, -3], [1.2, -3], [0, -2]]);
    return fit(g, union(g, [body, knot]), 7, 10);
  }),
  deco("cake", "Cake", (g) => {
    const parts = [rect(g, 10, 3.6, 0, -3.2), rect(g, 7, 3, 0, 0), rect(g, 1.4, 2.6, 0, 2.6), circle(g, 1, 0, 4.4, 24)];
    return fit(g, soften(g, union(g, parts), 0.3), 10, 10);
  }),
  deco("gift", "Gift", (g) => {
    const box = rect(g, 9, 6.4, 0, -1.6);
    const lid = rect(g, 10, 2, 0, 2.2);
    const bowL = g.s.t(circle(g, 1.6, -1.4, 4.6, 24).scale([1, 0.8]));
    const bowR = g.s.t(circle(g, 1.6, 1.4, 4.6, 24).scale([1, 0.8]));
    const body = union(g, [box, lid, bowL, bowR]);
    // Ribbon gap so it reads as a present.
    return fit(g, difference(g, body, rect(g, 0.9, 6.4, 0, -1.6)), 10, 10);
  }),
  deco("rings", "Wedding rings", (g) => {
    const ring = (x: number, y: number) => difference(g, circle(g, 3.6, x, y), circle(g, 2.5, x, y));
    return fit(g, union(g, [ring(-1.9, 0), ring(1.9, 0)]), 10, 6.2);
  }),
  deco("paw", "Paw print", (g) => {
    const pad = g.s.t(circle(g, 3, 0, -1.8, 48).scale([1.15, 0.9]));
    const toes = [
      g.s.t(circle(g, 1.25, -3.3, 1.2, 32).scale([1, 1.2])),
      g.s.t(circle(g, 1.25, -1.2, 3.1, 32).scale([1, 1.2])),
      g.s.t(circle(g, 1.25, 1.2, 3.1, 32).scale([1, 1.2])),
      g.s.t(circle(g, 1.25, 3.3, 1.2, 32).scale([1, 1.2])),
    ];
    return fit(g, union(g, [pad, ...toes]), 10, 9.6);
  }),
  deco("crown", "Crown", (g) => {
    const pts: Pt[] = [[-5, -3], [5, -3], [5, 3], [2.5, 0.5], [0, 4], [-2.5, 0.5], [-5, 3]];
    return fit(g, soften(g, poly(g, pts), 0.5), 10, 7);
  }),
  deco("cap", "Graduation cap", (g) => {
    const board = poly(g, [[-5, 2], [0, 4.5], [5, 2], [0, -0.5]]);
    const band = rect(g, 5.4, 2.6, 0, -0.8);
    const tassel = rect(g, 0.9, 3.4, 4.2, 0.6);
    return fit(g, soften(g, union(g, [board, band, tassel]), 0.25), 10, 8);
  }),
  deco("bell", "Bell", (g) => {
    const pts: Pt[] = [[-5, -2.5], [-3.8, -1], [-3, 3], [-1.5, 4.6], [1.5, 4.6], [3, 3], [3.8, -1], [5, -2.5]];
    const clapper = circle(g, 1.3, 0, -3.2, 24);
    return fit(g, soften(g, union(g, [poly(g, pts), clapper]), 0.6, 0.3), 9, 10);
  }),
  deco("moon", "Moon", (g) => fit(g, difference(g, circle(g, 5), circle(g, 4.2, 2.6, 1.4)), 8.5, 10)),
  deco("tree", "Christmas tree", (g) => baseShape(g, { type: "tree", width: 8, height: 10 })),
  deco("note", "Music note", (g) => {
    const head = g.s.t(g.s.t(circle(g, 2.2, -1.5, -3, 32).scale([1.25, 1])).rotate(-20));
    const stem = rect(g, 1.2, 8.5, 1.1, 1.2);
    const flag = poly(g, [[0.5, 5.4], [4.5, 2.6], [4.5, 1.2], [0.5, 3.6]]);
    return fit(g, union(g, [head, stem, flag]), 7.5, 10);
  }),
  deco("infinity", "Infinity", (g) => {
    const loop = (x: number) => difference(g, g.s.t(circle(g, 3, x, 0, 48).scale([1.25, 1])), g.s.t(circle(g, 1.7, x, 0, 48).scale([1.35, 1])));
    return fit(g, union(g, [loop(-3.4), loop(3.4)]), 10, 5);
  }),
  deco("apple", "Apple", (g) => {
    const body = union(g, [circle(g, 3.6, -1.8, -0.5), circle(g, 3.6, 1.8, -0.5), circle(g, 3, 0, -2.3)]);
    const bite = circle(g, 1.2, 0, 3.4, 24);
    const stem = rect(g, 0.9, 2.2, 0.2, 3.8);
    const leaf = g.s.t(g.s.t(circle(g, 1.2, 0, 0, 24).scale([1.7, 0.8])).translate([2.2, 4.6]));
    return fit(g, union(g, [difference(g, body, bite), stem, leaf]), 9, 10);
  }),
  deco("medical", "Medical cross", (g) => fit(g, soften(g, union(g, [rect(g, 10, 3.6), rect(g, 3.6, 10)]), 0, 0.4), 10, 10)),
  deco("diya", "Diya lamp", (g) => {
    const bowl = difference(g, g.s.t(circle(g, 5, 0, 0, 64).scale([1, 0.6])), rect(g, 12, 6, 0, 3));
    const rim = rect(g, 10, 1.2, 0, 0.6);
    const flame = poly(g, [[0, 7.5], [1.6, 3.8], [0.9, 2.2], [-0.9, 2.2], [-1.6, 3.8]]);
    return fit(g, soften(g, union(g, [bowl, rim, flame]), 0.3), 10, 10);
  }),
  deco("flower", "Flower", (g) => {
    const petals: CrossSection[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      petals.push(circle(g, 2.4, 3.2 * Math.cos(a), 3.2 * Math.sin(a), 32));
    }
    return fit(g, difference(g, union(g, petals.concat([circle(g, 2.5)])), circle(g, 1.2, 0, 0, 24)), 10, 10);
  }),
  deco("home", "Home", (g) => baseShape(g, { type: "house", width: 10, height: 9 })),
  deco("car", "Car", (g) => {
    const body = poly(g, [[-5, -1.5], [5, -1.5], [5, 1], [2.5, 1.4], [1, 3.4], [-2.6, 3.4], [-4, 1.4], [-5, 1]]);
    const wheels = difference(g, union(g, [circle(g, 1.5, -2.8, -1.6, 24), circle(g, 1.5, 2.8, -1.6, 24)]), union(g, [circle(g, 0.5, -2.8, -1.6, 16), circle(g, 0.5, 2.8, -1.6, 16)]));
    const window = poly(g, [[-2.2, 1.4], [0.6, 1.4], [-0.1, 2.7], [-2, 2.7]]);
    return fit(g, difference(g, soften(g, union(g, [body, wheels]), 0.3), window), 10, 6.2);
  }),
  deco("cloud", "Cloud", (g) => baseShape(g, { type: "cloud", width: 10, height: 6.5 })),
  deco("butterfly", "Butterfly", (g) => {
    const wing = (sx: number) => [
      g.s.t(g.s.t(circle(g, 2.6, 0, 0, 40).scale([1, 1.25])).translate([sx * 2.6, 1.6])),
      g.s.t(g.s.t(circle(g, 1.9, 0, 0, 32).scale([1, 1.15])).translate([sx * 2.1, -2])),
    ];
    const body = g.s.t(circle(g, 0.8, 0, 0, 24).scale([1, 4.2]));
    return fit(g, union(g, [...wing(-1), ...wing(1), body]), 10, 9);
  }),
  deco("dumbbell", "Dumbbell", (g) => fit(g, union(g, [rect(g, 7, 1.4), rect(g, 1.8, 6, -3.6, 0), rect(g, 1.8, 6, 3.6, 0), rect(g, 1.2, 4, -5, 0), rect(g, 1.2, 4, 5, 0)]), 10, 5.4)),
  deco("plane", "Aeroplane", (g) => {
    const fuselage = g.s.t(circle(g, 1, 0, 0, 24).scale([5, 1]));
    const wings = poly(g, [[-0.5, 0], [1.5, 0], [-1.5, 4.5], [-2.6, 4.5]]);
    const wings2 = poly(g, [[-0.5, 0], [1.5, 0], [-1.5, -4.5], [-2.6, -4.5]]);
    const tail = poly(g, [[-4.2, 0], [-3.2, 0], [-4.4, 2], [-5, 2]]);
    return fit(g, union(g, [fuselage, wings, wings2, tail]), 10, 9);
  }),
  deco("lock", "Love lock", (g) => {
    const body = g.s.t(rect(g, 8, 6.4, 0, -1.6).offset(0.8, ROUND, 2, 24));
    const shackle = difference(g, difference(g, circle(g, 3, 0, 2, 48), circle(g, 1.8, 0, 2, 48)), rect(g, 8, 4, 0, 0));
    const legs = union(g, [rect(g, 1.2, 2, -2.4, 1.2), rect(g, 1.2, 2, 2.4, 1.2)]);
    const hole = union(g, [circle(g, 1, 0, -1.2, 24), rect(g, 0.8, 2, 0, -2.4)]);
    return fit(g, difference(g, union(g, [body, shackle, legs]), hole), 8.5, 10);
  }),
  deco("coffee", "Coffee cup", (g) => {
    const cup = poly(g, [[-3.6, 2.4], [3.6, 2.4], [2.8, -4], [-2.8, -4]]);
    const handle = difference(g, circle(g, 2, 3.6, -0.6, 32), circle(g, 1.1, 3.6, -0.6, 24));
    const steam = union(g, [rect(g, 0.9, 2.4, -1.2, 4.2), rect(g, 0.9, 2.4, 1.2, 4.2)]);
    return fit(g, soften(g, union(g, [cup, handle, steam]), 0.2), 9, 10);
  }),
  deco("face", "Happy face", (g) => {
    const eyes = [circle(g, 1.2, -3.4, 1.6, 24), circle(g, 1.2, 3.4, 1.6, 24)];
    const smile = difference(g, circle(g, 3.6, 0, -0.6, 48), rect(g, 9, 6, 0, 2.4));
    return fit(g, union(g, [...eyes, difference(g, smile, circle(g, 2.4, 0, -0.2, 48))]), 10, 6.6);
  }),
  deco("cat-face", "Cat face", (g) => {
    const eyes = [difference(g, circle(g, 1.6, -3.4, 1.2, 32), circle(g, 1.6, -3.4, 0.1, 32)), difference(g, circle(g, 1.6, 3.4, 1.2, 32), circle(g, 1.6, 3.4, 0.1, 32))];
    const nose = poly(g, [[-0.9, -0.6], [0.9, -0.6], [0, -1.6]]);
    const whiskers = [rect(g, 3.4, 0.7, -5.6, -1.6), rect(g, 3.4, 0.7, 5.6, -1.6), g.s.t(rect(g, 3.4, 0.7, -5.4, -3).rotate(-12)), g.s.t(rect(g, 3.4, 0.7, 5.4, -3).rotate(12))];
    return fit(g, union(g, [...eyes, nose, ...whiskers]), 10, 5.2);
  }),
  deco("pumpkin", "Pumpkin", (g) => {
    const body = union(g, [ell(g, 3.4, 3.6, -2, 0, 0, 40), ell(g, 3.4, 3.6, 2, 0, 0, 40), ell(g, 3, 3.8, 0, 0, 0, 40)]);
    const stem = rect(g, 1.2, 2, 0.3, 4);
    const eyes = union(g, [poly(g, [[-2.6, 0.4], [-0.8, 0.4], [-1.7, 1.8]]), poly(g, [[0.8, 0.4], [2.6, 0.4], [1.7, 1.8]])]);
    const mouth = poly(g, [[-2.8, -1], [2.8, -1], [1.6, -2.4], [-1.6, -2.4]]);
    return fit(g, difference(g, union(g, [body, stem]), union(g, [eyes, mouth])), 10, 10);
  }),
  deco("cricket", "Bat and ball", (g) => {
    const bat = g.s.t(union(g, [g.s.t(rect(g, 2.8, 7.5, 0, -1.5).offset(0.5, ROUND, 2, 16)), rect(g, 1.2, 3.5, 0, 3.6)]).rotate(-35));
    return fit(g, union(g, [g.s.t(bat.translate([-1.2, 0.6])), circle(g, 1.9, 3.2, -3, 32)]), 10, 10);
  }),
  deco("mountain", "Mountains and tent", (g) => {
    const peaks = union(g, [poly(g, [[-5, -2], [-1.5, 3.5], [2, -2]]), poly(g, [[-0.5, -2], [2.8, 2.2], [5, -2]])]);
    const tent = difference(g, poly(g, [[-1.8, -4.5], [3.2, -4.5], [0.7, -1]]), poly(g, [[0.1, -4.5], [1.3, -4.5], [0.7, -3]]));
    return fit(g, union(g, [peaks, tent, rect(g, 10, 0.8, 0, -4.4)]), 10, 8.4);
  }),
  deco("visor", "Space visor", (g) => fit(g, ell(g, 5, 3.4), 10, 6.8)),
  deco("headband", "Ninja band", (g) => {
    const band = rect(g, 9, 2, 0, 0);
    const tails = [poly(g, [[-4.5, 0.8], [-4.5, -0.8], [-7, -2.6], [-7.4, -1.4]]), poly(g, [[-4.5, 0.2], [-4.5, -0.8], [-6, -3.8], [-6.8, -3]])];
    return fit(g, union(g, [band, ...tails]), 10, 4.6);
  }),
  deco("bolt", "Lightning", (g) => fit(g, poly(g, [[1, 5], [-3, -0.5], [-0.3, -0.5], [-1, -5], [3, 0.8], [0.3, 0.8]]), 6, 10)),
  deco("bone", "Bone", (g) => baseShape(g, { type: "bone", width: 10, height: 4.4 })),
  deco("pencil", "Pencil", (g) => fit(g, g.s.t(union(g, [rect(g, 7, 2, -0.5, 0), poly(g, [[3, 1], [3, -1], [5, 0]]), rect(g, 1.2, 2, -4.6, 0)]).rotate(25)), 10, 5.6)),
  deco("football", "Football", (g) => {
    const ball = difference(g, circle(g, 5, 0, 0, 64), circle(g, 4.2, 0, 0, 64));
    const patches: CrossSection[] = [poly(g, starPoints(5, 1.8, 1.8 * 0.81))];
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + (i * 2 * Math.PI) / 5;
      patches.push(g.s.t(poly(g, starPoints(5, 1.2, 1.0, 270)).translate([4.1 * Math.cos(a), 4.1 * Math.sin(a)])));
    }
    return fit(g, union(g, [ball, ...patches]), 10, 10);
  }),
  deco("mosque", "Mosque", (g) => {
    const dome = union(g, [circle(g, 2.6, 0, 1.2, 48), poly(g, [[-0.5, 3.6], [0.5, 3.6], [0, 4.8]])]);
    const base = rect(g, 7, 3.4, 0, -2.6);
    const towers = [rect(g, 1.2, 7.2, -4.4, -0.7), rect(g, 1.2, 7.2, 4.4, -0.7), poly(g, [[-5, 2.9], [-3.8, 2.9], [-4.4, 4.4]]), poly(g, [[3.8, 2.9], [5, 2.9], [4.4, 4.4]])];
    const door = g.s.t(rect(g, 1.6, 2, 0, -3.3).offset(0.3, ROUND, 2, 12));
    return fit(g, difference(g, union(g, [dome, base, ...towers]), door), 10, 9);
  }),
  deco("feet", "Baby feet", (g) => {
    const foot = (x: number, flip: number) => {
      const sole = ell(g, 1.9, 3, x, -0.8, flip * 8, 40);
      const toes = [ell(g, 0.75, 0.8, x - flip * 1.2, 3, 0, 16), ell(g, 0.55, 0.6, x - flip * 0.1, 3.4, 0, 16), ell(g, 0.5, 0.55, x + flip * 0.8, 3.1, 0, 16), ell(g, 0.45, 0.5, x + flip * 1.5, 2.5, 0, 16)];
      return union(g, [sole, ...toes]);
    };
    return fit(g, union(g, [foot(-2.4, -1), foot(2.4, 1)]), 10, 8.4);
  }),
  deco("splash", "Colour splash", (g) => {
    const drops = [circle(g, 2.6, 0, 0, 40), circle(g, 1.6, -3.6, 1.6, 32), circle(g, 1.4, 3.6, 1.9, 32), circle(g, 1.2, -2.8, -2.8, 24), circle(g, 1.3, 3, -2.6, 24), circle(g, 0.9, 0, 4.1, 16)];
    return fit(g, union(g, drops), 10, 9.4);
  }),
  deco("hardhat", "Hard hat", (g) => {
    const dome = difference(g, circle(g, 4, 0, -1, 48), rect(g, 10, 5, 0, -3.5));
    const brim = g.s.t(rect(g, 9.6, 1, 0, -1.5).offset(0.3, ROUND, 2, 12));
    return fit(g, union(g, [dome, brim, rect(g, 1.2, 2, 0, 3)]), 10, 6.4);
  }),
  deco("lion", "Lion face", (g) => {
    const mane = soften(g, poly(g, starPoints(12, 5, 4)), 0.3, 0.3);
    const ring = difference(g, mane, circle(g, 2.9, 0, 0, 48));
    const face = [circle(g, 0.55, -1.1, 0.6, 16), circle(g, 0.55, 1.1, 0.6, 16), poly(g, [[-0.8, -0.6], [0.8, -0.6], [0, -1.5]])];
    return fit(g, union(g, [ring, ...face]), 10, 10);
  }),
];

export const decorationById = new Map(DECORATIONS.map((d) => [d.id, d]));

/** A decoration outline at the given size, rotation and position. */
export function placeDecoration(g: Geo, id: string, size: number, x: number, y: number, rotation = 0): CrossSection | null {
  const def = decorationById.get(id);
  if (!def) return null;
  let cs = g.s.t(def.build(g).scale(size / 10));
  if (rotation) cs = g.s.t(cs.rotate(rotation));
  return g.s.t(cs.translate([x, y]));
}

export const shapeHelpers = { circle, rect, union, difference, poly, soften };
