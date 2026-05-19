import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Server-only. Never import this in a client component.
export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  );
}
