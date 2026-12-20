import { decorationById } from "./shapes";
import { fontById } from "./fonts";
import { templateDefaults, textFieldDefaults } from "./templates";
import { DESIGN_SCHEMA_VERSION, type DesignConfig, type DesignerColour, type Issue, type TemplateConfig } from "./types";

export const SHAPES = ["roundedRect", "circle", "oval", "heart", "star", "tree", "tag", "bone", "hexagon", "house", "cloud", "shield", "puzzle", "dogtag", "ghost", "cat", "dog", "dino", "astronaut", "ninja", "fox", "paw", "controller", "rings", "rakhi", "lotus", "diya", "gradcap", "books", "dome", "crescent", "flower", "pumpkin", "gear", "guitar", "car", "bike", "mug", "suitcase", "bird", "panda", "koala", "bunny", "husky", "elephant", "owl", "peacock", "unicorn", "cake", "cupcake", "balloons", "gift", "crown", "partyhat", "trident", "ganesha", "jersey", "robot", "strawhat", "art", "outline"];
const isNum = (v: unknown, min = -Infinity, max = Infinity): v is number => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const isStr = (v: unknown, max = 200): v is string => typeof v === "string" && v.length <= max;

/** Checks a template's JSON (from the admin editor). Returns a list of problems; empty means valid. */
export function checkTemplate(t: unknown): string[] {
  const e: string[] = [];
  const c = t as Partial<TemplateConfig> | null;
  if (!c || typeof c !== "object") return ["Template must be a JSON object."];
  if (!isStr(c.slug, 60) || !/^[a-z0-9-]+$/.test(c.slug)) e.push("slug: use lowercase letters, numbers and dashes.");
  if (!isStr(c.name, 80) || !c.name.trim()) e.push("name is required.");
  if (!isStr(c.occasion, 60) || !c.occasion) e.push("occasion is required (an occasion slug).");
  if (!c.shape || !SHAPES.includes(c.shape.type)) e.push(`shape.type must be one of: ${SHAPES.join(", ")}.`);
  else {
    if (!isNum(c.shape.width, 15, 120)) e.push("shape.width must be 15 to 120 mm.");
    if (!isNum(c.shape.height, 10, 120)) e.push("shape.height must be 10 to 120 mm.");
    if (c.shape.type === "art" && (!isStr(c.shape.art, 80) || !/^[a-z0-9-]+$/.test(c.shape.art)))
      e.push('shape.art must name a traced picture in /designer/art/ (e.g. "charm-dino"), made with scripts/trace-charm.py.');
  }
  if (c.artSlots != null) {
    if (!Array.isArray(c.artSlots) || c.artSlots.length > 3) e.push("artSlots must be a list of up to 3 colour slots (a, b, c).");
    else
      c.artSlots.forEach((a, i) => {
        if (!["a", "b", "c"].includes(a?.slot) || !isStr(a?.label, 40) || !isStr(a?.default, 40)) e.push(`artSlots[${i}] needs slot (a, b or c), label and default colour.`);
      });
  }
  if (!isNum(c.thickness, 1.6, 8)) e.push("thickness must be 1.6 to 8 mm.");
  if (!c.border || typeof c.border.enabled !== "boolean" || !isNum(c.border.width, 0.8, 4)) e.push("border needs enabled (true/false) and width 0.8 to 4 mm.");
  if (!c.keyring || !isNum(c.keyring.diameter, 3, 10) || !isNum(c.keyring.x) || !isNum(c.keyring.y) || !isNum(c.keyring.wall, 1.2, 5))
    e.push("keyring needs diameter (3 to 10), x, y and wall (1.2 to 5) in mm.");
  if (c.keyring && ((c.keyring.min != null && !isNum(c.keyring.min, 3, 10)) || (c.keyring.max != null && !isNum(c.keyring.max, 3, 12))))
    e.push("keyring.min and keyring.max (hole sizes customers can pick) must be 3 to 12 mm.");
  if (!Array.isArray(c.textFields) || c.textFields.length > 4) e.push("textFields must be a list of up to 4 fields.");
  else
    c.textFields.forEach((f, i) => {
      const p = `textFields[${i}]`;
      if (!isStr(f?.id, 30) || !/^[a-z0-9_-]+$/i.test(f.id)) e.push(`${p}.id is required.`);
      if (!isStr(f?.label, 40)) e.push(`${p}.label is required.`);
      if (!isStr(f?.default, 40)) e.push(`${p}.default must be text.`);
      if (!isNum(f?.maxCharacters, 1, 40)) e.push(`${p}.maxCharacters must be 1 to 40.`);
      if (typeof f?.required !== "boolean") e.push(`${p}.required must be true or false.`);
      const r = f?.region;
      if (!r || !isNum(r.x) || !isNum(r.y) || !isNum(r.w, 2, 120) || !isNum(r.h, 2, 120)) e.push(`${p}.region needs x, y, w and h in mm.`);
      if (!isNum(f?.minSize, 1.5, 30) || !isNum(f?.maxSize, 1.5, 40) || f.minSize > f.maxSize) e.push(`${p}: minSize and maxSize are letter heights in mm, minSize ≤ maxSize.`);
    });
  if (!Array.isArray(c.fonts) || !c.fonts.length || c.fonts.some((f) => !fontById.has(f))) e.push(`fonts must list font ids from: ${[...fontById.keys()].join(", ")}.`);
  if (!c.defaultFont || !c.fonts?.includes(c.defaultFont)) e.push("defaultFont must be one of the template's fonts.");
  if (!Array.isArray(c.textModes) || !c.textModes.length || c.textModes.some((m) => m !== "raised" && m !== "recessed")) e.push('textModes must contain "raised" and/or "recessed".');
  if (!isNum(c.raisedHeight, 0.4, 3)) e.push("raisedHeight must be 0.4 to 3 mm.");
  if (!isNum(c.recessDepth, 0.3, 2) || (isNum(c.thickness) && c.recessDepth >= c.thickness - 0.8)) e.push("recessDepth must be 0.3 to 2 mm and leave at least 0.8 mm of floor.");
  if (!Array.isArray(c.decorations)) e.push("decorations must be a list (can be empty).");
  else
    c.decorations.forEach((d, i) => {
      const p = `decorations[${i}]`;
      if (!isStr(d?.id, 30) || !isStr(d?.label, 40)) e.push(`${p} needs id and label.`);
      if (!isNum(d?.x) || !isNum(d?.y) || !isNum(d?.size, 4, 60)) e.push(`${p} needs x, y and size (4 to 60 mm).`);
      if (d?.default != null && !decorationById.has(d.default)) e.push(`${p}.default must be a decoration id or null.`);
      if (d?.allowed && (!Array.isArray(d.allowed) || d.allowed.some((a) => !decorationById.has(a)))) e.push(`${p}.allowed lists an unknown decoration.`);
    });
  if (!Array.isArray(c.colours)) e.push("colours must be a list of colour ids (empty = all).");
  if (!isStr(c.defaultBaseColour, 40) || !isStr(c.defaultDetailColour, 40)) e.push("defaultBaseColour and defaultDetailColour are required.");
  if (!c.pricing || !isNum(c.pricing.base, 0, 100000) || !isNum(c.pricing.twoColour, 0, 100000)) e.push("pricing needs base and twoColour in rupees.");
  if (!isNum(c.minFeature, 0.3, 3)) e.push("minFeature must be 0.3 to 3 mm.");
  if (c.scale && (!isNum(c.scale.min, 0.5, 1) || !isNum(c.scale.max, 1, 2))) e.push("scale needs min (0.5 to 1) and max (1 to 2).");
  if (c.thumbnail != null && !isStr(c.thumbnail, 500)) e.push("thumbnail must be a link or /path.");
  if (!Array.isArray(c.exports) || c.exports.some((x) => x !== "stl" && x !== "3mf")) e.push('exports must list "stl" and/or "3mf".');
  return e;
}

const TEMPLATE_KEYS = new Set<string>([
  "slug", "name", "occasion", "description", "shape", "thickness", "border", "keyring", "textFields", "fonts", "defaultFont",
  "textModes", "raisedHeight", "recessDepth", "decorations", "colours", "defaultBaseColour", "defaultDetailColour",
  "defaultDecoColour", "defaultRimColour", "pricing", "minFeature", "scale", "exports", "thumbnail", "artSlots",
]);
const FIELD_KEYS = new Set(["id", "label", "placeholder", "default", "maxCharacters", "required", "region", "minSize", "maxSize", "kind"]);
const ANCHOR_KEYS = new Set(["id", "label", "x", "y", "size", "rotation", "allowed", "default"]);
/** Colour names people often use, mapped to our colour ids. */
const COLOUR_ALIASES: Record<string, string> = {
  gold: "silk-gold", silver: "silk-silver", charcoal: "black", cream: "beige", ivory: "white",
  tan: "beige", lavender: "purple", violet: "purple", gray: "grey", maroon: "red", lime: "green",
};

/**
 * Tidies a template pasted in admin before it is checked: fills in missing settings with the
 * defaults, drops keys the designer doesn't use and maps common colour names. Returns notes on what changed.
 */
export function normaliseTemplate(raw: unknown): { config: unknown; notes: string[] } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { config: raw, notes: [] };
  const notes: string[] = [];
  const src = raw as Record<string, unknown>;
  const dropped = Object.keys(src).filter((k) => !TEMPLATE_KEYS.has(k));
  if (dropped.length) notes.push(`Ignored settings the designer doesn't use: ${dropped.join(", ")}.`);
  const c: Record<string, unknown> = { ...templateDefaults };
  for (const [k, v] of Object.entries(src)) if (TEMPLATE_KEYS.has(k) && v !== undefined) c[k] = v;
  if (typeof c.slug === "string") c.slug = c.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  if (typeof c.occasion === "string") c.occasion = c.occasion.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  if (c.border && typeof c.border === "object") c.border = { ...templateDefaults.border, ...(c.border as object) };
  if (c.pricing && typeof c.pricing === "object") c.pricing = { ...templateDefaults.pricing, ...(c.pricing as object) };
  if (Array.isArray(c.textFields))
    c.textFields = c.textFields.map((f) => {
      if (!f || typeof f !== "object") return f;
      const out: Record<string, unknown> = { ...textFieldDefaults };
      for (const [k, v] of Object.entries(f)) if (FIELD_KEYS.has(k)) out[k] = v;
      if (out.label == null && typeof out.id === "string") out.label = out.id;
      return out;
    });
  if (Array.isArray(c.decorations)) {
    // A decoration with no position is only a description of artwork; it can't be placed.
    const placeable = c.decorations.filter((d) => d && typeof d === "object" && ["x", "y", "size"].every((k) => typeof (d as Record<string, unknown>)[k] === "number"));
    if (placeable.length < c.decorations.length)
      notes.push(`Left out ${c.decorations.length - placeable.length} decoration(s) with no x, y and size (a description alone can't be printed; new artwork has to be drawn in code).`);
    c.decorations = placeable;
  }
  if (Array.isArray(c.decorations))
    c.decorations = c.decorations.map((d) => {
      if (!d || typeof d !== "object") return d;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(d)) if (ANCHOR_KEYS.has(k)) out[k] = v;
      if (out.label == null && typeof out.id === "string") out.label = out.id;
      if (out.default === undefined) out.default = null;
      return out;
    });
  for (const k of ["defaultBaseColour", "defaultDetailColour", "defaultDecoColour", "defaultRimColour"]) {
    const v = c[k];
    if (typeof v === "string" && COLOUR_ALIASES[v.toLowerCase()]) {
      notes.push(`${k} "${v}" became "${COLOUR_ALIASES[v.toLowerCase()]}".`);
      c[k] = COLOUR_ALIASES[v.toLowerCase()];
    }
  }
  if (Array.isArray(c.colours)) c.colours = c.colours.map((v) => (typeof v === "string" && COLOUR_ALIASES[v.toLowerCase()]) || v);
  if (Array.isArray(c.fonts) && typeof c.defaultFont === "string" && !c.fonts.includes(c.defaultFont)) c.defaultFont = c.fonts[0];
  return { config: c, notes };
}

/** Colours a template offers, in order. */
export function templateColours(t: TemplateConfig, colours: DesignerColour[]) {
  const available = colours.filter((c) => c.available).sort((a, b) => a.sort - b.sort);
  return t.colours.length ? available.filter((c) => t.colours.includes(c.id)) : available;
}

export function allowedDecorations(t: TemplateConfig, anchorId: string): string[] {
  const a = t.decorations.find((d) => d.id === anchorId);
  if (!a) return [];
  return a.allowed?.length ? a.allowed : [...decorationById.keys()];
}

/** A fresh design using the template's defaults. */
export function defaultDesign(t: TemplateConfig, version: number, colours: DesignerColour[]): DesignConfig {
  const list = templateColours(t, colours);
  const pick = (id: string, fallback: number) => (list.some((c) => c.id === id) ? id : (list[fallback]?.id ?? list[0]?.id ?? id));
  return {
    v: DESIGN_SCHEMA_VERSION,
    template: t.slug,
    templateVersion: version,
    texts: Object.fromEntries(t.textFields.map((f) => [f.id, f.default])),
    font: t.defaultFont,
    textMode: t.textModes[0],
    decorations: Object.fromEntries(t.decorations.map((d) => [d.id, d.default])),
    baseColour: pick(t.defaultBaseColour, 0),
    detailColour: pick(t.defaultDetailColour, 1),
    twoColour: true,
    decoColour: t.defaultDecoColour && list.some((c) => c.id === t.defaultDecoColour) ? t.defaultDecoColour : null,
    rimColour: t.defaultRimColour && list.some((c) => c.id === t.defaultRimColour) ? t.defaultRimColour : null,
    ...(t.artSlots?.length ? { artColours: Object.fromEntries(t.artSlots.map((a) => [a.slot, list.some((c) => c.id === a.default) ? a.default : pick(t.defaultDetailColour, 1)])) } : {}),
    scale: 1,
    holeDiameter: t.keyring.diameter,
    textScale: Object.fromEntries(t.textFields.map((f) => [f.id, 1])),
  };
}

/** Allowed characters: letters, digits, spaces and common punctuation. */
const SAFE_TEXT = /[^\p{L}\p{N} .,'&!?@#+\-/:()♥]/gu;

/**
 * Cleans a design from the browser so it only uses what the template allows.
 * Used on both sides: the designer shows the issues, the server rejects errors.
 */
export function sanitizeDesign(raw: unknown, t: TemplateConfig, version: number, colours: DesignerColour[]): { design: DesignConfig; issues: Issue[] } {
  const d = (raw ?? {}) as Partial<DesignConfig>;
  const base = defaultDesign(t, version, colours);
  const issues: Issue[] = [];
  const texts: Record<string, string> = {};
  for (const f of t.textFields) {
    const value = String(d.texts?.[f.id] ?? "").replace(/\s+/g, " ").replace(SAFE_TEXT, "");
    texts[f.id] = value.slice(0, 60);
    const trimmed = value.trim();
    if (f.required && !trimmed) issues.push({ level: "error", field: f.id, message: `Please enter the ${f.label.toLowerCase()}.` });
    if ([...trimmed].length > f.maxCharacters) issues.push({ level: "error", field: f.id, message: `${f.label} can be up to ${f.maxCharacters} characters.` });
  }
  const list = templateColours(t, colours);
  const colourOk = (id: unknown): id is string => typeof id === "string" && list.some((c) => c.id === id);
  const decorations: Record<string, string | null> = {};
  for (const a of t.decorations) {
    const v = d.decorations?.[a.id];
    decorations[a.id] = v === null ? null : typeof v === "string" && allowedDecorations(t, a.id).includes(v) ? v : a.default;
  }
  const scaleMin = t.scale?.min ?? 1;
  const scaleMax = t.scale?.max ?? 1;
  const scale = isNum(d.scale) ? Math.min(scaleMax, Math.max(scaleMin, Math.round(d.scale * 100) / 100)) : 1;
  const design: DesignConfig = {
    ...base,
    texts,
    font: typeof d.font === "string" && t.fonts.includes(d.font) ? d.font : base.font,
    textMode: d.textMode && t.textModes.includes(d.textMode) ? d.textMode : base.textMode,
    decorations,
    baseColour: colourOk(d.baseColour) ? d.baseColour : base.baseColour,
    detailColour: colourOk(d.detailColour) ? d.detailColour : base.detailColour,
    twoColour: typeof d.twoColour === "boolean" ? d.twoColour : base.twoColour,
    decoColour: d.decoColour === undefined ? base.decoColour : colourOk(d.decoColour) ? d.decoColour : null,
    rimColour: d.rimColour === undefined ? base.rimColour : colourOk(d.rimColour) ? d.rimColour : null,
    ...(t.artSlots?.length
      ? { artColours: Object.fromEntries(t.artSlots.map((a) => [a.slot, colourOk(d.artColours?.[a.slot]) ? d.artColours![a.slot] : base.artColours![a.slot]])) }
      : {}),
    scale,
    holeDiameter: holeLimits(t).clamp(d.holeDiameter),
    textScale: Object.fromEntries(
      t.textFields.map((f) => {
        const v = d.textScale?.[f.id];
        return [f.id, isNum(v) ? Math.min(1, Math.max(0.4, Math.round(v * 20) / 20)) : 1];
      }),
    ),
  };
  if (design.twoColour && t.textFields.length > 0 && t.shape.type !== "art" && design.baseColour === design.detailColour)
    issues.push({ level: "warning", message: "Both colours are the same. Pick a different detail colour, or switch to one colour to save the extra charge." });
  return { design, issues };
}

/** The keyring hole sizes a customer can choose. */
export function holeLimits(t: TemplateConfig) {
  const min = Math.min(t.keyring.min ?? 4, t.keyring.diameter);
  const max = Math.max(t.keyring.max ?? 7, t.keyring.diameter);
  return {
    min,
    max,
    clamp: (v: unknown) => (isNum(v) ? Math.min(max, Math.max(min, Math.round(v * 2) / 2)) : t.keyring.diameter),
  };
}

/** Most filament colours in one keychain. */
export const MAX_COLOURS = 4;

/**
 * Which colour each part prints in. Raised text can have up to four colours:
 * body, text, decorations and rim. Recessed text stays at two (body and letters).
 */
export function colourPlan(t: TemplateConfig, d: DesignConfig) {
  const multi = d.twoColour;
  const raised = d.textMode === "raised";
  const hasDeco = Object.values(d.decorations).some(Boolean);
  const text = multi ? d.detailColour : d.baseColour;
  const deco = multi && raised && hasDeco ? (d.decoColour ?? d.detailColour) : text;
  const rim = multi && raised && t.border.enabled ? (d.rimColour ?? d.detailColour) : text;
  const art: Record<string, string> = {};
  for (const slot of t.shape.type === "art" ? (t.artSlots ?? []) : []) art[slot.slot] = multi && raised ? (d.artColours?.[slot.slot] ?? slot.default) : d.baseColour;
  const hasText = t.textFields.length > 0;
  const used = [d.baseColour, ...(hasText ? [text] : []), ...(hasDeco ? [deco] : []), ...(t.border.enabled && raised ? [rim] : []), ...Object.values(art)];
  const list = [...new Set(used)];
  return { base: d.baseColour, text, deco, rim, art, list, count: list.length };
}

/** Price in rupees (GST included): base price plus the charge for each extra colour. */
export function designPrice(t: TemplateConfig, d: DesignConfig) {
  return Math.round(t.pricing.base + Math.max(0, colourPlan(t, d).count - 1) * t.pricing.twoColour);
}

/** Short human summary, for the cart and order. */
export function designSummary(t: TemplateConfig, d: DesignConfig, colours: DesignerColour[]) {
  const name = (id: string) => colours.find((c) => c.id === id)?.name ?? id;
  const words = t.textFields.map((f) => d.texts[f.id]?.trim()).filter(Boolean).join(" / ");
  const plan = colourPlan(t, d);
  const parts = [`${name(plan.base)} body`];
  if (plan.count > 1) {
    parts.push(`${name(plan.text)} text`);
    if (Object.values(d.decorations).some(Boolean) && plan.deco !== plan.text) parts.push(`${name(plan.deco)} decorations`);
    if (t.border.enabled && d.textMode === "raised" && plan.rim !== plan.text) parts.push(`${name(plan.rim)} rim`);
  }
  const col = plan.count > 1 ? parts.join(", ") : name(plan.base);
  const font = fontById.get(d.font)?.name ?? d.font;
  const hole = d.holeDiameter && d.holeDiameter !== t.keyring.diameter ? `, ${d.holeDiameter} mm hole` : "";
  return `"${words}" · ${col} · ${font}, ${d.textMode} text${hole}`;
}
