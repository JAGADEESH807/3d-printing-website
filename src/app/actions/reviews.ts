"use server";

import { getServerSupabase } from "@/lib/supabase/server";
import { adminLink, esc, notify } from "@/lib/notify";

export async function submitReview(_prev: { ok: boolean; message: string }, form: FormData) {
  const productId = String(form.get("productId") ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 60);
  const rating = Number(form.get("rating"));
  const comment = String(form.get("comment") ?? "").trim().slice(0, 1000);
  if (!name) return { ok: false, message: "Please enter your name." };
  if (!(rating >= 1 && rating <= 5)) return { ok: false, message: "Please choose a rating." };
  const supabase = getServerSupabase();
  if (!supabase) return { ok: false, message: "Reviews open once the store is connected." };
  const { error } = await supabase.from("reviews").insert({ product_id: productId, name, rating, comment: comment || null });
  if (error) return { ok: false, message: "Couldn't save your review. Please try again." };
  notify("review_new", async () => {
    const { data: p } = await supabase.from("products").select("name").eq("id", productId).maybeSingle();
    return `⭐ <b>New review</b> waiting for approval\n${"★".repeat(rating)}${"☆".repeat(5 - rating)} ${esc(p?.name ?? "")}\n${esc(name)}${comment ? `: “${esc(comment.slice(0, 300))}”` : ""}` + (await adminLink("/admin/reviews", "Open reviews"));
  });
  return { ok: true, message: "Thanks! Your review will appear after a quick check." };
}
