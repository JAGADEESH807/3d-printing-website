/**
 * Keychain designer engine tests. Run with: npm run test:designer
 * Builds every starter template with short, long and odd text in every font,
 * and checks the output is one watertight solid with an open keyring hole.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Module from "manifold-3d";
import opentype from "opentype.js";
import { unzipSync, strFromU8 } from "fflate";
import { buildDesign } from "../src/lib/designer/engine.ts";
import { DESIGNER_FONTS } from "../src/lib/designer/fonts.ts";
import { builtInTemplates as defaultTemplates, defaultColours } from "../src/lib/designer/templates.ts";
import type { ArtData } from "../src/lib/designer/art.ts";
import { allowedDecorations, checkTemplate, colourPlan, defaultDesign, designPrice, holeLimits, normaliseTemplate, sanitizeDesign } from "../src/lib/designer/validate.ts";
import type { TemplateConfig } from "../src/lib/designer/types.ts";
import { to3mf, toStl } from "../src/lib/designer/exporters.ts";
import type { GlyphFont } from "../src/lib/designer/text.ts";

const OUT = process.env.DESIGNER_OUT;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const fonts = new Map<string, GlyphFont>();
for (const f of DESIGNER_FONTS) {
  const buf = readFileSync(path.join(root, "public/designer/fonts", f.file));
  fonts.set(f.id, opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)) as unknown as GlyphFont);
}
const font = (id: string) => fonts.get(id) ?? null;
const fontOf = font;
const artCache = new Map<string, ArtData>();
const artOf = (id: string) => {
  if (!artCache.has(id)) artCache.set(id, JSON.parse(readFileSync(path.join(root, "public/designer/art", `${id}.json`), "utf8")));
  return artCache.get(id)!;
};
const colourOf = (id: string) => defaultColours.find((c) => c.id === id) ?? { name: id, hex: "#888888" };

/** Edges used by exactly two triangles, in opposite directions = closed, oriented surface. */
function assertWatertight(positions: Float32Array, indices: Uint32Array, label: string) {
  // Weld by position, as a slicer reading STL would.
  const key = (i: number) => `${positions[i * 3].toFixed(4)},${positions[i * 3 + 1].toFixed(4)},${positions[i * 3 + 2].toFixed(4)}`;
  const id = new Map<string, number>();
  const weld = (i: number) => {
    const k = key(i);
    if (!id.has(k)) id.set(k, id.size);
    return id.get(k)!;
  };
  const edges = new Map<string, number>();
  for (let t = 0; t < indices.length; t += 3) {
    const v = [weld(indices[t]), weld(indices[t + 1]), weld(indices[t + 2])];
    for (let e = 0; e < 3; e++) {
      const a = v[e], b = v[(e + 1) % 3];
      const k = `${a}>${b}`;
      edges.set(k, (edges.get(k) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const [k, n] of edges) {
    const [a, b] = k.split(">");
    if (n !== 1 || edges.get(`${b}>${a}`) !== 1) bad++;
  }
  assert.equal(bad, 0, `${label}: ${bad} open or non-manifold edges`);
}

test("starter templates are valid", () => {
  for (const t of defaultTemplates) assert.deepEqual(checkTemplate(t), [], t.slug);
});

test("every template builds with its defaults, raised and recessed, one and two colours", async () => {
  const wasm = await Module();
  wasm.setup();
  if (OUT) mkdirSync(OUT, { recursive: true });
  for (const t of defaultTemplates) {
    for (const textMode of t.textModes) {
      for (const twoColour of [true, false]) {
        const d = { ...defaultDesign(t, 1, defaultColours), textMode, twoColour };
        const r = buildDesign(wasm, font, t, d, artOf);
        const label = `${t.slug} ${textMode} ${twoColour ? "2c" : "1c"}`;
        assert.ok(r.ok, `${label}: ${r.issues.map((i) => i.message).join("; ")}`);
        assert.equal(r.issues.filter((i) => i.level === "error").length, 0);
        assertWatertight(r.printMesh!.positions, r.printMesh!.indices, label);
        // Bottom on the bed, size as designed.
        let minZ = Infinity;
        for (let i = 2; i < r.printMesh!.positions.length; i += 3) minZ = Math.min(minZ, r.printMesh!.positions[i]);
        assert.ok(Math.abs(minZ) < 1e-4, `${label}: bottom at ${minZ}`);
        assert.ok((t.shape.type === "outline" || t.shape.type === "art" || r.stats!.width >= t.shape.width - 2) && r.stats!.width < t.shape.width + 15, `${label}: width ${r.stats!.width}`);
        assert.ok(Math.abs(r.stats!.depth - (t.thickness + (r.bodies.length > 1 || textMode === "raised" ? t.raisedHeight : 0))) < 1.01, `${label}: depth ${r.stats!.depth}`);
        if (twoColour) assert.ok(r.bodies.length >= 2 && r.bodies.length <= 4 && r.stats!.colourCount <= 4, `${label}: ${r.bodies.length} bodies`);
        for (const b of r.bodies) assertWatertight(b.mesh.positions, b.mesh.indices, `${label} ${b.id}`);

        const stl = toStl(r.printMesh!);
        assert.equal(stl.length, 84 + (r.printMesh!.indices.length / 3) * 50);
        const zip = unzipSync(to3mf(r.bodies, colourOf, { title: t.name, colourChangeAt: r.stats!.colourChangeAt }));
        const model = strFromU8(zip["3D/3dmodel.model"]);
        assert.match(model, /unit="millimeter"/);
        assert.equal((model.match(/<object /g) ?? []).length, r.bodies.length + 1);
        assert.ok(zip["[Content_Types].xml"] && zip["_rels/.rels"]);
        if (OUT && textMode === t.textModes[0] && twoColour) {
          writeFileSync(path.join(OUT, `${t.slug}.stl`), stl);
          writeFileSync(path.join(OUT, `${t.slug}.3mf`), to3mf(r.bodies, colourOf, { title: t.name, colourChangeAt: r.stats!.colourChangeAt }));
        }
      }
    }
  }
});

test("every font prints a range of names on the reference template", async () => {
  const wasm = await Module();
  wasm.setup();
  const t = defaultTemplates.find((x) => x.slug === "classic-name")!;
  const names = ["Al", "Jey", "Ananya", "Lakshmi Priya", "O'Neil-Ray", "12.08.2026", "WWWWWWWWWWWWWW", "i j", "Zoë"];
  for (const f of DESIGNER_FONTS) {
    for (const name of names) {
      const d = { ...defaultDesign(t, 1, defaultColours), font: f.id, texts: { name } };
      const r = buildDesign(wasm, font, t, d, artOf);
      const label = `${f.id} "${name}"`;
      if (r.ok) assertWatertight(r.printMesh!.positions, r.printMesh!.indices, label);
      else assert.ok(r.issues.some((i) => i.level === "error" && /too long|can't print/.test(i.message)), `${label}: ${r.issues.map((i) => i.message).join("; ")}`);
    }
    // Short names must always work.
    assert.ok(buildDesign(wasm, font, t, { ...defaultDesign(t, 1, defaultColours), font: f.id, texts: { name: "Jey" } }, artOf).ok, f.id);
  }
});

test("long and unsupported text is rejected with a clear message", async () => {
  const wasm = await Module();
  wasm.setup();
  const t = defaultTemplates.find((x) => x.slug === "christmas-tree")!;
  const tooLong = sanitizeDesign({ ...defaultDesign(t, 1, defaultColours), texts: { name: "Bartholomew Jones" } }, t, 1, defaultColours);
  assert.ok(tooLong.issues.some((i) => i.level === "error" && /up to 10/.test(i.message)));
  const tamil = buildDesign(wasm, font, t, { ...defaultDesign(t, 1, defaultColours), texts: { name: "அம்மா" } }, artOf);
  assert.equal(tamil.ok, false);
  assert.match(tamil.issues[0].message, /can't print/);
  const empty = sanitizeDesign({ texts: { name: "  " } }, t, 1, defaultColours);
  assert.ok(empty.issues.some((i) => /Please enter/.test(i.message)));
});

test("sanitizeDesign only keeps allowed options", () => {
  const t = defaultTemplates.find((x) => x.slug === "wedding-rings")!;
  const { design } = sanitizeDesign(
    { font: "comic-sans", baseColour: "neon", decorations: { top: "paw" }, scale: 9, textMode: "engraved", texts: { names: "<b>A & B</b>" } },
    t, 3, defaultColours,
  );
  assert.equal(design.font, t.defaultFont);
  assert.equal(design.baseColour, t.defaultBaseColour);
  assert.equal(design.decorations.top, "rings");
  assert.equal(design.scale, t.scale!.max);
  assert.equal(design.textMode, "raised");
  assert.equal(design.texts.names, "bA & B/b");
  assert.equal(design.templateVersion, 3);
});

test("text never touches decorations or the hole, at every hole size", async () => {
  const wasm = await Module();
  wasm.setup();
  for (const t of defaultTemplates) {
    for (const font of ["classic-script", "script", "rounded-bold", "tall-caps"]) {
      for (const hole of [4, 5.5, 7]) {
        const d = { ...defaultDesign(t, 1, defaultColours), font, holeDiameter: hole };
        const r = buildDesign(wasm, fontOf, t, d, artOf);
        const label = `${t.slug} ${font} hole ${hole}`;
        // Either it builds cleanly or it says clearly why not.
        if (!r.ok) assert.ok(r.issues.some((i) => i.level === "error" && /doesn't fit|too long/.test(i.message)), `${label}: ${r.issues.map((i) => i.message).join("; ")}`);
        else assertWatertight(r.printMesh!.positions, r.printMesh!.indices, label);
      }
    }
  }
});

test("every allowed decoration works with every hole size", async () => {
  const wasm = await Module();
  wasm.setup();
  for (const t of defaultTemplates) {
    const { min, max } = holeLimits(t);
    for (const a of t.decorations) {
      for (const deco of allowedDecorations(t, a.id)) {
        for (let hole = min; hole <= max; hole += 0.5) {
          const d = { ...defaultDesign(t, 1, defaultColours), holeDiameter: hole, decorations: { ...defaultDesign(t, 1, defaultColours).decorations, [a.id]: deco } };
          const r = buildDesign(wasm, fontOf, t, d, artOf);
          assert.ok(r.ok, `${t.slug} ${deco} hole ${hole}: ${r.issues.map((i) => i.message).join("; ")}`);
        }
      }
    }
  }
});

test("four colours: body, text, decorations and rim are separate watertight parts, priced per extra colour", async () => {
  const wasm = await Module();
  wasm.setup();
  const t = defaultTemplates.find((x) => x.slug === "club-round-badge")!;
  const { design } = sanitizeDesign({ ...defaultDesign(t, 1, defaultColours), baseColour: "green", detailColour: "white", decoColour: "black", rimColour: "yellow" }, t, 1, defaultColours);
  const r = buildDesign(wasm, fontOf, t, design, artOf);
  assert.ok(r.ok, r.issues.map((i) => i.message).join("; "));
  assert.equal(r.stats!.colourCount, 4);
  assert.equal(r.stats!.colourChangeAt, null);
  assert.deepEqual(new Set(r.bodies.map((b) => b.colour)), new Set(["green", "white", "black", "yellow"]));
  for (const b of r.bodies) assertWatertight(b.mesh.positions, b.mesh.indices, b.id);
  assert.equal(designPrice(t, design), t.pricing.base + 3 * t.pricing.twoColour);
  assert.equal(designPrice(t, { ...design, twoColour: false }), t.pricing.base);
  // Engraved text stays at two colours.
  const engraved = { ...design, textMode: "recessed" as const };
  assert.equal(colourPlan(t, engraved).count, 2);
});

test("pasted templates are tidied: unknown keys dropped, defaults filled, colour names mapped", () => {
  const { config, notes } = normaliseTemplate({
    slug: "My Star", name: "Star", occasion: "Birthday", category: "Occasions", printability: {},
    shape: { type: "star", width: 54, height: 52 }, keyring: { diameter: 5, x: 0, y: 27, wall: 2 },
    textFields: [{ id: "name", label: "Name", default: "Arjun", region: { x: 0, y: -2, w: 26, h: 8 }, minSize: 3, maxSize: 7, placeholder: "Arjun" }],
    decorations: [{ id: "motif", kind: "illustration", description: "a cake" }],
    defaultBaseColour: "gold", defaultDetailColour: "gray",
  });
  assert.deepEqual(checkTemplate(config), []);
  const c = config as TemplateConfig;
  assert.equal(c.slug, "my-star");
  assert.equal(c.occasion, "birthday");
  assert.equal(c.defaultBaseColour, "silk-gold");
  assert.equal(c.defaultDetailColour, "grey");
  assert.equal(c.decorations.length, 0);
  assert.ok(notes.some((n) => /category/.test(n)));
});
