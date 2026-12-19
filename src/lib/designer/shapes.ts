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
    const bowL = g.s.t(circle(g, 1.6, -1.6, 4.6, 24).scale([1, 0.8]));
    const bowR = g.s.t(circle(g, 1.6, 1.6, 4.6, 24).scale([1, 0.8]));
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
