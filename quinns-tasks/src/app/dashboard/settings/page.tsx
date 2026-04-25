import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { LinkCodeButton } from "./link-code-button";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: links } = await supabase
    .from("telegram_links")
    .select("telegram_user_id,telegram_username,linked_at")
    .order("linked_at", { ascending: false });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Telegram</CardTitle>
          <CardDescription>
            Link your Telegram account so the bot files tasks under <code>{user?.email}</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <LinkCodeButton />
          <div>
            <h3 className="text-sm font-medium">Linked accounts</h3>
            {(!links || links.length === 0) ? (
              <p className="mt-1 text-sm text-muted-foreground">No Telegram accounts linked yet.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {links.map((l) => (
                  <li key={l.telegram_user_id} className="flex items-center justify-between rounded-md border px-3 py-2">
                    <span>
                      {l.telegram_username ? `@${l.telegram_username}` : `Telegram user`}
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({l.telegram_user_id})
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      linked {new Date(l.linked_at).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
