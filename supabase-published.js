/**
 * AmiQPlace — publikacja sklepów (hosting) + własne domeny via Supabase.
 * Wymaga: auth-config.js, supabase-auth.js, database/published-shops-schema.sql
 */
(function (global) {
  "use strict";

  var TABLE_SHOPS = "published_shops";
  var TABLE_DOMAINS = "shop_custom_domains";

  function getRestConfig() {
    var cfg = global.AmiQAuthConfig || {};
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
    return {
      url: String(cfg.supabaseUrl).replace(/\/$/, ""),
      key: cfg.supabaseAnonKey
    };
  }

  function restGet(tableQuery) {
    var conf = getRestConfig();
    if (!conf) return Promise.resolve({ ok: false, data: null, error: "no-config" });
    return fetch(conf.url + "/rest/v1/" + tableQuery, {
      method: "GET",
      headers: {
        apikey: conf.key,
        Authorization: "Bearer " + conf.key,
        Accept: "application/json"
      }
    })
      .then(function (res) {
        if (!res.ok) {
          return res.text().then(function (text) {
            return { ok: false, data: null, error: "HTTP " + res.status + ": " + text.slice(0, 120) };
          });
        }
        return res.json().then(function (data) {
          return { ok: true, data: data, error: null };
        });
      })
      .catch(function (err) {
        return { ok: false, data: null, error: err && err.message };
      });
  }

  function getClient() {
    return global.AmiQAuth && global.AmiQAuth.getClient ? global.AmiQAuth.getClient() : null;
  }

  function getUserId() {
    if (global.AmiQProjects && global.AmiQProjects.getUserId) return global.AmiQProjects.getUserId();
    try {
      var raw = sessionStorage.getItem("amiqplace_user") || localStorage.getItem("amiqplace_user");
      if (!raw) return null;
      var user = JSON.parse(raw);
      return user && user.id ? String(user.id) : null;
    } catch (e) {
      return null;
    }
  }

  function isConfigured() {
    return !!(global.AmiQAuth && global.AmiQAuth.isLive && global.AmiQAuth.isLive());
  }

  function isLive() {
    return isConfigured();
  }

  function normalizeSlug(slug) {
    if (global.AmiQHosting && global.AmiQHosting.normalizeSlug) return global.AmiQHosting.normalizeSlug(slug);
    return String(slug || "sklep")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "sklep";
  }

  function extractPublicStorefront(project) {
    if (!project) return null;
    var sf = global.AmiqStorefront;
    if (sf && sf.normalizeStore) {
      var store = sf.normalizeStore(project);
      store.status = "published";
      store.publishedAt = project.publishedAt || Date.now();
      return store;
    }
    return null;
  }

  function extractSeo(project, storefront) {
    var ss = (storefront && storefront.storeSettings) || (project && project.storeSettings) || {};
    return {
      title: ss.seoTitle || (project && (project.storeName || project.name)) || "Sklep",
      description: ss.seoDescription || (project && project.heroSubtitle) || "",
      hideFromSearch: !!ss.hideFromSearch
    };
  }

  function publishShop(project) {
    if (!isLive()) return Promise.resolve({ ok: false, reason: "offline", message: "Zaloguj się, aby opublikować sklep online." });
    var client = getClient();
    var userId = getUserId();
    if (!client || !userId || !project) return Promise.resolve({ ok: false, reason: "no-client" });

    var slug = normalizeSlug(project.slug);
    var storefront = extractPublicStorefront(project);
    if (!storefront) return Promise.resolve({ ok: false, message: "Nie udało się przygotować danych sklepu." });

    var row = {
      slug: slug,
      project_id: project.id,
      user_id: userId,
      store_name: project.storeName || project.name || "Sklep",
      status: "published",
      published_at: new Date(project.publishedAt || Date.now()).toISOString(),
      storefront: storefront,
      seo: extractSeo(project, storefront),
      updated_at: new Date().toISOString()
    };

    return client
      .from(TABLE_SHOPS)
      .delete()
      .eq("user_id", userId)
      .eq("project_id", project.id)
      .then(function () {
        return client.from(TABLE_SHOPS).upsert(row, { onConflict: "slug" });
      })
      .then(function (upsertResult) {
        if (upsertResult.error) {
          var msg = upsertResult.error.message || "Błąd publikacji";
          if (/duplicate|unique|violates/i.test(msg)) {
            msg = "Adres „" + slug + "” jest już zajęty — zmień slug w ustawieniach sklepu.";
          }
          return { ok: false, error: msg, message: msg };
        }
        return syncCustomDomainFromProject(project, slug).then(function (domainResult) {
          return {
            ok: true,
            slug: slug,
            url: global.AmiQHosting ? global.AmiQHosting.getShopUrl(slug) : "/s/" + slug,
            domain: domainResult
          };
        });
      })
      .catch(function (err) {
        return { ok: false, error: err && err.message, message: err && err.message };
      });
  }

  function unpublishShop(project) {
    if (!project) return Promise.resolve({ ok: false });
    if (!isLive()) return Promise.resolve({ ok: true, localOnly: true });
    var client = getClient();
    var userId = getUserId();
    if (!client || !userId) return Promise.resolve({ ok: false });

    var slug = normalizeSlug(project.slug);
    return client
      .from(TABLE_SHOPS)
      .delete()
      .eq("user_id", userId)
      .eq("project_id", project.id)
      .then(function (result) {
        if (result.error) return { ok: false, error: result.error.message };
        return client.from(TABLE_DOMAINS).delete().eq("shop_slug", slug).then(function () {
          return { ok: true };
        });
      });
  }

  function syncCustomDomainFromProject(project, slug) {
    var client = getClient();
    var userId = getUserId();
    if (!client || !userId || !project) return Promise.resolve({ ok: false });

    var domain = project.customDomain || {};
    var hostname = String(domain.hostname || "")
      .trim()
      .toLowerCase();
    if (!hostname || domain.status !== "active") {
      return client.from(TABLE_DOMAINS).delete().eq("shop_slug", slug).then(function () {
        return { ok: true, skipped: true };
      });
    }

    return client
      .from(TABLE_DOMAINS)
      .upsert(
        {
          hostname: hostname,
          shop_slug: slug,
          user_id: userId,
          status: "active",
          verification_token: domain.verificationToken || null,
          ssl_status: domain.sslStatus || "active",
          primary_domain: domain.primary !== false,
          www_redirect: domain.wwwRedirect !== false,
          dns_records: domain.dnsRecords || [],
          connected_at: domain.connectedAt ? new Date(domain.connectedAt).toISOString() : new Date().toISOString(),
          last_checked_at: domain.lastCheckedAt ? new Date(domain.lastCheckedAt).toISOString() : null,
          error_message: null,
          updated_at: new Date().toISOString()
        },
        { onConflict: "hostname" }
      )
      .then(function (result) {
        if (result.error) return { ok: false, error: result.error.message };
        return { ok: true, hostname: hostname };
      });
  }

  function registerCustomDomain(project, domainMeta) {
    if (!isLive() || !project) return Promise.resolve({ ok: false, localOnly: true });
    var slug = normalizeSlug(project.slug);
    return publishShop(project).then(function (pub) {
      if (!pub.ok) return pub;
      var client = getClient();
      var userId = getUserId();
      if (!client || !userId || !domainMeta || !domainMeta.hostname) return { ok: false };

      return client
        .from(TABLE_DOMAINS)
        .upsert(
          {
            hostname: domainMeta.hostname,
            shop_slug: slug,
            user_id: userId,
            status: domainMeta.status || "pending_dns",
            verification_token: domainMeta.verificationToken || null,
            ssl_status: domainMeta.sslStatus || "none",
            primary_domain: domainMeta.primary !== false,
            www_redirect: domainMeta.wwwRedirect !== false,
            dns_records: domainMeta.dnsRecords || [],
            connected_at: null,
            last_checked_at: null,
            error_message: null,
            updated_at: new Date().toISOString()
          },
          { onConflict: "hostname" }
        )
        .then(function (result) {
          if (result.error) return { ok: false, error: result.error.message };
          return { ok: true };
        });
    });
  }

  function removeCustomDomain(hostname) {
    if (!isLive() || !hostname) return Promise.resolve({ ok: true, localOnly: true });
    var client = getClient();
    var userId = getUserId();
    if (!client || !userId) return Promise.resolve({ ok: false });
    return client
      .from(TABLE_DOMAINS)
      .delete()
      .eq("hostname", hostname)
      .eq("user_id", userId)
      .then(function (result) {
        return { ok: !result.error, error: result.error && result.error.message };
      });
  }

  function fetchPublishedBySlug(slug) {
    var normalized = normalizeSlug(slug);
    var query =
      TABLE_SHOPS +
      "?select=slug,store_name,storefront,seo,published_at,status,user_id,project_id" +
      "&slug=eq." +
      encodeURIComponent(normalized) +
      "&status=eq.published" +
      "&limit=1";
    return restGet(query).then(function (result) {
      if (!result.ok || !result.data || !result.data.length) {
        if (result.error && typeof console !== "undefined" && console.warn) {
          console.warn("[AmiQPublished] fetchPublishedBySlug:", result.error);
        }
        return null;
      }
      return result.data[0];
    });
  }

  function fetchPublishedBySlugViaApi(slug) {
    var normalized = normalizeSlug(slug);
    var origin =
      global.AmiQHosting && global.AmiQHosting.getPlatformOrigin
        ? global.AmiQHosting.getPlatformOrigin()
        : window.location.origin;
    return fetch(origin + "/api/shop?slug=" + encodeURIComponent(normalized))
      .then(function (res) {
        return res.json();
      })
      .then(function (payload) {
        if (payload && payload.ok && payload.shop) return payload.shop;
        return null;
      })
      .catch(function () {
        return null;
      });
  }

  function fetchPublishedBySlugReliable(slug) {
    return fetchPublishedBySlugViaApi(slug).then(function (fromApi) {
      if (fromApi) return fromApi;
      return fetchPublishedBySlug(slug);
    });
  }

  function fetchPublishedByHostname(hostname) {
    var host = String(hostname || "")
      .trim()
      .toLowerCase()
      .replace(/^www\./, "");
    if (!host) return Promise.resolve(null);
    var query =
      TABLE_DOMAINS +
      "?select=shop_slug,hostname,status" +
      "&hostname=eq." +
      encodeURIComponent(host) +
      "&status=eq.active" +
      "&limit=1";
    return restGet(query)
      .then(function (result) {
        if (result.ok && result.data && result.data.length) {
          return fetchPublishedBySlugReliable(result.data[0].shop_slug);
        }
        var wwwQuery =
          TABLE_DOMAINS +
          "?select=shop_slug,hostname,status" +
          "&hostname=eq." +
          encodeURIComponent("www." + host) +
          "&status=eq.active" +
          "&limit=1";
        return restGet(wwwQuery).then(function (wwwResult) {
          if (wwwResult.ok && wwwResult.data && wwwResult.data.length) {
            return fetchPublishedBySlugReliable(wwwResult.data[0].shop_slug);
          }
          return null;
        });
      })
      .catch(function () {
        return null;
      });
  }

  function isSlugTakenGlobally(slug, excludeProjectId) {
    if (!isLive()) return Promise.resolve({ taken: false });
    var normalized = normalizeSlug(slug);
    var query =
      TABLE_SHOPS + "?select=project_id,slug,user_id&slug=eq." + encodeURIComponent(normalized) + "&limit=1";
    return restGet(query).then(function (result) {
      if (!result.ok || !result.data || !result.data.length) return { taken: false };
      if (excludeProjectId && result.data[0].project_id === excludeProjectId) return { taken: false };
      return { taken: true, slug: normalized };
    });
  }

  function verifyDnsRecords(hostname, verificationToken, shopSlug) {
    var origin = global.AmiQHosting ? global.AmiQHosting.getPlatformOrigin() : "";
    var url = origin + "/api/dns-verify";
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hostname: hostname,
        token: verificationToken,
        slug: shopSlug,
        cnameTarget: global.AmiQHosting ? global.AmiQHosting.getCnameTarget() : "shops.amiqplace.com"
      })
    })
      .then(function (res) {
        return res.json();
      })
      .catch(function (err) {
        return { ok: false, error: err && err.message, demoFallback: true };
      });
  }

  global.AmiQPublished = {
    isConfigured: isConfigured,
    isLive: isLive,
    extractPublicStorefront: extractPublicStorefront,
    publishShop: publishShop,
    unpublishShop: unpublishShop,
    syncCustomDomainFromProject: syncCustomDomainFromProject,
    registerCustomDomain: registerCustomDomain,
    removeCustomDomain: removeCustomDomain,
    fetchPublishedBySlug: fetchPublishedBySlugReliable,
    fetchPublishedBySlugViaApi: fetchPublishedBySlugViaApi,
    fetchPublishedByHostname: fetchPublishedByHostname,
    isSlugTakenGlobally: isSlugTakenGlobally,
    verifyDnsRecords: verifyDnsRecords,
    normalizeSlug: normalizeSlug
  };
})(window);
