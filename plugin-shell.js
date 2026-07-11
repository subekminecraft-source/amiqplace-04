/**
 * AmiQPlace — loader osobnych podstron wtyczek (plugin.html).
 */
(function () {
  "use strict";

  var REGISTRY = {
    "amiq-ai-import": {
      title: "AI Import Product",
      icon: "fa-bolt",
      badge: "Import · SEO · Gemini",
      css: [],
      scripts: [],
      mount: mountAiImport
    },
    "amiq-dropship-ai": {
      title: "Dropshipping AI",
      icon: "fa-robot",
      badge: "Marża · Quick Store",
      mount: mountDropship
    }
  };

  function $(sel) {
    return document.querySelector(sel);
  }

  function getParams() {
    try {
      return new URLSearchParams(window.location.search);
    } catch (e) {
      return new URLSearchParams();
    }
  }

  function goPanel() {
    if (window.AmiqPluginBridge) {
      AmiqPluginBridge.goToPanel("plugins");
    } else {
      window.location.href = "panel.html?view=plugins";
    }
  }

  function showError(title, msg) {
    var mount = $("#plugin-mount");
    if (!mount) return;
    mount.innerHTML =
      '<div class="plugin-error">' +
      '<i class="fas fa-triangle-exclamation"></i>' +
      "<strong>" +
      escapeHtml(title) +
      "</strong>" +
      "<p>" +
      escapeHtml(msg) +
      '</p><a href="panel.html?view=plugins" class="plugin-error-back"><i class="fas fa-arrow-left"></i> Panel</a></div>';
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function resolveProject() {
    var params = getParams();
    var bridge = window.AmiqPluginBridge;
    var projectId = params.get("project");
    if (projectId && bridge) {
      var p = bridge.getProjectById(projectId);
      if (p) {
        sessionStorage.setItem("amiqplace_active_project", projectId);
        try {
          localStorage.setItem("amiqplace_active_project", projectId);
        } catch (e) {}
        return p;
      }
    }
    return bridge ? bridge.getActiveProject() : null;
  }

  function mountAiImport(mount, project, bridge) {
    if (!window.AmiqAiImportProduct || !window.AmiqAiImportProduct.mount) {
      showError("Brak modułu AI Import", "Plik ai-import-product.js nie wczytał się poprawnie.");
      return;
    }
    window.AmiqAiImportProduct.mount(mount, {
      projectId: project.id,
      projectName: project.name || project.storeName || "Sklep",
      standalone: true,
      apiBase:
        (window.AmiqAiImportConfig && window.AmiqAiImportConfig.apiBase) ||
        window.AmiqAiImportProduct.DEFAULT_API,
      onBack: goPanel,
      onToast: bridge.showToast,
      onImportProduct: function (data, options) {
        bridge.addProductFromAiImport(project.id, data);
        if (data.publishStatus === "draft") {
          bridge.showToast("Produkt zapisany jako szkic — nie widać go na stronie.");
        } else {
          bridge.showToast("Produkt opublikowany — sprawdź podgląd w edytorze!");
        }
      }
    });
  }

  function mountDropship(mount, project, bridge) {
    if (!window.AmiqDropshipAi || !window.AmiqDropshipAi.mount) {
      showError("Brak modułu Dropshipping AI", "Odśwież stronę lub sprawdź pliki w plugins/dropship-ai/frontend/");
      return;
    }
    window.AmiqDropshipAi.mount(mount, {
      projectId: project.id,
      projectName: project.name || "Sklep",
      standalone: true,
      apiBase:
        (window.AmiqDropshipAiConfig && window.AmiqDropshipAiConfig.apiBase) ||
        window.AmiqDropshipAi.DEFAULT_API,
      onBack: goPanel,
      onToast: bridge.showToast,
      onAddProduct: function (calc) {
        bridge.addProductFromDropship(project.id, calc);
        bridge.showToast("Produkt dodany do sklepu.");
      },
      onCreateStore: function () {
        bridge.showToast("Kreator sklepu — wróć do panelu głównego.");
        bridge.goToPanel("plugins");
      }
    });
  }

  function bootPlugin() {
    var params = getParams();
    var pluginId = params.get("plugin") || "";
    var entry = REGISTRY[pluginId];
    var bridge = window.AmiqPluginBridge;

    if (!entry) {
      showError("Nieznana wtyczka", 'Brak parametru ?plugin= w adresie. Wróć do panelu i otwórz wtyczkę ponownie.');
      return;
    }

    var project = resolveProject();
    if (!project) {
      showError("Brak aktywnego sklepu", "Utwórz lub wybierz sklep w panelu, potem otwórz wtyczkę.");
      return;
    }

    document.title = entry.title + " — AmiQPlace";

    var mount = $("#plugin-mount");
    if (!mount) return;
    mount.innerHTML = "";

    try {
      entry.mount(mount, project, bridge);
    } catch (err) {
      showError("Błąd uruchomienia", err.message || "Nie udało się załadować wtyczki.");
    }
  }

  function init() {
    function start() {
      if (window.AmiQProjects && window.AmiQProjects.isLive && window.AmiQProjects.isLive()) {
        window.AmiQProjects.loadFromCloud().finally(bootPlugin);
        return;
      }
      bootPlugin();
    }

    if (window.AmiQAuth && window.AmiQAuth.isLive && window.AmiQAuth.isLive()) {
      window.AmiQAuth.getSession().finally(start);
      return;
    }
    start();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
