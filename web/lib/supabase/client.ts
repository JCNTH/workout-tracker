import { createClient as createSupabaseClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

type SupabaseClientType = SupabaseClient | null;

// Singleton instance for browser
let browserClient: SupabaseClientType = null;

// Internal function to create the client
function createSupabaseInstance(): SupabaseClientType {
  if (!supabaseUrl || !supabaseAnonKey) {
    // Return null for development without Supabase
    console.warn("Supabase credentials not configured.");
    return null;
  }

  return createSupabaseClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
      storageKey: "sb-czabjluvisgrbkvxqzjj-auth-token",
    },
  });
}

// Create a browser-side Supabase client (singleton pattern)
export function createClient(): SupabaseClientType {
  if (typeof window === "undefined") {
    // Server-side: create a new client each time
    return createSupabaseInstance();
  }

  // Browser-side: use singleton to prevent multiple GoTrueClient instances
  if (!browserClient) {
    browserClient = createSupabaseInstance();
  }

  return browserClient;
}

// Alias for backwards compatibility
export const getSupabaseClient = createClient;
