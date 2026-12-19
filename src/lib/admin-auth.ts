import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { ADMIN_COOKIE, isValidSession } from "./admin-session";

/** Throws unless the request carries a valid admin session. Call in every admin action. */
export async function requireAdmin() {
  await connection();
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!(await isValidSession(value))) throw new Error("Not signed in as admin");
}

/** True when the request carries a valid admin session. */
export async function isAdmin() {
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  return isValidSession(value);
}
