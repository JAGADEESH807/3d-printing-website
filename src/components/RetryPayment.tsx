"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { openRazorpay } from "./razorpay-checkout";

export function RetryPayment(props: { keyId: string; orderId: string; amount: number; storeName: string; name: string; phone: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="mt-3">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await openRazorpay({
              keyId: props.keyId,
              orderId: props.orderId,
              amount: props.amount,
              storeName: props.storeName,
              prefill: { name: props.name, contact: props.phone, email: "" },
              onDone: () => router.refresh(),
              onDismiss: () => setBusy(false),
            });
          } catch (e) {
            setError(e instanceof Error ? e.message : "Payment window failed to open");
            setBusy(false);
          }
        }}
        className="rounded-full bg-brand px-6 py-3 font-semibold text-white disabled:opacity-50"
      >
        {busy ? "Opening…" : "Pay now"}
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
