"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { ADMIN_COOKIE, SESSION_DAYS, createSessionValue } from "@/lib/admin-session";

const attempts = new Map<string, { n: number; until: number }>();

export async function login(_prev: { message: string }, form: FormData) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return { message: "Set ADMIN_PASSWORD in the environment (.env.local) to enable the admin panel." };

  // Simple brute-force brake: 5 tries, then wait 10 minutes (per server instance).
  const key = "admin";
  const a = attempts.get(key);
  if (a && a.n >= 5 && a.until > Date.now()) return { message: "Too many attempts. Try again in a few minutes." };

  const given = String(form.get("password") ?? "");
  const ok = given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) {
    const n = (a && a.until > Date.now() ? a.n : 0) + 1;
    attempts.set(key, { n, until: Date.now() + 10 * 60 * 1000 });
    return { message: "Wrong password." };
  }
  attempts.delete(key);
  (await cookies()).set(ADMIN_COOKIE, await createSessionValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  const next = String(form.get("next") ?? "/admin");
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}
