import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getServerSupabase } from "./server";
import { toAddress, type Address } from "../address";

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const authConfigured = () => Boolean(url() && key());

/** Supabase client bound to the visitor's sign-in cookies. */
export async function getAuthServer() {
  const store = await cookies();
  return createServerClient(url()!, key()!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes the cookies instead.
        }
      },
    },
  });
}

/** The signed-in customer, checked with Supabase Auth, or null. */
export async function getCurrentUser(): Promise<User | null> {
  if (!authConfigured()) return null;
  await connection();
  const supabase = await getAuthServer();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export interface CustomerAccount {
  user: User;
  email: string;
  name: string;
  phone: string;
  complete: boolean;
  addresses: Address[];
}

/** The signed-in customer with profile and saved addresses, or null. */
export async function getCustomerAccount(): Promise<CustomerAccount | null> {
  const user = await getCurrentUser();
  const db = getServerSupabase();
  if (!user || !db) return null;
  const [{ data: profile }, { data: addresses }] = await Promise.all([
    db.from("profiles").select("name, phone").eq("id", user.id).maybeSingle(),
    db.from("addresses").select("*").eq("user_id", user.id).order("created_at"),
  ]);
  const meta = user.user_metadata ?? {};
  const name = profile?.name || meta.full_name || meta.name || "";
  const phone = profile?.phone || "";
  return {
    user,
    email: user.email ?? "",
    name,
    phone,
    complete: Boolean(profile?.name && profile?.phone),
    addresses: (addresses ?? []).map(toAddress),
  };
}
