/**
 * AmiQPlace — konfiguracja AI Import Product (frontend).
 * Klucz Gemini: wklej w ai-import-secrets.js (lokalnie) lub Cloudflare Env (produkcja).
 * Szablon: ai-import-secrets.example.js
 */
(function () {
  "use strict";

  var host = window.location.hostname;
  var isLocal = host === "localhost" || host === "127.0.0.1" || host === "";

  window.AmiqAiImportConfig = {
    apiBase: isLocal ? "http://localhost:3848" : "",
    aiLabel: "AmiQPlace Intelligence",
    geminiModel: "gemini-2.5-flash"
  };
})();
