(function () {
  "use strict";

  var STORAGE_USER = "amiqplace_user";
  var STORAGE_PROVIDER = "amiqplace_auth_provider";

  function getConfig() {
    return window.AmiQAuthConfig || {};
  }

  function isAnonKeyValid(key) {
    if (!key || typeof key !== "string") return false;
    if (/^sb_secret_/i.test(key)) return false;
    if (/service_role/i.test(key)) return false;
    return /^eyJ/i.test(key) || /^sb_publishable_/i.test(key);
  }

  function getConfigIssue() {
    var cfg = getConfig();
    if (!cfg.enabled) return "";
    if (!cfg.supabaseUrl) return "Uzupełnij supabaseUrl w auth-config.js.";
    if (!isAnonKeyValid(cfg.supabaseAnonKey)) {
      return "Zły klucz API: wklej Publishable key (sb_publishable_...) lub anon (eyJ...). Nie sb_secret_ ani service_role.";
    }
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      return "Nie załadowano biblioteki Supabase (sprawdź połączenie z CDN).";
    }
    return "";
  }

  function isConfigured() {
    var cfg = getConfig();
    return !!(cfg.enabled && cfg.supabaseUrl && isAnonKeyValid(cfg.supabaseAnonKey) && window.supabase && typeof window.supabase.createClient === "function");
  }

  function getClient() {
    if (!isConfigured()) return null;
    if (!getClient._instance) {
      var cfg = getConfig();
      getClient._instance = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storage: window.localStorage
        }
      });
    }
    return getClient._instance;
  }

  function mapUser(sessionUser) {
    if (!sessionUser) return null;
    var meta = sessionUser.user_metadata || {};
    return {
      id: sessionUser.id,
      email: sessionUser.email || "",
      name: meta.full_name || meta.name || "",
      verified: !!(sessionUser.email_confirmed_at || sessionUser.confirmed_at),
      createdAt: sessionUser.created_at ? Date.parse(sessionUser.created_at) : Date.now(),
      provider: "supabase"
    };
  }

  function persistUser(user, remember) {
    if (!user) return;
    var payload = JSON.stringify(user);
    sessionStorage.setItem(STORAGE_USER, payload);
    sessionStorage.setItem(STORAGE_PROVIDER, "supabase");
    try {
      if (remember !== false) {
        localStorage.setItem(STORAGE_USER, payload);
        localStorage.setItem(STORAGE_PROVIDER, "supabase");
      }
    } catch (e) {}
  }

  function clearStoredUser() {
    sessionStorage.removeItem(STORAGE_USER);
    sessionStorage.removeItem(STORAGE_PROVIDER);
    try {
      localStorage.removeItem(STORAGE_USER);
      localStorage.removeItem(STORAGE_PROVIDER);
    } catch (e2) {}
  }

  function syncSessionToStorage(session, remember) {
    var mapped = mapUser(session && session.user);
    if (mapped) {
      persistUser(mapped, remember);
    }
    return mapped;
  }

  function getRedirectBase() {
    if (window.location.protocol === "file:") {
      return "";
    }
    return window.location.origin;
  }

  function authCallbackUrl() {
    var base = getRedirectBase();
    return base ? base + "/auth-callback.html" : "auth-callback.html";
  }

  function resetPasswordUrl() {
    var base = getRedirectBase();
    return base ? base + "/reset-password.html" : "reset-password.html";
  }

  function translateError(message) {
    var msg = String(message || "");
    if (/invalid login credentials/i.test(msg)) {
      return "Nieprawidłowy e-mail lub hasło.";
    }
    if (/email not confirmed/i.test(msg)) {
      return "Potwierdź adres e-mail — sprawdź skrzynkę lub wpisz kod z wiadomości.";
    }
    if (/user already registered/i.test(msg)) {
      return "Konto z tym adresem e-mail już istnieje. Zaloguj się lub zresetuj hasło.";
    }
    if (/password should be at least/i.test(msg)) {
      return "Hasło jest za krótkie (minimum 6 znaków w Supabase).";
    }
    if (/rate limit/i.test(msg)) {
      return "Za dużo prób — odczekaj chwilę i spróbuj ponownie.";
    }
    if (/invalid api key|jwt|apikey/i.test(msg)) {
      return "Nieprawidłowy klucz API — w auth-config.js wklej Publishable key (sb_publishable_...).";
    }
    if (/redirect url|redirect_to|not allowed/i.test(msg)) {
      return "Adres przekierowania nie jest dozwolony — w Supabase dodaj https://amiqplace.com/auth-callback.html do Redirect URLs.";
    }
    return msg || "Wystąpił błąd logowania. Spróbuj ponownie.";
  }

  window.AmiQAuth = {
    isLive: isConfigured,

    getConfigIssue: getConfigIssue,

    getClient: getClient,

    mapUser: mapUser,

    persistUser: persistUser,

    clearStoredUser: clearStoredUser,

    translateError: translateError,

    getSession: function () {
      var client = getClient();
      if (!client) return Promise.resolve({ session: null, user: null });
      return client.auth.getSession().then(function (result) {
        var user = syncSessionToStorage(result.data.session, true);
        return { session: result.data.session, user: user, error: result.error };
      });
    },

    signIn: function (email, password, remember) {
      var client = getClient();
      if (!client) {
        return Promise.resolve({ ok: false, error: "Auth nie jest skonfigurowany." });
      }
      return client.auth
        .signInWithPassword({ email: email, password: password })
        .then(function (result) {
          if (result.error) {
            return { ok: false, error: translateError(result.error.message) };
          }
          var user = syncSessionToStorage(result.data.session, remember);
          return { ok: true, user: user, session: result.data.session };
        })
        .catch(function (err) {
          return { ok: false, error: translateError(err && err.message) };
        });
    },

    signUp: function (email, password, name) {
      var client = getClient();
      if (!client) {
        return Promise.resolve({ ok: false, error: "Auth nie jest skonfigurowany." });
      }
      return client.auth
        .signUp({
          email: email,
          password: password,
          options: {
            data: { full_name: name },
            emailRedirectTo: authCallbackUrl()
          }
        })
        .then(function (result) {
          if (result.error) {
            return { ok: false, error: translateError(result.error.message) };
          }
          var needsConfirm = !result.data.session;
          if (result.data.session) {
            syncSessionToStorage(result.data.session, true);
          }
          return {
            ok: true,
            needsConfirm: needsConfirm,
            user: mapUser(result.data.user),
            session: result.data.session
          };
        })
        .catch(function (err) {
          return { ok: false, error: translateError(err && err.message) };
        });
    },

    resendSignup: function (email) {
      var client = getClient();
      if (!client) return Promise.resolve({ ok: false, error: "Auth nie jest skonfigurowany." });
      return client.auth.resend({
        type: "signup",
        email: email,
        options: { emailRedirectTo: authCallbackUrl() }
      }).then(function (result) {
        if (result.error) {
          return { ok: false, error: translateError(result.error.message) };
        }
        return { ok: true };
      });
    },

    verifyEmailOtp: function (email, token) {
      var client = getClient();
      if (!client) return Promise.resolve({ ok: false, error: "Auth nie jest skonfigurowany." });

      var types = ["signup", "email"];
      var index = 0;

      function tryNext() {
        if (index >= types.length) {
          return Promise.resolve({
            ok: false,
            error:
              "Nieprawidłowy kod. Otwórz link w wiadomości e-mail lub kliknij „Wyślij ponownie”."
          });
        }
        var type = types[index++];
        return client.auth.verifyOtp({ email: email, token: token, type: type }).then(function (result) {
          if (result.error) {
            return tryNext();
          }
          var user = syncSessionToStorage(result.data.session, true);
          return { ok: true, user: user, session: result.data.session };
        });
      }

      return tryNext().catch(function (err) {
        return { ok: false, error: translateError(err && err.message) };
      });
    },

    requestPasswordReset: function (email) {
      var client = getClient();
      if (!client) return Promise.resolve({ ok: false, error: "Auth nie jest skonfigurowany." });
      return client.auth.resetPasswordForEmail(email, { redirectTo: resetPasswordUrl() }).then(function (result) {
        if (result.error) {
          return { ok: false, error: translateError(result.error.message) };
        }
        return { ok: true };
      });
    },

    updatePassword: function (password) {
      var client = getClient();
      if (!client) return Promise.resolve({ ok: false, error: "Auth nie jest skonfigurowany." });
      return client.auth.updateUser({ password: password }).then(function (result) {
        if (result.error) {
          return { ok: false, error: translateError(result.error.message) };
        }
        if (result.data.user) {
          syncSessionToStorage({ user: result.data.user }, true);
        }
        return { ok: true };
      });
    },

    signOut: function () {
      var client = getClient();
      clearStoredUser();
      if (!client) return Promise.resolve();
      return client.auth.signOut().catch(function () {});
    },

    handleAuthCallback: function () {
      var client = getClient();
      if (!client) {
        return Promise.resolve({ ok: false, error: "Auth nie jest skonfigurowany." });
      }

      function fromGetSession() {
        return client.auth.getSession().then(function (result) {
          if (result.error) {
            return { ok: false, error: translateError(result.error.message) };
          }
          var session = result.data && result.data.session;
          if (!session || !session.user) {
            return { ok: false };
          }
          syncSessionToStorage(session, true);
          try {
            sessionStorage.removeItem("amiq_pending_verify");
            localStorage.removeItem("amiq_pending_verify");
          } catch (e) {}
          return { ok: true, user: mapUser(session.user) };
        });
      }

      var code = null;
      try {
        code = new URLSearchParams(window.location.search).get("code");
      } catch (e2) {}

      if (code) {
        return client.auth
          .exchangeCodeForSession(code)
          .then(fromGetSession)
          .catch(function (err) {
            return { ok: false, error: translateError(err && err.message) };
          });
      }

      return fromGetSession().then(function (result) {
        if (result.ok) return result;
        return new Promise(function (resolve) {
          var done = false;
          var timer = window.setTimeout(function () {
            if (done) return;
            done = true;
            fromGetSession().then(resolve);
          }, 2000);
          var sub = client.auth.onAuthStateChange(function (event, session) {
            if (done) return;
            if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session) {
              done = true;
              window.clearTimeout(timer);
              sub.data.subscription.unsubscribe();
              syncSessionToStorage(session, true);
              try {
                sessionStorage.removeItem("amiq_pending_verify");
                localStorage.removeItem("amiq_pending_verify");
              } catch (e3) {}
              resolve({ ok: true, user: mapUser(session.user) });
            }
          });
        });
      });
    },

    hasRecoverySession: function () {
      var client = getClient();
      if (!client) return Promise.resolve(false);
      return client.auth.getSession().then(function (result) {
        return !!(result.data.session && result.data.session.user);
      });
    }
  };
})();
