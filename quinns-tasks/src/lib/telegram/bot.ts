import "server-only";

import { Bot, webhookCallback } from "grammy";

import { serverEnv } from "@/lib/env";

import { registerHandlers } from "./handlers";

let cachedBot: Bot | null = null;
let cachedHandler: ((req: Request) => Promise<Response>) | null = null;

function getBot(): Bot {
  if (cachedBot) return cachedBot;
  const env = serverEnv();
  const bot = new Bot(env.TELEGRAM_BOT_TOKEN);
  registerHandlers(bot);
  cachedBot = bot;
  return bot;
}

/**
 * Lazy-builds the Bot + webhookCallback once per cold start. Calling at
 * module load would force env validation at build time, which we don't want.
 */
export function handleUpdate(req: Request): Promise<Response> {
  if (!cachedHandler) {
    cachedHandler = webhookCallback(getBot(), "std/http") as (
      req: Request
    ) => Promise<Response>;
  }
  return cachedHandler(req);
}
