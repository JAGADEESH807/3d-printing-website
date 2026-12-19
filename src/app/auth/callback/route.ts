import { NextResponse, type NextRequest } from "next/server";
import { getAuthServer } from "@/lib/supabase/auth-server";
import { safeNext } from "@/lib/utils";

/** Google sign-in and email links come back here with a one-time code. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  if (code) {
    const supabase = await getAuthServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  const reason = searchParams.get("error_description") ?? "That sign-in link has expired or was already used.";
  return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent(reason)}`);
}
