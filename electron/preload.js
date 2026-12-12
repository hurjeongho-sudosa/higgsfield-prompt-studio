/*!
 * Higgsfield Prompt Studio — preload 브리지
 * Copyright 2026 광교슬리피. All rights reserved.
 *
 * 렌더러에는 Node 를 주지 않는다. 아래 채널만 통과한다.
 */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("studio", {
  loadData:    ()          => ipcRenderer.invoke("data:load"),
  appInfo:     ()          => ipcRenderer.invoke("app:info"),
  copy:        (text)      => ipcRenderer.invoke("clipboard:write", text),
  listProjects:()          => ipcRenderer.invoke("project:list"),
  saveProject: (project)   => ipcRenderer.invoke("project:save", project),
  openProject: (file)      => ipcRenderer.invoke("project:open", file),
  exportText:  (payload)   => ipcRenderer.invoke("export:text", payload),
  showItem:    (p)         => ipcRenderer.invoke("shell:showItem", p)
});
