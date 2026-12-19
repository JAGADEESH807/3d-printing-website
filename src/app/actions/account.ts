"use server";

import { esc, notify } from "@/lib/notify";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { addressRow, cleanAddress } from "@/lib/address";
import { getAuthServer, getCurrentUser } from "@/lib/supabase/auth-server";
import { getServerSupabase } from "@/lib/supabase/server";
import { isIndianMobile, safeNext } from "@/lib/utils";

export interface FormState {
  ok: boolean;
  message: string;
  /** Where the browser should go next (a full page load, see ProfileForm). */
  goTo?: string;
}

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const db = getServerSupabase();
  if (!db) throw new Error("Database not connected");
  return { user, db };
}

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

export async function saveProfile(_prev: FormState, f: FormData): Promise<FormState> {
  const { user, db } = await requireUser();
  const name = str(f, "name", 100);
  const phone = str(f, "phone", 20).replace(/\D/g, "").slice(-10);
  if (!name) return { ok: false, message: "Please enter your name." };
  if (!isIndianMobile(phone)) return { ok: false, message: "Please enter a 10-digit Indian mobile number." };
  const { data: existing } = await db.from("profiles").select("id").eq("id", user.id).maybeSingle();
  const { error } = await db.from("profiles").upsert({ id: user.id, name, phone, updated_at: new Date().toISOString() });
  if (error) return { ok: false, message: error.message };
  if (!existing) notify("account_new", () => `👤 <b>New customer account</b>\n${esc(name)} · +91 ${esc(phone)}${user.email ? `\n${esc(user.email)}` : ""}`);
  const next = str(f, "next", 500);
  if (next) return { ok: true, message: "Saved.", goTo: safeNext(next) };
  refresh();
  return { ok: true, message: "Saved." };
}

export async function saveAddress(_prev: FormState, f: FormData): Promise<FormState> {
  const { user, db } = await requireUser();
  const checked = cleanAddress(
    {
      label: str(f, "label"),
      name: str(f, "name"),
      phone: str(f, "phone"),
      line1: str(f, "line1"),
      line2: str(f, "line2"),
      city: str(f, "city"),
      state: str(f, "state"),
      pincode: str(f, "pincode"),
      company: str(f, "company"),
      gstin: str(f, "gstin"),
    },
    "address",
  );
  if (!checked.ok) return checked;
  const id = str(f, "id");
  const defShip = f.get("defaultShipping") === "on";
  const defBill = f.get("defaultBilling") === "on";
  if (defShip) await db.from("addresses").update({ is_default_shipping: false }).eq("user_id", user.id);
  if (defBill) await db.from("addresses").update({ is_default_billing: false }).eq("user_id", user.id);
  const row = { ...addressRow(checked.address), user_id: user.id, ...(defShip ? { is_default_shipping: true } : {}), ...(defBill ? { is_default_billing: true } : {}) };
  const { error } = id ? await db.from("addresses").update(row).eq("id", id).eq("user_id", user.id) : await db.from("addresses").insert(row);
  if (error) return { ok: false, message: error.message };
  refresh();
  return { ok: true, message: "Address saved." };
}

export async function deleteAddress(f: FormData) {
  const { user, db } = await requireUser();
  await db.from("addresses").delete().eq("id", str(f, "id")).eq("user_id", user.id);
  refresh();
}

export async function setDefaultAddress(f: FormData) {
  const { user, db } = await requireUser();
  const column = f.get("kind") === "billing" ? "is_default_billing" : "is_default_shipping";
  await db.from("addresses").update({ [column]: false }).eq("user_id", user.id);
  await db.from("addresses").update({ [column]: true }).eq("id", str(f, "id")).eq("user_id", user.id);
  refresh();
}

export async function signOut() {
  const supabase = await getAuthServer();
  await supabase.auth.signOut();
  redirect("/");
}
