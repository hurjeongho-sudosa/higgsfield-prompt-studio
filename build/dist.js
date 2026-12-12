/*!
 * 설치 파일 빌드 — ASCII 경로에서 electron-builder 를 돌린다.
 * 프로젝트 폴더 이름에 한글이 있으면 NSIS 산출물이 깨져
 * 실행 즉시 0xC0000005 로 죽는다. 그래서 임시 ASCII 경로로 옮겨 빌드한 뒤
 * 결과만 되가져온다.
 * Copyright 2026 광교슬리피. All rights reserved.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const STAGE = path.join(os.tmpdir(), "hps-dist-build");
const COPY = ["electron", "renderer", "src", "data", "build", "package.json", "package-lock.json", "LICENSE", "README.md"];

function isAscii(s) {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 127) return false;
  return true;
}

function copyInto(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    fs.readdirSync(src).forEach(n => copyInto(path.join(src, n), path.join(dst, n)));
  } else {
    fs.copyFileSync(src, dst);
  }
}

if (isAscii(ROOT)) {
  console.log("경로에 한글이 없다. 그대로 빌드한다.");
  const r = spawnSync("npx", ["electron-builder", "--win"],
    { cwd: ROOT, stdio: "inherit", shell: true });
  process.exit(r.status === null ? 1 : r.status);
}

console.log("프로젝트 경로에 한글이 있다 → 임시 ASCII 경로에서 빌드한다");
console.log("  원본 : " + ROOT);
console.log("  임시 : " + STAGE);

fs.rmSync(STAGE, { recursive: true, force: true });
fs.mkdirSync(STAGE, { recursive: true });
COPY.forEach(n => {
  const src = path.join(ROOT, n);
  if (fs.existsSync(src)) copyInto(src, path.join(STAGE, n));
});

// node_modules 는 복사하지 않고 정션으로 연결한다 (수백 MB 복사 회피)
const nm = path.join(STAGE, "node_modules");
try {
  fs.symlinkSync(path.join(ROOT, "node_modules"), nm, "junction");
  console.log("  node_modules 정션 연결");
} catch (e) {
  console.log("  정션 실패 → 복사로 대체 (" + e.code + ")");
  copyInto(path.join(ROOT, "node_modules"), nm);
}

const r = spawnSync("npx", ["electron-builder", "--win"],
  { cwd: STAGE, stdio: "inherit", shell: true });

if (r.status !== 0) {
  console.error("빌드 실패 — 임시 폴더를 남겨 둔다: " + STAGE);
  process.exit(r.status === null ? 1 : r.status);
}

const outDir = path.join(ROOT, "dist");
fs.mkdirSync(outDir, { recursive: true });
const made = fs.readdirSync(path.join(STAGE, "dist"))
  .filter(n => n.endsWith(".exe") || n.endsWith(".zip") || n.endsWith(".blockmap"));
made.forEach(n => {
  fs.copyFileSync(path.join(STAGE, "dist", n), path.join(outDir, n));
  const mb = (fs.statSync(path.join(outDir, n)).size / 1024 / 1024).toFixed(1);
  console.log("  가져옴: dist/" + n + "  (" + mb + " MB)");
});

console.log("완료. Copyright 2026 광교슬리피. All rights reserved.");
