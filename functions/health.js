"use strict";

export async function onRequest(context) {
  return new Response(
    JSON.stringify({
      ok: true,
      service: "amiq-ai-import",
      gemini: !!(context.env && context.env.GEMINI_API_KEY),
      hosted: "amiqplace",
      note: "Klucz Gemini zarządzany przez AmiQPlace"
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*"
      }
    }
  );
}
