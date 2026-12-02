// Server settings. The publishable/anon key is meant to be public — your data is
// protected by the private couple code (see supabase/schema.sql), not by this key.
// Build-time settings can override this project's public defaults.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://uemqykugdrgvipcedgnq.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_9hv47T1eVhFUcLc2U29URA_jZGEnjZF';

// Where the Android app (APK) can be downloaded — the GitHub Releases page.
export const APP_DOWNLOAD_URL = import.meta.env.VITE_APP_DOWNLOAD_URL || '';
