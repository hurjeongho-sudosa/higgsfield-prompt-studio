/*!
 * Higgsfield Prompt Studio — 웹 브라우저용 window.studio 브리지
 * Copyright 2026 광교슬리피. All rights reserved.
 *
 * Electron 환경에서는 preload.js 가 먼저 window.studio 를 주입하므로 아무것도 하지 않는다.
 * 일반 웹 브라우저에서는 fetch / Clipboard API / localStorage / Blob 다운로드로 대체한다.
 */
(function () {
  "use strict";

  if (window.studio) return;

  var STORAGE_KEY = "hps:projects:v1";
  var DEFAULT_INFO = {
    name: "Higgsfield Prompt Studio",
    version: "1.0.0",
    copyright: "Copyright 2026 광교슬리피. All rights reserved."
  };

  function getInfo() {
    return window.__STUDIO_INFO__ || DEFAULT_INFO;
  }

  function readStore() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_e) {
      return {};
    }
  }

  function writeStore(map) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
      return true;
    } catch (_e) {
      return false;
    }
  }

  function fetchJson(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status + " (" + url + ")");
      return res.json();
    });
  }

  function fallbackCopy(str) {
    var ta = document.createElement("textarea");
    ta.value = str;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } finally {
      document.body.removeChild(ta);
    }
    return true;
  }

  window.studio = {
    loadData: function () {
      if (window.location.protocol === "file:" && window.__STUDIO_DATA__) {
        return Promise.resolve(window.__STUDIO_DATA__);
      }
      return Promise.all([
        fetchJson("data/template.json"),
        fetchJson("data/dictionary.json")
      ]).then(function (pair) {
        return { template: pair[0], dictionary: pair[1] };
      }).catch(function (err) {
        if (window.__STUDIO_DATA__) return window.__STUDIO_DATA__;
        throw err;
      });
    },

    appInfo: function () {
      return Promise.resolve(getInfo());
    },

    copy: function (text) {
      var str = String(text);
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
        return navigator.clipboard.writeText(str).then(function () {
          return true;
        }).catch(function () {
          return fallbackCopy(str);
        });
      }
      return Promise.resolve(fallbackCopy(str));
    },

    listProjects: function () {
      var store = readStore();
      var rows = Object.keys(store).map(function (file) {
        var j = store[file];
        if (!j || typeof j !== "object") return null;
        return {
          file: file,
          id: j.id,
          name: j.name,
          savedOn: j.savedOn,
          versions: (j.versions || []).length
        };
      }).filter(Boolean).sort(function (a, b) {
        return String(b.savedOn).localeCompare(String(a.savedOn));
      });
      return Promise.resolve(rows);
    },

    saveProject: function (project) {
      var safe = String((project && project.id) || "project").replace(/[^\w.-]/g, "_");
      var file = safe + ".json";
      var store = readStore();
      store[file] = Object.assign({ copyright: getInfo().copyright }, project);
      writeStore(store);
      return Promise.resolve({ file: file });
    },

    openProject: function (file) {
      var store = readStore();
      var key = String(file || "");
      if (!store[key]) {
        return Promise.reject(new Error("저장된 프로젝트를 찾을 수 없습니다: " + key));
      }
      return Promise.resolve(store[key]);
    },

    exportText: function (payload) {
      var suggestedName = (payload && payload.suggestedName) || "prompts.txt";
      var text = (payload && payload.text) || "";
      var header = "# " + getInfo().copyright + "\n\n";
      var blob = new Blob([header + text], { type: "text/plain;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = suggestedName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return Promise.resolve({ canceled: false, filePath: suggestedName });
    },

    showItem: function () {
      return Promise.resolve();
    }
  };
})();
