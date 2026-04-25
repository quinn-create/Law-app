import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Loose client type accepted by every helper.
 *
 * The Supabase SDK has different generic shapes depending on whether the
 * client was constructed via `@supabase/ssr` or `@supabase/supabase-js`
 * directly. We erase the Database generic at the helper boundary; selects
 * inside helpers come back as `any` rows but every helper casts/returns
 * concrete types from `@/types/db`, so call sites stay strongly typed.
 */
export type AppSupabaseClient = SupabaseClient;
