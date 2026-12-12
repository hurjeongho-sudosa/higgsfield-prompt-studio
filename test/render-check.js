/*!
 * 렌더러 정적 점검 — Electron 없이 index.html + app.js 의 연결을 확인한다.
 * Copyright 2026 광교슬리피. All rights reserved.
 */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "renderer/index.html"), "utf8");
const app = fs.readFileSync(path.join(ROOT, "renderer/app.js"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "renderer/styles.css"), "utf8");

let fail = 0;
const ok = (c, m) => { console.log((c ? "  PASS  " : "  FAIL  ") + m); if (!c) fail++; };

console.log("\n렌더러 정적 점검\n");
ok(html.includes("Copyright 2026 광교슬리피. All rights reserved."), "index.html 에 저작권 표시");
ok(app.includes("Copyright 2026 광교슬리피. All rights reserved."), "app.js 에 저작권 표시");
ok(css.includes("Copyright 2026 광교슬리피. All rights reserved."), "styles.css 에 저작권 표시");
ok(/<footer id="footer">Copyright 2026 광교슬리피/.test(html), "화면 하단에 저작권 노출");
ok(html.includes("Content-Security-Policy"), "CSP 선언");
ok(html.includes('id="preview-ko"'), "한글 번역 패널 존재");
ok(app.includes("renderKorean"), "한글 번역 호출");
ok(app.includes('$("copy-ko")'), "한글 복사 버튼 연결");
ok(css.includes(".out-ko"), "한글 패널 스타일");
ok(css.includes(".card-ko"), "변주 카드 한글 스타일");
ok(!/\$\("[\w-]*\$\{/.test(app), "id 조합에 템플릿 리터럴 오용 없음");

// preload 가 노출한 API 만 쓰는지
const exposed = ["loadData","appInfo","copy","listProjects","saveProject","openProject","exportText","showItem"];
const used = [...app.matchAll(/window\.studio\.(\w+)/g)].map(m => m[1]);
const unknown = [...new Set(used)].filter(u => !exposed.includes(u));
ok(unknown.length === 0, "preload 가 노출하지 않은 API 사용 없음" + (unknown.length ? " → " + unknown.join(", ") : ""));

console.log(fail ? "\n  " + fail + "건 실패\n" : "\n  전부 통과\n");
process.exitCode = fail ? 1 : 0;
