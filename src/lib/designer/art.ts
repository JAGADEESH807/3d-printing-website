/**
 * Picture-based charms ("art" shape). Each art file is traced from a reference picture by
 * scripts/trace-charm.py and lives in public/designer/art/<id>.json. It holds the outline
 * and up to three raised colour layers (slots a, b, c) on top of the body (slot "base").
 */
export interface ArtLayer {
  slot: "base" | "a" | "b" | "c";
  label: string;
  /** Colour id the picture uses for this layer. */
  colour: string;
  /** Polygons as flat [x, y, x, y, ...] lists in mm, centred, Y up. Outlines run counter-clockwise, holes clockwise. */
  polygons: number[][];
}

export interface ArtData {
  id: string;
  width: number;
  height: number;
  hole: { x: number; y: number } | null;
  text: { x: number; y: number; w: number; h: number } | null;
  silhouette: number[][];
  layers: ArtLayer[];
}

export const ART_SLOTS = ["a", "b", "c"] as const;
export type ArtSlot = (typeof ART_SLOTS)[number];

export const artUrl = (id: string) => `/designer/art/${encodeURIComponent(id)}.json`;

/** Basic shape check, so a broken file gives a clear error instead of a crash. */
export function isArtData(x: unknown): x is ArtData {
  const a = x as ArtData;
  return Boolean(a && typeof a.id === "string" && typeof a.width === "number" && Array.isArray(a.silhouette) && Array.isArray(a.layers));
}
