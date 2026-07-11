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

async function serveShop(context, slug) {
  const html = injectSlug(await loadShopHtml(context), slug);
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60"
    }
  });
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const slug = normalizeSlug(url.searchParams.get("slug"));
  if (!slug) {
    return new Response(
      "Brak parametru slug. Uzyj: https://amiqplace.com/sklep?slug=twoj-kod",
      { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } }
    );
  }

  try {
    return await serveShop(context, slug);
  } catch (err) {
    return new Response("Blad ladowania sklepu.", { status: 500 });
  }
}
