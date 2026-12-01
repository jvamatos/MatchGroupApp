/* GroupMatch settings.
   Leave SUPABASE_URL empty to run in demo mode (fake classmates, saved only on this device).
   Fill both Supabase values to run the real app. The anon key is meant to be public, it is safe here. */
window.GM_CONFIG = {
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: "",

  /* Only allow sign-ups from these email endings, e.g. ["campus.ul.pt"].
     Empty list = any email. Change it here AND in the database (see SETUP.md). */
  ALLOWED_EMAIL_DOMAINS: [],

  APP_NAME: "GroupMatch"
};
