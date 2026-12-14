/* 트릭컬 비서 — 메인 프로세스
   창·트레이·단축키 · Claude Code 엔진 · 도구 다리(127.0.0.1) · 알림 · 호감도 */
"use strict";
const { app, BrowserWindow, Tray, Menu, ipcMain, globalShortcut, Notification, nativeImage, shell, screen } = require("electron");
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), crypto = require("crypto"), vm = require("vm");
const { spawn } = require("child_process");
const { Engine, status: engineStatus } = require("./engine");
const tools = require("./tools");
const persona = require("./persona");
const sm = require("./selfmod");

app.setName("트릭컬 비서");
app.setPath("userData", path.join(app.getPath("appData"), "TrickstudySecretary"));
// (한 번만 켜기는 boot.js 에서)
if (process.platform === "win32") app.setAppUserModelId("com.trickstudy.secretary");

/* ───── 데이터 ───── */
const DATA = path.join(__dirname, "data");
const D = (() => { // 사이트에서 가져온 사도 데이터 (main 에서도 씀)
  const c = { window: {} }; vm.createContext(c);
  for (const f of ["sado-data.js", "sado-voice.js", "sado-touch.js", "battle-lines.js"]) { try { vm.runInContext(fs.readFileSync(path.join(DATA, f), "utf8"), c); } catch (e) { console.error(f, e.message); } }
  vm.runInContext("this.PD=typeof PET_DATA!=='undefined'?PET_DATA:{};this.SV=typeof SADO_VOICE!=='undefined'?SADO_VOICE:{};this.ST=typeof SADO_TALKS!=='undefined'?SADO_TALKS:[];this.TC=typeof SADO_TOUCH!=='undefined'?SADO_TOUCH:{};this.BL=typeof BATTLE_LINES!=='undefined'?BATTLE_LINES:{};this.SI=typeof SADO_INFO!=='undefined'?SADO_INFO:{};", c);
  return c;
})();
const CFG_FILE = () => path.join(app.getPath("userData"), "config.json");
const DEF = { verNote: {}, askLevel: "few", sado: "erpin", skin: 0, sadoSize: 1.2, nick: "", model: "", textSpeed: 2, autoNext: false, bg: "auto", bgm: true, bgmVol: 35, voice: true, voiceVol: 70,
  hotkey: true, autostart: false, aff: {}, affDay: {}, sessions: {}, memories: [], seen: false, lastGreet: {}, reminders: [], todos: [], undo: [], history: [], winBounds: null };
let cfg = DEF;
function load() { try { cfg = { ...DEF, ...JSON.parse(fs.readFileSync(CFG_FILE(), "utf8")) }; } catch (e) { cfg = JSON.parse(JSON.stringify(DEF)); } }
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 300); }
function saveNow() { try { fs.mkdirSync(path.dirname(CFG_FILE()), { recursive: true }); fs.writeFileSync(CFG_FILE() + ".tmp", JSON.stringify(cfg)); fs.renameSync(CFG_FILE() + ".tmp", CFG_FILE()); } catch (e) { console.error(e); } }

/* ───── 호감도 ───── */
const LV = [0, 8, 20, 36, 56, 80, 110, 145, 185, 230, 280, 340, 410, 490, 580];
const MAX_LV = LV.length;
const lvOf = (p) => { let l = 1; for (let i = 0; i < LV.length; i++) if (p >= LV[i]) l = i + 1; return l; };
const EVENT_LV = [3, 5, 8, 11, 15];
function addAff(n, why) {
  const id = cfg.sado, today = new Date().toDateString();
  const d = cfg.affDay[id] && cfg.affDay[id].d === today ? cfg.affDay[id] : (cfg.affDay[id] = { d: today, n: 0 });
  if (why === "talk" && d.n >= 30) return; // 수다로는 하루 30점까지
  if (why === "talk") d.n += n;
  const before = lvOf(cfg.aff[id] || 0);
  cfg.aff[id] = (cfg.aff[id] || 0) + n; save();
  const lv = lvOf(cfg.aff[id]);
  ui("aff", { aff: cfg.aff[id], lv, next: LV[lv] || null, prev: LV[lv - 1] || 0, up: lv > before, event: lv > before && EVENT_LV.includes(lv) });
}

/* ───── 창 ───── */
let win = null, tray = null, quitting = false;
const ui = (ch, m) => { if (win && !win.isDestroyed()) win.webContents.send(ch, m); };
function createWindow() {
  const b = cfg.winBounds, wa = screen.getPrimaryDisplay().workArea;
  const W = Math.min(1280, wa.width - 40), H = Math.round(W * 9 / 16);
  win = new BrowserWindow({
    width: b ? b.width : W, height: b ? b.height : H, x: b ? b.x : undefined, y: b ? b.y : undefined, minWidth: 880, minHeight: 495,
    frame: false, backgroundColor: "#1d1a2b", show: false, title: "트릭컬 비서", icon: path.join(__dirname, "icons/icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.setAspectRatio(16 / 9);
  win.loadFile(path.join(__dirname, "index.html"));
  win.once("ready-to-show", () => { if (!process.argv.includes("--hidden")) win.show(); });
  const keep = () => { if (!win.isMaximized() && !win.isFullScreen()) { cfg.winBounds = win.getBounds(); save(); } };
  win.on("resize", keep); win.on("move", keep);
  win.on("close", (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("file:")) { e.preventDefault(); shell.openExternal(url); } });
}
if (app.isPackaged) tools.protect(path.dirname(process.execPath));
// 화면 찍기·클립보드용
let shotHid = false;
setTimeout(() => tools.power.attach({
  electron: require("electron"),
  hide: () => new Promise((r) => { shotHid = !!(win && win.isVisible()); if (!shotHid) return r(); win.hide(); setTimeout(r, 450); }),
  show: () => { if (win && shotHid) win.showInactive(); shotHid = false; },
}), 0);
function showWin() { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function toggleWin() { if (win.isVisible() && win.isFocused()) win.hide(); else showWin(); }
function makeTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, "icons", process.platform === "darwin" ? "trayMac.png" : "tray.png"));
  tray = new Tray(img); tray.setToolTip("트릭컬 비서");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "열기", click: showWin }, { label: "숨기기", click: () => win.hide() }, { type: "separator" },
    { label: "끄기", click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on("click", toggleWin);
}
function setHotkey() {
  globalShortcut.unregisterAll();
  if (cfg.hotkey) try { globalShortcut.register(process.platform === "darwin" ? "Command+Alt+Space" : "Control+Alt+Space", toggleWin); } catch (e) { /* 다른 앱이 쓰는 중 */ }
}
function setAutostart() { try { app.setLoginItemSettings({ openAtLogin: !!cfg.autostart, args: ["--hidden"] }); } catch (e) { /* 무시 */ } }

/* ───── 도구 다리 (MCP 서버 ↔ 앱) ───── */
const TOKEN = crypto.randomBytes(16).toString("hex");
let PORT = 0, waiting = new Map();
const BUILTIN_SAFE = new Set(["Read", "Glob", "Grep", "WebSearch", "WebFetch", "ToolSearch", "TodoWrite"]);
function startBridge() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      if (req.headers["x-token"] !== TOKEN || req.method !== "POST") { rsp.writeHead(403); rsp.end(); return; }
      let body = ""; req.setEncoding("utf8"); req.on("data", (d) => (body += d));
      req.on("end", async () => {
        let a = {}; try { a = JSON.parse(body || "{}"); } catch (e) { /* 빈 요청 */ }
        const out = (o) => { rsp.writeHead(200, { "content-type": "application/json" }); rsp.end(JSON.stringify(o)); };
        if (req.url === "/tools") return out({ tools: tools.TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })).concat([{ name: "approve", description: "(앱 내부용 권한 확인)", inputSchema: { type: "object", properties: { tool_name: { type: "string" }, input: { type: "object" } } } }]) });
        if (req.url === "/approve") return out(await approve(a.tool_name || "", a.input || {}));
        if (req.url === "/call") {
          const r = await tools.call(a.name, a.args);
          const t = tools.BY[a.name];
          if (t && t.risk >= 2 && !r.isError) addAff(3, "task");
          if (["add_reminder", "remove_reminder", "todo", "move_files", "rename_files", "undo_last", "trash_files"].includes(a.name)) ui("data", dataView());
          return out(r);
        }
        out({ text: "?", isError: true });
      });
    });
    srv.listen(0, "127.0.0.1", () => { PORT = srv.address().port; res(); });
  });
}
async function approve(toolName, input) {
  const name = toolName.replace(/^mcp__sec__/, "");
  if (BUILTIN_SAFE.has(name)) return { allow: true };
  let card, sev = 1;
  const t = tools.BY[name];
  if (t) { if (t.risk < 2) return { allow: true }; card = tools.describe(name, input); sev = name === "trash_files" ? 2 : 1; }
  else {
    const j = tools.power.judge(toolName, input);
    if (j === "allow") return { allow: true };
    if (!j) return { allow: false, message: "이 앱에서는 쓸 수 없는 도구예요: " + toolName };
    if (j.deny) return { allow: false, message: j.deny };
    card = j.ask; sev = j.sev || 1;
  }
  // 허락 받기 정도: few = 진짜 위험한 것(영구 삭제·디스크·메일 보내기)만 / none = 안 물어봄 / all = 바꾸는 건 다
  const lvl = cfg.askLevel || "few";
  if (lvl === "none" || (lvl === "few" && sev < 3)) return { allow: true };
  // 교주에게 물어봄
  const id = crypto.randomBytes(6).toString("hex");
  showWin();
  ui("approve", { id, tool: name, ...card });
  return new Promise((res) => {
    const timer = setTimeout(() => { waiting.delete(id); ui("approveGone", id); res({ allow: false, message: "교주가 10분 동안 대답이 없어서 하지 않았어요." }); }, 10 * 60e3);
    waiting.set(id, (allow, msg) => { clearTimeout(timer); waiting.delete(id); res(allow ? { allow: true } : { allow: false, message: msg || "교주가 「안 돼」라고 했어요. 다른 방법을 물어보거나 그만두세요." }); });
  });
}
function mcpConfigFile() {
  const f = path.join(app.getPath("userData"), "mcp.json");
  fs.writeFileSync(f, JSON.stringify({ mcpServers: { sec: { command: process.execPath, args: [path.join(__dirname, "mcp.js")], env: { ELECTRON_RUN_AS_NODE: "1", SEC_PORT: String(PORT), SEC_TOKEN: TOKEN } } } }));
  return f;
}

/* ───── 엔진 (사도마다 대화 이어짐) ───── */
let engine = null, engineKey = "", st = null;
const sadoInfo = (id) => { const p = D.PD[id] || {}; const i = D.SI[id] || {}; return { id, name: p.n || id, en: i.en || id, rarity: i.r || 1, pers: i.p || "" }; };
function getEngine() {
  const key = [cfg.sado, cfg.model, cfg.nick].join("|");
  if (engine && engineKey === key) return engine;
  if (engine) engine.stop();
  engineKey = key;
  const id = cfg.sado; let sess = cfg.sessions[id];
  if (!sess) { sess = cfg.sessions[id] = { id: crypto.randomUUID(), started: false }; save(); }
  const promptFile = path.join(app.getPath("userData"), "persona.txt");
  fs.writeFileSync(promptFile, persona.build({ sado: sadoInfo(id), voice: D.SV[id], touch: D.TC[id], battle: D.BL[id], talks: D.ST, nick: cfg.nick, known: tools.KNOWN(), lv: lvOf(cfg.aff[id] || 0), maxLv: MAX_LV, appDir: __dirname }));
  const work = path.join(app.getPath("userData"), "work"); fs.mkdirSync(work, { recursive: true });
  engine = new Engine({ bin: st.bin, cwd: work, mcpConfig: mcpConfigFile(), promptFile, model: cfg.model || null, sessionId: sess.id, resume: sess.started });
  engine.on("init", (m) => {
    sess.started = true;
    cfg.connectors = m.servers.filter((s) => s.name !== "sec").map((s) => ({ name: tools.power.connectorNice("mcp__" + s.name + "__x").server, ok: s.status === "connected" }));
    save(); ui("ai", { type: "init", model: m.model, mcpOk: m.mcp.some((s) => s.status === "connected"), connectors: cfg.connectors });
  });
  engine.on("thinking", () => ui("ai", { type: "thinking" }));
  engine.on("blockStart", () => ui("ai", { type: "block" }));
  engine.on("delta", (t) => ui("ai", { type: "delta", text: t }));
  engine.on("tool", (t) => { const n = t.name.replace(/^mcp__sec__/, ""), d = tools.BY[n]; const c = tools.power.isConnector(t.name) ? tools.power.connectorNice(t.name) : null;
    ui("ai", { type: "tool", name: n, label: d ? d.label(t.input || {}) : c ? `🔗 ${c.server} 보는 중` : ({ Read: "📖 파일 읽는 중", Glob: "🔍 파일 찾는 중", Grep: "🔍 내용 찾는 중", WebSearch: "🌐 인터넷 검색 중", WebFetch: "🌐 웹페이지 읽는 중", Write: "📝 파일 쓰는 중", Edit: "✏️ 파일 고치는 중", MultiEdit: "✏️ 파일 고치는 중", PowerShell: "💻 명령 실행 중", Bash: "💻 명령 실행 중", ToolSearch: "🧰 도구 찾는 중" })[n] || "⚙️ 작업 중" }); });
  engine.on("done", (m) => ui("ai", { type: "done", error: m.error, reload: pendingReload ? pendingReload.kind : null }));
  engine.on("fail", (msg) => ui("ai", { type: "fail", text: msg }));
  engine.on("limit", (l) => ui("ai", { type: "limit", info: l }));
  engine.on("exit", () => { /* 다음 말할 때 다시 켜짐 */ });
  return engine;
}
const WD = ["일", "월", "화", "수", "목", "금", "토"];
function nowTag() {
  const d = new Date(), h = d.getHours();
  return `[지금: ${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]}) ${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} · 호감도 Lv.${lvOf(cfg.aff[cfg.sado] || 0)}]`;
}
function sendAI(text, hidden) {
  if (!st || !st.installed || !st.loggedIn) { ui("ai", { type: "fail", text: "Claude Code 준비가 안 됐어요. 설정 → 연결 확인을 눌러 주세요." }); return; }
  // 앱이 업데이트된 뒤 첫 대화: 예전 대화 기억("앱은 못 고쳐요" 등)이 남아 있으니 바뀐 점을 알려 줌
  let note = "";
  if ((cfg.verNote || {})[cfg.sado] !== app.getVersion()) {
    cfg.verNote = { ...(cfg.verNote || {}), [cfg.sado]: app.getVersion() }; save();
    note = `(시스템: 비서 앱이 v${app.getVersion()} 로 업데이트됐다. 이제 너는 앱 폴더(${__dirname})의 파일을 Read/Grep 으로 찾아 Edit 로 직접 고치고 reload_app 으로 적용할 수 있다. 허락 카드는 위험한 것만 뜬다. 예전에 "앱은 못 고친다·잠겨 있다·소스를 못 찾는다" 고 했던 건 이제 사실이 아니니, 앱을 바꿔 달라는 부탁은 직접 해낸다. 이 안내는 교주에게 읽어 주지 말 것.)\n`;
  }
  try { getEngine().send(`${nowTag()}\n${note}${text}`); } catch (e) { ui("ai", { type: "fail", text: e.message }); }
  if (!hidden) addAff(1, "talk");
}

/* ───── 알림 ───── */
function remindTick() {
  const now = Date.now(); let changed = false;
  for (const r of cfg.reminders.slice()) {
    if (r.at > now) continue;
    fireReminder(r); changed = true;
    if (r.repeat) { let n = r.at; while (n && n <= now) n = tools.nextRepeat({ ...r, at: n }); r.at = n; }
    if (!r.repeat || !r.at) cfg.reminders = cfg.reminders.filter((x) => x !== r);
  }
  if (changed) { save(); ui("data", dataView()); }
}
function fireReminder(r) {
  const s = sadoInfo(cfg.sado);
  try {
    const n = new Notification({ title: `⏰ ${s.name}`, body: r.text, icon: path.join(DATA, "chibi", cfg.sado + ".webp"), silent: false });
    n.on("click", showWin); n.show();
  } catch (e) { /* 알림 꺼짐 */ }
  ui("remind", r);
}
const dataView = () => ({ reminders: cfg.reminders, todos: cfg.todos, history: cfg.history.slice(0, 50), undo: cfg.undo.map((u) => ({ label: u.label, n: u.moves.length, t: u.t })) });

/* ───── 화면 ↔ 메인 ───── */
let resumedOnce = process.argv.includes("--resumed");
ipcMain.handle("init", async () => {
  sm.bootOk();
  let recovered = null; const rf = path.join(app.getPath("userData"), "recovered.json");
  try { recovered = JSON.parse(fs.readFileSync(rf, "utf8")); fs.rmSync(rf, { force: true }); } catch (e) { /* 없음 */ }
  const resumed = resumedOnce; resumedOnce = false;
  st = await engineStatus();
  return { recovered, resumed, cfg: publicCfg(), status: st, lv: lvOf(cfg.aff[cfg.sado] || 0), LV, MAX_LV, EVENT_LV, platform: process.platform, version: app.getVersion(), data: dataView(), home: os.homedir() };
});
ipcMain.handle("status", async () => { st = await engineStatus(); if (engine) { engine.stop(); engine = null; } return st; });
ipcMain.on("say", (e, m) => sendAI(m.text, m.hidden));
ipcMain.on("interrupt", () => engine && engine.interrupt());
ipcMain.on("approve:answer", (e, m) => { const f = waiting.get(m.id); if (f) f(m.allow, m.message); });
ipcMain.on("aff", (e, m) => addAff(m.n || 1, m.why || "touch"));
ipcMain.handle("cfg:set", (e, patch) => {
  const before = { sado: cfg.sado, skin: cfg.skin };
  for (const k of Object.keys(patch)) if (k in DEF && !["aff", "sessions", "reminders", "todos", "undo", "history"].includes(k)) cfg[k] = patch[k];
  save();
  if (patch.hotkey !== undefined) setHotkey();
  if (patch.autostart !== undefined) setAutostart();
  if (patch.sado && patch.sado !== before.sado && !(D.PD[patch.sado])) cfg.sado = before.sado;
  return publicCfg();
});
ipcMain.handle("memory:add", (e, m) => { cfg.memories.unshift({ t: Date.now(), sado: cfg.sado, ...m }); cfg.memories = cfg.memories.slice(0, 100); save(); return true; });
ipcMain.handle("greet:check", () => { const today = new Date().toDateString(), first = cfg.lastGreet[cfg.sado] !== today; cfg.lastGreet[cfg.sado] = today; save(); return first; });
ipcMain.handle("data:op", (e, m) => { // 할 일·알림을 화면에서 직접 고칠 때
  if (m.op === "todoAdd" && m.text) cfg.todos.push({ id: Math.random().toString(36).slice(2, 8), text: m.text, done: false, at: Date.now() });
  if (m.op === "todoToggle") { const t = cfg.todos.find((x) => x.id === m.id); if (t) { t.done = !t.done; t.doneAt = Date.now(); if (t.done) addAff(2, "task"); } }
  if (m.op === "todoRemove") cfg.todos = cfg.todos.filter((x) => x.id !== m.id);
  if (m.op === "remindRemove") cfg.reminders = cfg.reminders.filter((x) => x.id !== m.id);
  if (m.op === "clearDone") cfg.todos = cfg.todos.filter((x) => !x.done);
  save(); return dataView();
});
/* ───── 스스로 고치기: 적용 ───── */
let pendingReload = null;
tools.register({ name: "reload_app", risk: 0, label: () => "🔧 고친 것 적용 준비 중",
  description: "비서 앱 파일(index.html·vn.js·vn.css·main.js 등)을 고친 뒤 꼭 부름. 문법 검사를 하고, 이 대답이 끝나면 화면을 새로 고치거나(화면 파일) 앱을 다시 켜서(그 밖의 파일) 적용함. 오류가 있으면 적용하지 않고 알려 줌 → 고쳐서 다시 부를 것.",
  inputSchema: { type: "object", properties: { what: { type: "string", description: "무엇을 고쳤는지 한 줄" } } } },
async (a) => {
  const errs = sm.checkSyntax();
  if (errs.length) throw new Error("문법 오류가 있어서 적용하지 않았어요. 고친 뒤 다시 부르세요:\n" + errs.join("\n"));
  const c = sm.changed();
  if (!c.files.length) return "바뀐 파일이 없어요.";
  pendingReload = { kind: c.main ? "relaunch" : "reload", what: a.what || "" };
  return `검사 통과. 이 대답이 끝나면 ${c.main ? "앱을 다시 켜서" : "화면을 새로 고쳐서"} 적용돼요 (바뀐 파일: ${c.files.join(", ")}). 교주에게 무엇을 바꿨는지 짧게 말해 주세요. 마음에 안 들면 「설정 → 고친 것 되돌리기」 로 돌아갈 수 있어요.`;
});
function applyReload() {
  const r = pendingReload; pendingReload = null; if (!r) return;
  if (r.kind === "relaunch") {
    if (engine) engine.stop(); saveNow();
    app.relaunch({ args: process.argv.slice(1).filter((x) => x !== "--hidden" && x !== "--resumed").concat("--resumed") });
    app.exit(0);
  } else if (win) win.webContents.reload();
}
function undoSelfEdits(which) { // 설정 버튼: 이번 고치기 전 / 처음 설치 상태
  const from = which === "original" ? sm.original() : sm.latest();
  if (!from || !require("fs").existsSync(from)) return false;
  sm.restore(from); pendingReload = { kind: "relaunch" }; setTimeout(applyReload, 300); return true;
}
ipcMain.handle("selfmod", (e, m) => {
  if (m === "apply") { applyReload(); return true; }
  if (m === "undo" || m === "original") return undoSelfEdits(m);
  if (m === "info") return { latest: sm.latest(), original: require("fs").existsSync(sm.original()), changed: sm.changed().files };
  return null;
});
ipcMain.on("win", (e, m) => {
  if (m === "min") win.minimize(); else if (m === "hide") win.hide(); else if (m === "max") win.isMaximized() ? win.unmaximize() : win.maximize();
  else if (m === "full") win.setFullScreen(!win.isFullScreen()); else if (m === "quit") { quitting = true; app.quit(); }
});
ipcMain.on("open", (e, what) => { // 설치·로그인 도와주기
  const win32 = process.platform === "win32";
  if (what === "install") {
    if (win32) spawn("cmd.exe", [`/d /s /c "start "Claude Code 설치" powershell -NoExit -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex""`], { detached: true, windowsHide: false, windowsVerbatimArguments: true });
    else shell.openExternal("https://code.claude.com/docs/en/setup");
  } else if (what === "login") {
    const bin = st && st.bin ? st.bin : "claude";
    // 따옴표가 \" 로 바뀌지 않게 명령줄을 그대로 넘김 (start 첫 따옴표 = 창 제목)
    if (win32) spawn("cmd.exe", [`/d /s /c "start "Claude 로그인" cmd /k ""${bin}" auth login""`], { detached: true, windowsHide: false, windowsVerbatimArguments: true });
    else spawn("osascript", ["-e", `tell app "Terminal" to do script "${bin} auth login"`], { detached: true });
  } else if (what === "docs") shell.openExternal("https://code.claude.com/docs/en/setup");
  else if (what === "usage") shell.openExternal("https://claude.ai/settings/usage");
  else if (what === "connectors") shell.openExternal("https://claude.ai/settings/connectors");
  else if (what === "folder") shell.openPath(app.getPath("userData"));
});
ipcMain.handle("battery", () => null);
function publicCfg() {
  const { sessions, reminders, todos, undo, history, affDay, winBounds, ...rest } = cfg;
  return rest;
}

/* ───── 시작 ───── */
app.whenReady().then(async () => {
  load();
  tools.useStore(cfg, save);
  tools.setBattery(async () => (win ? win.webContents.executeJavaScript("navigator.getBattery ? navigator.getBattery().then(b => ({ level: b.level, charging: b.charging })) : null") : null));
  await startBridge();
  createWindow(); makeTray(); setHotkey(); setAutostart();
  setInterval(remindTick, 15000); remindTick();
  if (process.env.SEC_TEST) setTimeout(() => require(process.env.SEC_TEST)({ win, cfg, sendAI, approve, tools, addAff, ui, getEngine: () => engine, save }), 500);
});
app.on("second-instance", showWin);
app.on("before-quit", () => { quitting = true; if (engine) engine.stop(); saveNow(); });
app.on("will-quit", () => globalShortcut.unregisterAll());
app.on("window-all-closed", (e) => e.preventDefault && e.preventDefault());
