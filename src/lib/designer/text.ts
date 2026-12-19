import type { CrossSection } from "manifold-3d";
import type { Geo } from "./shapes";

/** The parts of an opentype.js Font the designer uses. */
export interface GlyphFont {
  unitsPerEm: number;
  tables: { os2?: { sCapHeight?: number } };
  charToGlyph(ch: string): { index: number };
  getPaths(text: string, x: number, y: number, fontSize: number): { commands: PathCommand[] }[];
}

type PathCommand =
  | { type: "M" | "L"; x: number; y: number }
  | { type: "Q"; x1: number; y1: number; x: number; y: number }
  | { type: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { type: "Z" };

type Pt = [number, number];

/** Characters the font can't draw. */
export function missingCharacters(font: GlyphFont, text: string): string[] {
  const missing = new Set<string>();
  for (const ch of text) if (ch.trim() && font.charToGlyph(ch).index === 0) missing.add(ch);
  return [...missing];
}

function signedArea(pts: Pt[]) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] - pts[i][0]) * (pts[j][1] + pts[i][1]);
  return a / 2;
}

/** Turns one glyph's path into closed contours, flipping Y so it is up. */
function contours(commands: PathCommand[], tolerance: number): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  let last: Pt = [0, 0];
  const push = (p: Pt) => {
    const prev = cur[cur.length - 1];
    if (!prev || Math.hypot(prev[0] - p[0], prev[1] - p[1]) > 1e-4) cur.push(p);
    last = p;
  };
  const steps = (len: number) => Math.max(2, Math.min(16, Math.ceil(len / tolerance)));
  for (const c of commands) {
    if (c.type === "M") {
      if (cur.length > 2) out.push(cur);
      cur = [];
      push([c.x, -c.y]);
    } else if (c.type === "L") {
      push([c.x, -c.y]);
    } else if (c.type === "Q") {
      const p0 = last;
      const p1: Pt = [c.x1, -c.y1];
      const p2: Pt = [c.x, -c.y];
      const n = steps(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]));
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const u = 1 - t;
        push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
      }
    } else if (c.type === "C") {
      const p0 = last;
      const p1: Pt = [c.x1, -c.y1];
      const p2: Pt = [c.x2, -c.y2];
      const p3: Pt = [c.x, -c.y];
      const n = steps(
        Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + Math.hypot(p3[0] - p2[0], p3[1] - p2[1]),
      );
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const u = 1 - t;
        push([
          u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
          u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
        ]);
      }
    } else if (c.type === "Z") {
      if (cur.length > 2) out.push(cur);
      cur = [];
    }
  }
  if (cur.length > 2) out.push(cur);
  // Drop a repeated closing point.
  for (const c of out) {
    const a = c[0];
    const b = c[c.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4) c.pop();
  }
  return out.filter((c) => c.length > 2);
}

/**
 * Outline of a line of text at the given font size (mm per em), baseline at Y = 0.
 * Fonts disagree on contour direction, so each glyph is oriented so its largest
 * contour is counter-clockwise; holes (like the inside of "o") then subtract.
 */
export function textOutline(g: Geo, font: GlyphFont, text: string, fontSize: number): CrossSection | null {
  const glyphs = font.getPaths(text, 0, 0, fontSize);
  const parts: CrossSection[] = [];
  for (const glyph of glyphs) {
    const cs = contours(glyph.commands, fontSize / 60);
    if (!cs.length) continue;
    let biggest = cs[0];
    for (const c of cs) if (Math.abs(signedArea(c)) > Math.abs(signedArea(biggest))) biggest = c;
    if (signedArea(biggest) < 0) for (const c of cs) c.reverse();
    parts.push(g.s.t(new g.wasm.CrossSection(cs)));
  }
  if (!parts.length) return null;
  // Simplify drops slivers left by curve flattening, which would print as nothing
  // but can leave pinched, non-manifold corners in the mesh.
  return g.s.t(g.s.t(g.wasm.CrossSection.union(parts)).simplify(fontSize / 500));
}

/** Cap height as a fraction of the font size. */
export function capHeightRatio(font: GlyphFont) {
  const cap = font.tables.os2?.sCapHeight;
  return cap ? cap / font.unitsPerEm : 0.7;
}
