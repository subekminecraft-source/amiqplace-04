"use strict";

const DEFAULT_SUPABASE_URL = "https://cgqutdfznvxijpxputfn.supabase.co";
const DEFAULT_SUPABASE_ANON =
  "sb_publishable_voM6YPeBaSb5ZL4yEN2oJQ_zrau7o8L";

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=60"
    }
  });
}

function normalizeSlug(slug) {
  return String(slug || "sklep")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "sklep";
}

async function fetchShopBySlug(env, slug) {
  const base = ((env && env.SUPABASE_URL) || DEFAULT_SUPABASE_URL).replace(/\/$/, "");
  const key = (env && env.SUPABASE_ANON_KEY) || DEFAULT_SUPABASE_ANON;
  const normalized = normalizeSlug(slug);
  const url =
    base +
    "/rest/v1/published_shops?select=slug,store_name,storefront,seo,published_at,status,user_id,project_id" +
    "&slug=eq." +
    encodeURIComponent(normalized) +
    "&status=eq.published" +
    "&limit=1";

  const res = await fetch(url, {
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      Accept: "application/json"
    }
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error("Supabase " + res.status + ": " + text.slice(0, 200));
  }

  const rows = await res.json();
  return rows && rows[0] ? rows[0] : null;
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}

export async function onRequestGet(context) {
  try {
    const slug = new URL(context.request.url).searchParams.get("slug");
    if (!slug) {
      return json({ ok: false, error: "Brak parametru slug" }, 400);
    }
    const shop = await fetchShopBySlug(context.env, slug);
    if (!shop) {
      return json({ ok: false, error: "Sklep nie znaleziony", slug: normalizeSlug(slug) }, 404);
    }
    return json({ ok: true, shop: shop });
  } catch (err) {
    return json({ ok: false, error: err && err.message ? err.message : "Błąd serwera" }, 500);
  }
}
