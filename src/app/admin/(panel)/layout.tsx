import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "../auth-actions";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-100 lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="bg-stone-950 text-stone-300 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-5">
          <Link href="/admin" className="flex items-center gap-2 font-black text-white">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-orange-500 to-orange-700 text-xs">3D</span>
            Admin
          </Link>
          <Link href="/" className="py-2 text-xs text-stone-400 hover:text-white" target="_blank">View store ↗</Link>
        </div>
        <AdminNav />
        <form action={logout} className="px-5 py-4">
          <button className="py-2 text-sm text-stone-400 hover:text-white">Sign out</button>
        </form>
      </aside>
      <div className="min-w-0 px-4 py-6 sm:px-8">{children}</div>
    </div>
  );
}
