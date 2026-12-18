"use client";

import { useActionState } from "react";
import { submitReview } from "@/app/actions/reviews";

export function ReviewForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(submitReview, { ok: false, message: "" });
  if (state.ok) {
    return <p className="h-fit rounded-2xl bg-green-50 p-5 text-green-800">{state.message}</p>;
  }
  return (
    <form action={action} className="h-fit space-y-3 rounded-2xl bg-white p-5 ring-1 ring-stone-200">
      <p className="font-bold">Write a review</p>
      <input type="hidden" name="productId" value={productId} />
      <input name="name" required maxLength={60} placeholder="Your name" className="w-full rounded-xl border border-stone-300 px-3 py-2" />
      <select name="rating" required defaultValue="5" className="w-full rounded-xl border border-stone-300 px-3 py-2" aria-label="Rating">
        <option value="5">★★★★★ Excellent</option>
        <option value="4">★★★★ Good</option>
        <option value="3">★★★ Okay</option>
        <option value="2">★★ Poor</option>
        <option value="1">★ Bad</option>
      </select>
      <textarea name="comment" rows={3} maxLength={1000} placeholder="What did you like? How was the print quality?" className="w-full rounded-xl border border-stone-300 px-3 py-2" />
      {state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      <button disabled={pending} className="w-full rounded-full bg-stone-900 py-2.5 font-semibold text-white disabled:opacity-50">
        {pending ? "Sending…" : "Submit review"}
      </button>
      <p className="text-xs text-stone-500">Reviews appear after a quick check.</p>
    </form>
  );
}
