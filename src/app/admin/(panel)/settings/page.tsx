import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { readCategories, readMaterials, readSettings } from "@/lib/db/catalog";
import { getServerSupabase } from "@/lib/supabase/server";
import { estimatePrice, formatINR } from "@/lib/pricing";
import { indianStates } from "@/lib/types";
import { Card, Loading, NotConnected, PageTitle, inputClass, labelClass } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { saveCategories, saveMaterials, saveSettings } from "../../actions";
import { NOTIFY_EVENTS, readNotificationConfig, telegramLinkCode } from "@/lib/notify";
import { TelegramSettings } from "@/components/admin/TelegramSettings";

export const metadata = { title: "Settings and pricing" };

export default function SettingsPage() {
  return (
    <>
      <PageTitle title="Settings and pricing" />
      <nav className="-mt-3 mb-6 flex flex-wrap gap-2 text-sm">
        {[["#pricing", "Custom print pricing"], ["#materials", "Materials"], ["#shipping", "Shipping and COD"], ["#business", "Business details"], ["#categories", "Shop categories"], ["#notifications", "Telegram notifications"]].map(([h, l]) => (
          <a key={h} href={h} className="rounded-full bg-white px-3 py-1 font-semibold ring-1 ring-stone-200 hover:ring-stone-400">{l}</a>
        ))}
      </nav>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

function Field({ label, name, defaultValue, type = "text", step, hint, className = "", placeholder }: { label: string; name: string; defaultValue?: string | number; type?: string; step?: string; hint?: string; className?: string; placeholder?: string }) {
  return (
    <label className={`${labelClass} ${className}`}>
      {label}
      <input type={type} step={step} name={name} defaultValue={defaultValue} placeholder={placeholder} className={`${inputClass} mt-1`} />
      {hint && <span className="mt-1 block text-xs font-normal text-stone-500">{hint}</span>}
    </label>
  );
}

async function Content() {
  await requireAdmin();
  if (!getServerSupabase()) return <NotConnected />;
  const [s, materials, categories, nc] = await Promise.all([readSettings(), readMaterials(true), readCategories(), readNotificationConfig()]);
  const { business: b, pricing: p, shipping: sh } = s;
  const pla = materials.find((m) => m.active) ?? materials[0];
  const examples = pla
    ? [
        { label: "Keychain (5 cm³)", v: 5, infill: 0.3, qty: 1 },
        { label: "Phone stand (40 cm³)", v: 40, infill: 0.3, qty: 1 },
        { label: "Bracket ×20 (15 cm³)", v: 15, infill: 0.6, qty: 20 },
        { label: "Large vase (300 cm³)", v: 300, infill: 0.15, qty: 1 },
      ].map((e) => ({ ...e, est: estimatePrice({ volumeCm3: e.v, material: pla, infill: e.infill, quantity: e.qty, pricing: p }) }))
    : [];
  const d = [...p.quantityDiscounts, { minQty: "", discount: "" }, { minQty: "", discount: "" }, { minQty: "", discount: "" }].slice(0, 3);
  const matRows = [...materials, null];
  const catRows = [...categories, null, null];

  // One form per section so a mistake in one doesn't block the others.
  // saveSettings writes every field, so each section's form also carries the others as hidden inputs.
  const hidden = (omit: "pricing" | "shipping" | "business") => (
    <>
      {omit !== "pricing" && (
        <>
          <input type="hidden" name="machineRatePerHour" value={p.machineRatePerHour} />
          <input type="hidden" name="setupFee" value={p.setupFee} />
          <input type="hidden" name="minimumOrder" value={p.minimumOrder} />
          <input type="hidden" name="gstRate" value={+(p.gstRate * 100).toFixed(4)} />
          <input type="hidden" name="shellFraction" value={+(p.shellFraction * 100).toFixed(4)} />
          {p.quantityDiscounts.slice(0, 3).map((q, i) => (
            <span key={i}>
              <input type="hidden" name={`discountQty${i + 1}`} value={q.minQty} />
              <input type="hidden" name={`discountPct${i + 1}`} value={+(q.discount * 100).toFixed(4)} />
            </span>
          ))}
          <input type="hidden" name="bvx" value={s.buildVolumeMm.x} />
          <input type="hidden" name="bvy" value={s.buildVolumeMm.y} />
          <input type="hidden" name="bvz" value={s.buildVolumeMm.z} />
        </>
      )}
      {omit !== "shipping" && (
        <>
          <input type="hidden" name="flatRate" value={sh.flatRate} />
          <input type="hidden" name="freeShippingAbove" value={sh.freeShippingAbove} />
          {sh.codEnabled && <input type="hidden" name="codEnabled" value="on" />}
          <input type="hidden" name="codFee" value={sh.codFee} />
          <input type="hidden" name="codMaxOrder" value={sh.codMaxOrder} />
          <input type="hidden" name="dispatchDays" value={sh.dispatchDays} />
        </>
      )}
      {omit !== "business" &&
        (Object.keys(b) as (keyof typeof b)[]).map((k) => <input key={k} type="hidden" name={k} value={b[k]} />)}
    </>
  );

  return (
    <div className="space-y-8">
      <Card title="Custom print pricing" className="scroll-mt-6" >
        <div id="pricing" className="scroll-mt-24" />
        <p className="mb-4 text-sm text-stone-600">
          The instant quote = material cost (grams × material rate) + machine time (hours × hourly rate) + setup fee, minus quantity discount, with a minimum order. Material rates are in the Materials section below.
        </p>
        <ActionForm action={saveSettings} submitLabel="Save pricing">
          {hidden("pricing")}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Machine rate (₹ per hour)" name="machineRatePerHour" type="number" step="any" defaultValue={p.machineRatePerHour} />
            <Field label="Setup fee per order (₹)" name="setupFee" type="number" step="any" defaultValue={p.setupFee} />
            <Field label="Minimum order (₹)" name="minimumOrder" type="number" step="any" defaultValue={p.minimumOrder} />
            <Field label="GST (%)" name="gstRate" type="number" step="any" defaultValue={+(p.gstRate * 100).toFixed(2)} hint="Set 0 until you have a GSTIN. Unregistered sellers can't charge GST." />
            <Field label="Wall/shell share (%)" name="shellFraction" type="number" step="any" defaultValue={+(p.shellFraction * 100).toFixed(2)} hint="Part of the model that is solid walls, whatever the infill. 25% is typical." />
            <div className="grid grid-cols-3 gap-2">
              <Field label="Build X (mm)" name="bvx" type="number" defaultValue={s.buildVolumeMm.x} />
              <Field label="Y" name="bvy" type="number" defaultValue={s.buildVolumeMm.y} />
              <Field label="Z" name="bvz" type="number" defaultValue={s.buildVolumeMm.z} />
            </div>
          </div>
          <h3 className="mt-5 text-sm font-semibold">Bulk discounts</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            {d.map((q, i) => (
              <div key={i} className="flex items-end gap-2">
                <Field label="From qty" name={`discountQty${i + 1}`} type="number" defaultValue={q.minQty} />
                <Field label="% off" name={`discountPct${i + 1}`} type="number" step="any" defaultValue={typeof q.discount === "number" ? +(q.discount * 100).toFixed(2) : ""} />
              </div>
            ))}
          </div>
        </ActionForm>
        {pla && (
          <div className="mt-6 rounded-xl bg-stone-50 p-4">
            <p className="text-sm font-semibold">What customers see now ({pla.name}, with your saved settings)</p>
            <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-4">
              {examples.map((e) => (
                <li key={e.label} className="rounded-lg bg-white p-3 ring-1 ring-stone-200">
                  <p className="text-stone-500">{e.label}</p>
                  <p className="text-lg font-bold">{formatINR(e.est.total)}</p>
                  <p className="text-xs text-stone-500">{e.est.gramsPerPart} g · {e.est.hoursPerPart} h each</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card title="Materials">
        <div id="materials" className="scroll-mt-24" />
        <p className="mb-4 text-sm text-stone-600">Rate per gram covers filament plus wastage. Speed is how many grams your printer lays down per hour for that material. Untick “On” to hide a material from the quote page. Fill the empty last row to add a new one.</p>
        <ActionForm action={saveMaterials} submitLabel="Save materials">
          <div className="space-y-4">
            {matRows.map((m, i) => (
              <fieldset key={m?.id ?? `new-${i}`} className="grid gap-3 rounded-xl border border-stone-200 p-4 sm:grid-cols-6">
                <legend className="px-1 text-xs font-semibold text-stone-500">{m ? m.name : "Add a material"}</legend>
                <Field label="ID" name="id" defaultValue={m?.id ?? ""} placeholder="nylon" />
                <Field label="Name" name="name" defaultValue={m?.name ?? ""} placeholder="Nylon (PA)" />
                <Field label="Density g/cm³" name="density" type="number" step="any" defaultValue={m?.density ?? ""} placeholder="1.14" />
                <Field label="₹ per gram" name="ratePerGram" type="number" step="any" defaultValue={m?.ratePerGram ?? ""} placeholder="4" />
                <Field label="Grams per hour" name="gramsPerHour" type="number" step="any" defaultValue={m?.gramsPerHour ?? ""} placeholder="10" />
                <label className="flex items-center gap-2 pt-6 text-sm">
                  <input type="checkbox" name="active" value={String(i)} defaultChecked={m ? m.active : true} className="h-4 w-4 accent-orange-600" /> On
                </label>
                <Field label="Colours (comma separated)" name="colours" defaultValue={m?.colours.join(", ") ?? ""} className="sm:col-span-2" />
                <Field label="Short description" name="summary" defaultValue={m?.summary ?? ""} className="sm:col-span-2" />
                <Field label="Good for" name="goodFor" defaultValue={m?.goodFor ?? ""} className="sm:col-span-2" />
              </fieldset>
            ))}
          </div>
        </ActionForm>
      </Card>

      <Card title="Shipping and cash on delivery">
        <div id="shipping" className="scroll-mt-24" />
        <ActionForm action={saveSettings} submitLabel="Save shipping">
          {hidden("shipping")}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Flat shipping (₹)" name="flatRate" type="number" defaultValue={sh.flatRate} />
            <Field label="Free shipping above (₹)" name="freeShippingAbove" type="number" defaultValue={sh.freeShippingAbove} hint="Set 0 to never give free shipping." />
            <Field label="Dispatch time" name="dispatchDays" defaultValue={sh.dispatchDays} />
            <label className="flex items-center gap-2 pt-6 text-sm">
              <input type="checkbox" name="codEnabled" defaultChecked={sh.codEnabled} className="h-4 w-4 accent-orange-600" /> Offer cash on delivery
            </label>
            <Field label="COD fee (₹)" name="codFee" type="number" defaultValue={sh.codFee} />
            <Field label="COD only up to (₹)" name="codMaxOrder" type="number" defaultValue={sh.codMaxOrder} />
          </div>
        </ActionForm>
      </Card>

      <Card title="Business details">
        <div id="business" className="scroll-mt-24" />
        <p className="mb-4 text-sm text-stone-600">Shown in the header, footer, invoices and policy pages.</p>
        <ActionForm action={saveSettings} submitLabel="Save business details">
          {hidden("business")}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Store name (brand)" name="name" defaultValue={b.name} />
            <Field label="Legal name (on invoices and GST)" name="legalName" defaultValue={b.legalName} hint="Your registered business or GST trade name." />
            <Field label="Logo image link (empty uses the AddiCraft logo, type text to show the name as plain text)" name="logoUrl" defaultValue={b.logoUrl} placeholder="/logo.svg" className="sm:col-span-2" />
            <Field label="Tagline" name="tagline" defaultValue={b.tagline} />
            <Field label="Short description (for Google)" name="description" defaultValue={b.description} className="sm:col-span-2" />
            <Field label="Website address" name="url" defaultValue={b.url} placeholder="https://yourstore.in" />
            <Field label="Announcement bar (leave empty to hide)" name="announcement" defaultValue={b.announcement} />
            <Field label="WhatsApp number with 91" name="whatsapp" defaultValue={b.whatsapp} placeholder="919876543210" />
            <Field label="Phone" name="phone" defaultValue={b.phone} />
            <Field label="Email" name="email" type="email" defaultValue={b.email} />
            <Field label="UPI ID for scan-and-pay" name="upiId" defaultValue={b.upiId} placeholder="yourname@okhdfcbank" hint="Customers can pay by any UPI app; you confirm the payment in Orders." />
            <Field label="Address" name="address" defaultValue={b.address} className="sm:col-span-2" />
            <Field label="City" name="city" defaultValue={b.city} />
            <label className={labelClass}>State
              <select name="state" defaultValue={b.state} className={`${inputClass} mt-1`}>
                {indianStates.map((st) => <option key={st}>{st}</option>)}
              </select>
            </label>
            <Field label="GSTIN (leave empty until registered)" name="gstin" defaultValue={b.gstin} />
            <Field label="Grievance officer name" name="grievanceName" defaultValue={b.grievanceName} hint="Required for Indian e-commerce sellers." />
            <Field label="Grievance officer email" name="grievanceEmail" defaultValue={b.grievanceEmail} />
            <Field label="Instagram link" name="instagram" defaultValue={b.instagram} />
            <Field label="YouTube link" name="youtube" defaultValue={b.youtube} />
          </div>
        </ActionForm>
      </Card>

      <Card title="Shop categories">
        <div id="categories" className="scroll-mt-24" />
        <p className="mb-4 text-sm text-stone-600">Rename, reorder (top to bottom) or add categories in the empty rows. Clear a name to remove that category.</p>
        <ActionForm action={saveCategories} submitLabel="Save categories">
          <div className="space-y-2">
            {catRows.map((c, i) => (
              <div key={c?.id ?? `new-${i}`} className="flex gap-2">
                <input type="hidden" name="id" value={c?.id ?? ""} />
                <input name="name" defaultValue={c?.name ?? ""} placeholder="New category" className={`${inputClass} max-w-sm`} />
                {c && <span className="self-center text-xs text-stone-400">{c.id}</span>}
              </div>
            ))}
          </div>
        </ActionForm>
      </Card>

      <Card title="Telegram notifications">
        <div id="notifications" className="scroll-mt-24" />
        <p className="mb-4 text-sm text-stone-600">Get a Telegram message for new orders, payments, quote requests and more.</p>
        <TelegramSettings
          view={{
            hasToken: Boolean(nc.token),
            tokenHint: nc.token ? `…${nc.token.slice(-4)}` : "",
            linkCode: nc.token ? telegramLinkCode(nc.token) : "",
            tokenFromEnv: nc.tokenFromEnv,
            chatIds: nc.chatIds.join(", "),
            chatIdsFromEnv: nc.chatIdsFromEnv,
            events: NOTIFY_EVENTS.map((e) => ({ key: e.key, label: e.label, on: nc.events[e.key] })),
          }}
        />
      </Card>
    </div>
  );
}
