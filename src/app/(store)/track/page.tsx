import type { Metadata } from "next";
import { TrackForm } from "@/components/TrackForm";

export const metadata: Metadata = { title: "Track your order" };

export default function TrackPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <h1 className="text-4xl font-black tracking-tight">Track your order</h1>
      <p className="mt-2 text-stone-600">Enter the order number from your confirmation and the phone number you ordered with.</p>
      <TrackForm />
    </div>
  );
}
