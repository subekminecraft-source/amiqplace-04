"use strict";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

function decodeHtml(str) {
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function pickMeta(html, property) {
  const re = new RegExp(
    '<meta[^>]+(?:property|name)=["\']' + property + '["\'][^>]+content=["\']([^"\']+)["\']',
    "i"
  );
  const m = html.match(re);
  if (m) return decodeHtml(m[1]);
  const re2 = new RegExp(
    '<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\']' + property + '["\']',
    "i"
  );
  const m2 = html.match(re2);
  return m2 ? decodeHtml(m2[1]) : "";
}

function extractItemId(url) {
  const m = String(url).match(/item\/(\d+)\.html/i) || String(url).match(/[?&]item_id=(\d+)/i);
  return m ? m[1] : null;
}

function extractImages(html) {
  const images = [];
  const og = pickMeta(html, "og:image");
  if (og) images.push(og);
  const re = /"(https:\/\/[^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/gi;
  let m;
  while ((m = re.exec(html)) && images.length < 12) {
    const u = m[1].replace(/\\u002F/g, "/");
    if (u.includes("alicdn.com") && !images.includes(u)) images.push(u);
  }
  return images.slice(0, 12);
}

function extractPrice(html) {
  const patterns = [
    /"formattedPrice"\s*:\s*"([^"]+)"/i,
    /"minAmount"\s*:\s*\{\s*"value"\s*:\s*([\d.]+)/i,
    /"price"\s*:\s*"([\d.]+)"/i
  ];
  for (const p of patterns) {
    const m = html.match(p);
    if (m) {
      const n = parseFloat(String(m[1]).replace(/[^\d.]/g, ""));
      if (!Number.isNaN(n) && n > 0) return n;
    }
  }
  return null;
}

async function fetchAliExpressProduct(url) {
  const itemId = extractItemId(url);
  if (!itemId) throw new Error("Nie rozpoznano linku AliExpress.");

  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html" },
    redirect: "follow"
  });
  if (!res.ok) throw new Error("AliExpress HTTP " + res.status);

  const html = await res.text();
  const title = pickMeta(html, "og:title") || pickMeta(html, "title") || "Produkt AliExpress";
  const description = pickMeta(html, "og:description") || pickMeta(html, "description") || "";
  const images = extractImages(html);
  const price = extractPrice(html);

  return {
    source: "aliexpress",
    sourceUrl: url,
    itemId: itemId,
    title: title.replace(/\s*[-|].*AliExpress.*$/i, "").trim(),
    description: description.slice(0, 2000),
    price: price,
    currency: "USD",
    images: images.length ? images : [],
    specs: []
  };
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    const product = await fetchAliExpressProduct(body.url);
    return json({ ok: true, data: product });
  } catch (err) {
    return json({ ok: false, error: err.message || "Błąd pobierania" }, 400);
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
