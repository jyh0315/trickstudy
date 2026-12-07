/* 펫 창·설정 창과 메인 프로세스를 잇는 다리 (필요한 것만 열어 둠) */
"use strict";
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("petAPI", {
  init: () => ipcRenderer.invoke("init"),
  send: (m) => ipcRenderer.send("pet", m),
  on: (fn) => ipcRenderer.on("pet", (e, m) => fn(m)),
  // 설정 창
  getCfg: () => ipcRenderer.invoke("cfg:get"),
  setCfg: (patch) => ipcRenderer.send("cfg:set", patch),
  cmd: (c) => ipcRenderer.send("cmd", c),
  onCfg: (fn) => ipcRenderer.on("cfg", (e, c) => fn(c)),
  onTab: (fn) => ipcRenderer.on("tab", (e, t) => fn(t)),
  onToast: (fn) => ipcRenderer.on("toast", (e, t) => fn(t)),
});
