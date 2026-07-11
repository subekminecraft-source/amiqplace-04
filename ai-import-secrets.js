/**
 * ═══════════════════════════════════════════════════════════════════
 *  AmiQPlace — klucz Gemini (firmowy, dla wszystkich użytkowników)
 * ═══════════════════════════════════════════════════════════════════
 *
 * INSTALACJA (jednorazowo):
 * 1. Skopiuj ten plik jako:  ai-import-secrets.js  (obok panel.html)
 * 2. Wklej swój klucz z https://aistudio.google.com/apikey
 *    (format klucza zależy od Google — np. AIzaSy…, AQ.… itd.)
 * 3. Uruchom backend:  start-ai-import.cmd  (lub setup-ai-import.cmd przy pierwszym razie)
 *
 * LOKALNIE (Live Server + panel.html):
 * - Backend czyta ten plik automatycznie na porcie 3848
 * - W panelu: Wtyczki → AI Import Product
 *
 * PRODUKCJA (amiqplace.com / Cloudflare Pages):
 * - Ten plik NIE wgrywaj na publiczny GitHub (jest w .gitignore)
 * - Ten sam klucz wklej w Cloudflare:
 *   Dashboard → Workers & Pages → amiqplace → Settings → Environment variables
 *   Nazwa: GEMINI_API_KEY   Wartość: (ten sam klucz co poniżej)
 * - Wgraj folder functions/ i ai-import-config.js na GitHub
 *
 * NIE commituj prawdziwego klucza!
 */
module.exports = {
  GEMINI_API_KEY: "AQ.Ab8RN6I4nP_XYsvxQdV4DYo4VR5kHkJSUIITB84F3t5XGc-dPA",
  GEMINI_MODEL: "gemini-2.5-flash",

  // Opcjonalnie — zapis produktów przez backend (nie wymagane do testu UI)
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: ""
};
