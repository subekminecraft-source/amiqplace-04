/**
 * 1. Skopiuj jako auth-config.js (ten plik jest w .gitignore — nie commituj kluczy).
 * 2. Supabase → Project Settings → API:
 *    - Project URL     → supabaseUrl  (https://xxxx.supabase.co)
 *    - Publishable key → supabaseAnonKey  (sb_publishable_...)
 *      Starsze projekty: anon public (eyJ...) też działa.
 *    NIE wklejaj na stronę: sb_secret_..., service_role, secret key.
 * 3. Authentication → URL Configuration:
 *    Site URL: https://amiqplace.com
 *    Redirect URLs: https://amiqplace.com/auth-callback.html
 *                   https://amiqplace.com/reset-password.html
 * 4. SQL Editor — uruchom pliki z folderu database/:
 *    - database/user-shop-schema.sql  (projekty sklepów per użytkownik)
 *    - plugins/ai-import-product/database/schema.sql  (opcjonalnie: import AI)
 */
window.AmiQAuthConfig = {
  supabaseUrl: "https://TWOJ-PROJEKT.supabase.co",
  supabaseAnonKey: "sb_publishable_xxxxxxxxxxxxxxxx",
  enabled: true
};
