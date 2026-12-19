import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 lg:grid-cols-2 lg:items-center">
      <div className="hidden lg:block">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand">Your account</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight">Sign in to order faster</h1>
        <ul className="mt-6 space-y-3 text-stone-700">
          <li className="flex gap-3"><Tick /> Saved delivery and billing addresses</li>
          <li className="flex gap-3"><Tick /> Track every order and custom print in one place</li>
          <li className="flex gap-3"><Tick /> Invoices for all your orders</li>
          <li className="flex gap-3"><Tick /> One tap with Google, or use your email</li>
        </ul>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-stone-200" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}

function Tick() {
  return <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">✓</span>;
}
