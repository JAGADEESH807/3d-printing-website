import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";
import { baseShape, placeDecoration, Scope, shapeHelpers, type Geo } from "./shapes";
import { capHeightRatio, missingCharacters, textOutline, type GlyphFont } from "./text";
import type { DesignConfig, Issue, TemplateConfig } from "./types";
import { colourPlan } from "./validate";
import type { ArtData } from "./art";

/** A triangle mesh in millimetres, Z up. */
export interface MeshData {
  positions: Float32Array; // xyz per vertex
  indices: Uint32Array; // 3 per triangle
}

export interface Body {
  /** "base", "detail", or "detail-2", "detail-3" for extra colours. */
  id: string;
  name: string;
  colour: string; // colour id
  mesh: MeshData;
}

export interface BuildResult {
  ok: boolean;
  issues: Issue[];
  /** Parts as they are coloured: the base and (if any) raised or inlaid detail. */
  bodies: Body[];
  /** One watertight solid for STL and single-colour printing. */
  printMesh: MeshData | null;
  stats: {
    width: number;
    height: number;
    depth: number;
    volumeMm3: number;
    grams: number;
    triangles: number;
    /** Layer height to swap filament for two colours on a single-nozzle printer (null for 1 or 3+ colours). */
    colourChangeAt: number | null;
    /** Filament colours used (1 to 4). 3 or more need a multi-material printer. */
    colourCount: number;
    /** Cap height of each text field as printed (mm). */
    letterHeights: Record<string, number>;
  } | null;
}

const PLA_DENSITY = 1.24; // g/cm³

function toMesh(m: Manifold): MeshData {
  const mesh = m.getMesh();
  const n = mesh.numProp;
  const count = mesh.vertProperties.length / n;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = mesh.vertProperties[i * n];
    positions[i * 3 + 1] = mesh.vertProperties[i * n + 1];
    positions[i * 3 + 2] = mesh.vertProperties[i * n + 2];
  }
  return { positions, indices: new Uint32Array(mesh.triVerts) };
}

/**
 * Builds the keychain from a template and a (sanitised) design.
 * Runs the same in the browser and in Node tests.
 */
export function buildDesign(
  wasm: ManifoldToplevel,
  fonts: (id: string) => GlyphFont | null,
  t: TemplateConfig,
  d: DesignConfig,
  art?: (id: string) => ArtData | null | undefined,
): BuildResult {
  const s = new Scope();
  const g: Geo = { wasm, s };
  const { CrossSection: CS, Manifold: M } = wasm;
  const { circle, union, difference } = shapeHelpers;
  const issues: Issue[] = [];
  const fail = (): BuildResult => ({ ok: false, issues, bodies: [], printMesh: null, stats: null });
  const area = (cs: CrossSection | null) => (cs ? cs.area() : 0);
  const k = d.scale;

  try {
    const font = fonts(d.font);
    if (!font) {
      issues.push({ level: "error", message: "The font is still loading." });
      return fail();
    }

    const isOutline = t.shape.type === "outline";
    // Picture charms: the outline and raised colour layers come from a traced picture file.
    const isArt = t.shape.type === "art";
    let artOutline: CrossSection | null = null;
    const artLayers: { slot: string; cs: CrossSection }[] = [];
    if (isArt) {
      const data = t.shape.art && art ? art(t.shape.art) : null;
      if (!data) {
        issues.push({ level: "error", message: "The picture is still loading." });
        return fail();
      }
      const f = Math.min(t.shape.width / data.width, t.shape.height / data.height) * k;
      const toCS = (polys: number[][]) => {
        const loops = polys
          .filter((p) => p.length >= 6)
          .map((p) => {
            const pts: [number, number][] = [];
            for (let i = 0; i + 1 < p.length; i += 2) pts.push([p[i] * f, p[i + 1] * f]);
            return pts;
          });
        return loops.length ? s.t(s.t(new CS(loops)).simplify(0.02)) : null;
      };
      artOutline = toCS(data.silhouette);
      if (!artOutline || artOutline.isEmpty()) {
        issues.push({ level: "error", message: "This picture has no outline." });
        return fail();
      }
      // Keep only the main piece of the outline (stray specks would print loose).
      const parts = artOutline.decompose();
      parts.forEach((p) => s.t(p));
      artOutline = parts.reduce((a, b) => (b.area() > a.area() ? b : a));
      // Close any spot where the outline pinches to a single point, then drop near-duplicate points.
      artOutline = s.t(s.t(s.t(artOutline.offset(0.05, "Round", 2, 16)).offset(-0.05, "Round", 2, 16)).simplify(0.02));
      for (const l of data.layers) {
        if (l.slot === "base") continue;
        const cs = toCS(l.polygons);
        // A tiny round opening: rounds the pixel corners so no two parts touch at a single point
        // (that would print as a zero-width joint and is not a clean solid).
        if (cs && !cs.isEmpty()) artLayers.push({ slot: l.slot, cs: s.t(s.t(s.t(s.t(CS.intersection(cs, artOutline)).offset(-0.06, "Round", 2, 16)).offset(0.06, "Round", 2, 16)).simplify(0.02)) });
      }
    }
    const holeR = (d.holeDiameter ?? t.keyring.diameter) / 2;
    const keepOutR = holeR + Math.max(1, t.keyring.wall * 0.6);

    // 1. Decorations, at their anchors. On "outline" templates the anchor is measured from
    //    the top-right corner of the text instead, so the decoration follows the letters.
    const decoParts: CrossSection[] = [];
    for (const a of t.decorations) {
      const id = d.decorations[a.id];
      if (!id) continue;
      const cs = placeDecoration(g, id, a.size * k, a.x * k, a.y * k, a.rotation ?? 0);
      if (cs) decoParts.push(cs);
    }
    let deco2d = decoParts.length ? union(g, decoParts) : null;

    // 2. The body outline, scaled by the customer's size choice, and the keyring hole.
    //    "outline" templates hug the text instead, so they are built after it (step 4).
    let outline: CrossSection | null = null;
    let hx = 0;
    let hy = 0;
    let allowed: CrossSection | null = null;
    let inner: CrossSection | null = null;
    let holeKeepOut: CrossSection | null = null;
    const placeHole = (x: number, y: number) => {
      hx = x;
      hy = y;
      holeKeepOut = circle(g, keepOutR, hx, hy, 48);
    };
    if (!isOutline) {
      outline = isArt ? artOutline! : s.t(baseShape(g, t.shape).scale(k));
      // A bigger hole than designed moves inward by the extra radius, so the loop doesn't
      // bulge past the edge, as far as it can without running into a decoration.
      const grow = holeR - t.keyring.diameter / 2;
      const toCentre = Math.hypot(t.keyring.x, t.keyring.y) || 1;
      let shift = Math.max(0, grow);
      for (; shift > 0; shift = Math.max(0, shift - 0.25)) {
        const x = t.keyring.x * k - (t.keyring.x / toCentre) * shift;
        const y = t.keyring.y * k - (t.keyring.y / toCentre) * shift;
        if (!deco2d || area(s.t(CS.intersection(deco2d, circle(g, keepOutR, x, y, 48)))) < 0.01) break;
      }
      placeHole(t.keyring.x * k - (t.keyring.x / toCentre) * shift, t.keyring.y * k - (t.keyring.y / toCentre) * shift);
      inner = s.t(outline.offset(-(t.border.enabled ? t.border.width + 0.6 : 0.8), "Round", 2, 48));
      const clearOf = [deco2d, ...artLayers.map((l) => l.cs)].filter(Boolean) as CrossSection[];
      const decoClear = clearOf.length ? s.t(union(g, clearOf).offset(1.2, "Round", 2, 24)) : null;
      allowed = difference(g, decoClear ? difference(g, inner, decoClear) : inner, holeKeepOut!);
    }

    // 3. Text: each field is scaled to fit its safe area (times the customer's text size),
    //    then shrunk or slid sideways until it clears the keyring hole, decorations and edge.
    const textParts: CrossSection[] = [];
    const letterHeights: Record<string, number> = {};
    const capRatio = capHeightRatio(font);
    for (const f of t.textFields) {
      const value = (d.texts[f.id] ?? "").trim();
      if (!value) continue;
      const missing = missingCharacters(font, value);
      if (missing.length) {
        issues.push({ level: "error", field: f.id, message: `This font can't print ${missing.map((m) => `"${m}"`).join(", ")}. Try another font or remove ${missing.length > 1 ? "them" : "it"}.` });
        continue;
      }
      const raw = textOutline(g, font, value, 10);
      if (!raw || raw.isEmpty()) continue;
      const b = raw.bounds();
      const bw = b.max[0] - b.min[0];
      const bh = b.max[1] - b.min[1];
      const r = { x: f.region.x * k, y: f.region.y * k, w: f.region.w * k, h: f.region.h * k };
      const capAt10 = capRatio * 10;
      const fitFactor = Math.min(r.w / bw, r.h / bh, f.maxSize / capAt10);
      if (capAt10 * fitFactor < f.minSize - 1e-6) {
        issues.push({ level: "error", field: f.id, message: `"${value}" is too long to print clearly here (letters would be ${(capAt10 * fitFactor).toFixed(1)} mm tall, minimum ${f.minSize} mm). Shorten it or make the keychain bigger.` });
        continue;
      }
      // Customer's text size: a share of the largest size that fits, never below the minimum.
      const wanted = Math.min(1, Math.max(0.4, d.textScale?.[f.id] ?? 1));
      const startFactor = Math.max(fitFactor * wanted, f.minSize / capAt10);
      const centred = s.t(raw.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2]));
      let placed: CrossSection | null = null;
      let factor = startFactor;
      for (let step = 0; step < 16 && capAt10 * factor >= f.minSize - 1e-6; step++, factor *= 0.95) {
        const scaled = s.t(centred.scale(factor));
        const slack = Math.max(0, (r.w - bw * factor) / 2);
        for (const dx of slack > 0.1 ? [0, slack, -slack, slack / 2, -slack / 2] : [0]) {
          const candidate = s.t(scaled.translate([r.x + dx, r.y]));
          if (!allowed || area(difference(g, candidate, allowed)) < 0.02) {
            placed = candidate;
            break;
          }
        }
        if (placed) break;
      }
      if (!placed) {
        issues.push({ level: "error", field: f.id, message: `"${value}" doesn't fit next to the keyring hole and decorations. Shorten it, remove a decoration, use a smaller hole or make the keychain bigger.` });
        continue;
      }
      letterHeights[f.id] = Math.round(capAt10 * factor * 10) / 10;
      textParts.push(s.t(placed));
      // Strokes thinner than the printer can make disappear in an opening.
      const half = t.minFeature / 2;
      const opened = s.t(s.t(placed.offset(-half, "Round", 2, 24)).offset(half, "Round", 2, 24));
      const lost = 1 - opened.area() / Math.max(1e-6, placed.area());
      if (lost > 0.06)
        issues.push({ level: "warning", field: f.id, message: `Some strokes in "${value}" are thinner than ${t.minFeature} mm and may not print cleanly. A bolder font or larger size will help.` });
    }
    const text2d = textParts.length ? union(g, textParts) : null;

    // 4. Outline templates: the body follows the letters (like a sticker), hole on the left.
    if (isOutline) {
      if (deco2d && text2d) {
        const tb = text2d.bounds();
        deco2d = s.t(deco2d.translate([tb.max[0], tb.max[1]]));
        if (area(s.t(CS.intersection(s.t(deco2d.offset(0.8, "Round", 2, 24)), text2d))) > 0.01)
          issues.push({ level: "error", message: "A decoration touches the text. Pick a smaller decoration or remove it." });
      }
      const art = [text2d, deco2d].filter(Boolean) as CrossSection[];
      if (!art.length) {
        if (!issues.some((i) => i.level === "error")) issues.push({ level: "error", message: "Please enter some text." });
        return fail();
      }
      const pad = (t.shape.cornerRadius ?? 2.5) * k;
      // Close small gaps between letters and lines so the body is one piece.
      const merged = s.t(s.t(union(g, art).offset(pad + 2.5, "Round", 2, 48)).offset(-2.5, "Round", 2, 48));
      outline = merged;
      const ab = union(g, art).bounds();
      placeHole(ab.min[0] - holeR - 1.6, (ab.min[1] + ab.max[1]) / 2);
      inner = s.t(outline.offset(-0.8, "Round", 2, 48));
    }
    const loop = circle(g, holeR + t.keyring.wall, hx, hy, 64);
    // Offsetting can leave specks a few microns wide; they would print as loose crumbs.
    const pieces2d = union(g, [outline!, loop]).decompose();
    pieces2d.forEach((p) => s.t(p));
    const body2d = union(g, pieces2d.filter((p) => p.area() > 0.5));
    const hole2d = circle(g, holeR, hx, hy, 48);
    const keepOut = holeKeepOut!;
    // Art layers minus the hole area. Each layer is kept 0.15 mm in from the outline and 0.06 mm
    // back from its neighbours, with corners rounded, so no two surfaces nearly meet: that keeps
    // the solid clean for slicers, and the hairline gap doesn't show once printed.
    const artInner = artLayers.length ? s.t(body2d.offset(-0.15, "Round", 2, 16)) : null;
    const artCut = artLayers.map((l) => {
      const cut = s.t(CS.intersection(difference(g, l.cs, keepOut), artInner!));
      return { slot: l.slot, cs: s.t(s.t(s.t(cut.offset(-0.12, "Round", 2, 16)).offset(0.06, "Round", 2, 16)).simplify(0.01)) };
    });

    // Rim, kept clear of the keyring hole.
    const rim2d = t.border.enabled ? difference(g, difference(g, outline!, s.t(outline!.offset(-t.border.width, "Round", 2, 48))), keepOut) : null;

    // 5. Placement checks.
    const artwork = [text2d, deco2d].filter(Boolean) as CrossSection[];
    for (const part of artwork) {
      if (area(s.t(CS.intersection(part, keepOut))) > 0.01) {
        issues.push({ level: "error", message: "Text or a decoration runs into the keyring hole. Shorten the text or pick a smaller decoration." });
        break;
      }
    }
    for (const part of artwork) {
      const outside = area(difference(g, part, inner!));
      if (outside > 0.05) {
        issues.push({ level: "error", message: "Some text or decoration runs off the edge. Shorten the text or choose a bigger size." });
        break;
      }
    }
    // Problems above still build a preview (without the text that didn't fit) but can't be ordered.

    // 6. Solids. The bed is Z = 0.
    const T = t.thickness;
    const H = t.raisedHeight;
    const recessed = d.textMode === "recessed";
    const holeCut = s.t(s.t(hole2d.extrude(T + H + 2)).translate([0, 0, -1]));
    // Raised mode: text, decorations and rim stand up from the base.
    // Recessed mode: text and decorations are cut into the top, with no rim.
    const art2d = artwork.length ? union(g, artwork) : null;
    const raised2d = union(g, recessed ? [] : [...(art2d ? [art2d] : []), ...(rim2d ? [rim2d] : []), ...artCut.map((l) => l.cs)]);
    const recess2d = recessed ? art2d : null;

    const D = t.recessDepth;
    const recessCut = recess2d ? s.t(s.t(recess2d.extrude(D + 1)).translate([0, 0, T - D])) : null;
    const hasRaised = !raised2d.isEmpty();
    // Raised parts sink 0.2 mm into the base so the single solid fuses into one piece.
    const fused = hasRaised ? s.t(s.t(raised2d.extrude(H + 0.2)).translate([0, 0, T - 0.2])) : null;
    let print = s.t(body2d.extrude(T));
    if (recessCut) print = s.t(M.difference(print, recessCut));
    if (fused) print = s.t(M.union(print, fused));
    print = s.t(M.difference(print, holeCut));

    if (print.status() !== "NoError") {
      issues.push({ level: "error", message: `The model failed a geometry check (${print.status()}). Please try different text.` });
      return fail();
    }
    const pieces = print.decompose();
    pieces.forEach((p) => s.t(p));
    if (pieces.length !== 1) {
      issues.push({ level: "error", message: "The model came out in separate pieces. Please try a different font or text." });
      return fail();
    }
    if (print.genus() < 1) {
      issues.push({ level: "error", message: "The keyring hole is blocked. Please try a different layout." });
      return fail();
    }

    // Coloured bodies match a filament change on a single-nozzle printer:
    // everything above the change height prints in the detail colour.
    // Raised text: the change is at the top of the base, so letters, decorations and rim take the detail colour.
    // Recessed text: the change is at the bottom of the letters, so the top skin takes the detail colour
    // and the letters show the base colour.
    const plan = colourPlan(t, d);
    const changeAt = d.twoColour && plan.count === 2 ? (recessed ? T - D : T) : null;
    const splitZ = d.twoColour ? (recessed ? T - D : T) : T;
    const below = s.t(body2d.extrude(splitZ));
    const base = s.t(M.difference(below, holeCut));
    // Recessed: the letters' floor is the lower part, so it takes the letter colour and the
    // top skin takes the body colour. Seen from above, both modes match the customer's choice.
    const lowerColour = recessed && d.twoColour ? d.detailColour : d.baseColour;
    const bodies: Body[] = [{ id: "base", name: recessed && d.twoColour ? "Lower layers (letter colour)" : "Base", colour: lowerColour, mesh: toMesh(base) }];
    if (recessed) {
      if (splitZ < T) {
        let skin = s.t(s.t(body2d.extrude(T - splitZ)).translate([0, 0, splitZ]));
        if (recessCut) skin = s.t(M.difference(skin, recessCut));
        skin = s.t(M.difference(skin, holeCut));
        if (!skin.isEmpty()) bodies.push({ id: "detail", name: "Top layers", colour: d.baseColour, mesh: toMesh(skin) });
      }
    } else if (hasRaised) {
      // Raised parts on top of the base, one body per colour (text, decorations, rim).
      // With one or two colours this is a single "detail" body (a filament change at the base top).
      const groups = new Map<string, CrossSection[]>();
      const add = (cs: CrossSection | null, colour: string) => {
        if (cs && !cs.isEmpty()) groups.set(colour, [...(groups.get(colour) ?? []), cs]);
      };
      add(text2d, d.twoColour ? plan.text : d.baseColour);
      add(deco2d, d.twoColour ? plan.deco : d.baseColour);
      add(rim2d, d.twoColour ? plan.rim : d.baseColour);
      const artName = new Map<string, string>();
      for (const l of artCut) {
        const colour = d.twoColour ? (plan.art[l.slot] ?? d.detailColour) : d.baseColour;
        add(l.cs, colour);
        artName.set(colour, t.artSlots?.find((x) => x.slot === l.slot)?.label ?? "Details");
      }
      let taken: CrossSection | null = null;
      let n = 0;
      for (const [colour, parts] of groups) {
        let area2d = union(g, parts);
        if (taken) area2d = difference(g, area2d, taken);
        taken = taken ? union(g, [taken, area2d]) : area2d;
        const solid = s.t(M.difference(s.t(s.t(area2d.extrude(H)).translate([0, 0, T])), holeCut));
        if (solid.isEmpty()) continue;
        n++;
        bodies.push({
          id: n === 1 ? "detail" : `detail-${n}`,
          name: groups.size === 1 ? "Raised details" : (artName.get(colour) ?? (colour === plan.text ? "Raised text" : colour === plan.deco ? "Decorations" : "Rim")),
          colour,
          mesh: toMesh(solid),
        });
      }
    }

    const box = print.boundingBox();
    const volume = print.volume();
    const printMesh = toMesh(print);
    return {
      ok: !issues.some((i) => i.level === "error"),
      issues,
      bodies,
      printMesh,
      stats: {
        width: box.max[0] - box.min[0],
        height: box.max[1] - box.min[1],
        depth: box.max[2] - box.min[2],
        volumeMm3: volume,
        grams: Math.round(((volume / 1000) * PLA_DENSITY) * 10) / 10,
        triangles: printMesh.indices.length / 3,
        colourChangeAt: changeAt === null ? null : Math.round(changeAt * 100) / 100,
        colourCount: d.twoColour ? plan.count : 1,
        letterHeights,
      },
    };
  } catch (e) {
    console.error("Keychain build failed", e);
    issues.push({ level: "error", message: "Something went wrong building the model. Please try again." });
    return fail();
  } finally {
    s.free();
  }
}
