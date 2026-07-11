"use strict";

const SHOP_TEMPLATE = "/shop-template.html";

function normalizeSlug(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function injectSlug(html, slug) {
  const safe = JSON.stringify(slug);
  const forceScript = "<script>window.__AMIQ_SHOP_SLUG__=" + safe + ";</script>";
  if (html.includes("</head>")) {
    return html.replace("</head>", forceScript + "</head>");
  }
  return forceScript + html;
}

async function loadShopHtml(context) {
  const assetUrl = new URL(context.request.url);
  assetUrl.pathname = SHOP_TEMPLATE;
  assetUrl.search = "";

  if (context.env && context.env.ASSETS) {
    const res = await context.env.ASSETS.fetch(new Request(assetUrl.toString(), { method: "GET" }));
    if (res.ok) return res.text();
  }

  const fallback = await fetch(assetUrl.toString());
  if (!fallback.ok) throw new Error("Nie mozna wczytac szablonu sklepu");
  return fallback.text();
}

export async function onRequest(context) {
  const slug = normalizeSlug(context.params.slug);
  if (!slug) {
    return new Response("Brak kodu sklepu.", { status: 400 });
  }

  try {
    const html = injectSlug(await loadShopHtml(context), slug);
    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=60"
      }
    });
  } catch (err) {
    return new Response("Blad ladowania sklepu.", { status: 500 });
  }
}
