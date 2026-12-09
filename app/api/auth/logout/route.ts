import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { ACTIVE_ROLE_COOKIE } from "@/lib/auth";

export async function POST(request: Request) {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  const res = NextResponse.redirect(new URL("/", request.url), { status: 303 });
  res.cookies.delete(ACTIVE_ROLE_COOKIE);
  return res;
}
