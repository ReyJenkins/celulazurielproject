import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as typed } from "@/integrations/supabase/client";

// Untyped client: the connected database's generated types are empty until its tables exist.
export const supabase = typed as unknown as SupabaseClient;
