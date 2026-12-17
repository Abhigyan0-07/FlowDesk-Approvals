import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
export async function proxy(req: NextRequest) {
  const out = NextResponse.next();
  const login = new URL("/login", req.url);
  if (!process.env.SUPABASE_URL) return NextResponse.redirect(login);
  const db = createServerClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(values) {
          for (const { name, value, options } of values)
            out.cookies.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              secure: !!process.env.VERCEL,
            });
        },
      },
    },
  );
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return NextResponse.redirect(login);
  const { data } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (!data) return NextResponse.redirect(login);
  const path = "/desk/" + data.role.toLowerCase();
  if (path !== req.nextUrl.pathname) {
    const res = NextResponse.redirect(new URL(path, req.url));
    for (const c of out.cookies.getAll()) res.cookies.set(c);
    return res;
  }
  out.headers.set("Cache-Control", "private,no-store");
  return out;
}
export const config = { matcher: "/desk/:path*" };
