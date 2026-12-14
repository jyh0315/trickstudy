/* 화면 ↔ 메인 다리 (필요한 것만) */
"use strict";
const { contextBridge, ipcRenderer } = require("electron");
const on = (ch) => (fn) => ipcRenderer.on(ch, (e, m) => fn(m));
contextBridge.exposeInMainWorld("sec", {
  init: () => ipcRenderer.invoke("init"),
  status: () => ipcRenderer.invoke("status"),
  say: (text, hidden) => ipcRenderer.send("say", { text, hidden: !!hidden }),
  interrupt: () => ipcRenderer.send("interrupt"),
  answer: (id, allow, message) => ipcRenderer.send("approve:answer", { id, allow, message }),
  aff: (n, why) => ipcRenderer.send("aff", { n, why }),
  setCfg: (p) => ipcRenderer.invoke("cfg:set", p),
  memory: (m) => ipcRenderer.invoke("memory:add", m),
  greetCheck: () => ipcRenderer.invoke("greet:check"),
  dataOp: (m) => ipcRenderer.invoke("data:op", m),
  win: (m) => ipcRenderer.send("win", m),
  selfmod: (m) => ipcRenderer.invoke("selfmod", m),
  diaryList: () => ipcRenderer.invoke("diary:list"),
  diaryWrite: (d) => ipcRenderer.invoke("diary:write", d),
  notify: (m) => ipcRenderer.send("notify", m),
  open: (what) => ipcRenderer.send("open", what),
  onAI: on("ai"), onApprove: on("approve"), onApproveGone: on("approveGone"), onAff: on("aff"), onData: on("data"), onRemind: on("remind"),
});
