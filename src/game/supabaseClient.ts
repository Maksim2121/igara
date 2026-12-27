import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// The client is created lazily and only when both values are present, so the
// app can also run fully offline (progress is kept in localStorage then).
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;
