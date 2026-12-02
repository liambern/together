// Server settings. The publishable/anon key is meant to be public — your data is
// protected by the private couple code (see supabase/schema.sql), not by this key.
// Fill these in once (or set VITE_SUPABASE_URL / VITE_SUPABASE_KEY at build time);
// if left empty, the app asks for them on first launch.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || '';

// Where the Android app (APK) can be downloaded — the GitHub Releases page.
export const APP_DOWNLOAD_URL = import.meta.env.VITE_APP_DOWNLOAD_URL || '';
