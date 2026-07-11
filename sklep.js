(function () {
  "use strict";

  var SF = window.AmiqStorefront;
  var Hosting = window.AmiQHosting;

  function $(sel) {
    return document.querySelector(sel);
  }

  function setVisible(el, visible) {
    if (!el) return;
    if (visible) el.removeAttribute("hidden");
    else el.setAttribute("hidden", "");
  }

  function showState(name, detail) {
    setVisible($("[data-hosted-loading]"), name === "loading");
    setVisible($("[data-hosted-not-found]"), name === "not-found");
    setVisible($("[data-hosted-error]"), name === "error");
    setVisible($("[data-hosted-root]"), name === "ready");
    var nf = $("[data-hosted-not-found] p");
    if (nf && name === "not-found") {
      nf.textContent =
        detail ||
        "Ten adres nie prowadzi do aktywnego sklepu. Sprawdź link lub skontaktuj się z właścicielem.";
    }
    var err = $("[data-hosted-error-text]");
    if (err && name === "error" && detail) err.textContent = detail;
  }

  function normalizeSlug(slug) {
    if (Hosting && Hosting.normalizeSlug) return Hosting.normalizeSlug(slug);
    return String(slug || "sklep")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "sklep";
  }

  function getSlugFromLocation() {
    if (window.__AMIQ_SHOP_SLUG__) return normalizeSlug(window.__AMIQ_SHOP_SLUG__);
    if (Hosting && Hosting.parseSlugFromLocation) {
      var parsed = Hosting.parseSlugFromLocation();
      if (parsed) return parsed;
    }
    try {
      var params = new URLSearchParams(window.location.search);
      var fromQuery = params.get("slug");
      if (fromQuery) return normalizeSlug(fromQuery);
    } catch (e) {}
    return null;
  }

  function getSupabaseConfig() {
    var cfg = window.AmiQAuthConfig || {};
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
    return {
      url: String(cfg.supabaseUrl).replace(/\/$/, ""),
      key: cfg.supabaseAnonKey
    };
  }

  function fetchShopFromSupabase(slug) {
    var conf = getSupabaseConfig();
    if (!conf) return Promise.reject(new Error("Brak konfiguracji Supabase."));
    var normalized = normalizeSlug(slug);
    var apiUrl =
      conf.url +
      "/rest/v1/published_shops?select=slug,store_name,storefront,seo,published_at,status,user_id,project_id" +
      "&slug=eq." +
      encodeURIComponent(normalized) +
      "&status=eq.published" +
      "&limit=1";

    return fetch(apiUrl, {
      method: "GET",
      headers: {
        apikey: conf.key,
        Authorization: "Bearer " + conf.key,
        Accept: "application/json"
      }
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (text) {
          throw new Error("Supabase HTTP " + res.status + ": " + text.slice(0, 120));
        });
      }
      return res.json();
    }).then(function (rows) {
      return rows && rows[0] ? rows[0] : null;
    });
  }

  function applySeo(record, store) {
    var seo = (record && record.seo) || {};
    var title = seo.title || (store && store.storeName) || "Sklep";
    var desc = seo.description || "";
    document.title = title;
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", desc || title);
    var robots = document.querySelector('meta[name="robots"]');
    if (seo.hideFromSearch) {
      if (!robots) {
        robots = document.createElement("meta");
        robots.setAttribute("name", "robots");
        document.head.appendChild(robots);
      }
      robots.setAttribute("content", "noindex, nofollow");
    }
  }

  function recordToStore(record) {
    if (!record || !record.storefront || !SF || !SF.normalizeStore) return null;
    var store = SF.normalizeStore(record.storefront);
    if (!store) return null;
    store.slug = record.slug || store.slug;
    store.storeName = record.store_name || store.storeName;
    store.status = "published";
    store.publishedAt = record.published_at ? Date.parse(record.published_at) : store.publishedAt;
    return store;
  }

  function fetchShop() {
    var slug = getSlugFromLocation();
    if (!slug) return Promise.resolve({ error: "no-slug" });
    return fetchShopFromSupabase(slug).then(function (record) {
      if (!record) return { error: "not-found", slug: slug };
      var store = recordToStore(record);
      if (!store) return { error: "bad-data", slug: slug };
      return { record: record, store: store, slug: slug };
    });
  }

  function renderStore(store) {
    var root = $("[data-hosted-root]");
    if (!root || !SF) {
      showState("error", "Brak modułu sklepu — odśwież stronę.");
      return;
    }
    showState("ready");
    var route = SF.parseStorefrontRoute ? SF.parseStorefrontRoute() : { view: "home" };
    root.innerHTML = SF.buildStorefrontInner(store, {
      compact: false,
      device: SF.isDesktopViewport && SF.isDesktopViewport() ? "desktop" : "mobile",
      route: route,
      publicHosted: true
    });
    if (SF.wireStorefront) SF.wireStorefront(root, store);
    window.addEventListener("hashchange", function () {
      var nextRoute = SF.parseStorefrontRoute ? SF.parseStorefrontRoute() : { view: "home" };
      root.innerHTML = SF.buildStorefrontInner(store, {
        compact: false,
        device: SF.isDesktopViewport && SF.isDesktopViewport() ? "desktop" : "mobile",
        route: nextRoute,
        publicHosted: true
      });
      if (SF.wireStorefront) SF.wireStorefront(root, store);
    });
  }

  function boot() {
    if (!SF) {
      showState("error", "Brak modułu storefront.js — odśwież stronę.");
      return;
    }
    showState("loading");
    fetchShop()
      .then(function (result) {
        if (!result || result.error === "no-slug") {
          showState(
            "not-found",
            "Brak kodu sklepu w adresie URL. Poprawny format: amiqplace.com/sklep?slug=twoj-kod"
          );
          return;
        }
        if (result.error === "not-found") {
          showState(
            "not-found",
            "Nie znaleziono opublikowanego sklepu „" +
              result.slug +
              "”. Wejdź w panel → Opublikuj sklep ponownie."
          );
          return;
        }
        if (result.error) {
          showState("error", "Nie udało się wczytać danych sklepu.");
          return;
        }
        applySeo(result.record, result.store);
        renderStore(result.store);
      })
      .catch(function (e) {
        showState("error", (e && e.message) || "Błąd połączenia z serwerem.");
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
