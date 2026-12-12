/*!
 * Higgsfield Prompt Studio — 화면 로직
 * Copyright 2026 광교슬리피. All rights reserved.
 *
 * 조립은 전부 PromptEngine(순수 함수)에 맡기고, 여기서는 상태와 DOM만 다룬다.
 */
(function () {
  "use strict";

  var E = window.PromptEngine;
  var T = null, D = null, INFO = null;

  var OPTIONAL = [
    { key: "atmosphere", id: "atmo",  label: "날씨 · 분위기", token: "{ATMOSPHERE}", sub: "배경 바로 뒤에 삽입",
      source: "atmospheres", ph: "직접 입력 — during a violent hailstorm" },
    { key: "expression", id: "expr",  label: "표정 · 감정",   token: "{EXPRESSION}", sub: "deadpan expressions 를 대체",
      source: "expressions", ph: "직접 입력 — a quietly devastated expression" },
    { key: "lighting",   id: "light", label: "시간대 · 조명", token: "{LIGHTING}",   sub: "구도 문구 앞에 삽입",
      source: "lighting",   ph: "직접 입력 — lit by a single flickering bulb" },
    { key: "extra",      id: "extra", label: "추가 문구",     token: "{EXTRA}",      sub: "맨 뒤에 그대로 덧붙임",
      source: null,         ph: "shot from a low dramatic angle" }
  ];

  var state = {
    placeIdx: 0, customPlace: "",
    companionIdx: 0, customCompanion: "", pinnedCompanion: null,
    palette: null,
    lock: { place: false, companion: false, palette: false, atmosphere: false, expression: false, lighting: false },
    opt: {
      atmosphere: { on: false, i: 0, custom: "" },
      expression: { on: false, i: 1, custom: "" },
      lighting:   { on: false, i: 0, custom: "" },
      extra:      { on: false, i: 0, custom: "" }
    },
    ratio: false, varyMood: false, batch: []
  };

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; });
  }
  function pick(n, not) {
    if (n <= 1) return 0;
    var i; do { i = Math.floor(Math.random() * n); } while (i === not);
    return i;
  }
  function listOf(key) {
    var o = OPTIONAL.filter(function (x) { return x.key === key; })[0];
    return o && o.source ? D[o.source] : [];
  }

  /* ---- 현재 선택값 ---- */
  function place() {
    var c = state.customPlace.trim();
    return c ? E.customPlaceBundle(c, T) : E.placeBundle(D.places[state.placeIdx], T);
  }
  function companion() {
    if (state.lock.companion && state.pinnedCompanion) return state.pinnedCompanion;
    var c = state.customCompanion.trim();
    if (c) return { ko: c, en: c };
    return D.places[state.placeIdx].companions[state.companionIdx];
  }
  function palette() {
    return state.palette || D.places[state.placeIdx].palette;
  }
  function optVal(key) {
    var s = state.opt[key];
    if (!s.on) return null;
    var c = s.custom.trim();
    if (c) return { ko: c, en: c };
    var list = listOf(key);
    return list.length ? list[s.i] : null;
  }
  function mods() {
    var m = {};
    ["atmosphere", "expression", "lighting"].forEach(function (k) {
      var v = optVal(k); m[k] = v ? v.en : "";
    });
    m.extra = state.opt.extra.on ? state.opt.extra.custom.trim() : "";
    return m;
  }
  function selection() {
    return { place: place(), companion: companion().en, palette: palette(), mods: mods(), ratio: state.ratio };
  }

  /* ---- 잠금 ---- */
  var LOCK_LABEL = { place: "배경", companion: "동반 대상", palette: "팔레트",
                     atmosphere: "분위기", expression: "표정", lighting: "조명" };
  var SLOT_ID = { place: "place", companion: "companion", palette: "palette",
                  atmosphere: "atmo", expression: "expr", lighting: "light" };

  function usable(k) {
    return state.opt[k] ? state.opt[k].on : true;
  }
  function syncLock(k) {
    var id = SLOT_ID[k];
    var b = $("lock-" + id);
    if (!b) return;
    var on = state.lock[k] && usable(k);
    b.classList.toggle("on", on);
    b.textContent = on ? "잠김" : "잠금";
    b.disabled = !usable(k);
    b.title = on
      ? "무작위 추천이 이 슬롯을 건드리지 않습니다. 직접 고르는 건 그대로 됩니다."
      : "잠그면 전부 다시와 변주 묶음이 이 슬롯을 건너뜁니다.";
    $("slot-" + id).classList.toggle("locked", on);
    var r = $("roll-" + id);
    if (r) {
      r.disabled = on || !usable(k);
      r.title = on ? "잠겨 있어 다시 굴릴 수 없습니다" : "";
    }
  }
  function toggleLock(k) {
    state.lock[k] = !state.lock[k];
    if (k === "companion") state.pinnedCompanion = state.lock.companion ? companion() : null;
    if (k === "palette" && state.lock.palette) state.palette = palette().slice();
    render();
  }
  function renderLockLine() {
    var on = Object.keys(LOCK_LABEL).filter(function (k) { return state.lock[k] && usable(k); });
    $("lockline").innerHTML = on.length
      ? "고정: <b>" + on.map(function (k) { return esc(LOCK_LABEL[k]); }).join(" · ") + "</b>"
      : "고정된 슬롯 없음";
  }

  /* ---- 굴리기 ---- */
  function rollPlace() {
    if (state.lock.place) return;
    state.customPlace = ""; $("custom-place").value = "";
    state.placeIdx = pick(D.places.length, state.placeIdx);
    if (!state.lock.companion) state.companionIdx = 0;
    if (!state.lock.palette) state.palette = null;
    state.customCompanion = ""; $("custom-companion").value = "";
    render();
  }
  function rollCompanion() {
    if (state.lock.companion) return;
    state.customCompanion = ""; $("custom-companion").value = "";
    state.companionIdx = pick(D.places[state.placeIdx].companions.length, state.companionIdx);
    render();
  }
  function rollPalette() {
    if (state.lock.palette) return;
    state.palette = D.places[pick(D.places.length, state.placeIdx)].palette.slice();
    render();
  }
  function rollOpt(key) {
    var s = state.opt[key], list = listOf(key);
    if (!s.on || state.lock[key] || !list.length) return;
    s.custom = ""; $("cus-" + SLOT_ID[key]).value = "";
    s.i = pick(list.length, s.i);
    render();
  }
  /* 잠금이 존재하는 이유 — 잠기지 않은 슬롯만 한 번에 굴린다 */
  function rollAll() {
    if (!state.lock.place) {
      state.customPlace = ""; $("custom-place").value = "";
      state.placeIdx = pick(D.places.length, state.placeIdx);
      if (!state.lock.palette) state.palette = null;
    }
    if (!state.lock.companion) {
      state.customCompanion = ""; $("custom-companion").value = "";
      state.companionIdx = Math.floor(Math.random() * D.places[state.placeIdx].companions.length);
    }
    if (!state.lock.palette && state.lock.place) {
      state.palette = D.places[pick(D.places.length, state.placeIdx)].palette.slice();
    }
    ["atmosphere", "expression", "lighting"].forEach(function (k) {
      var s = state.opt[k], list = listOf(k);
      if (s.on && !state.lock[k] && list.length) {
        s.custom = ""; $("cus-" + SLOT_ID[k]).value = "";
        s.i = pick(list.length, s.i);
      }
    });
    render();
  }

  /* ---- 강조 ----
     정규식을 쓰지 않는다. 슬롯 값에는 괄호나 마침표가 섞일 수 있어
     이스케이프를 한 번 빠뜨리면 조용히 어긋난다. 인덱스로 직접 찾는다. */
  function highlight(text, base, opt) {
    var marks = [];
    function find(list, cls) {
      list.filter(Boolean).forEach(function (p) {
        var at = text.indexOf(p);
        if (at < 0) return;
        var end = at + p.length;
        for (var i = 0; i < marks.length; i++) {          // 이미 잡힌 구간과 겹치면 건너뛴다
          if (at < marks[i].end && end > marks[i].start) return;
        }
        marks.push({ start: at, end: end, cls: cls });
      });
    }
    find(opt, "opt");
    find(base, "");
    marks.sort(function (a, b) { return a.start - b.start; });

    var out = "", cur = 0;
    marks.forEach(function (m) {
      out += esc(text.slice(cur, m.start));
      out += '<mark class="' + m.cls + '">' + esc(text.slice(m.start, m.end)) + "</mark>";
      cur = m.end;
    });
    return out + esc(text.slice(cur));
  }

  /* ---- 그리기 ---- */
  function render() {
    var P = D.places[state.placeIdx];
    var ph = place(), comp = companion(), pal = palette(), m = mods();

    $("v-place").textContent = ph.ko;
    $("v-companion").textContent = comp.ko;
    $("sel-place").value = String(state.placeIdx);
    $("sel-companion").innerHTML = P.companions.map(function (a, i) {
      return '<option value="' + i + '">' + esc(a.ko) + " — " + esc(a.en) + "</option>";
    }).join("");
    $("sel-companion").value = String(state.companionIdx);

    ["c1", "c2", "c3"].forEach(function (id, i) {
      if (document.activeElement && document.activeElement.id === id) return;
      $(id).value = pal[i];
    });

    ["place", "companion", "palette", "atmosphere", "expression", "lighting"].forEach(syncLock);
    OPTIONAL.forEach(function (o) {
      var s = state.opt[o.key];
      $("slot-" + o.id).classList.toggle("off", !s.on);
      $("use-" + o.id).checked = s.on;
      $("cus-" + o.id).disabled = !s.on;
      var sel = $("sel-" + o.id);
      if (sel) {
        sel.disabled = !s.on;
        if (document.activeElement !== sel) sel.value = String(s.i);
        var v = optVal(o.key);
        $("v-" + o.id).textContent = s.on ? (v ? v.ko : "—") : "사용 안 함";
      }
    });

    var sel = selection();
    var en = E.render(T, sel);
    var ko = E.renderKorean(T, D, sel);

    $("preview").innerHTML = highlight(en,
      [comp.en, ph.phrase, ph.crowd, ph.energy, pal[0], pal[1], pal[2]],
      [m.atmosphere, m.expression, m.lighting, m.extra]);

    var koOptVals = ["atmosphere", "expression", "lighting"].map(function (k) {
      var v = optVal(k); return v ? v.ko : "";
    }).concat([m.extra]);
    $("preview-ko").innerHTML = highlight(ko,
      [comp.ko, ph.ko].concat(pal.map(function (c) { return (D.colorsKo && D.colorsKo[c]) || c; })),
      koOptVals);

    $("meta").textContent = en.length + "자 · " + E.wordCount(en) + "단어";
    $("toggle-ratio").classList.toggle("on", state.ratio);
    renderLockLine();
    renderHints();
  }

  function renderHints() {
    var list = E.findConflicts(D, selection(), {
      extraOnButEmpty: state.opt.extra.on && !state.opt.extra.custom.trim()
    });
    $("hints").innerHTML = list.map(function (h) {
      return '<div class="hint ' + (h.level === "warn" ? "warn" : "") + '">' +
        "<b>" + esc(h.msg) + "</b><p>" + esc(h.detail) + "</p>" +
        (h.fix === "muted" ? '<button data-fix="muted">차분한 팔레트로</button>' : "") +
        "</div>";
    }).join("");
    Array.prototype.forEach.call($("hints").querySelectorAll("button"), function (b) {
      b.addEventListener("click", function () {
        if (b.dataset.fix === "muted") { state.palette = D.mutedPalette.slice(); render(); }
      });
    });
  }

  /* ---- 변주 묶음 ---- */
  function buildBatch(n) {
    var out = [];
    var baseMods = mods();
    var placePinned = state.lock.place || state.customPlace.trim();

    function modsFor() {
      if (!state.varyMood) return { mods: baseMods, moodKo: moodLabel() };
      var m2 = { atmosphere: baseMods.atmosphere, expression: baseMods.expression,
                 lighting: baseMods.lighting, extra: baseMods.extra };
      var labels = [];
      ["atmosphere", "expression", "lighting"].forEach(function (k) {
        if (!state.opt[k].on) return;
        if (state.lock[k]) { var cur = optVal(k); if (cur) labels.push(cur.ko); return; }
        var list = listOf(k);
        var r = list[Math.floor(Math.random() * list.length)];
        m2[k] = r.en; labels.push(r.ko);
      });
      return { mods: m2, moodKo: labels.join(" · ") };
    }
    function moodLabel() {
      return ["atmosphere", "expression", "lighting"].map(function (k) {
        var v = optVal(k); return v ? v.ko : "";
      }).filter(Boolean).join(" · ");
    }
    function push(bundle, hex, pal, comp) {
      var mf = modsFor();
      var sel = { place: bundle, companion: comp.en, palette: pal, mods: mf.mods, ratio: state.ratio };
      out.push({
        placeKo: bundle.ko, compKo: comp.ko, hex: hex, moodKo: mf.moodKo,
        en: E.render(T, sel), ko: E.renderKorean(T, D, sel)
      });
    }

    if (placePinned) {
      var P = D.places[state.placeIdx], ph = place();
      var pool = P.companions.slice();
      D.places.forEach(function (q) { if (q !== P) pool.push(q.companions[q.companions.length - 1]); });
      for (var i = 0; i < n && i < pool.length; i++) {
        push(ph, P.hex, (state.lock.palette && state.palette) ? state.palette : P.palette, pool[i]);
      }
    } else {
      var idx = D.places.map(function (_, i) { return i; })
        .sort(function () { return Math.random() - 0.5; }).slice(0, n);
      idx.forEach(function (i) {
        var Q = D.places[i];
        var c = state.lock.companion ? companion() : Q.companions[Math.floor(Math.random() * Q.companions.length)];
        push(E.placeBundle(Q, T), Q.hex, (state.lock.palette && state.palette) ? state.palette : Q.palette, c);
      });
    }

    state.batch = out;
    $("grid").innerHTML = out.map(function (b, i) {
      return '<article class="card"><div class="card-top">' +
        '<p class="card-place">' + esc(b.placeKo) + "</p>" +
        '<p class="card-animal">' + esc(b.compKo) + "</p>" +
        (b.moodKo ? '<p class="card-mood">' + esc(b.moodKo) + "</p>" : "") +
        '<div class="swatches">' + b.hex.map(function (h) {
          return '<span class="sw" data-color="' + esc(h) + '"></span>'; }).join("") +
        "</div></div>" +
        '<div class="card-body">' + esc(b.en) + "</div>" +
        '<div class="card-ko">' + esc(b.ko) + "</div>" +
        '<div class="card-foot"><button data-i="' + i + '" class="copy-card">복사</button></div></article>';
    }).join("");
    /* CSP 가 style 속성을 막는다. 색은 CSSOM 으로 칠한다. */
    Array.prototype.forEach.call($("grid").querySelectorAll(".sw"), function (el) {
      el.style.background = el.dataset.color;
    });
    Array.prototype.forEach.call(document.querySelectorAll(".copy-card"), function (btn) {
      btn.addEventListener("click", function () { copy(state.batch[+btn.dataset.i].en); });
    });
  }

  function batchText() {
    return state.batch.map(function (b) {
      return "# " + b.placeKo + " · " + b.compKo + (b.moodKo ? " · " + b.moodKo : "") +
             "\n" + b.en + "\n[한글] " + b.ko;
    }).join("\n\n---\n\n");
  }

  /* ---- 복사 · 내보내기 ---- */
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg || "복사됨";
    t.classList.add("show");
    setTimeout(function () { t.classList.remove("show"); }, 1400);
  }
  function copy(text) { window.studio.copy(text).then(function () { toast(); }); }

  /* ---- 선택 슬롯 DOM 생성 ---- */
  function buildOptionalSlots() {
    $("optional-slots").innerHTML = OPTIONAL.map(function (o) {
      var hasList = !!o.source;
      return '<div class="slot off" id="slot-' + o.id + '">' +
        '<div class="slot-top">' +
          '<span class="slot-name">' + esc(o.label) + '<span class="pin">고정</span></span>' +
          '<label class="use"><input type="checkbox" id="use-' + o.id + '"> 사용</label>' +
        "</div>" +
        (hasList ? '<p class="slot-val" id="v-' + o.id + '">사용 안 함</p>' : "") +
        '<p class="slot-sub">' + esc(o.sub) + " · " + esc(o.token) + "</p>" +
        (hasList
          ? '<div class="slot-ctrl">' +
              '<select id="sel-' + o.id + '" aria-label="' + esc(o.label) + '" disabled></select>' +
              '<button id="lock-' + o.id + '" disabled>잠금</button>' +
              '<button id="roll-' + o.id + '" disabled>다시</button>' +
            "</div>"
          : "") +
        '<div class="slot-ctrl mt">' +
          '<input type="text" id="cus-' + o.id + '" aria-label="' + esc(o.label) + ' 직접 입력" placeholder="' + esc(o.ph) + '" disabled>' +
        "</div></div>";
    }).join("");

    OPTIONAL.forEach(function (o) {
      var list = o.source ? D[o.source] : null;
      if (list) {
        $("sel-" + o.id).innerHTML = list.map(function (x, i) {
          return '<option value="' + i + '">' + esc(x.ko) + "</option>";
        }).join("");
        $("sel-" + o.id).addEventListener("change", function (e) {
          state.opt[o.key].i = +e.target.value;
          state.opt[o.key].custom = ""; $("cus-" + o.id).value = "";
          render();
        });
        $("roll-" + o.id).addEventListener("click", function () { rollOpt(o.key); });
        $("lock-" + o.id).addEventListener("click", function () { toggleLock(o.key); });
      }
      $("use-" + o.id).addEventListener("change", function (e) {
        state.opt[o.key].on = e.target.checked;
        if (!state.opt[o.key].on) state.lock[o.key] = false;
        render();
      });
      $("cus-" + o.id).addEventListener("input", function (e) {
        state.opt[o.key].custom = e.target.value; render();
      });
    });
  }

  function buildSettings() {
    var s = T.settings;
    $("settings").innerHTML = [
      ["화면 비율", s.aspectRatio + " · UI 드롭다운"],
      ["참조 이미지", s.referenceImageRequired ? "인물 사진 첨부 필수" : "선택"],
      ["모델", s.model],
      ["해상도 · 장수", s.resolution + " · " + s.batch]
    ].map(function (r) {
      return '<div class="setrow"><dt>' + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>";
    }).join("");
  }

  /* ---- 프로젝트 저장 · 열기 ---- */
  function snapshot() {
    var sel = selection();
    return {
      id: "proj-" + state.placeIdx + "-" + companion().en.replace(/\W+/g, "").slice(0, 12).toLowerCase(),
      name: place().ko + " · " + companion().ko,
      templateId: T.id,
      savedOn: new Date().toISOString().slice(0, 10),
      selection: {
        placeIdx: state.placeIdx, customPlace: state.customPlace,
        companionIdx: state.companionIdx, customCompanion: state.customCompanion,
        palette: palette(), opt: state.opt, lock: state.lock, ratio: state.ratio
      },
      output: E.render(T, sel),
      outputKo: E.renderKorean(T, D, sel)
    };
  }
  function restore(p) {
    var s = p.selection || {};
    state.placeIdx = s.placeIdx || 0;
    state.customPlace = s.customPlace || "";
    state.companionIdx = s.companionIdx || 0;
    state.customCompanion = s.customCompanion || "";
    state.palette = s.palette || null;
    if (s.opt) state.opt = s.opt;
    if (s.lock) state.lock = s.lock;
    state.ratio = !!s.ratio;
    state.pinnedCompanion = null;
    $("custom-place").value = state.customPlace;
    $("custom-companion").value = state.customCompanion;
    OPTIONAL.forEach(function (o) { $("cus-" + o.id).value = state.opt[o.key].custom || ""; });
    render();
    buildBatch(12);
  }
  function refreshProjectList() {
    window.studio.listProjects().then(function (rows) {
      $("proj-list").innerHTML = '<option value="">저장된 프로젝트…</option>' +
        rows.map(function (r) {
          return '<option value="' + esc(r.file) + '">' + esc(r.name) + " — " + esc(r.savedOn) + "</option>";
        }).join("");
    });
  }

  /* ---- 이벤트 ---- */
  function wire() {
    $("sel-place").innerHTML = D.places.map(function (p, i) {
      return '<option value="' + i + '">' + esc(p.ko) + "</option>";
    }).join("");

    $("sel-place").addEventListener("change", function (e) {
      state.placeIdx = +e.target.value;
      state.companionIdx = 0;
      state.customPlace = ""; $("custom-place").value = "";
      state.customCompanion = ""; $("custom-companion").value = "";
      if (!state.lock.palette) state.palette = null;
      render();
    });
    $("custom-place").addEventListener("input", function (e) {
      state.customPlace = e.target.value; render();
    });

    $("sel-companion").addEventListener("change", function (e) {
      state.companionIdx = +e.target.value;
      state.customCompanion = ""; $("custom-companion").value = "";
      if (state.lock.companion) state.pinnedCompanion = D.places[state.placeIdx].companions[state.companionIdx];
      render();
    });
    $("custom-companion").addEventListener("input", function (e) {
      state.customCompanion = e.target.value;
      if (state.lock.companion) {
        var t = state.customCompanion.trim();
        state.pinnedCompanion = t ? { ko: t, en: t } : null;
      }
      render();
    });

    ["c1", "c2", "c3"].forEach(function (id) {
      $(id).addEventListener("input", function () {
        state.palette = [$("c1").value, $("c2").value, $("c3").value];
        render();
      });
    });

    $("roll-all").addEventListener("click", rollAll);
    $("roll-place").addEventListener("click", rollPlace);
    $("roll-companion").addEventListener("click", rollCompanion);
    $("roll-palette").addEventListener("click", rollPalette);
    ["place", "companion", "palette"].forEach(function (k) {
      $("lock-" + SLOT_ID[k]).addEventListener("click", function () { toggleLock(k); });
    });
    $("pal-orig").addEventListener("click", function () {
      state.palette = ["red", "green", "blue"]; render();
    });

    $("toggle-ratio").addEventListener("click", function () {
      state.ratio = !state.ratio;
      render();
      if (state.batch.length) buildBatch(state.batch.length);
    });
    $("copy-main").addEventListener("click", function () { copy(E.render(T, selection())); });
    $("copy-ko").addEventListener("click", function () { copy(E.renderKorean(T, D, selection())); });

    $("vary-mood").addEventListener("change", function (e) {
      state.varyMood = e.target.checked;
      if (state.batch.length) buildBatch(state.batch.length);
    });
    $("gen-6").addEventListener("click", function () { buildBatch(6); });
    $("gen-12").addEventListener("click", function () { buildBatch(12); });
    $("copy-all").addEventListener("click", function () {
      if (!state.batch.length) buildBatch(12);
      copy(batchText());
    });
    $("export-txt").addEventListener("click", function () {
      if (!state.batch.length) buildBatch(12);
      window.studio.exportText({ suggestedName: "prompts.txt", text: batchText() })
        .then(function (r) { if (!r.canceled) toast("저장됨"); });
    });

    $("btn-save").addEventListener("click", function () {
      window.studio.saveProject(snapshot()).then(function () {
        toast("프로젝트 저장됨");
        refreshProjectList();
      });
    });
    $("proj-list").addEventListener("change", function (e) {
      if (!e.target.value) return;
      window.studio.openProject(e.target.value).then(restore);
    });

    document.addEventListener("keydown", function (e) {
      var typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
      if (typing) return;
      if (e.key === " ") { e.preventDefault(); rollAll(); }
      else if (e.key.toLowerCase() === "c" && (e.ctrlKey || e.metaKey)) { copy(E.render(T, selection())); }
      else if (e.key.toLowerCase() === "l") { toggleLock("place"); }
    });
  }

  /* ---- 시작 ---- */
  Promise.all([window.studio.loadData(), window.studio.appInfo()]).then(function (r) {
    T = r[0].template;
    D = r[0].dictionary;
    INFO = r[1];
    $("footer").textContent = INFO.copyright + "   ·   " + INFO.name + " v" + INFO.version;
    buildOptionalSlots();
    buildSettings();
    wire();
    render();
    buildBatch(12);
    refreshProjectList();
  }).catch(function (err) {
    document.body.innerHTML =
      '<div style="padding:40px;font-family:Consolas,monospace">' +
      "<h2>데이터를 불러오지 못했습니다</h2><pre>" + esc(err && err.message ? err.message : String(err)) + "</pre>" +
      "<p>data/template.json 과 data/dictionary.json 을 확인하세요.</p>" +
      "<p style=\"color:#888\">Copyright 2026 광교슬리피. All rights reserved.</p></div>";
  });

})();
