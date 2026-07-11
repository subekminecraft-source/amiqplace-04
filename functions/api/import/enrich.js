"use strict";

const GEMINI_MODEL = "gemini-2.0-flash";

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

function buildPrompt(product, storeName) {
  return (
    "Jesteś ekspertem e-commerce i SEO w Polsce. Wygeneruj profesjonalną ofertę sklepu.\n" +
    "Odpowiedz WYŁĄCZNIE poprawnym JSON (bez markdown).\n\n" +
    JSON.stringify(
      {
        title: product.title,
        description: product.description,
        price: product.price,
        currency: product.currency,
        specs: product.specs,
        storeName: storeName || "AmiQPlace"
      },
      null,
      2
    ) +
    "\n\nFormat: {\"seoTitle\":\"\",\"longDescription\":\"\",\"shortDescription\":\"\",\"metaDescription\":\"\",\"category\":\"\",\"tags\":[],\"suggestedPricePln\":0,\"bulletPoints\":[]}"
  );
}

function localEnrich(product, storeName) {
  const name = product.title || "Produkt";
  const store = storeName || "Twój sklep";
  const basePrice = product.price ? Math.round(product.price * 4.05 * 1.35 * 100) / 100 : 89;
  return {
    source: "local",
    seoTitle: (name + " | " + store).slice(0, 70),
    shortDescription: "Oryginalny " + name.toLowerCase() + " — szybka wysyłka i polska obsługa w " + store + ".",
    longDescription: name + "\n\n" + (product.description || "") + "\n\nOferta w " + store + ".",
    metaDescription: ("Kup " + name + " w " + store + ". Szybka wysyłka.").slice(0, 155),
    category: "Import · AliExpress",
    tags: ["import", "aliexpress", "nowość", "amiqplace"],
    suggestedPricePln: basePrice,
    bulletPoints: ["✓ Import z AliExpress", "✓ SEO przez AmiQPlace AI", "✓ Gotowe do publikacji"]
  };
}

function parseJsonFromText(text) {
  const raw = String(text || "").trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return JSON.parse((fenced ? fenced[1] : raw).trim());
}

async function enrichWithGemini(env, product, storeName) {
  const key = env.GEMINI_API_KEY;
  if (!key) return localEnrich(product, storeName);

  const model = env.GEMINI_MODEL || GEMINI_MODEL;
  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(model) +
    ":generateContent?key=" +
    encodeURIComponent(key);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: buildPrompt(product, storeName) }] }],
      generationConfig: { temperature: 0.65, maxOutputTokens: 2048 }
    })
  });

  const body = await res.json();
  if (!res.ok) throw new Error((body.error && body.error.message) || "Gemini HTTP " + res.status);

  const text =
    body.candidates &&
    body.candidates[0] &&
    body.candidates[0].content &&
    body.candidates[0].content.parts &&
    body.candidates[0].content.parts[0] &&
    body.candidates[0].content.parts[0].text;
  if (!text) throw new Error("Pusta odpowiedź Gemini");

  const parsed = parseJsonFromText(text);
  parsed.source = "gemini";
  if (!Array.isArray(parsed.tags)) parsed.tags = [];
  if (!Array.isArray(parsed.bulletPoints)) parsed.bulletPoints = [];
  return parsed;
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    const product = body.product;
    const storeName = body.storeName || "AmiQPlace";
    if (!product || !product.title) {
      return json({ ok: false, error: "Brak danych produktu do AI." }, 400);
    }
    let enriched;
    try {
      enriched = await enrichWithGemini(context.env, product, storeName);
    } catch (err) {
      enriched = localEnrich(product, storeName);
      enriched.fallbackReason = err.message;
    }
    return json({ ok: true, data: enriched, provider: enriched.source || "local" });
  } catch (err) {
    return json({ ok: false, error: err.message || "Błąd AI" }, 500);
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}
