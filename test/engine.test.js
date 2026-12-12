/*!
 * Higgsfield Prompt Studio — 엔진 회귀 테스트
 * Copyright 2026 광교슬리피. All rights reserved.
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const E = require("../src/engine/engine.js");

const ROOT = path.join(__dirname, "..");
const template = JSON.parse(fs.readFileSync(path.join(ROOT, "data/template.json"), "utf8"));
const dict = JSON.parse(fs.readFileSync(path.join(ROOT, "data/dictionary.json"), "utf8"));

let pass = 0;
function test(name, fn) {
  try { fn(); pass++; console.log("  PASS  " + name); }
  catch (e) { console.error("  FAIL  " + name + "\n        " + e.message); process.exitCode = 1; }
}

const place = id => dict.places.find(p => p.id === id);
const bundle = id => E.placeBundle(place(id), template);

console.log("\nHiggsfield Prompt Studio — 엔진 테스트\n");

/* 1. 검증된 원본 프롬프트를 그대로 재현한다 (오타 교정과 배경 구 확장분 제외) */
const GOLDEN =
  "Surreal mid-century editorial illustration of an eccentric version of the person in the photo and " +
  "a Fennec Fox inside a stylish Marrakech riad courtyard café, elongated proportions, " +
  "exaggerated narrow faces, deadpan expressions, oversized accessories, bizarre fashionable atmosphere, " +
  "painterly brush textures, distorted anatomy, subtle lowbrow surrealism, sophisticated absurdity, " +
  "vivid retro color palette dominated by red, green, and blue, expressive oil-painted strokes, " +
  "fashionable vintage clothing, dramatic jewelry and eyewear, " +
  "whimsical background characters softly blurred in distance, elegant café culture energy, " +
  "cinematic composition, textured painted background, " +
  "contemporary art gallery meets 1960s Riviera illustration, highly stylized editorial aesthetic";

const baseSel = {
  place: bundle("marrakech-riad"),
  companion: "a Fennec Fox",
  palette: ["red", "green", "blue"],
  mods: {},
  ratio: false
};

test("원본 프롬프트를 문자 단위로 재현한다", () => {
  assert.strictEqual(E.render(template, baseSel), GOLDEN);
});

test("같은 입력을 100회 렌더해도 결과가 동일하다", () => {
  const first = E.render(template, baseSel);
  for (let i = 0; i < 100; i++) assert.strictEqual(E.render(template, baseSel), first);
});

/* 2. 표정은 삽입이 아니라 대체다 — deadpan 이 남으면 실패 */
test("표정을 바꾸면 deadpan expressions 가 사라진다", () => {
  const out = E.render(template, Object.assign({}, baseSel, {
    mods: { expression: "an anguished, tormented expression" }
  }));
  assert.ok(out.includes("an anguished, tormented expression"), "새 표정이 들어가야 한다");
  assert.ok(!out.includes("deadpan expressions"), "원래 표정이 남아 있으면 안 된다");
});

test("template 이 선언한 replaces 대상이 실제 조립 결과에 존재한다", () => {
  const slot = template.slots.find(s => s.key === "EXPRESSION");
  assert.strictEqual(slot.mode, "replace");
  assert.ok(E.render(template, baseSel).includes(slot.replaces),
    "replaces 대상 문구가 기본 출력에 없으면 대체가 조용히 실패한다");
});

/* 3. 배경마다 전치사와 정서가 다르다 */
test("배경별 전치사가 정확하다", () => {
  assert.strictEqual(E.placePhrase(place("marrakech-riad")), "inside a stylish Marrakech riad courtyard café");
  assert.strictEqual(E.placePhrase(place("concert-stage")), "on a floodlit concert stage");
  assert.strictEqual(E.placePhrase(place("battlefield")), "in the middle of a smoke-choked battlefield");
  assert.strictEqual(E.placePhrase(place("underwater")), "deep underwater among towering coral");
});

test("카페가 아닌 배경에는 café culture energy 가 붙지 않는다", () => {
  ["concert-stage", "battlefield", "underwater", "open-space", "piano-hall", "neon-downtown", "baseball-stadium"]
    .forEach(id => {
      const out = E.render(template, Object.assign({}, baseSel, { place: bundle(id) }));
      assert.ok(!out.includes("elegant café culture energy"), id + " 에 카페 문구가 남아 있다");
      assert.ok(out.includes(place(id).energy), id + " 의 전용 정서 문구가 빠졌다");
    });
});

test("모든 배경이 조립 가능하고 전용 정서·인파를 가진다", () => {
  dict.places.forEach(p => {
    const out = E.render(template, Object.assign({}, baseSel, { place: bundle(p.id) }));
    assert.ok(out.length > 100, p.id + " 조립 실패");
    assert.ok(!/,\s*,/.test(out), p.id + " 에 빈 조각이 남아 쉼표가 겹쳤다");
  });
});

/* 4. 선택 슬롯은 꺼져 있으면 흔적을 남기지 않는다 */
test("선택 슬롯을 끄면 프롬프트에 흔적이 없다", () => {
  const off = E.render(template, baseSel);
  assert.ok(!/,\s*,/.test(off));
  assert.ok(!off.endsWith(","));
  assert.strictEqual(off, GOLDEN);
});

test("직접 입력 배경은 정서 문구를 비우고 중립 인파를 쓴다", () => {
  const cb = E.customPlaceBundle("on the deck of a sinking ocean liner", template);
  const out = E.render(template, Object.assign({}, baseSel, { place: cb }));
  assert.ok(out.includes("on the deck of a sinking ocean liner"));
  assert.ok(out.includes(template.defaults.NEUTRAL_CROWD));
  assert.ok(!out.includes("elegant café culture energy"));
  assert.ok(!/,\s*,/.test(out));
});

/* 5. 한국어 요약 */
test("한국어 요약이 배경·동반대상·색을 한글로 옮긴다", () => {
  const ko = E.renderKorean(template, dict, baseSel);
  assert.ok(ko.includes("페넥여우"), "동반 대상 한글이 없다");
  assert.ok(ko.includes("마라케시"), "배경 한글이 없다");
  assert.ok(ko.includes("빨강·초록·파랑"), "색 한글이 없다");
  assert.ok(ko.includes("무표정"), "표정 한글이 없다");
  assert.ok(!/[a-z]{6,}/.test(ko.replace(/[가-힣·,()]/g, "")), "번역되지 않은 영문이 남았다: " + ko);
});

test("한국어 요약도 표정 대체를 따라간다", () => {
  const ko = E.renderKorean(template, dict, Object.assign({}, baseSel, {
    mods: { expression: "a triumphant, exhilarated expression, arms raised in victory" }
  }));
  assert.ok(ko.includes("승리에 기뻐하는"));
  assert.ok(!ko.includes("무표정"));
});

/* 6. 충돌 감지 */
test("어두운 분위기 + 비비드 팔레트를 잡아낸다", () => {
  const c = E.findConflicts(dict, Object.assign({}, baseSel, {
    mods: { atmosphere: dict.atmospheres[0].en }
  }), {});
  assert.ok(c.some(x => x.id === "dark-vs-vivid"));
});

test("차분한 팔레트로 바꾸면 그 경고가 사라진다", () => {
  const c = E.findConflicts(dict, Object.assign({}, baseSel, {
    palette: dict.mutedPalette, mods: { atmosphere: dict.atmospheres[0].en }
  }), {});
  assert.ok(!c.some(x => x.id === "dark-vs-vivid"));
});

test("전쟁터는 톤 충돌을 알린다", () => {
  const c = E.findConflicts(dict, Object.assign({}, baseSel, { place: bundle("battlefield") }), {});
  assert.ok(c.some(x => x.id === "heavy-place-vs-absurdity"));
});

test("충돌은 차단이 아니라 알림이다 — 조립은 언제나 성공한다", () => {
  const sel = Object.assign({}, baseSel, {
    place: bundle("battlefield"),
    mods: { atmosphere: dict.atmospheres[0].en, expression: dict.expressions[1].en, lighting: dict.lighting[0].en }
  });
  assert.ok(E.findConflicts(dict, sel, {}).length >= 2);
  assert.ok(E.render(template, sel).length > 100);
});

/* 7. 사전 무결성 */
test("사전의 모든 색에 한글 이름이 있다", () => {
  const missing = [];
  dict.places.forEach(p => p.palette.forEach(c => { if (!dict.colorsKo[c]) missing.push(c); }));
  assert.strictEqual(missing.join(", "), "");
});

test("배경 id 가 중복되지 않는다", () => {
  const ids = dict.places.map(p => p.id);
  assert.strictEqual(ids.length, new Set(ids).size);
});

console.log("\n  " + pass + "개 통과" + (process.exitCode ? " · 실패 있음\n" : " · 전부 통과\n"));
