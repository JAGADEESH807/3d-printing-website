import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ManifoldToplevel } from "manifold-3d";
import { isArtData, type ArtData } from "./art";
import { buildDesign } from "./engine";
import { DESIGNER_FONTS, fontById } from "./fonts";
import type { GlyphFont } from "./text";
import type { DesignConfig, TemplateConfig } from "./types";

let wasm: Promise<ManifoldToplevel> | null = null;
const fonts = new Map<string, Promise<GlyphFont>>();

async function font(id: string) {
  const def = fontById.get(id) ?? DESIGNER_FONTS[0];
  let p = fonts.get(def.id);
  if (!p) {
    p = (async () => {
      const [mod, buf] = await Promise.all([import("opentype.js"), readFile(path.join(process.cwd(), "public/designer/fonts", def.file))]);
      const opentype = (mod as unknown as { default?: { parse: typeof mod.parse } }).default ?? mod;
      return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)) as unknown as GlyphFont;
    })();
    fonts.set(def.id, p);
  }
  return p;
}

const arts = new Map<string, Promise<ArtData | null>>();

async function art(id: string) {
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  let p = arts.get(id);
  if (!p) {
    p = readFile(path.join(process.cwd(), "public/designer/art", `${id}.json`), "utf8")
      .then((s) => {
        const d: unknown = JSON.parse(s);
        return isArtData(d) ? d : null;
      })
      .catch(() => null);
    arts.set(id, p);
  }
  return p;
}

/**
 * Rebuilds a design on the server as a second check before it is saved.
 * Returns the first error, or null when it builds cleanly. If the geometry
 * engine can't run here (for example a hosting limit), returns null and logs,
 * since the browser has already done the same check.
 */
export async function serverCheckDesign(t: TemplateConfig, d: DesignConfig): Promise<string | null> {
  try {
    wasm ??= import("manifold-3d").then(async ({ default: Module }) => {
      const w = await Module();
      w.setup();
      return w;
    });
    const [w, f, a] = await Promise.all([wasm, font(d.font), t.shape.type === "art" && t.shape.art ? art(t.shape.art) : null]);
    const r = buildDesign(w, () => f, t, d, () => a);
    return r.ok ? null : (r.issues.find((i) => i.level === "error")?.message ?? "This design can't be printed.");
  } catch (e) {
    wasm = null;
    console.error("Server geometry check unavailable", e instanceof Error ? e.message : e);
    return null;
  }
}
