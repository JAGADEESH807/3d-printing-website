/* eslint-disable @typescript-eslint/no-explicit-any */
// Draws every starter template from above (debug helper): npx tsx tests/render-templates.mts out.html [raised|recessed] [font] [hole]
// ONLY=slug1,slug2 limits the list. Thumbnails: screenshot each svg[id^=thumb-] with Playwright (omitBackground)
// into public/designer/templates/<slug>.png.
import Module from "manifold-3d";
import opentype from "opentype.js";
import { readFileSync, writeFileSync } from "node:fs";
import { buildDesign } from "../src/lib/designer/engine.ts";
import { DESIGNER_FONTS } from "../src/lib/designer/fonts.ts";
import { builtInTemplates as defaultTemplates, defaultColours } from "../src/lib/designer/templates.ts";
import type { ArtData } from "../src/lib/designer/art.ts";
import { defaultDesign } from "../src/lib/designer/validate.ts";
const wasm = await Module(); wasm.setup();
const artCache = new Map<string, ArtData>();
const artOf = (id: string) => { if (!artCache.has(id)) artCache.set(id, JSON.parse(readFileSync(`public/designer/art/${id}.json`, "utf8"))); return artCache.get(id)!; };
const fonts = new Map(DESIGNER_FONTS.map((f) => { const b = readFileSync(`public/designer/fonts/${f.file}`); return [f.id, opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))]; }));
const hex = (id: string) => defaultColours.find((c) => c.id === id)?.hex ?? "#888";
let html = `<body style="display:flex;flex-wrap:wrap;gap:12px;font:12px sans-serif;background:#ddd">`;
const mode = process.argv[3] ?? "raised";
for (const t of defaultTemplates.filter((x) => !process.env.ONLY || process.env.ONLY.split(",").includes(x.slug) || (process.env.ONLY === "new" && defaultTemplates.indexOf(x) >= 47))) {
  const d = { ...defaultDesign(t, 1, defaultColours), textMode: mode as any, ...(process.argv[4] ? { font: process.argv[4] } : {}), ...(process.argv[5] ? { holeDiameter: Number(process.argv[5]) } : {}) };
  const r = buildDesign(wasm, (id) => fonts.get(id) as any, t, d, artOf);
  let svg = "";
  if (r.stats) {
    const tris: [number, string, string][] = [];
    for (const b of r.bodies) {
      const { positions: p, indices: ix } = b.mesh;
      for (let i = 0; i < ix.length; i += 3) {
        const a = ix[i] * 3, bb = ix[i + 1] * 3, c = ix[i + 2] * 3;
        const nz = (p[bb] - p[a]) * (p[c + 1] - p[a + 1]) - (p[bb + 1] - p[a + 1]) * (p[c] - p[a]);
        if (nz <= 1e-9) continue;
        const z = (p[a + 2] + p[bb + 2] + p[c + 2]) / 3;
        tris.push([z, `${p[a]},${-p[a + 1]} ${p[bb]},${-p[bb + 1]} ${p[c]},${-p[c + 1]}`, hex(b.colour)]);
      }
    }
    tris.sort((x, y) => x[0] - y[0]);
    svg = tris.map(([, pts, col]) => `<polygon points="${pts}" fill="${col}" stroke="${col}" stroke-width="0.05"/>`).join("");
  }
  html += `<div style="background:#fff;padding:6px;width:300px"><b>${t.slug}</b> ${r.ok ? `${r.stats!.width.toFixed(1)}×${r.stats!.height.toFixed(1)} mm` : ""}<br><span style="color:#b00">${r.issues.map((i) => i.message).join("<br>")}</span>
  <svg id="thumb-${t.slug}" viewBox="${r.stats ? `${-r.stats!.width / 2 - 3} ${-r.stats!.height / 2 - 3} ${r.stats!.width + 6} ${r.stats!.height + 6}` : "-40 -40 80 80"}" width="300" height="300" style="background:transparent">${svg}</svg></div>`;
}
writeFileSync(process.argv[2] ?? "/tmp/templates.html", html);
