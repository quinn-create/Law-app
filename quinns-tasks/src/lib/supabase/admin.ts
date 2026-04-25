import "server-only";

import { createClient } from "@supabase/supabase-js";

import { serverEnv } from "@/lib/env";

/**
 * Service-role client. BYPASSES Row Level Security.
 *
 * Use ONLY from server-only code paths that already authorize the caller
 * (the Telegram webhook with whitelist + secret-token check, and the cron
 * endpoint with bearer token). Always filter by user_id explicitly.
 *
 * The `import "server-only"` above will make Next refuse to bundle this file
 * into any client chunk.
 */
export function createSupabaseAdminClient() {
  const env = serverEnv();
  return createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  );
}
