/*!
 * Higgsfield Prompt Studio — Electron 메인 프로세스
 * Copyright 2026 광교슬리피. All rights reserved.
 */
const { app, BrowserWindow, ipcMain, dialog, shell, clipboard } = require("electron");
const fs = require("fs");
const path = require("path");

const COPYRIGHT = "Copyright 2026 광교슬리피. All rights reserved.";
const ROOT = path.join(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");

let win = null;

function projectsDir() {
  const dir = path.join(app.getPath("userData"), "projects");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1040,
    minHeight: 700,
    backgroundColor: "#E9E3D2",
    title: "Higgsfield Prompt Studio",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  win.loadFile(path.join(ROOT, "renderer", "index.html"));

  // 외부 링크는 앱 창이 아니라 기본 브라우저로 연다
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

/* ---- IPC — preload 가 화이트리스트한 채널만 노출된다 ---- */

ipcMain.handle("data:load", () => {
  const template = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "template.json"), "utf8"));
  const dictionary = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "dictionary.json"), "utf8"));
  return { template, dictionary };
});

ipcMain.handle("app:info", () => ({
  name: app.getName(),
  version: app.getVersion(),
  copyright: COPYRIGHT,
  dataDir: DATA_DIR,
  projectsDir: projectsDir()
}));

ipcMain.handle("clipboard:write", (_e, text) => {
  clipboard.writeText(String(text));
  return true;
});

ipcMain.handle("project:list", () => {
  return fs.readdirSync(projectsDir())
    .filter(f => f.endsWith(".json"))
    .map(f => {
      try {
        const j = JSON.parse(fs.readFileSync(path.join(projectsDir(), f), "utf8"));
        return { file: f, id: j.id, name: j.name, savedOn: j.savedOn, versions: (j.versions || []).length };
      } catch (e) { return null; }
    })
    .filter(Boolean)
    .sort((a, b) => String(b.savedOn).localeCompare(String(a.savedOn)));
});

ipcMain.handle("project:save", (_e, project) => {
  const safe = String(project.id || "project").replace(/[^\w.-]/g, "_");
  const file = path.join(projectsDir(), safe + ".json");
  const body = Object.assign({ copyright: COPYRIGHT }, project);
  fs.writeFileSync(file, JSON.stringify(body, null, 2), "utf8");
  return { file };
});

ipcMain.handle("project:open", (_e, file) => {
  const p = path.join(projectsDir(), path.basename(String(file)));
  return JSON.parse(fs.readFileSync(p, "utf8"));
});

ipcMain.handle("export:text", async (_e, { suggestedName, text }) => {
  const r = await dialog.showSaveDialog(win, {
    title: "변주 묶음 내보내기",
    defaultPath: suggestedName || "prompts.txt",
    filters: [{ name: "텍스트", extensions: ["txt"] }]
  });
  if (r.canceled || !r.filePath) return { canceled: true };
  const header = "# " + COPYRIGHT + "\n\n";
  fs.writeFileSync(r.filePath, header + text, "utf8");
  return { canceled: false, filePath: r.filePath };
});

ipcMain.handle("shell:showItem", (_e, p) => { shell.showItemInFolder(String(p)); });
