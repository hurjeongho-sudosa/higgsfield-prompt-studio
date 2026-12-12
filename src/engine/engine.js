/*!
 * Higgsfield Prompt Studio — 프롬프트 조립 엔진
 * Copyright 2026 광교슬리피. All rights reserved.
 *
 * 부작용 없는 순수 함수만 둔다. DOM도 파일시스템도 건드리지 않는다.
 * 같은 입력이면 언제나 같은 문자열이 나와야 한다 (골든 테스트로 강제).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PromptEngine = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* 배경마다 전치사가 다르다. prep이 없으면 inside, 빈 문자열이면 전치사 없음. */
  function placePhrase(place) {
    var prep = place.prep === undefined ? "inside" : place.prep;
    return prep ? prep + " " + place.en : place.en;
  }

  /* 배경은 표현구·공간의 정서·배경 인파를 함께 들고 다닌다. */
  function placeBundle(place, template) {
    var d = template.defaults;
    return {
      id: place.id,
      ko: place.ko,
      phrase: placePhrase(place),
      energy: place.energy || d.ENERGY,
      crowd: place.crowd || d.CROWD,
      heavy: !!place.heavy,
      custom: false
    };
  }

  /* 직접 입력한 배경에는 전용 정서 문구가 없다. 억지로 붙이지 않고 비운다. */
  function customPlaceBundle(text, template) {
    return {
      id: null,
      ko: text,
      phrase: text,
      energy: "",
      crowd: template.defaults.NEUTRAL_CROWD,
      heavy: false,
      custom: true
    };
  }

  function paletteClause(palette) {
    return "vivid retro color palette dominated by "
      + palette[0] + ", " + palette[1] + ", and " + palette[2];
  }

  /**
   * 프롬프트를 조립한다.
   * sel = { place: bundle, companion: string, palette: [3], mods: {atmosphere, expression, lighting, extra}, ratio: bool }
   */
  function render(template, sel) {
    var mods = sel.mods || {};
    var values = {
      COMPANION: sel.companion,
      PLACE: sel.place.phrase,
      ATMOSPHERE: mods.atmosphere ? ", " + mods.atmosphere : "",
      EXPRESSION: mods.expression || template.defaults.EXPRESSION,
      PALETTE: paletteClause(sel.palette),
      CROWD: sel.place.crowd,
      ENERGY: sel.place.energy,
      LIGHTING: mods.lighting || "",
      EXTRA: mods.extra || "",
      RATIO: sel.ratio ? template.defaults.RATIO : ""
    };

    var opening = template.opening.replace(/\{(\w+)\}/g, function (_, k) {
      return values[k] === undefined ? "" : values[k];
    });

    var clauses = template.clauses.map(function (c) {
      var m = c.match(/^\{(\w+)\}$/);
      return m ? values[m[1]] : c;
    });

    return [opening].concat(clauses).filter(Boolean).join(", ");
  }

  /**
   * 같은 선택값의 한국어 요약. 기계번역이 아니라 부품별 대응표를 쓴다.
   * 대응이 없는 자유 입력은 원문 그대로 남긴다.
   */
  function renderKorean(template, dictionary, sel) {
    var mods = sel.mods || {};
    var ko = template.ko;
    function t(en) { return en ? (ko[en] || en) : ""; }
    function color(c) { return (dictionary.colorsKo && dictionary.colorsKo[c]) || c; }

    var atmo = mods.atmosphere ? koOf(dictionary.atmospheres, mods.atmosphere) : "";
    var compKo = koOf(allCompanions(dictionary), sel.companion) || sel.companion;
    var opening = template.openingKo
      .replace("{COMPANION}", josa(compKo, "이", "가"))
      .replace("{PLACE}", sel.place.ko)
      .replace("{ATMOSPHERE}", atmo ? atmo + ", " : "");

    var parts = [
      opening,
      t("elongated proportions"),
      t("exaggerated narrow faces"),
      mods.expression ? (koOf(dictionary.expressions, mods.expression) || mods.expression) : t(template.defaults.EXPRESSION),
      t("oversized accessories"),
      t("bizarre fashionable atmosphere"),
      t("painterly brush textures"),
      t("distorted anatomy"),
      t("subtle lowbrow surrealism"),
      t("sophisticated absurdity"),
      template.paletteKo.replace("{COLORS}", josa(sel.palette.map(color).join("·"), "이", "가")),
      t("expressive oil-painted strokes"),
      t("fashionable vintage clothing"),
      t("dramatic jewelry and eyewear"),
      t(sel.place.crowd),
      t(sel.place.energy),
      mods.lighting ? (koOf(dictionary.lighting, mods.lighting) || mods.lighting) : "",
      t("cinematic composition"),
      t("textured painted background"),
      t("contemporary art gallery meets 1960s Riviera illustration"),
      t("highly stylized editorial aesthetic"),
      mods.extra || "",
      sel.ratio ? t(template.defaults.RATIO) : ""
    ];
    return parts.filter(Boolean).join(", ");
  }

  /* 한글 조사 — 마지막 글자의 받침으로 고른다. 한글이 아니면 받침 없음으로 본다. */
  function endsWithConsonant(word) {
    if (!word) return false;
    var code = word.charCodeAt(word.length - 1);
    if (code >= 0xAC00 && code <= 0xD7A3) return (code - 0xAC00) % 28 !== 0;
    return false;
  }
  function josa(word, withBatchim, withoutBatchim) {
    return word + (endsWithConsonant(word) ? withBatchim : withoutBatchim);
  }

  function koOf(list, en) {
    for (var i = 0; i < list.length; i++) if (list[i].en === en) return list[i].ko;
    return null;
  }
  function allCompanions(dictionary) {
    var out = dictionary.universalCompanions.slice();
    dictionary.places.forEach(function (p) { out = out.concat(p.companions); });
    return out;
  }

  /* 선택 조합에서 부딪히는 지점을 찾는다. 차단하지 않고 알리기만 한다. */
  function findConflicts(dictionary, sel, flags) {
    var byId = {};
    dictionary.conflicts.forEach(function (c) { byId[c.id] = c; });
    var mods = sel.mods || {};
    var out = [];
    function tagsOf(list, en) {
      for (var i = 0; i < list.length; i++) if (list[i].en === en) return list[i].tags || [];
      return [];
    }
    var atmoTags = mods.atmosphere ? tagsOf(dictionary.atmospheres, mods.atmosphere) : [];
    var exprTags = mods.expression ? tagsOf(dictionary.expressions, mods.expression) : [];
    var lightTags = mods.lighting ? tagsOf(dictionary.lighting, mods.lighting) : [];
    var isMuted = sel.palette.join(" ") === dictionary.mutedPalette.join(" ");

    if (atmoTags.indexOf("desaturating") >= 0 && !isMuted) out.push(byId["dark-vs-vivid"]);
    if (exprTags.indexOf("strong-emotion") >= 0) out.push(byId["emotion-vs-absurdity"]);
    if (atmoTags.indexOf("light-source") >= 0 && lightTags.indexOf("light-source") >= 0) out.push(byId["two-light-sources"]);
    if (sel.place.heavy) out.push(byId["heavy-place-vs-absurdity"]);
    if (sel.place.custom) out.push(byId["custom-place-no-energy"]);
    if (flags && flags.extraOnButEmpty) out.push(byId["extra-empty"]);
    return out.filter(Boolean);
  }

  function wordCount(text) { return text.trim().split(/\s+/).length; }

  return {
    placePhrase: placePhrase,
    placeBundle: placeBundle,
    customPlaceBundle: customPlaceBundle,
    render: render,
    renderKorean: renderKorean,
    findConflicts: findConflicts,
    allCompanions: allCompanions,
    wordCount: wordCount
  };
});
