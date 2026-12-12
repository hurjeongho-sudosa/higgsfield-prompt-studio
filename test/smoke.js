/*!
 * Higgsfield Prompt Studio — 출력 스모크
 * Copyright 2026 광교슬리피. All rights reserved.
 */
const fs = require("fs");
const path = require("path");
const E = require("../src/engine/engine.js");
const ROOT = path.join(__dirname, "..");
const T = JSON.parse(fs.readFileSync(path.join(ROOT, "data/template.json"), "utf8"));
const D = JSON.parse(fs.readFileSync(path.join(ROOT, "data/dictionary.json"), "utf8"));

function show(placeId, compIdx, opts) {
  const P = D.places.find(p => p.id === placeId);
  const sel = {
    place: E.placeBundle(P, T),
    companion: P.companions[compIdx].en,
    palette: P.palette,
    mods: opts || {},
    ratio: false
  };
  console.log("\n■ " + P.ko + " · " + P.companions[compIdx].ko);
  console.log("[EN] " + E.render(T, sel));
  console.log("[KO] " + E.renderKorean(T, D, sel));
  const c = E.findConflicts(D, sel, {});
  if (c.length) console.log("[경고] " + c.map(x => x.msg).join(" / "));
}

show("marrakech-riad", 0);
show("open-space", 0);
show("battlefield", 1, { expression: "an anguished, tormented expression", atmosphere: D.atmospheres[1].en });
show("piano-hall", 1, { expression: "a triumphant, exhilarated expression, arms raised in victory", lighting: D.lighting[0].en });
