/**
 * AmiQPlace — synchronizacja projektów sklepu z Supabase (per konto użytkownika).
 * Wymaga: auth-config.js, supabase-auth.js, uruchomionego database/user-shop-schema.sql
 */
(function () {
  "use strict";

  var TABLE = "user_shop_data";
  var SYNC_DEBOUNCE_MS = 800;

  var KEYS = {
    projects: "amiqplace_projects",
    active: "amiqplace_active_project",
    deleted: "amiqplace_deleted_projects",
    plan: "amiqplace_plan",
    prefs: "amiqplace_panel_prefs",
    notifications: "amiqplace_store_notifications"
  };

  var syncTimer = null;
  var cloudLoaded = false;
  var suppressSync = false;
  var pendingSync = false;

  function getUserId() {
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
    return !!(window.AmiQAuth && window.AmiQAuth.isLive && window.AmiQAuth.isLive());
  }

  function isLive() {
    return isConfigured() && !!getUserId();
  }

  function scopedKey(key) {
    var uid = getUserId();
    return uid ? key + "__" + uid : key;
  }

  function readItem(key) {
    var sessionVal = sessionStorage.getItem(key);
    if (sessionVal !== null && sessionVal !== "") return sessionVal;
    try {
      var scoped = localStorage.getItem(scopedKey(key));
      if (scoped !== null && scoped !== "") return scoped;
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function writeItem(key, value) {
    if (value === null || value === undefined || value === "") {
      sessionStorage.removeItem(key);
      try {
        localStorage.removeItem(scopedKey(key));
      } catch (e) {}
      return;
    }
    sessionStorage.setItem(key, value);
    try {
      localStorage.setItem(scopedKey(key), value);
    } catch (e2) {}
  }

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function collectPayload() {
    return {
      projects: safeParse(readItem(KEYS.projects), []),
      active_project_id: readItem(KEYS.active) || null,
      deleted_projects: safeParse(readItem(KEYS.deleted), []),
      plan: readItem(KEYS.plan) || "trial",
      panel_prefs: safeParse(readItem(KEYS.prefs), {}),
      store_notifications: safeParse(readItem(KEYS.notifications), [])
    };
  }

  function applyPayload(data) {
    suppressSync = true;
    try {
      writeItem(KEYS.projects, JSON.stringify(data.projects || []));
      writeItem(KEYS.active, data.active_project_id || null);
      writeItem(KEYS.deleted, JSON.stringify(data.deleted_projects || []));
      writeItem(KEYS.plan, data.plan || "trial");
      writeItem(KEYS.prefs, JSON.stringify(data.panel_prefs || {}));
      writeItem(KEYS.notifications, JSON.stringify(data.store_notifications || []));
      sessionStorage.setItem(KEYS.plan, data.plan || "trial");
      try {
        localStorage.setItem(scopedKey(KEYS.plan), data.plan || "trial");
      } catch (e) {}
    } finally {
      suppressSync = false;
    }
    try {
      window.dispatchEvent(new CustomEvent("amiqplace:cloud-sync-applied"));
    } catch (e2) {}
  }

  function hasLocalShopData() {
    var payload = collectPayload();
    if (payload.projects && payload.projects.length) return true;
    if (payload.active_project_id) return true;
    return false;
  }

  function hasLegacyUnscopedData() {
    try {
      var legacy = localStorage.getItem(KEYS.projects);
      if (legacy && legacy !== "[]") return true;
    } catch (e) {}
    return false;
  }

  function pushToCloud(data) {
    if (!isLive()) return Promise.resolve({ ok: false, reason: "offline" });
    var client = window.AmiQAuth.getClient();
    var userId = getUserId();
    if (!client || !userId) return Promise.resolve({ ok: false, reason: "no-client" });

    var payload = data || collectPayload();

    return client
      .from(TABLE)
      .upsert(
        {
          user_id: userId,
          projects: payload.projects,
          active_project_id: payload.active_project_id,
          deleted_projects: payload.deleted_projects,
          plan: payload.plan,
          panel_prefs: payload.panel_prefs,
          store_notifications: payload.store_notifications,
          updated_at: new Date().toISOString()
        },
        { onConflict: "user_id" }
      )
      .then(function (result) {
        if (result.error) {
          console.warn("[AmiQProjects] zapis:", result.error.message);
          return { ok: false, error: result.error.message };
        }
        pendingSync = false;
        return { ok: true };
      })
      .catch(function (err) {
        console.warn("[AmiQProjects] zapis:", err && err.message);
        return { ok: false, error: err && err.message };
      });
  }

  function loadFromCloud() {
    if (!isLive()) {
      cloudLoaded = true;
      return Promise.resolve({ ok: false, reason: "offline" });
    }

    var client = window.AmiQAuth.getClient();
    var userId = getUserId();
    if (!client || !userId) {
      cloudLoaded = true;
      return Promise.resolve({ ok: false, reason: "no-client" });
    }

    return client
      .from(TABLE)
      .select("*")
      .eq("user_id", userId)
      .maybeSingle()
      .then(function (result) {
        if (result.error) {
          console.warn("[AmiQProjects] odczyt:", result.error.message);
          cloudLoaded = true;
          return { ok: false, error: result.error.message };
        }

        var row = result.data;

        if (!row) {
          if (hasLegacyUnscopedData() || hasLocalShopData()) {
            return pushToCloud(collectPayload()).then(function (saveResult) {
              cloudLoaded = true;
              return { ok: true, migrated: true, save: saveResult };
            });
          }
          cloudLoaded = true;
          return { ok: true, empty: true };
        }

        applyPayload({
          projects: row.projects,
          active_project_id: row.active_project_id,
          deleted_projects: row.deleted_projects,
          plan: row.plan,
          panel_prefs: row.panel_prefs,
          store_notifications: row.store_notifications
        });
        cloudLoaded = true;
        return { ok: true, loaded: true };
      })
      .catch(function (err) {
        console.warn("[AmiQProjects] odczyt:", err && err.message);
        cloudLoaded = true;
        return { ok: false, error: err && err.message };
      });
  }

  function scheduleSync() {
    if (suppressSync || !isLive()) return;
    pendingSync = true;
    if (!cloudLoaded) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      pushToCloud();
    }, SYNC_DEBOUNCE_MS);
  }

  function flushSync() {
    if (!isLive() || !cloudLoaded) return Promise.resolve({ ok: false });
    clearTimeout(syncTimer);
    return pushToCloud();
  }

  function clearSessionCache() {
    Object.keys(KEYS).forEach(function (k) {
      sessionStorage.removeItem(KEYS[k]);
    });
    sessionStorage.removeItem("amiqplace_trial_active");
  }

  window.AmiQProjects = {
    isConfigured: isConfigured,
    isLive: isLive,
    getUserId: getUserId,
    loadFromCloud: loadFromCloud,
    pushToCloud: pushToCloud,
    scheduleSync: scheduleSync,
    flushSync: flushSync,
    clearSessionCache: clearSessionCache,
    isCloudLoaded: function () {
      return cloudLoaded;
    },
    hasPendingSync: function () {
      return pendingSync;
    }
  };
})();
