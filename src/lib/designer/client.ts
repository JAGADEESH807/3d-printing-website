"use client";

import type { ManifoldToplevel } from "manifold-3d";
import { fontById, fontUrl } from "./fonts";
import { artUrl, isArtData, type ArtData } from "./art";
import type { GlyphFont } from "./text";

let wasmPromise: Promise<ManifoldToplevel> | null = null;

/** Loads the Manifold geometry engine (WebAssembly) once. */
export function loadManifold(): Promise<ManifoldToplevel> {
  wasmPromise ??= (async () => {
    const { default: Module } = await import("manifold-3d");
    const wasm = await Module({ locateFile: () => "/designer/manifold.wasm" });
    wasm.setup();
    return wasm;
  })().catch((e) => {
    wasmPromise = null;
    throw e;
  });
  return wasmPromise;
}

const fontCache = new Map<string, Promise<GlyphFont>>();

/** Loads and parses a designer font once. */
export function loadFont(id: string): Promise<GlyphFont> {
  const def = fontById.get(id);
  if (!def) return Promise.reject(new Error(`Unknown font ${id}`));
  let p = fontCache.get(id);
  if (!p) {
    p = (async () => {
      const [mod, res] = await Promise.all([import("opentype.js"), fetch(fontUrl(def))]);
      const opentype = (mod as unknown as { default?: { parse: typeof mod.parse } }).default ?? mod;
      if (!res.ok) throw new Error(`Font ${id} failed to load`);
      return opentype.parse(await res.arrayBuffer()) as unknown as GlyphFont;
    })();
    p.catch(() => fontCache.delete(id));
    fontCache.set(id, p);
  }
  return p;
}

const artCache = new Map<string, Promise<ArtData>>();

/** Loads a picture charm's traced colour layers once. */
export function loadArt(id: string): Promise<ArtData> {
  let p = artCache.get(id);
  if (!p) {
    p = (async () => {
      const res = await fetch(artUrl(id));
      if (!res.ok) throw new Error(`Picture ${id} failed to load`);
      const data: unknown = await res.json();
      if (!isArtData(data)) throw new Error(`Picture ${id} is not valid`);
      return data;
    })();
    p.catch(() => artCache.delete(id));
    artCache.set(id, p);
  }
  return p;
}

export function downloadBlob(data: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
