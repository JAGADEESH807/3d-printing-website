import type { Metadata } from "next";
import { PasswordForm } from "@/components/account/PasswordForm";

export const metadata: Metadata = { title: "Set a new password", robots: { index: false } };

export default function PasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200 sm:p-8">
        <h1 className="text-2xl font-black tracking-tight">Set a new password</h1>
        <PasswordForm />
      </div>
    </div>
  );
}
