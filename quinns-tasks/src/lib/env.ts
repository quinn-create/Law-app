import { z } from "zod";

/**
 * Server-only env. Importing this from a Client Component will throw at
 * build time because of the secrets it surfaces. Use `clientEnv` below for
 * the public, browser-safe subset.
 */
const serverSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_PROJECT_REF: z.string().optional(),

  TELEGRAM_BOT_TOKEN: z.string().min(1),
  TELEGRAM_WEBHOOK_SECRET: z
    .string()
    .min(1)
    .max(256)
    .regex(/^[A-Za-z0-9_-]+$/, "Telegram only allows A-Z a-z 0-9 _ -"),
  ALLOWED_TELEGRAM_USER_IDS: z
    .string()
    .min(1)
    .transform((s) =>
      s
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const n = Number(part);
          if (!Number.isFinite(n)) {
            throw new Error(`ALLOWED_TELEGRAM_USER_IDS: "${part}" is not a number`);
          }
          return n;
        })
    ),

  ANTHROPIC_API_KEY: z.string().min(1),
  ANTHROPIC_MODEL: z.string().default("claude-haiku-4-5"),

  RESEND_API_KEY: z.string().min(1),
  EMAIL_FROM: z.string().min(1),
  EMAIL_TO: z.string().email(),

  CRON_SECRET: z.string().min(1),
  APP_URL: z.string().url(),
  DEFAULT_TIMEZONE: z.string().default("America/Chicago"),
});

const clientSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

let cachedServerEnv: z.infer<typeof serverSchema> | null = null;

export function serverEnv() {
  if (cachedServerEnv) return cachedServerEnv;
  if (typeof window !== "undefined") {
    throw new Error(
      "serverEnv() called from the browser. Server-only secrets must not reach the client."
    );
  }
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}

export const clientEnv = clientSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});
