"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/pricing";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { buildDesign, type BuildResult } from "@/lib/designer/engine";
import { downloadBlob, loadArt, loadFont, loadManifold } from "@/lib/designer/client";
import { sha256, to3mf, toStl } from "@/lib/designer/exporters";
import { DESIGNER_FONTS, fontById, fontUrl } from "@/lib/designer/fonts";
import { decorationById } from "@/lib/designer/shapes";
import { allowedDecorations, colourPlan, defaultDesign, designPrice, holeLimits, sanitizeDesign, templateColours } from "@/lib/designer/validate";
import type { DesignConfig, DesignerCatalog, DesignerColour, Issue, TemplateRecord } from "@/lib/designer/types";
import { DesignerViewer } from "./DesignerViewer";

export interface DesignerProps {
  catalog: DesignerCatalog;
  initial?: { template?: string; design?: DesignConfig; designId?: string; token?: string | null };
  admin: boolean;
  dbConnected: boolean;
}

const EMPTY: BuildResult = { ok: false, issues: [], bodies: [], printMesh: null, stats: null };
const fontFaces = DESIGNER_FONTS.map((f) => `@font-face{font-family:"kc-${f.id}";src:url(${fontUrl(f)}) format("woff");font-display:swap}`).join("");

function Section({ n, title, children, aside }: { n: number; title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-stone-900 text-xs text-white">{n}</span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Swatch({ hex, name, selected, onClick }: { hex: string; name: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      title={name}
      className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs font-medium ring-1 transition ${selected ? "bg-stone-900 text-white ring-stone-900" : "bg-white ring-stone-200 hover:ring-stone-400"}`}
    >
      <span className="h-6 w-6 rounded-full ring-1 ring-black/10" style={{ background: hex }} />
      {name}
    </button>
  );
}

const toDotted = (iso: string) => (iso ? iso.split("-").reverse().join(".") : "");

export function KeychainDesigner({ catalog, initial, admin, dbConnected }: DesignerProps) {
  const cart = useCart();
  const { occasions, templates, colours } = catalog;
  const firstTemplate = templates.find((t) => t.config.slug === (initial?.design?.template ?? initial?.template)) ?? templates[0];
  const [occasion, setOccasion] = useState(firstTemplate?.config.occasion ?? occasions[0]?.slug ?? "");
  const [record, setRecord] = useState<TemplateRecord | undefined>(firstTemplate);
  const [design, setDesign] = useState<DesignConfig | null>(() => {
    if (!firstTemplate) return null;
    if (initial?.design) return sanitizeDesign(initial.design, firstTemplate.config, firstTemplate.version, colours).design;
    return defaultDesign(firstTemplate.config, firstTemplate.version, colours);
  });
  const [result, setResult] = useState<BuildResult>(EMPTY);
  const [busy, setBusy] = useState(true);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [adding, setAdding] = useState<"idle" | "saving" | "added">("idle");
  const [addError, setAddError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const buildId = useRef(0);

  const template = record?.config;
  const palette = useMemo(() => (template ? templateColours(template, colours) : []), [template, colours]);
  const hexOf = useCallback((id: string) => colours.find((c) => c.id === id)?.hex ?? "#cccccc", [colours]);
  const colourName = useCallback((id: string) => colours.find((c) => c.id === id)?.name ?? id, [colours]);
  const sanitized = useMemo(() => (template && design ? sanitizeDesign(design, template, record!.version, colours) : null), [template, design, record, colours]);

  // Rebuild the model shortly after each change, entirely in the browser.
  useEffect(() => {
    if (!template || !sanitized) return;
    const id = ++buildId.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- spinner while the model rebuilds
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const artId = template.shape.type === "art" ? template.shape.art : undefined;
        const [wasm, font, art] = await Promise.all([loadManifold(), loadFont(sanitized.design.font), artId ? loadArt(artId) : null]);
        if (id !== buildId.current) return;
        const r = buildDesign(wasm, (f) => (f === sanitized.design.font ? font : null), template, sanitized.design, () => art);
        if (id !== buildId.current) return;
        // Keep the last good shape on screen if this one couldn't be built at all.
        setResult((prev) => (r.bodies.length || !prev.bodies.length ? r : { ...prev, ok: false, issues: r.issues }));
        setEngineError(null);
      } catch (e) {
        console.error(e);
        if (id === buildId.current) setEngineError("The 3D designer couldn't start in this browser. Please refresh, or try Chrome, Edge or Safari.");
      } finally {
        if (id === buildId.current) setBusy(false);
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [template, sanitized]);

  // Keep the link shareable for this template.
  useEffect(() => {
    if (!template || initial?.designId) return;
    const url = new URL(window.location.href);
    url.searchParams.set("template", template.slug);
    window.history.replaceState(null, "", url);
  }, [template, initial?.designId]);

  if (!template || !design || !sanitized) return <p className="rounded-3xl bg-white p-8 text-center ring-1 ring-stone-200">No designs are available right now. Please check back soon.</p>;

  const issues: Issue[] = [...sanitized.issues, ...result.issues.filter((i) => !sanitized.issues.some((s) => s.message === i.message))];
  const errors = issues.filter((i) => i.level === "error");
  const fieldIssue = (id: string) => issues.find((i) => i.field === id);
  const generalIssues = issues.filter((i) => !i.field);
  const price = designPrice(template, sanitized.design);
  const ready = result.ok && !errors.length && !busy;
  const update = (patch: Partial<DesignConfig>) => {
    setAdding("idle");
    setDesign((d) => (d ? { ...d, ...patch } : d));
  };

  const pickTemplate = (r: TemplateRecord) => {
    // Keep what the customer typed where the new template has the same field.
    const next = defaultDesign(r.config, r.version, colours);
    for (const f of r.config.textFields) if (design.texts[f.id]?.trim()) next.texts[f.id] = design.texts[f.id];
    if (r.config.fonts.includes(design.font)) next.font = design.font;
    setRecord(r);
    setDesign(next);
    setAdding("idle");
  };

  const files = () => {
    const stl = toStl(result.printMesh!, template.slug);
    const threeMf = to3mf(result.bodies, (id) => ({ name: colourName(id), hex: hexOf(id) }), {
      title: `${template.name} keychain`,
      colourChangeAt: result.stats?.colourChangeAt,
    });
    return { stl, threeMf };
  };

  const addToCart = async () => {
    if (!ready) return;
    setAdding("saving");
    setAddError(null);
    try {
      const res = await fetch("/api/designer/designs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ design: sanitized.design }) });
      const saved = await res.json();
      if (!res.ok) throw new Error(saved.error ?? "Couldn't save your design.");
      // Store the print files privately. If this fails the order still works: files can be rebuilt from the design.
      try {
        const { stl, threeMf } = files();
        const list = [
          { format: "stl", data: stl },
          { format: "3mf", data: threeMf },
        ];
        const up = await fetch("/api/designer/exports", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: saved.id, token: saved.token, files: list.map((f) => ({ format: f.format, size: f.data.length })) }),
        });
        const { uploads } = await up.json();
        const supabase = getBrowserSupabase();
        if (up.ok && supabase) {
          for (const u of uploads as { format: string; path: string; token: string }[]) {
            const f = list.find((x) => x.format === u.format)!;
            await supabase.storage.from("designer-exports").uploadToSignedUrl(u.path, u.token, new Blob([f.data as BlobPart]), { contentType: f.format === "stl" ? "model/stl" : "model/3mf" });
          }
          const meta = await Promise.all(list.map(async (f) => ({ format: f.format, size: f.data.length, checksum: await sha256(f.data) })));
          await fetch("/api/designer/exports/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: saved.id, token: saved.token, files: meta }) });
        }
      } catch (e) {
        console.warn("Storing print files failed; they can be rebuilt from the design", e);
      }
      cart.add({
        productId: `design:${saved.id}`,
        slug: "designer",
        name: saved.name,
        image: template.thumbnail ?? null,
        price: saved.price,
        colour: "",
        personalisation: saved.summary,
        quantity,
        codAvailable: true,
        designId: saved.id,
        designToken: saved.token,
      });
      setAdding("added");
    } catch (e) {
      setAddError(e instanceof Error ? e.message : "Couldn't add to cart.");
      setAdding("idle");
    }
  };

  const occasionTemplates = templates.filter((t) => t.config.occasion === occasion);
  const twoColourAllowed = palette.length > 1;
  const hasDecoration = Object.values(design.decorations).some(Boolean);
  const plan = colourPlan(template, sanitized.design);
  const stats = result.stats;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
      <style>{fontFaces}</style>

      {/* Preview */}
      <div className="sticky top-16 z-10 -mx-4 min-w-0 bg-stone-50/95 px-4 pb-2 pt-2 backdrop-blur sm:mx-0 sm:px-0 lg:top-24 lg:bg-transparent lg:p-0">
        <div className="relative h-[38vh] min-h-64 overflow-hidden rounded-3xl bg-gradient-to-b from-white to-stone-100 ring-1 ring-stone-200 lg:h-[68vh]">
          {engineError ? (
            <p className="grid h-full place-items-center p-6 text-center text-sm text-red-700">{engineError}</p>
          ) : (
            <DesignerViewer bodies={result.bodies} hexOf={hexOf} busy={busy} />
          )}
          {!result.bodies.length && !engineError && (
            <p className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-sm text-stone-500">
              {busy ? "Building your keychain…" : (result.issues[0]?.message ?? "")}
            </p>
          )}
        </div>
        {stats && (
          <p className="mt-2 text-center text-xs text-stone-500">
            {stats.width.toFixed(0)} × {stats.height.toFixed(0)} × {stats.depth.toFixed(1)} mm · about {stats.grams} g
          </p>
        )}
      </div>

      <div className="min-w-0 space-y-4">
        <Section n={1} title="Occasion">
          <div className="flex flex-wrap gap-2">
            {occasions.map((o) => (
              <button
                key={o.slug}
                type="button"
                onClick={() => {
                  setOccasion(o.slug);
                  const first = templates.find((t) => t.config.occasion === o.slug);
                  if (first && first.config.occasion !== template.occasion) pickTemplate(first);
                }}
                aria-pressed={occasion === o.slug}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition ${occasion === o.slug ? "bg-brand text-white ring-brand" : "bg-white ring-stone-200 hover:ring-stone-400"}`}
              >
                <span aria-hidden>{o.emoji}</span> {o.name}
              </button>
            ))}
          </div>
        </Section>

        <Section n={2} title="Design">
          {occasionTemplates.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {occasionTemplates.map((r) => (
                <button
                  key={r.config.slug}
                  type="button"
                  onClick={() => pickTemplate(r)}
                  aria-pressed={r.config.slug === template.slug}
                  className={`rounded-2xl p-2 text-left ring-2 transition ${r.config.slug === template.slug ? "bg-orange-50 ring-brand" : "bg-stone-50 ring-transparent hover:ring-stone-300"}`}
                >
                  <div className="relative aspect-square">
                    <Thumb src={r.config.thumbnail} />
                  </div>
                  <p className="mt-1 text-sm font-semibold leading-tight">{r.config.name}</p>
                  <p className="text-xs text-stone-500">from {formatINR(r.config.pricing.base)}</p>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-stone-500">New designs for this occasion are coming soon.</p>
          )}
          {template.description && <p className="mt-3 text-sm text-stone-600">{template.description}</p>}
          {!record?.active && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Preview: this template is hidden from customers.</p>}
        </Section>

        <Section n={3} title="Your text">
          <div className="space-y-3">
            {template.textFields.map((f) => {
              const value = design.texts[f.id] ?? "";
              const issue = fieldIssue(f.id);
              const count = [...value.trim()].length;
              return (
                <div key={f.id}>
                  <div className="flex items-baseline justify-between">
                    <label htmlFor={`kc-${f.id}`} className="text-sm font-medium">
                      {f.label} {!f.required && <span className="font-normal text-stone-400">(optional)</span>}
                    </label>
                    <span className={`text-xs ${count > f.maxCharacters ? "text-red-600" : "text-stone-400"}`}>{count}/{f.maxCharacters}</span>
                  </div>
                  <div className="mt-1 flex gap-2">
                    <input
                      id={`kc-${f.id}`}
                      value={value}
                      onChange={(e) => update({ texts: { ...design.texts, [f.id]: e.target.value } })}
                      placeholder={f.placeholder}
                      maxLength={f.maxCharacters + 10}
                      autoComplete="off"
                      aria-invalid={issue?.level === "error"}
                      aria-describedby={issue ? `kc-${f.id}-issue` : undefined}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-orange-200"
                    />
                    {f.kind === "date" && (
                      <input
                        type="date"
                        aria-label={`Pick ${f.label.toLowerCase()} from a calendar`}
                        onChange={(e) => update({ texts: { ...design.texts, [f.id]: toDotted(e.target.value) } })}
                        className="w-11 shrink-0 cursor-pointer rounded-xl border border-stone-300 bg-white px-2 text-transparent sm:w-auto sm:text-stone-700"
                      />
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <label htmlFor={`kc-${f.id}-size`} className="shrink-0 text-xs text-stone-500">Text size</label>
                    <input
                      id={`kc-${f.id}-size`}
                      type="range"
                      min={0.4}
                      max={1}
                      step={0.05}
                      value={design.textScale?.[f.id] ?? 1}
                      onChange={(e) => update({ textScale: { ...(design.textScale ?? {}), [f.id]: Number(e.target.value) } })}
                      className="w-full accent-[var(--color-brand)]"
                    />
                    <span className="w-24 shrink-0 text-right text-xs text-stone-500">
                      {stats?.letterHeights[f.id] ? `${stats.letterHeights[f.id].toFixed(1)} mm letters` : ""}
                    </span>
                  </div>
                  {issue && (
                    <p id={`kc-${f.id}-issue`} className={`mt-1 text-xs ${issue.level === "error" ? "text-red-600" : "text-amber-700"}`}>{issue.message}</p>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-stone-500">English letters, numbers and simple punctuation. Long text shrinks to fit. The largest text size is the biggest that fits; for bigger letters, make the keychain bigger in step 6.</p>
        </Section>

        <Section n={4} title="Font and style">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {template.fonts.map((id) => {
              const f = fontById.get(id);
              if (!f) return null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ font: id })}
                  aria-pressed={design.font === id}
                  className={`truncate rounded-xl px-3 py-2 text-lg ring-1 transition ${design.font === id ? "bg-stone-900 text-white ring-stone-900" : "bg-white ring-stone-200 hover:ring-stone-400"}`}
                  style={{ fontFamily: `"kc-${id}", sans-serif` }}
                  title={f.name}
                >
                  {(design.texts[template.textFields[0]?.id] || f.name).trim().slice(0, 12) || f.name}
                </button>
              );
            })}
          </div>
          {template.textModes.length > 1 && (
            <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Text style">
              {template.textModes.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={design.textMode === m}
                  onClick={() => update({ textMode: m })}
                  className={`rounded-xl px-3 py-2 text-left text-sm ring-1 ${design.textMode === m ? "bg-orange-50 ring-brand" : "bg-white ring-stone-200 hover:ring-stone-400"}`}
                >
                  <span className="font-semibold">{m === "raised" ? "Raised" : "Engraved"}</span>
                  <span className="block text-xs text-stone-500">{m === "raised" ? `Letters stand up ${template.raisedHeight} mm` : `Letters cut ${template.recessDepth} mm deep`}</span>
                </button>
              ))}
            </div>
          )}
        </Section>

        <Section
          n={5}
          title="Colours"
          aside={twoColourAllowed && template.pricing.twoColour > 0 ? <span className="text-xs text-stone-500">+{formatINR(template.pricing.twoColour)} per extra colour</span> : null}
        >
          <ColourRow label="Body" palette={palette} value={design.baseColour} onPick={(id) => update({ baseColour: id })} />
          {twoColourAllowed && (
            <>
              <label className="mt-4 flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={design.twoColour} onChange={(e) => update({ twoColour: e.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" />
                More than one colour
              </label>
              {design.twoColour && (
                <div className="mt-2 space-y-3">
                  {template.shape.type === "art" &&
                    (template.artSlots ?? []).map((a) => (
                      <ColourRow
                        key={a.slot}
                        label={a.label}
                        palette={palette}
                        value={design.artColours?.[a.slot] ?? a.default}
                        onPick={(id) => update({ artColours: { ...design.artColours, [a.slot]: id } })}
                      />
                    ))}
                  {(template.shape.type !== "art" || template.textFields.length > 0) && (
                    <ColourRow label={design.textMode === "raised" ? "Text" : "Letters"} palette={palette} value={design.detailColour} onPick={(id) => update({ detailColour: id })} />
                  )}
                  {design.textMode === "raised" && hasDecoration && (
                    <ColourRow label="Decorations" palette={palette} value={design.decoColour ?? design.detailColour} onPick={(id) => update({ decoColour: id })} />
                  )}
                  {design.textMode === "raised" && template.border.enabled && (
                    <ColourRow label="Rim" palette={palette} value={design.rimColour ?? design.detailColour} onPick={(id) => update({ rimColour: id })} />
                  )}
                  <p className="text-xs text-stone-500">
                    {plan.count} colour{plan.count === 1 ? "" : "s"} in total (up to 4).
                    {design.textMode === "recessed" && " Engraved text has two colours: body and letters."}
                  </p>
                </div>
              )}
            </>
          )}
          <p className="mt-3 text-xs text-stone-500">Printed in PLA. Colours on screen are a close guide.</p>
        </Section>

        {(
          <Section n={6} title="Extras, size and hole">
            {template.decorations.map((a) => (
              <div key={a.id} className="mb-4">
                <p className="mb-2 text-sm font-medium">Decoration: {a.label.toLowerCase()}</p>
                <div className="flex flex-wrap gap-2">
                  {[null, ...allowedDecorations(template, a.id)].map((id) => (
                    <button
                      key={id ?? "none"}
                      type="button"
                      onClick={() => update({ decorations: { ...design.decorations, [a.id]: id } })}
                      aria-pressed={design.decorations[a.id] === id}
                      className={`rounded-full px-3 py-1.5 text-sm ring-1 ${design.decorations[a.id] === id ? "bg-stone-900 text-white ring-stone-900" : "bg-white ring-stone-200 hover:ring-stone-400"}`}
                    >
                      {id ? decorationById.get(id)?.name : "None"}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {template.scale && template.scale.max > template.scale.min && (
              <div>
                <label htmlFor="kc-scale" className="flex justify-between text-sm font-medium">
                  <span>Size</span>
                  <span className="text-stone-500">{Math.round(template.shape.width * design.scale)} mm wide</span>
                </label>
                <input
                  id="kc-scale"
                  type="range"
                  min={template.scale.min}
                  max={template.scale.max}
                  step={0.05}
                  value={design.scale}
                  onChange={(e) => update({ scale: Number(e.target.value) })}
                  className="mt-2 w-full accent-[var(--color-brand)]"
                />
              </div>
            )}
            {(() => {
              const hole = holeLimits(template);
              if (hole.max <= hole.min) return null;
              const value = sanitized.design.holeDiameter ?? template.keyring.diameter;
              return (
                <div className="mt-4">
                  <label htmlFor="kc-hole" className="flex justify-between text-sm font-medium">
                    <span>Keyring hole</span>
                    <span className="text-stone-500">{value} mm</span>
                  </label>
                  <input
                    id="kc-hole"
                    type="range"
                    min={hole.min}
                    max={hole.max}
                    step={0.5}
                    value={value}
                    onChange={(e) => update({ holeDiameter: Number(e.target.value) })}
                    className="mt-2 w-full accent-[var(--color-brand)]"
                  />
                  <p className="mt-1 text-xs text-stone-500">Bigger holes fit thicker rings and lanyards. Text shrinks a little if it needs room.</p>
                </div>
              );
            })()}
          </Section>
        )}

        <section className="rounded-3xl bg-stone-900 p-5 text-white sm:p-6">
          {generalIssues.length > 0 && (
            <ul className="mb-4 space-y-1">
              {generalIssues.map((i) => (
                <li key={i.message} className={`rounded-lg px-3 py-2 text-sm ${i.level === "error" ? "bg-red-500/20 text-red-100" : "bg-amber-400/15 text-amber-100"}`}>{i.message}</li>
              ))}
            </ul>
          )}
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm text-stone-300">{template.name} keychain</p>
              <p className="text-3xl font-extrabold">{formatINR(price * quantity)}</p>
              <p className="text-xs text-stone-400">Incl. GST{quantity > 1 ? ` · ${formatINR(price)} each` : ""}</p>
            </div>
            <div className="flex items-center rounded-full bg-white/10">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="px-3 py-2" aria-label="One fewer">−</button>
              <span className="w-6 text-center font-semibold" aria-live="polite">{quantity}</span>
              <button type="button" onClick={() => setQuantity((q) => Math.min(20, q + 1))} className="px-3 py-2" aria-label="One more">+</button>
            </div>
          </div>
          {adding === "added" ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <Link href="/cart" className="rounded-full bg-brand py-3 text-center font-semibold hover:bg-brand-dark">Added. Go to cart</Link>
              <button type="button" onClick={() => setAdding("idle")} className="rounded-full bg-white/10 py-3 font-semibold hover:bg-white/20">Design another</button>
            </div>
          ) : (
            <button
              type="button"
              onClick={addToCart}
              disabled={!ready || adding === "saving" || !dbConnected}
              className="mt-4 w-full rounded-full bg-brand py-3.5 font-semibold shadow-lg shadow-orange-500/20 hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              {adding === "saving" ? "Saving your design…" : "Add to cart"}
            </button>
          )}
          {!dbConnected && <p className="mt-2 text-xs text-stone-300">Online ordering opens soon. Message us on WhatsApp with a screenshot to order this design.</p>}
          {addError && <p className="mt-2 text-sm text-red-300" role="alert">{addError}</p>}
          {admin && (
            <div className="mt-4 border-t border-white/10 pt-4">
              <p className="mb-2 text-xs uppercase tracking-wider text-stone-400">Admin: print files</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!ready} onClick={() => downloadBlob(files().stl, `${initial?.designId?.slice(0, 8) ?? template.slug}.stl`, "model/stl")} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20 disabled:opacity-50">Download STL</button>
                <button type="button" disabled={!ready} onClick={() => downloadBlob(files().threeMf, `${initial?.designId?.slice(0, 8) ?? template.slug}.3mf`, "model/3mf")} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20 disabled:opacity-50">Download 3MF</button>
              </div>
              {stats?.colourChangeAt != null && (
                <p className="mt-2 text-xs text-stone-300">
                  Two colours: start in {colourName(sanitized.design.textMode === "recessed" ? sanitized.design.detailColour : sanitized.design.baseColour)}, change filament at {stats.colourChangeAt} mm to {colourName(sanitized.design.textMode === "recessed" ? sanitized.design.baseColour : sanitized.design.detailColour)}.
                </p>
              )}
              {stats && stats.colourCount > 2 && (
                <p className="mt-2 text-xs text-stone-300">
                  {stats.colourCount} colours ({plan.list.map(colourName).join(", ")}): print the 3MF on a multi-colour printer (AMS). Each colour is its own part.
                </p>
              )}
              <p className="mt-1 text-xs text-stone-400">{stats ? `${stats.triangles.toLocaleString("en-IN")} triangles, watertight, ${stats.grams} g of PLA at 100% infill` : ""}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ColourRow({ label, palette, value, onPick }: { label: string; palette: DesignerColour[]; value: string; onPick: (id: string) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{label}</p>
      <div className="flex flex-wrap gap-2">
        {palette.map((c) => (
          <Swatch key={c.id} hex={c.hex} name={c.name} selected={value === c.id} onClick={() => onPick(c.id)} />
        ))}
      </div>
    </div>
  );
}

/** Template picture, or a key if it has none or the file is missing. Not run through the image optimiser, so a new picture shows at once. */
function Thumb({ src }: { src?: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className="grid h-full place-items-center text-4xl">🔑</span>;
  return <Image src={src} alt="" fill sizes="160px" className="object-contain p-1" unoptimized onError={() => setBroken(true)} />;
}
