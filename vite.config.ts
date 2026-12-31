import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { assertPreviewSupabaseTarget } from "./scripts/preview-supabase-guard.mjs";

export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    assertPreviewSupabaseTarget(process.env.VERCEL_ENV, env.VITE_SUPABASE_URL);
  }
  return { plugins: [react()] };
});
