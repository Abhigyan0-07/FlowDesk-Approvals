import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { WorkflowError, type Profile } from "@/domain/workflow";
export function admin() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export async function client() {
  const jar = await cookies();
  return createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll(values) {
          for (const { name, value, options } of values)
            jar.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              secure: !!process.env.VERCEL,
            });
        },
      },
    },
  );
}
export async function session() {
  const db = await client();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new WorkflowError(401, "SESSION", "Please sign in again.");
  const { data, error } = await db
    .from("profiles")
    .select("id,role,full_name")
    .eq("id", user.id)
    .single();
  if (error) throw new WorkflowError(403, "PROFILE", "Profile unavailable.");
  return { db, profile: data as Profile };
}
export type Session = Awaited<ReturnType<typeof session>>;
