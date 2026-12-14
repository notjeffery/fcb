import { createBrowserClient } from "@supabase/ssr";

// Use this client in Client Components ("use client" files) — the login
// flow, dashboard, wallet, etc. all run in the browser and should import
// from here.
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing Supabase settings: add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local (and to Vercel's Environment Variables), then restart the dev server."
    );
  }

  return createBrowserClient(url, anonKey);
}