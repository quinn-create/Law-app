import { handleUpdate } from "@/lib/telegram/bot";
import { serverEnv } from "@/lib/env";

export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const expected = serverEnv().TELEGRAM_WEBHOOK_SECRET;
  const got = req.headers.get("x-telegram-bot-api-secret-token");
  if (!expected || got !== expected) {
    return new Response("Unauthorized", { status: 401 });
  }
  return handleUpdate(req);
}
