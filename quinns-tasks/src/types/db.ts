/**
 * Hand-rolled Supabase types. Replace this file by running:
 *   npm run db:types
 * once the SUPABASE_PROJECT_REF env var is set and the supabase CLI is installed.
 *
 * Keeping a hand version here means the project type-checks even before you
 * run the codegen.
 */

export type TaskPriority = "MEDIUM" | "HIGH" | "ULTRA";
export type TaskStatus = "OPEN" | "DONE" | "SNOOZED" | "CANCELED";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          timezone: string;
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          timezone?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          timezone?: string;
          created_at?: string;
        };
      };
      telegram_links: {
        Row: {
          telegram_user_id: number;
          user_id: string;
          telegram_username: string | null;
          linked_at: string;
        };
        Insert: {
          telegram_user_id: number;
          user_id: string;
          telegram_username?: string | null;
          linked_at?: string;
        };
        Update: {
          telegram_user_id?: number;
          user_id?: string;
          telegram_username?: string | null;
          linked_at?: string;
        };
      };
      link_codes: {
        Row: {
          code: string;
          user_id: string;
          expires_at: string;
          used_at: string | null;
        };
        Insert: {
          code: string;
          user_id: string;
          expires_at: string;
          used_at?: string | null;
        };
        Update: {
          code?: string;
          user_id?: string;
          expires_at?: string;
          used_at?: string | null;
        };
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          notes: string | null;
          priority: TaskPriority;
          status: TaskStatus;
          due_at: string | null;
          is_all_day: boolean;
          recurrence_rule: string | null;
          snoozed_until: string | null;
          completed_at: string | null;
          source: string;
          raw_message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          notes?: string | null;
          priority?: TaskPriority;
          status?: TaskStatus;
          due_at?: string | null;
          is_all_day?: boolean;
          recurrence_rule?: string | null;
          snoozed_until?: string | null;
          completed_at?: string | null;
          source?: string;
          raw_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          notes?: string | null;
          priority?: TaskPriority;
          status?: TaskStatus;
          due_at?: string | null;
          is_all_day?: boolean;
          recurrence_rule?: string | null;
          snoozed_until?: string | null;
          completed_at?: string | null;
          source?: string;
          raw_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      task_priority: TaskPriority;
      task_status: TaskStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Task = Database["public"]["Tables"]["tasks"]["Row"];
export type TaskInsert = Database["public"]["Tables"]["tasks"]["Insert"];
export type TaskUpdate = Database["public"]["Tables"]["tasks"]["Update"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type TelegramLink = Database["public"]["Tables"]["telegram_links"]["Row"];
export type LinkCode = Database["public"]["Tables"]["link_codes"]["Row"];
