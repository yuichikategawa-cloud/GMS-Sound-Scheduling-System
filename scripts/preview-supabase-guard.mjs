export const STAGING_SUPABASE_URL = "https://uurgomjrsvzfmcpsnitu.supabase.co";

export function assertPreviewSupabaseTarget(vercelEnv, supabaseUrl) {
  if (vercelEnv === "preview" && supabaseUrl !== STAGING_SUPABASE_URL) {
    throw new Error("Preview build blocked: VITE_SUPABASE_URL must target the approved Staging project.");
  }
}
