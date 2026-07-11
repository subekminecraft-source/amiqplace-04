/**
 * AmiQPlace — konfiguracja hostingu sklepów (adresy publiczne, CNAME, ścieżki).
 */
(function (global) {
  "use strict";

  var DEFAULT_CNAME_TARGET = "shops.amiqplace.com";
  var SHOP_PATH_PREFIX = "/s/";

  function detectOrigin() {
    if (typeof window === "undefined" || !window.location) return "https://amiqplace.com";
    var origin = window.location.origin || "";
    if (/^https?:\/\//i.test(origin) && origin !== "null") return origin.replace(/\/$/, "");
    return "https://amiqplace.com";
  }

  function getPlatformHost() {
    return getPlatformOrigin()
      .replace(/^https?:\/\//i, "")
      .split("/")[0]
      .toLowerCase()
      .replace(/^www\./, "");
  }

  function getDisplaySuffix() {
    if (global.AmiQHostingConfig && global.AmiQHostingConfig.displaySuffix) {
      return global.AmiQHostingConfig.displaySuffix;
    }
    var host = getPlatformHost();
    if (host === "amiqplace.com" || host.endsWith(".amiqplace.com")) return ".amiqplace.com";
    if (host === "amiqplace.pl" || host.endsWith(".amiqplace.pl")) return ".amiqplace.pl";
    return ".amiqplace.com";
  }

  function normalizeSlug(slug) {
    return String(slug || "sklep")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "sklep";
  }

  function getPlatformOrigin() {
    return (global.AmiQHostingConfig && global.AmiQHostingConfig.platformOrigin) || detectOrigin();
  }

  function getCnameTarget() {
    return (global.AmiQHostingConfig && global.AmiQHostingConfig.cnameTarget) || DEFAULT_CNAME_TARGET;
  }

  /** Główny link publiczny — /sklep?slug= (działa z Cloudflare pretty URLs) */
  function getShopPath(slug) {
    return "/sklep?slug=" + encodeURIComponent(normalizeSlug(slug));
  }

  function getShopUrl(slug) {
    return getPlatformOrigin() + getShopPath(slug);
  }

  /** Alternatywny link /s/slug */
  function getLegacyShopPath(slug) {
    return SHOP_PATH_PREFIX + encodeURIComponent(normalizeSlug(slug));
  }

  function getLegacyShopUrl(slug) {
    return getPlatformOrigin() + getLegacyShopPath(slug);
  }

  function getDisplayUrl(slug) {
    return normalizeSlug(slug) + getDisplaySuffix();
  }

  function getSubdomainUrl(slug) {
    return "https://" + getDisplayUrl(slug);
  }

  function parseSlugFromPath(pathname) {
    var path = String(pathname || "");
    var qMatch = path.match(/\/sklep\/([^/?#]+)/i);
    if (qMatch) {
      try {
        return decodeURIComponent(qMatch[1]).toLowerCase().replace(/\/+$/, "");
      } catch (e) {
        return qMatch[1].toLowerCase().replace(/\/+$/, "");
      }
    }
    var match = path.match(/\/s\/([^/?#]+)/i);
    if (!match) return null;
    try {
      return decodeURIComponent(match[1]).toLowerCase().replace(/\/+$/, "");
    } catch (e) {
      return match[1].toLowerCase().replace(/\/+$/, "");
    }
  }

  function parseSlugFromHost(hostname) {
    var host = String(hostname || "").toLowerCase();
    var match = host.match(/^([a-z0-9][a-z0-9-]{0,47})\.amiqplace\.(com|pl)$/);
    if (!match || match[1] === "www" || match[1] === "shops") return null;
    return match[1];
  }

  function parseSlugFromLocation(loc) {
    loc = loc || (typeof window !== "undefined" ? window.location : null);
    if (!loc) return null;
    try {
      var q = new URLSearchParams(loc.search || "").get("slug");
      if (q) return normalizeSlug(q);
    } catch (e) {}
    var fromPath = parseSlugFromPath(loc.pathname);
    if (fromPath) return fromPath;
    return parseSlugFromHost(loc.hostname);
  }

  function isMainPlatformHost(hostname) {
    var host = String(hostname || "").toLowerCase();
    if (!host || host === "localhost" || host === "127.0.0.1") return true;
    if (host.endsWith(".pages.dev")) return true;
    if (host === "amiqplace.com" || host === "www.amiqplace.com") return true;
    if (host === "amiqplace.pl" || host === "www.amiqplace.pl") return true;
    var originHost = getPlatformHost();
    return host === originHost || host === "www." + originHost;
  }

  function isShopSubdomainHost(hostname) {
    return !!parseSlugFromHost(hostname);
  }

  global.AmiQHosting = {
    SHOP_PATH_PREFIX: SHOP_PATH_PREFIX,
    getPlatformOrigin: getPlatformOrigin,
    getPlatformHost: getPlatformHost,
    getDisplaySuffix: getDisplaySuffix,
    getCnameTarget: getCnameTarget,
    getShopPath: getShopPath,
    getShopUrl: getShopUrl,
    getLegacyShopPath: getLegacyShopPath,
    getLegacyShopUrl: getLegacyShopUrl,
    getDisplayUrl: getDisplayUrl,
    getSubdomainUrl: getSubdomainUrl,
    normalizeSlug: normalizeSlug,
    parseSlugFromPath: parseSlugFromPath,
    parseSlugFromHost: parseSlugFromHost,
    parseSlugFromLocation: parseSlugFromLocation,
    isMainPlatformHost: isMainPlatformHost,
    isShopSubdomainHost: isShopSubdomainHost
  };
})(window);
