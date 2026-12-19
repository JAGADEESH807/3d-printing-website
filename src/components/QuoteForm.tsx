"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type * as THREE from "three";
import { estimatePrice, formatINR, infillOptions } from "@/lib/pricing";
import type { Material, PricingSettings } from "@/lib/types";
import { waLink } from "@/lib/utils";
import {
  ACCEPTED_EXTENSIONS,
  MAX_FILE_MB,
  analyseModel,
  fileExtension,
  fitsBuildVolume,
  loadModel,
  type ModelInfo,
} from "@/lib/model";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { ModelViewer } from "./ModelViewer";

const colourSwatches: Record<string, string> = {
  White: "#f5f5f5", Black: "#262626", Grey: "#8a8a8a", Red: "#dc2626", Blue: "#2563eb",
  Orange: "#f97316", Green: "#16a34a", Yellow: "#eab308", Clear: "#cbd5e1",
};

type Status = "idle" | "loading" | "ready" | "error";

export function QuoteForm({
  materials,
  pricing,
  buildVolumeMm,
  storeName,
  whatsapp,
}: {
  materials: Material[];
  pricing: PricingSettings;
  buildVolumeMm: { x: number; y: number; z: number };
  storeName: string;
  whatsapp: string;
}) {
  const site = { name: storeName, buildVolumeMm };
  const whatsappLink = (m: string) => waLink(whatsapp, m);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [object, setObject] = useState<THREE.Object3D | null>(null);
  const [info, setInfo] = useState<ModelInfo | null>(null);

  const [material, setMaterial] = useState<string>(materials[0]?.id ?? "pla");
  const [colour, setColour] = useState(materials[0]?.colours[0] ?? "White");
  const [infill, setInfill] = useState<number>(infillOptions[1].value);
  const [quantity, setQuantity] = useState(1);

  const [submitted, setSubmitted] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [fileReceived, setFileReceived] = useState(false);

  const currentMaterial = materials.find((m) => m.id === material) ?? materials[0];
  const fits = info ? fitsBuildVolume(info.sizeMm, site.buildVolumeMm) : true;
  const estimate = useMemo(
    () => (info && currentMaterial ? estimatePrice({ volumeCm3: info.volumeCm3, material: currentMaterial, infill, quantity, pricing }) : null),
    [info, currentMaterial, infill, quantity, pricing],
  );

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setSubmitted(null);
    if (!ACCEPTED_EXTENSIONS.includes(fileExtension(file.name) as (typeof ACCEPTED_EXTENSIONS)[number])) {
      setStatus("error");
      setError("Please upload an STL, OBJ or 3MF file.");
      return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setStatus("error");
      setError(`Files up to ${MAX_FILE_MB} MB can be uploaded here. For bigger files, send them on WhatsApp.`);
      return;
    }
    setStatus("loading");
    setFileName(file.name);
    setFile(file);
    try {
      const obj = await loadModel(file);
      const modelInfo = analyseModel(obj);
      if (modelInfo.triangles === 0) throw new Error("empty");
      setObject(obj);
      setInfo(modelInfo);
      setStatus("ready");
    } catch {
      setStatus("error");
      setError("We couldn't read this file. It may be damaged. Send it on WhatsApp and we'll check it by hand.");
    }
  }

  function onMaterialChange(id: string) {
    setMaterial(id);
    const m = materials.find((x) => x.id === id)!;
    if (!m.colours.includes(colour)) setColour(m.colours[0]);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!info || !estimate) return;
    const form = new FormData(e.currentTarget);
    setSending(true);
    try {
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          phone: form.get("phone"),
          email: form.get("email"),
          pincode: form.get("pincode"),
          notes: form.get("notes"),
          consent: form.get("consent") === "on",
          fileName,
          material,
          colour,
          infill,
          quantity,
          volumeCm3: info.volumeCm3,
          sizeMm: info.sizeMm,
          estimateTotal: estimate.total,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");

      // Upload the model straight to storage with the one-time URL from the server.
      let received = false;
      const supabase = getBrowserSupabase();
      if (data.upload && supabase && file) {
        const { error: uploadError } = await supabase.storage
          .from("models")
          .uploadToSignedUrl(data.upload.path, data.upload.token, file);
        if (!uploadError) {
          const confirm = await fetch("/api/quote/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference: data.reference }),
          });
          received = confirm.ok && (await confirm.json()).ok === true;
        }
      }
      setFileReceived(received);
      setSubmitted(data.reference);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSending(false);
    }
  }

  const fmt = (n: number) => n.toFixed(1);

  return (
    <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
      {/* Left: upload and preview */}
      <div>
        <label
          htmlFor="model-file"
          className="group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-stone-300 bg-white p-8 text-center transition hover:border-brand hover:bg-orange-50/40 sm:p-10"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            onFile(e.dataTransfer.files?.[0]);
          }}
        >
          <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-700 text-white shadow-lg shadow-orange-500/30 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
          </span>
          <span className="text-lg font-semibold">
            {fileName ? `Selected: ${fileName}` : "Drop your 3D file here or tap to choose"}
          </span>
          <span className="mt-1 text-sm text-stone-500">STL, OBJ or 3MF, up to {MAX_FILE_MB} MB, in millimetres</span>
          <input
            id="model-file"
            type="file"
            accept={ACCEPTED_EXTENSIONS.join(",")}
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>

        {status === "loading" && <p className="mt-4 text-sm text-stone-600">Reading your model…</p>}
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        {object && info && status === "ready" && (
          <div className="mt-6 space-y-3">
            <ModelViewer object={object} colour={colourSwatches[colour] ?? "#f97316"} />
            <dl className="grid grid-cols-3 gap-3 text-center text-sm">
              <div className="rounded-lg bg-white p-3">
                <dt className="text-stone-500">Size (mm)</dt>
                <dd className="font-semibold">{fmt(info.sizeMm.x)} × {fmt(info.sizeMm.y)} × {fmt(info.sizeMm.z)}</dd>
              </div>
              <div className="rounded-lg bg-white p-3">
                <dt className="text-stone-500">Volume</dt>
                <dd className="font-semibold">{fmt(info.volumeCm3)} cm³</dd>
              </div>
              <div className="rounded-lg bg-white p-3">
                <dt className="text-stone-500">Est. weight</dt>
                <dd className="font-semibold">{estimate ? `${Math.round(estimate.gramsPerPart)} g` : "-"}</dd>
              </div>
            </dl>
            {!fits && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                This model is bigger than our {site.buildVolumeMm.x} × {site.buildVolumeMm.y} × {site.buildVolumeMm.z} mm
                build area. We can usually print it in parts and join them. Send the request and we&apos;ll confirm.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Right: options, estimate, request */}
      <div className="space-y-6">
        <fieldset className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
          <legend className="px-1 font-semibold">Print options</legend>
          <div>
            <p className="mb-2 text-sm font-medium">Material</p>
            <div className="grid grid-cols-2 gap-2">
              {materials.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => onMaterialChange(m.id)}
                  aria-pressed={material === m.id}
                  className={`rounded-lg border p-2 text-left text-sm ${material === m.id ? "border-brand bg-orange-50" : "border-stone-200"}`}
                >
                  <span className="font-semibold">{m.name}</span>
                  <span className="block text-xs text-stone-500">{m.summary}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="block text-sm font-medium">
            Colour
            <select value={colour} onChange={(e) => setColour(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 p-2">
              {currentMaterial.colours.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Strength (infill)
            <select value={infill} onChange={(e) => setInfill(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-stone-300 p-2">
              {infillOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Quantity
            <input
              type="number"
              min={1}
              max={1000}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 w-full rounded-lg border border-stone-300 p-2"
            />
          </label>
        </fieldset>

        <div className="rounded-2xl bg-stone-950 p-5 text-white">
          <p className="text-sm text-stone-400">Instant estimate</p>
          {estimate ? (
            <>
              <p className="mt-1 text-4xl font-bold">{formatINR(estimate.total)}</p>
              <p className="text-sm text-stone-400">{pricing.gstRate > 0 ? `incl. ${Math.round(pricing.gstRate * 100)}% GST · ` : ""}shipping confirmed after file check</p>
              <dl className="mt-4 space-y-1 text-sm">
                <div className="flex justify-between"><dt>Material</dt><dd>{formatINR(estimate.materialCost)}</dd></div>
                <div className="flex justify-between"><dt>Machine time (~{fmt(estimate.hoursPerPart * quantity)} h)</dt><dd>{formatINR(estimate.machineCost)}</dd></div>
                <div className="flex justify-between"><dt>Setup and file check</dt><dd>{formatINR(estimate.setupFee)}</dd></div>
                {estimate.discount > 0 && <div className="flex justify-between text-green-400"><dt>Bulk discount</dt><dd>-{formatINR(estimate.discount)}</dd></div>}
                {estimate.minimumApplied && <div className="text-amber-300">Minimum order value applied</div>}
                {estimate.gst > 0 && <div className="flex justify-between"><dt>GST</dt><dd>{formatINR(estimate.gst)}</dd></div>}
              </dl>
            </>
          ) : (
            <p className="mt-1 text-stone-300">Upload a file to see your price.</p>
          )}
        </div>

        {submitted ? (
          <div className="rounded-2xl border border-green-200 bg-green-50 p-5" role="status">
            <p className="font-semibold text-green-800">Request received. Reference {submitted}</p>
            {fileReceived ? (
              <p className="mt-1 text-sm text-green-800">
                We have your file. We&apos;ll check it and send the final price, shipping and delivery date on WhatsApp,
                usually within one working day. Questions? Message us with your reference number:
              </p>
            ) : (
              <p className="mt-1 text-sm text-green-800">
                We&apos;ll check your file and send the final price, shipping and delivery date on WhatsApp. Please send
                the file to us with your reference number:
              </p>
            )}
            <a
              href={whatsappLink(fileReceived ? `Hi ${site.name}, about my quote ${submitted}.` : `Hi ${site.name}, here is the file for quote ${submitted} (${fileName}).`)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block rounded-full bg-[#25D366] px-4 py-2 text-sm font-semibold text-white"
            >
              {fileReceived ? "Message us on WhatsApp" : "Send file on WhatsApp"}
            </a>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
            <p className="font-semibold">Request this print</p>
            <p className="text-sm text-stone-500">
              No payment now. We check every file, then send you the final price, shipping and delivery date with a payment link.
            </p>
            <input name="name" required placeholder="Your name" className="w-full rounded-lg border border-stone-300 p-2" />
            <input name="phone" required type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" placeholder="WhatsApp number (10 digits)" className="w-full rounded-lg border border-stone-300 p-2" />
            <input name="email" type="email" placeholder="Email (optional)" className="w-full rounded-lg border border-stone-300 p-2" />
            <input name="pincode" required inputMode="numeric" pattern="[1-9][0-9]{5}" placeholder="Delivery PIN code" className="w-full rounded-lg border border-stone-300 p-2" />
            <textarea name="notes" rows={3} placeholder="Anything we should know? (deadline, finish, use)" className="w-full rounded-lg border border-stone-300 p-2" />
            <label className="flex items-start gap-2 text-xs text-stone-600">
              <input name="consent" type="checkbox" required className="mt-0.5 h-5 w-5 shrink-0 accent-orange-600" />
              <span>
                I agree that {site.name} may use my details and file only to quote and fulfil this order, as described in
                the <Link href="/policies/privacy" className="underline">privacy policy</Link>.
              </span>
            </label>
            <button
              type="submit"
              disabled={!estimate || sending}
              className="w-full rounded-full bg-brand py-3 font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? "Sending…" : "Request final quote"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
