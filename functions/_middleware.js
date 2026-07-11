"use strict";

const PLATFORM_HOSTS = new Set([
  "amiqplace.com",
  "www.amiqplace.com",
  "localhost",
  "127.0.0.1"
]);

const DEFAULT_SUPABASE_URL = "https://cgqutdfznvxijpxputfn.supabase.co";
const DEFAULT_SUPABASE_ANON =
  "sb_publishable_voM6YPeBaSb5ZL4yEN2oJQ_zrau7o8L";

function isPlatformHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  if (!host) return true;
  if (PLATFORM_HOSTS.has(host)) return true;
  if (host.endsWith(".pages.dev")) return true;
  if (/\.amiqplace\.(com|pl)$/.test(host) && host !== "shops.amiqplace.com" && host !== "shops.amiqplace.pl") {
    return true;
  }
  return false;
}

function parseSubdomainSlug(hostname) {
  const host = String(hostname || "").toLowerCase();
  const match = host.match(/^([a-z0-9][a-z0-9-]{0,47})\.amiqplace\.(com|pl)$/);
  if (!match || match[1] === "www" || match[1] === "shops") return null;
  return match[1];
}

async function lookupSlugByHostname(env, hostname) {
  const base = (env && env.SUPABASE_URL) || DEFAULT_SUPABASE_URL;
  const key = (env && env.SUPABASE_ANON_KEY) || DEFAULT_SUPABASE_ANON;
  const host = String(hostname || "").toLowerCase().replace(/^www\./, "");
  if (!host) return null;

  async function queryHost(name) {
    const url =
      base +
      "/rest/v1/shop_custom_domains?select=shop_slug&hostname=eq." +
      encodeURIComponent(name) +
      "&status=eq.active&limit=1";
    const res = await fetch(url, {
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        Accept: "application/json"
      }
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return rows && rows[0] && rows[0].shop_slug ? rows[0].shop_slug : null;
  }

  return (await queryHost(host)) || (await queryHost("www." + host));
}

function rewriteToShop(url, slug) {
  url.pathname = "/sklep";
  url.search = "?slug=" + encodeURIComponent(String(slug || "").toLowerCase());
  return url;
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathname = url.pathname;

  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/plugins/") ||
    pathname.startsWith("/s/") ||
    pathname === "/sklep" ||
    pathname === "/shop-template.html" ||
    pathname.endsWith(".js") ||
    pathname.endsWith(".css") ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".jpg") ||
    pathname.endsWith(".webp") ||
    pathname.endsWith(".svg") ||
    pathname.endsWith(".ico") ||
    pathname.endsWith(".woff2")
  ) {
    return context.next();
  }

  const subdomainSlug = parseSubdomainSlug(url.hostname);
  if (subdomainSlug && (pathname === "/" || pathname === "")) {
    return context.rewrite(rewriteToShop(url, subdomainSlug));
  }

  if (!isPlatformHost(url.hostname)) {
    const slug = await lookupSlugByHostname(context.env, url.hostname);
    if (slug && (pathname === "/" || pathname === "")) {
      return context.rewrite(rewriteToShop(url, slug));
    }
  }

  return context.next();
}
