/**
 * AmiQPlace — most wtyczek ↔ panel (localStorage / sessionStorage).
 * Używane przez plugin.html (osobne podstrony wtyczek).
 */
(function (global) {
  "use strict";

  var STORAGE_PROJECTS = "amiqplace_projects";
  var STORAGE_ACTIVE = "amiqplace_active_project";

  function getUserId() {
    if (global.AmiQProjects && global.AmiQProjects.getUserId) {
      return global.AmiQProjects.getUserId();
    }
    try {
      var raw = sessionStorage.getItem("amiqplace_user") || localStorage.getItem("amiqplace_user");
      if (!raw) return null;
      var user = JSON.parse(raw);
      return user && user.id ? String(user.id) : null;
    } catch (e) {
      return null;
    }
  }

  function scopedKey(baseKey) {
    var uid = getUserId();
    return uid ? baseKey + "__" + uid : baseKey;
  }

  function readProjects() {
    try {
      var raw = sessionStorage.getItem(STORAGE_PROJECTS);
      if (!raw) {
        raw = localStorage.getItem(scopedKey(STORAGE_PROJECTS));
        if (!raw) raw = localStorage.getItem(STORAGE_PROJECTS);
        if (raw) sessionStorage.setItem(STORAGE_PROJECTS, raw);
      }
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveProjects(list) {
    var payload = JSON.stringify(list);
    sessionStorage.setItem(STORAGE_PROJECTS, payload);
    try {
      localStorage.setItem(scopedKey(STORAGE_PROJECTS), payload);
    } catch (e) {}
    if (global.AmiQProjects && global.AmiQProjects.scheduleSync) {
      global.AmiQProjects.scheduleSync();
    }
  }

  function getActiveProjectId() {
    var id = sessionStorage.getItem(STORAGE_ACTIVE);
    if (id) return id;
    id = localStorage.getItem(scopedKey(STORAGE_ACTIVE)) || localStorage.getItem(STORAGE_ACTIVE);
    if (id) {
      sessionStorage.setItem(STORAGE_ACTIVE, id);
      return id;
    }
    return "";
  }

  function getProjectById(id) {
    return readProjects().find(function (p) {
      return p.id === id;
    }) || null;
  }

  function getActiveProject() {
    var id = getActiveProjectId();
    return id ? getProjectById(id) : readProjects()[0] || null;
  }

  function updateProject(projectId, patch) {
    var list = readProjects();
    var idx = list.findIndex(function (p) {
      return p.id === projectId;
    });
    if (idx === -1) return null;
    list[idx] = Object.assign({}, list[idx], patch);
    saveProjects(list);
    return list[idx];
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function pushActivity(projectId, text) {
    var p = getProjectById(projectId);
    if (!p) return;
    var activity = Array.isArray(p.activity) ? p.activity.slice() : [];
    activity.unshift({ text: text, ts: Date.now() });
    updateProject(projectId, { activity: activity.slice(0, 80) });
  }

  function addProductFromAiImport(projectId, data) {
    var project = getProjectById(projectId);
    if (!project || !data) return null;
    var images = data.images || [];
    var tags = (data.tags || []).slice();
    if (!tags.length) tags = ["import", "nowość"];
    var publishActive = data.publishStatus !== "draft";
    var products = (project.products || []).slice();
    var productId = uid("prod");
    products.unshift({
      id: productId,
      name: data.seoTitle || data.title || "Import AI",
      price: data.suggestedPricePln || data.price || 0,
      comparePrice: data.comparePrice || 0,
      stock: data.stock != null ? data.stock : 99,
      status: publishActive ? "active" : "draft",
      desc: data.shortDescription || data.metaDescription || "",
      longDesc: data.longDescription || "",
      image: images[0] || "",
      gallery: images.slice(0, 8),
      tag: tags[0] || "Nowość",
      categoryId: data.category || "",
      sku: data.itemId ? "AE-" + data.itemId : "AI-" + Date.now().toString(36),
      shippingTime: "15–25 dni robocze",
      specs: (data.specs || []).map(function (s) {
        return { label: s.label, value: s.value };
      }),
      importSource: "aliexpress",
      importUrl: data.sourceUrl || "",
      supabaseId: data.supabaseId || null,
      seoMeta: data.metaDescription || "",
      updatedAt: Date.now()
    });
    var checklist = Object.assign({}, project.checklist || {});
    if (publishActive) checklist.product = true;
    updateProject(projectId, { products: products, checklist: checklist });
    pushActivity(
      projectId,
      (publishActive ? "Opublikowano" : "Zapisano szkic") + " produkt AI: " + (data.seoTitle || data.title)
    );
    return productId;
  }

  function addProductFromDropship(projectId, calc) {
    var project = getProjectById(projectId);
    if (!project || !calc) return null;
    var products = (project.products || []).slice();
    products.unshift({
      id: uid("prod"),
      name: calc.productName || "Produkt dropshipping",
      price: calc.suggestedPrice || calc.suggested_price || 0,
      stock: 99,
      status: "active",
      desc: "Dodano z Dropshipping AI",
      sku: "",
      updatedAt: Date.now()
    });
    updateProject(projectId, { products: products });
    pushActivity(projectId, "Dodano produkt z Dropshipping AI");
    return products[0].id;
  }

  function showToast(msg) {
    var el = document.getElementById("plugin-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "plugin-toast";
      el.className = "plugin-toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      el.classList.remove("is-visible");
    }, 3200);
  }

  global.AmiqPluginBridge = {
    readProjects: readProjects,
    getActiveProject: getActiveProject,
    getProjectById: getProjectById,
    getActiveProjectId: getActiveProjectId,
    updateProject: updateProject,
    addProductFromAiImport: addProductFromAiImport,
    addProductFromDropship: addProductFromDropship,
    showToast: showToast,
    readProjects: readProjects,
    goToPanel: function (view) {
      var url = "panel.html?view=" + (view || "plugins");
      var pid = getActiveProjectId();
      if (pid) url += "&project=" + encodeURIComponent(pid);
      window.location.href = url;
    }
  };
})(window);
