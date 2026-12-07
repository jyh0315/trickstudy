/* 트릭스터디 펫 (데스크톱) — 메인 프로세스
   사도 한 명 = 작은 투명 창 하나. 창 위치(걷기·끌기·던지기·떨어지기·다른 창 위에 올라가기)는 여기서 계산하고,
   그림·표정·대사·입력은 각 창(pet.js)이 맡음. 설정은 userData/config.json 에 저장. */
"use strict";
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, powerMonitor, globalShortcut, nativeImage, shell } = require("electron");
const path = require("path"), fs = require("fs"), vm = require("vm");
const { spawn } = require("child_process");

const APP_NAME = "트릭스터디 펫";
app.setName(APP_NAME);
// 한글 이름이면 저장 폴더가 엉뚱한 곳(설정 폴더 바로 아래)이 되는 경우가 있어서 따로 정해 둠
app.setPath("userData", path.join(app.getPath("appData"), "TrickstudyPet"));
if (process.platform === "win32") app.setAppUserModelId("com.trickstudy.pet");
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

/* ───── 데이터 (사도 이름·말투·사도끼리 대화) ───── */
const DATA = (() => {
  const c = { console }; vm.createContext(c);
  for (const f of ["sado-data.js", "sado-voice.js", "lines.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "data", f), "utf8"), c, { filename: f });
  vm.runInContext("this.PET_DATA = PET_DATA; this.SADO_TALKS = SADO_TALKS; this.lineFor = lineFor;", c);
  return c;
})();
const PET_DATA = DATA.PET_DATA;
const nameOf = (id) => (PET_DATA[id] || {}).n || id;

/* ───── 설정 ───── */
const CFG_FILE = () => path.join(app.getPath("userData"), "config.json");
const DEF = {
  pets: [{ id: "erpin", skin: 0 }], // 첫 번째 = 대표 사도, 최대 3명
  size: "m", speed: 1, walk: true, climb: true, talk: "normal", sound: true, volume: 40,
  sleepMin: 5, chime: true, battery: true, autostart: false, hotkey: true, display: "primary",
  aff: {}, firstRun: true,
};
let cfg = load();
function load() {
  try { const j = JSON.parse(fs.readFileSync(CFG_FILE(), "utf8")); delete j.focus; return { ...DEF, ...j }; } catch (e) { return JSON.parse(JSON.stringify(DEF)); }
}
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { fs.mkdirSync(path.dirname(CFG_FILE()), { recursive: true }); fs.writeFileSync(CFG_FILE(), JSON.stringify(cfg, null, 1)); } catch (e) { /* 저장 실패는 무시 */ } }, 400); }

/* 창 크기 (가로, 세로) — 위쪽 25% 정도는 말풍선 자리 */
const SIZES = { s: [170, 200], m: [225, 265], l: [295, 345], xl: [375, 440] };
const SPEED = 55; // px/초 (보통)
const G = 2200;   // 중력 px/초²
const TALK_CD = { quiet: 360000, normal: 100000, chatty: 40000 };

/* ───── 다른 창들 (위에 올라설 발판) ─────
   윈도우: PowerShell 로 화면에 보이는 창 목록을 0.4초마다 받음 (맨 위 창부터)
   맥: osascript(JXA) 로 CGWindowList 를 받음 (창 위치만 — 권한 필요 없음)
   목록: [{ id, x, y, w, h }] (Electron 좌표 = DIP) */
let wins = [], winProc = null, winOk = false;
const WIN_PS = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @"
using System; using System.Text; using System.Runtime.InteropServices;
public static class TPW {
  delegate bool EP(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EP f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out R r, int s);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  public struct R { public int L, T, Ri, B; }
  public static void Dpi() { try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch {} }
  public static string List(uint skip) {
    var sb = new StringBuilder("["); bool first = true;
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h) || IsIconic(h)) return true;
      int ex = GetWindowLong(h, -20); if ((ex & 0x80) != 0) return true;
      int cl; if (DwmGetWindowAttribute(h, 14, out cl, 4) == 0 && cl != 0) return true;
      uint pid; GetWindowThreadProcessId(h, out pid); if (pid == skip) return true;
      var c = new StringBuilder(64); GetClassName(h, c, 64); var cn = c.ToString();
      if (cn == "Shell_TrayWnd" || cn == "Shell_SecondaryTrayWnd" || cn == "Progman" || cn == "WorkerW") return true;
      R r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) return true;
      if (r.Ri - r.L < 120 || r.B - r.T < 50) return true;
      sb.Append(first ? "" : ",").Append("[").Append(h.ToInt64()).Append(",").Append(r.L).Append(",").Append(r.T).Append(",").Append(r.Ri - r.L).Append(",").Append(r.B - r.T).Append(",").Append(IsZoomed(h) ? 1 : 0).Append("]");
      first = false; return true;
    }, IntPtr.Zero);
    return sb.Append("]").ToString();
  }
}
"@
[TPW]::Dpi()
$skip = [uint32]$args[0]; $parent = [int]$args[1]
while ($true) {
  [Console]::Out.WriteLine([TPW]::List($skip)); [Console]::Out.Flush()
  Start-Sleep -Milliseconds 400
  if (-not (Get-Process -Id $parent -ErrorAction SilentlyContinue)) { exit }
}
`;
const MAC_JXA = `
ObjC.import('CoreGraphics'); ObjC.import('Foundation');
function run(argv) {
  const skip = +argv[0], out = $.NSFileHandle.fileHandleWithStandardOutput;
  while (true) {
    const ref = $.CGWindowListCopyWindowInfo(1 | 16, 0);
    const list = ObjC.deepUnwrap(ObjC.castRefToObject(ref)) || [];
    const res = [];
    for (const w of list) {
      if (w.kCGWindowLayer !== 0 || w.kCGWindowOwnerPID === skip || (w.kCGWindowAlpha !== undefined && w.kCGWindowAlpha < 0.1)) continue;
      const b = w.kCGWindowBounds; if (!b || b.Width < 120 || b.Height < 50) continue;
      res.push([w.kCGWindowNumber, b.X, b.Y, b.Width, b.Height, 0]);
    }
    out.writeData($(JSON.stringify(res) + "\\n").dataUsingEncoding($.NSUTF8StringEncoding));
    delay(0.4);
    if ($.NSRunningApplication.runningApplicationWithProcessIdentifier(+argv[1]).isNil()) return;
  }
}`;
function startWindowWatch() {
  stopWindowWatch();
  if (!cfg.climb) return;
  let cmd, args, file;
  try {
    if (process.platform === "win32") {
      file = path.join(app.getPath("userData"), "windows.ps1"); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, "﻿" + WIN_PS);
      cmd = "powershell.exe"; args = ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file, String(process.pid), String(process.pid)];
    } else if (process.platform === "darwin") {
      file = path.join(app.getPath("userData"), "windows.js"); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, MAC_JXA);
      cmd = "/usr/bin/osascript"; args = ["-l", "JavaScript", file, String(process.pid), String(process.pid)];
    } else return;
    winProc = spawn(cmd, args, { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
  } catch (e) { winProc = null; return; }
  let buf = "";
  winProc.stdout.on("data", (d) => {
    buf += d.toString("utf8");
    let i; while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith("[")) continue;
      try {
        wins = JSON.parse(line).map(([id, x, y, w, h, max]) => {
          let r = { x, y, width: w, height: h };
          if (process.platform === "win32") r = screen.screenToDipRect(null, r);
          return { id, x: r.x, y: r.y, w: r.width, h: r.height, max: !!max };
        });
        winOk = true;
      } catch (e) { /* 한 줄 깨짐은 무시 */ }
    }
  });
  winProc.on("exit", () => { winProc = null; wins = []; });
}
function stopWindowWatch() { if (winProc) { try { winProc.kill(); } catch (e) { /* 무시 */ } winProc = null; } wins = []; }
const winById = (id) => wins.find((w) => w.id === id);
// 위쪽 모서리가 (x 에서) 다른 창에 안 가려졌는지 — wins 는 맨 위 창부터
function edgeVisible(w, x) {
  for (const o of wins) { if (o === w) return true; if (x >= o.x && x <= o.x + o.w && w.y - 2 >= o.y && w.y - 2 <= o.y + o.h) return false; }
  return true;
}
// 사도가 설 수 있는 창 (화면 위쪽에 머리가 들어갈 자리가 있어야 함)
function standable(w, p, x) {
  if (w.max) return false;
  const d = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(w.y) }), wa = d.workArea;
  if (w.y - p.h < wa.y - p.h * 0.25 || w.y > wa.y + wa.height - 40) return false;
  if (x < w.x + 12 || x > w.x + w.w - 12) return false;
  return edgeVisible(w, x);
}

/* ───── 펫들 ───── */
const pets = []; // { win, id, skin, x, y, w, h, vx, vy, dir, mode, target, until, hop, ready, sleeping, plat, ... }
let hidden = false, hideUntil = 0, tray = null, settingsWin = null;

function displayFor(p) { return screen.getDisplayNearestPoint({ x: Math.round(p.x + p.w / 2), y: Math.round(p.y + p.h / 2) }); }
function spawnDisplay() {
  if (cfg.display !== "primary") { const d = screen.getAllDisplays().find((x) => String(x.id) === String(cfg.display)); if (d) return d; }
  return screen.getPrimaryDisplay();
}
const floorOf = (p, d) => { const wa = (d || displayFor(p)).workArea; return wa.y + wa.height - p.h; };

function makePet(i) {
  const spec = cfg.pets[i];
  const [w, h] = SIZES[cfg.size] || SIZES.m;
  const wa = spawnDisplay().workArea;
  const p = {
    i, id: spec.id, skin: spec.skin || 0, w, h, vx: 0, vy: 0, dir: Math.random() < 0.5 ? 1 : -1,
    x: wa.x + Math.round(Math.random() * Math.max(0, wa.width - w)), y: wa.y + wa.height - h,
    mode: "idle", until: 0, hop: 0, hopY: 0, ready: false, sleeping: false, busyUntil: 0, lastTalk: Date.now(), meetAt: 0, maxY: 0, hist: [], shown: [-1, -1], plat: null,
  };
  const win = new BrowserWindow({
    width: w, height: h, x: p.x, y: p.y, transparent: true, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, focusable: false, show: false, backgroundColor: "#00000000",
    title: APP_NAME, roundedCorners: false, thickFrame: false,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required", spellcheck: false },
  });
  p.win = win;
  win.setAlwaysOnTop(true, "screen-saver");
  if (process.platform === "darwin") win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, "pet.html"), { query: { i: String(i) } });
  win.once("ready-to-show", () => { if (!hidden) win.showInactive(); });
  win.on("closed", () => { p.win = null; });
  return p;
}
function petInit(p) {
  return { i: p.i, id: p.id, skin: p.skin, name: nameOf(p.id), lead: p.i === 0, dir: p.dir, aff: cfg.aff[p.id] || 0, sound: cfg.sound, volume: cfg.volume, talk: cfg.talk, battery: cfg.battery, firstRun: cfg.firstRun && p.i === 0 };
}
function send(p, m) { if (p && p.win && !p.win.isDestroyed()) p.win.webContents.send("pet", m); }
const lead = () => pets[0];

function buildPets() {
  for (const p of pets.splice(0)) if (p.win && !p.win.isDestroyed()) p.win.destroy();
  cfg.pets = cfg.pets.filter((s) => PET_DATA[s.id]).slice(0, 3);
  if (!cfg.pets.length) cfg.pets = [{ id: "erpin", skin: 0 }];
  cfg.pets.forEach((_, i) => pets.push(makePet(i)));
}
function rebuildOne(i) {
  const old = pets[i]; if (!old) return buildPets();
  const keep = { x: old.x, dir: old.dir };
  if (old.win && !old.win.isDestroyed()) old.win.destroy();
  const p = makePet(i); p.x = keep.x; p.dir = keep.dir; p.y = floorOf(p); pets[i] = p; place(p, true);
}

/* ───── 움직임 ───── */
function setDir(p, d) { if (d !== p.dir) { p.dir = d; send(p, { dir: d }); } }
function setWalk(p, on) { if (p.walking !== on) { p.walking = on; send(p, { walk: on }); } }
const busy = (p) => Date.now() < p.busyUntil;
// 지금 서 있는 곳에서 걸을 수 있는 범위 (창 위면 그 창의 위쪽 모서리)
function walkRange(p) {
  if (p.plat) { const w = winById(p.plat); if (w) return [w.x + 12 - p.w / 2, w.x + w.w - 12 - p.w / 2]; }
  const wa = displayFor(p).workArea; return [wa.x, wa.x + wa.width - p.w];
}
function choose(p, now) {
  p.hopY = 0;
  if (p.sleeping || !cfg.walk) { p.mode = "idle"; p.until = now + 4000 + Math.random() * 4000; setWalk(p, false); maybeTalk(p); return; }
  const r = Math.random();
  if (cfg.climb && r < 0.16 && tryJumpUp(p)) return;          // 근처 창 위로 폴짝
  if (p.plat && r < 0.26) { walkOff(p); return; }               // 창 끝까지 걸어가서 뛰어내림
  if (r < 0.6) {
    const [minX, maxX] = walkRange(p);
    p.mode = "walk";
    let t = minX + Math.random() * Math.max(0, maxX - minX);
    if (Math.abs(t - p.x) < 50) t = p.x < (minX + maxX) / 2 ? p.x + 160 : p.x - 160;
    p.target = Math.min(maxX, Math.max(minX, t));
    setDir(p, p.target > p.x ? 1 : -1); setWalk(p, true);
  } else {
    p.mode = "idle"; p.until = now + 3000 + Math.random() * 6000; setWalk(p, false);
    maybeTalk(p);
  }
}
function walkOff(p) {
  const w = winById(p.plat); if (!w) return;
  const d = Math.random() < 0.5 ? -1 : 1;
  p.mode = "walk"; p.target = d > 0 ? w.x + w.w + 10 - p.w / 2 : w.x - 10 - p.w / 2; p.offEdge = true;
  setDir(p, d); setWalk(p, true);
}
// 가까운 창 위쪽 모서리로 뛰어오르기
function tryJumpUp(p) {
  if (!wins.length) return false;
  const cx = p.x + p.w / 2, bottom = p.y + p.h, opts = [];
  for (const w of wins) {
    const up = bottom - w.y; if (up < 60 || up > 380) continue;
    for (const tx of [w.x + 40, w.x + w.w / 2, w.x + w.w - 40]) {
      if (Math.abs(tx - cx) > 420 || !standable(w, p, tx)) continue;
      opts.push({ w, tx, up });
    }
  }
  if (!opts.length) return false;
  const o = opts[Math.floor(Math.random() * opts.length)];
  jumpTo(p, o.tx, o.up);
  return true;
}
function jumpTo(p, tx, up) {
  const vy0 = -Math.sqrt(2 * G * (up + 70));
  const t = (-vy0 + Math.sqrt(Math.max(0, vy0 * vy0 - 2 * G * up))) / G;
  p.vx = (tx - (p.x + p.w / 2)) / Math.max(0.2, t); p.vy = vy0; p.maxY = p.y; p.plat = null;
  p.mode = "fall"; p.jumping = true; setWalk(p, false); setDir(p, p.vx >= 0 ? 1 : -1);
  send(p, { event: "jump" });
}
function maybeTalk(p) {
  const now = Date.now();
  if (p.sleeping || now - p.lastTalk < (TALK_CD[cfg.talk] || TALK_CD.normal) || Math.random() < 0.4) return;
  p.lastTalk = now; send(p, { event: "chat" });
}
function place(p, force) {
  if (!p.win || p.win.isDestroyed()) return;
  const x = Math.round(p.x), y = Math.round(p.y - p.hopY);
  if (!force && x === p.shown[0] && y === p.shown[1]) return;
  p.shown = [x, y];
  try { p.win.setBounds({ x, y, width: p.w, height: p.h }); } catch (e) { /* 창이 닫히는 중 */ }
}
function startFall(p) { p.mode = "fall"; p.vx = p.vx || 0; p.vy = Math.max(0, p.vy || 0); p.maxY = p.y; p.plat = null; setWalk(p, false); }
let last = Date.now();
function tick() {
  const now = Date.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (hidden) return;
  const cur = screen.getCursorScreenPoint();
  for (const p of pets) {
    if (!p.win || !p.ready) continue;
    const d = displayFor(p), wa = d.workArea, floor = floorOf(p, d);
    if (p.mode === "grab") {
      p.x = cur.x - p.gx; p.y = cur.y - p.gy;
      p.hist.push({ t: now, x: cur.x, y: cur.y }); while (p.hist.length && now - p.hist[0].t > 100) p.hist.shift();
      place(p); continue;
    }
    if (p.mode === "fall") { fallTick(p, dt, now, wa, floor); place(p); continue; }
    // 서 있는 곳 확인: 창 위면 창을 따라 움직이고, 창이 없어지거나 끝을 벗어나면 떨어짐
    if (p.plat) {
      const w = winById(p.plat), cx = p.x + p.w / 2;
      if (!w || w.max || cx < w.x - 4 || cx > w.x + w.w + 4) { p.vx = p.offEdge ? p.dir * SPEED * cfg.speed * 1.5 : 0; startFall(p); if (p.offEdge) { p.offEdge = false; send(p, { event: "hop" }); } place(p); continue; }
      if (p.platX != null && w.x !== p.platX) p.x += w.x - p.platX;
      p.platX = w.x; p.y = w.y - p.h;
    } else if (Math.abs(p.y - floor) > 2) { startFall(p); continue; }
    if (p.mode === "chase") { chaseTick(p, cur, dt, now); place(p); continue; }
    if (p.mode === "meet") { if (now > p.until) { p.mode = "idle"; p.until = now + 1500; } place(p); continue; }
    if (busy(p)) { if (p.walking) setWalk(p, false); p.hopY = 0; place(p); continue; }
    if (p.mode === "walk") {
      p.x += SPEED * cfg.speed * dt * p.dir; p.hop += dt * 9 * Math.max(0.8, cfg.speed); p.hopY = Math.abs(Math.sin(p.hop)) * 6;
      const [minX, maxX] = p.offEdge ? [-1e9, 1e9] : walkRange(p);
      if ((p.dir > 0 && p.x >= p.target) || (p.dir < 0 && p.x <= p.target) || p.x <= minX || p.x >= maxX) { p.x = Math.min(maxX, Math.max(minX, p.x)); p.hop = 0; p.hopY = 0; p.offEdge = false; choose(p, now); }
    } else if (now > p.until) choose(p, now);
    else lookAt(p, cur, now);
    place(p);
  }
  meetCheck(now);
}
function fallTick(p, dt, now, wa, floor) {
  const prevBottom = p.y + p.h;
  p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  p.maxY = Math.min(p.maxY, p.y);
  // 벽: 모든 화면을 합친 범위의 왼쪽·오른쪽 끝에서 튕김
  const all = screen.getAllDisplays().map((x) => x.workArea), L = Math.min(...all.map((a) => a.x)), R = Math.max(...all.map((a) => a.x + a.width)) - p.w;
  if (p.x < L) { p.x = L; if (Math.abs(p.vx) > 250) send(p, { event: "bonk" }); p.vx = -p.vx * 0.55; }
  if (p.x > R) { p.x = R; if (Math.abs(p.vx) > 250) send(p, { event: "bonk" }); p.vx = -p.vx * 0.55; }
  if (p.y < wa.y - p.h * 0.6) { p.y = wa.y - p.h * 0.6; p.vy = Math.abs(p.vy) * 0.4; }
  const land = (y, plat) => {
    const h = y - p.maxY;
    if (p.vy > 1100 && !plat) { p.y = y; p.vy = -p.vy * 0.32; p.vx *= 0.7; return; } // 바닥에선 통 튕김
    p.y = y; p.vx = 0; p.vy = 0; p.mode = "idle"; p.until = now + 2400; p.plat = plat ? plat.id : null; p.platX = plat ? plat.x : null; setWalk(p, false);
    send(p, { event: "land", h: p.jumping ? 0 : Math.round(h), plat: !!plat });
    p.jumping = false;
  };
  // 다른 창 위쪽 모서리에 내려앉기 (떨어지는 중에만 — 아래에서 위로는 통과)
  if (cfg.climb && p.vy > 0 && wins.length) {
    const cx = p.x + p.w / 2, bottom = p.y + p.h;
    for (const w of wins) {
      if (prevBottom <= w.y + 2 && bottom >= w.y && standable(w, p, cx)) { land(w.y - p.h, w); return; }
    }
  }
  if (p.y >= floor) land(floor, null);
}
/* 서 있을 때 마우스 쪽을 봄 */
function lookAt(p, cur, now) {
  if (p.sleeping) return;
  const cx = p.x + p.w / 2, cy = p.y + p.h * 0.45, dx = cur.x - cx, dy = cur.y - cy;
  const near = Math.abs(dx) < 700 && Math.abs(dy) < 600;
  if (near && Math.abs(dx) > 40 && now - (p.flipAt || 0) > 900) { const d = dx > 0 ? 1 : -1; if (d !== p.dir) { p.flipAt = now; setDir(p, d); } }
  if (now - (p.lookAt || 0) > 90) { p.lookAt = now; const v = near ? [Math.round(dx), Math.round(dy)].join() : "off"; if (v !== p.lookV) { p.lookV = v; send(p, { look: near ? { dx, dy } : null }); } }
}

/* ───── 사도끼리 만나면 인사·대화 ───── */
function meetCheck(now) {
  if (pets.length < 2) return;
  for (let a = 0; a < pets.length; a++) for (let b = a + 1; b < pets.length; b++) {
    const A = pets[a], B = pets[b];
    if (!A.ready || !B.ready || A.sleeping || B.sleeping) continue;
    if (!["walk", "idle"].includes(A.mode) || !["walk", "idle"].includes(B.mode) || busy(A) || busy(B)) continue;
    if (now - Math.max(A.meetAt, B.meetAt) < 90000) continue;
    if (Math.abs(A.y - B.y) > 10 || Math.abs((A.x + A.w / 2) - (B.x + B.w / 2)) > A.w * 0.55) continue;
    A.meetAt = B.meetAt = now;
    if (Math.random() < 0.35) continue; // 가끔은 그냥 지나감
    meet(A, B, now);
  }
}
function talkFor(a, b) {
  const t = (DATA.SADO_TALKS || []).filter((x) => { const ids = new Set(x.map((l) => l[0])); return ids.has(a) && ids.has(b) && ids.size === 2; });
  return t.length ? t[Math.floor(Math.random() * t.length)] : null;
}
function meet(A, B, now) {
  const talk = talkFor(A.id, B.id);
  const lines = talk ? talk.map(([id, t]) => [id === A.id ? A : B, t]) : [[A, DATA.lineFor(A.id, "hello", { n: nameOf(B.id) })], [B, DATA.lineFor(B.id, "hello", { n: nameOf(A.id) })]];
  for (const p of [A, B]) { p.mode = "meet"; p.until = now + lines.length * 2700 + 1500; setWalk(p, false); }
  const ax = A.x + A.w / 2, bx = B.x + B.w / 2;
  setDir(A, bx >= ax ? 1 : -1); setDir(B, ax > bx ? 1 : -1);
  lines.forEach(([p, t], k) => setTimeout(() => send(p, { say: t, react: k === lines.length - 1 ? "happy" : "talk", ms: 2600 }), k * 2700));
}

/* ───── 끌기·던지기 (pet.js 에서 신호) ───── */
function grab(p, gx, gy) {
  p.mode = "grab"; p.gx = gx; p.gy = gy; p.hist = []; p.hopY = 0; p.plat = null; setWalk(p, false);
  if (chase && chase.p === p) endChase(false, true);
}
function drop(p) {
  if (p.mode !== "grab") return;
  const h = p.hist; let vx = 0, vy = 0;
  if (h.length >= 2) { const a = h[0], b = h[h.length - 1], dt = Math.max(0.016, (b.t - a.t) / 1000); vx = (b.x - a.x) / dt; vy = (b.y - a.y) / dt; }
  const lim = 2600; vx = Math.max(-lim, Math.min(lim, vx)); vy = Math.max(-lim, Math.min(lim, vy));
  p.vx = vx; p.vy = vy; p.maxY = p.y; p.mode = "fall"; p.jumping = false;
  if (Math.hypot(vx, vy) > 900) send(p, { event: "throw" });
}

/* ───── 잡기 놀이 (사도가 마우스를 쫓아옴) ───── */
let chase = null;
function startChase(p) {
  if (hidden) show();
  p = p || lead(); if (!p || chase || p.mode === "fall" || p.mode === "grab") return;
  chase = { p, end: Date.now() + 20000 };
  p.sleeping = false; p.mode = "chase"; send(p, { event: "chaseStart" });
}
function chaseTick(p, cur, dt, now) {
  if (!chase || chase.p !== p) { p.mode = "idle"; return; }
  const cx = p.x + p.w / 2, dx = cur.x - cx;
  const inside = cur.x > p.x + p.w * 0.2 && cur.x < p.x + p.w * 0.8 && cur.y > p.y + p.h * 0.3 && cur.y < p.y + p.h;
  if (inside) return endChase(true);
  if (now > chase.end) return endChase(false);
  const [minX, maxX] = walkRange(p);
  if (Math.abs(dx) > 8) {
    setDir(p, dx > 0 ? 1 : -1); setWalk(p, true);
    p.x += Math.sign(dx) * Math.min(Math.abs(dx), SPEED * 3.2 * dt); p.hop += dt * 16; p.hopY = Math.abs(Math.sin(p.hop)) * 9;
    p.x = Math.max(minX, Math.min(maxX, p.x));
  } else { p.hopY = 0; setWalk(p, false); }
}
function endChase(won, quiet) {
  if (!chase) return; const p = chase.p; chase = null;
  p.hopY = 0; p.mode = "idle"; p.until = Date.now() + 3500; setWalk(p, false);
  if (!quiet) { send(p, { event: won ? "caught" : "chaseEnd" }); addAff(p.id, won ? 3 : 1); }
}

/* ───── 호감도 ───── */
function addAff(id, n) {
  cfg.aff[id] = (cfg.aff[id] || 0) + n; save();
  for (const p of pets) if (p.id === id) send(p, { aff: cfg.aff[id] });
}

/* ───── 시간·컴퓨터 상태에 반응 ───── */
let idleSleep = false, lastMin = -1, sleptAt = 0;
function sysTick() {
  const now = Date.now(), d = new Date();
  if (d.getMinutes() !== lastMin) { // 정각 알림
    lastMin = d.getMinutes();
    if (lastMin === 0 && cfg.chime && !hidden && lead() && !lead().sleeping) send(lead(), { event: "chime", h: d.getHours() });
  }
  if (cfg.sleepMin > 0) { // 컴퓨터를 오래 안 쓰면 잠듦 → 돌아오면 인사
    let idle = 0; try { idle = powerMonitor.getSystemIdleTime(); } catch (e) { /* 무시 */ }
    if (!idleSleep && idle >= cfg.sleepMin * 60 && !chase) { idleSleep = true; sleptAt = now; for (const p of pets) sleepPet(p, true); }
    else if (idleSleep && idle < 3) { idleSleep = false; for (const p of pets) wakePet(p, false); if (now - sleptAt > 60000) setTimeout(() => send(lead(), { event: "back" }), 700); }
  }
  if (hideUntil && now > hideUntil) show();
  for (const p of pets) if (p.win && !p.win.isDestroyed() && !hidden) try { p.win.setAlwaysOnTop(true, "screen-saver"); } catch (e) { /* 무시 */ }
  if (cfg.climb && !winProc && (process.platform === "win32" || process.platform === "darwin") && now - (sysTick.retry || 0) > 60000) { sysTick.retry = now; startWindowWatch(); }
}
function sleepPet(p, quiet) { p.sleeping = true; if (p.mode !== "fall") p.mode = "idle"; setWalk(p, false); send(p, { event: "sleep", quiet: !!quiet }); }
function wakePet(p, talk) { if (!p.sleeping) return; p.sleeping = false; p.until = Date.now() + 2500; send(p, { event: "wake", talk: !!talk }); }

/* ───── 숨기기·보이기 ───── */
function hide(ms) {
  hidden = true; hideUntil = ms ? Date.now() + ms : 0;
  for (const p of pets) if (p.win && !p.win.isDestroyed()) p.win.hide();
  refreshMenus();
}
function show() {
  hidden = false; hideUntil = 0;
  for (const p of pets) if (p.win && !p.win.isDestroyed()) { p.win.showInactive(); place(p, true); }
  setTimeout(() => send(lead(), { event: "appear" }), 400);
  refreshMenus();
}
const toggle = () => (hidden ? show() : hide());

/* ───── 메뉴 (트레이 · 사도 오른쪽 클릭) ───── */
function affLevel(pts) { const L = DATA.lineFor.AFF || [0]; let lv = 1; L.forEach((need, i) => { if (pts >= need) lv = i + 1; }); return lv; }
function commonMenu() {
  return [
    { label: "🏃 잡기 놀이", click: () => startChase() },
    { label: "🚶 돌아다니기", type: "checkbox", checked: cfg.walk, click: (it) => setCfg({ walk: it.checked }) },
    { label: "🪟 다른 창 위에 올라가기", type: "checkbox", checked: cfg.climb, visible: process.platform !== "linux", click: (it) => setCfg({ climb: it.checked }) },
    { label: "크기", submenu: [["s", "작게"], ["m", "보통"], ["l", "크게"], ["xl", "아주 크게"]].map(([v, l]) => ({ label: l, type: "radio", checked: cfg.size === v, click: () => setCfg({ size: v }) })) },
    { label: "🔊 목소리", type: "checkbox", checked: cfg.sound, click: (it) => setCfg({ sound: it.checked }) },
    { label: "숨기기", submenu: [
      { label: hidden ? "다시 보이기" : "지금 숨기기", accelerator: cfg.hotkey ? "CommandOrControl+Alt+P" : undefined, click: toggle },
      { label: "30분 동안 숨기기", click: () => hide(30 * 60000) },
      { label: "1시간 동안 숨기기", click: () => hide(60 * 60000) },
    ] },
    { type: "separator" },
    { label: "⚙️ 설정 · 사도 바꾸기…", click: () => openSettings() },
    { label: "종료", click: () => app.quit() },
  ];
}
function petMenu(p) {
  const head = [
    { label: `${nameOf(p.id)}  💗 Lv.${affLevel(cfg.aff[p.id] || 0)}`, enabled: false },
    { label: "🤚 쓰다듬기", click: () => send(p, { act: "pat" }) },
    p.sleeping ? { label: "☀️ 깨우기", click: () => wakePet(p, true) } : { label: "🌙 재우기", click: () => sleepPet(p) },
  ];
  if (p.i > 0) head.push({ label: `👋 ${nameOf(p.id)} 돌려보내기`, click: () => { cfg.pets.splice(p.i, 1); save(); buildPets(); } });
  else if (cfg.pets.length < 3) head.push({ label: "👭 친구 부르기…", click: () => openSettings("friends") });
  return Menu.buildFromTemplate([...head, { type: "separator" }, ...commonMenu()]);
}
function trayMenu() {
  return Menu.buildFromTemplate([{ label: hidden ? "👀 사도 보이기" : "🙈 사도 숨기기", click: toggle }, { type: "separator" }, ...commonMenu()]);
}
function refreshMenus() { if (tray) tray.setContextMenu(trayMenu()); }

/* ───── 설정 창 ───── */
function openSettings(tab) {
  if (settingsWin && !settingsWin.isDestroyed()) { settingsWin.show(); settingsWin.focus(); if (tab) settingsWin.webContents.send("tab", tab); return; }
  settingsWin = new BrowserWindow({
    width: 860, height: 680, minWidth: 640, minHeight: 520, title: `${APP_NAME} 설정`, icon: iconPath(), autoHideMenuBar: true, backgroundColor: "#fff8e6",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false },
  });
  settingsWin.setMenu(null);
  settingsWin.loadFile(path.join(__dirname, "settings.html"), { query: { tab: tab || "" } });
  settingsWin.on("closed", () => { settingsWin = null; });
}
function setCfg(patch) {
  const old = { ...cfg, pets: cfg.pets.map((s) => ({ ...s })) };
  Object.assign(cfg, patch); save();
  if ("autostart" in patch) applyAutostart();
  if ("hotkey" in patch) applyHotkey();
  if ("climb" in patch) { if (cfg.climb) startWindowWatch(); else { stopWindowWatch(); for (const p of pets) if (p.plat) startFall(p); } }
  if ("pets" in patch || patch.size !== undefined && patch.size !== old.size || "display" in patch && patch.display !== old.display) {
    const same = old.pets.length === cfg.pets.length && cfg.pets.every((s, i) => i === 0 || (s.id === old.pets[i].id && s.skin === old.pets[i].skin));
    if (same && patch.size === undefined && !("display" in patch) && pets.length === cfg.pets.length) cfg.pets.forEach((s, i) => { if (s.id !== old.pets[i].id || s.skin !== old.pets[i].skin) rebuildOne(i); });
    else buildPets();
  }
  for (const p of pets) send(p, { cfg: { sound: cfg.sound, volume: cfg.volume, talk: cfg.talk, battery: cfg.battery } });
  refreshMenus();
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send("cfg", publicCfg());
}
function publicCfg() { return { ...cfg, winOk, platform: process.platform, displays: screen.getAllDisplays().map((d, i) => ({ id: String(d.id), label: `${i + 1}번 화면 (${d.size.width}×${d.size.height})${d.id === screen.getPrimaryDisplay().id ? " · 주 화면" : ""}` })), version: app.getVersion() }; }
function applyAutostart() { try { app.setLoginItemSettings({ openAtLogin: !!cfg.autostart, openAsHidden: true }); } catch (e) { /* 지원 안 함 */ } }
function applyHotkey() {
  globalShortcut.unregisterAll();
  if (cfg.hotkey) try { globalShortcut.register("CommandOrControl+Alt+P", toggle); } catch (e) { /* 이미 다른 프로그램이 씀 */ }
}

/* ───── 트릭스터디 사이트에서 보내기 (trickpet://set?id=butter&skin=1&aff=120) ───── */
function handleUrl(u) {
  try {
    const url = new URL(u); if (url.protocol !== "trickpet:") return;
    const id = url.searchParams.get("id"), skin = +url.searchParams.get("skin") || 0, aff = +url.searchParams.get("aff") || 0;
    if (!id || !PET_DATA[id]) return;
    const pp = cfg.pets.map((s) => ({ ...s })); pp[0] = { id, skin: Math.min(skin, PET_DATA[id].skins.length - 1) };
    const dup = pp.findIndex((s, i) => i > 0 && s.id === id); if (dup > 0) pp.splice(dup, 1);
    if (aff > (cfg.aff[id] || 0)) cfg.aff[id] = aff;
    if (hidden) show();
    setCfg({ pets: pp });
    setTimeout(() => send(lead(), { event: "partner" }), 2500);
  } catch (e) { /* 잘못된 주소 */ }
}
app.on("open-url", (e, u) => { e.preventDefault(); if (app.isReady()) handleUrl(u); else app.once("ready", () => setTimeout(() => handleUrl(u), 1500)); });
app.on("second-instance", (e, argv) => { const u = argv.find((a) => /^trickpet:/i.test(a)); if (u) handleUrl(u); else openSettings(); });

/* ───── 윈도우: 시작 메뉴 바로가기 · 바탕화면 바로가기 ───── */
function shortcut(dir) {
  if (process.platform !== "win32" || !app.isPackaged) return false;
  try {
    const lnk = path.join(dir, `${APP_NAME}.lnk`);
    return shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? "replace" : "create", { target: process.execPath, cwd: path.dirname(process.execPath), appUserModelId: "com.trickstudy.pet", description: "트릭스터디 사도가 바탕화면을 돌아다녀요", icon: process.execPath, iconIndex: 0 });
  } catch (e) { return false; }
}
const startMenuDir = () => path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs");

/* ───── IPC ───── */
ipcMain.on("pet", (e, m) => {
  const p = pets.find((x) => x.win && !x.win.isDestroyed() && x.win.webContents === e.sender); if (!p) return;
  if (m.ready) { p.ready = true; place(p, true); }
  if ("interactive" in m) { try { p.win.setIgnoreMouseEvents(!m.interactive, { forward: true }); } catch (err) { /* 무시 */ } }
  if (m.grab) grab(p, m.grab.x, m.grab.y);
  if (m.drop) drop(p);
  if (m.busy) { p.busyUntil = Date.now() + m.busy; if (p.mode === "walk") { p.mode = "idle"; p.until = Date.now() + m.busy; } setWalk(p, false); }
  if (m.jump && (p.mode === "idle" || p.mode === "walk")) { p.mode = "fall"; p.vx = 0; p.vy = -780; p.maxY = p.y; p.plat = null; p.jumping = true; }
  if (m.aff) addAff(p.id, m.aff);
  if (m.sleep) { p.sleeping = true; if (p.mode !== "fall") p.mode = "idle"; setWalk(p, false); }
  if (m.wake) { p.sleeping = false; p.until = Date.now() + 2500; if (idleSleep) idleSleep = false; }
  if (m.sulk) { p.busyUntil = Date.now() + 15000; setDir(p, -p.dir); }
  if (m.menu) petMenu(p).popup({ window: p.win });
  if (m.seenTip) { cfg.firstRun = false; save(); }
});
ipcMain.handle("init", (e) => { const p = pets.find((x) => x.win && x.win.webContents === e.sender); return p ? petInit(p) : null; });
ipcMain.handle("cfg:get", () => publicCfg());
ipcMain.on("cfg:set", (e, patch) => setCfg(patch));
ipcMain.on("cmd", (e, c) => {
  if (c.chase) startChase();
  if (c.desktopShortcut) { const ok = shortcut(app.getPath("desktop")); if (settingsWin) settingsWin.webContents.send("toast", ok ? "바탕화면에 바로가기를 만들었어요!" : "바로가기를 만들지 못했어요."); }
});

/* ───── 시작 ───── */
const iconPath = () => path.join(__dirname, "icons", process.platform === "win32" ? "icon.ico" : "icon.png");
app.whenReady().then(() => {
  if (!gotLock) return;
  if (process.platform === "darwin" && app.dock) app.dock.hide(); // 독에 안 뜨고 메뉴 막대에만
  if (!app.isDefaultProtocolClient("trickpet")) try { app.setAsDefaultProtocolClient("trickpet"); } catch (e) { /* 무시 */ }
  const ti = nativeImage.createFromPath(path.join(__dirname, "icons", process.platform === "darwin" ? "trayMac.png" : process.platform === "win32" ? "icon.ico" : "tray.png"));
  tray = new Tray(ti.isEmpty() ? nativeImage.createFromPath(path.join(__dirname, "icons", "icon.png")).resize({ width: 16, height: 16 }) : ti);
  tray.setToolTip(`${APP_NAME} — 오른쪽 클릭으로 메뉴`);
  tray.on("click", () => (process.platform === "darwin" ? tray.popUpContextMenu() : toggle()));
  tray.on("double-click", () => openSettings());
  applyAutostart(); applyHotkey(); shortcut(startMenuDir());
  buildPets(); refreshMenus(); startWindowWatch();
  setInterval(tick, 16);
  setInterval(sysTick, 5000);
  powerMonitor.on("resume", () => setTimeout(() => { for (const p of pets) wakePet(p); send(lead(), { event: "resume" }); }, 2500));
  powerMonitor.on("unlock-screen", () => setTimeout(() => { for (const p of pets) wakePet(p); send(lead(), { event: "back" }); }, 1200));
  powerMonitor.on("on-ac", () => send(lead(), { event: "charge" }));
  screen.on("display-removed", () => { for (const p of pets) { const wa = screen.getPrimaryDisplay().workArea; if (!screen.getAllDisplays().some((d) => d.id === displayFor(p).id)) { p.x = wa.x + 50; p.y = wa.y; startFall(p); } } });
  const u = process.argv.find((a) => /^trickpet:/i.test(a)); if (u) setTimeout(() => handleUrl(u), 2500);
  if (process.env.TRICKPET_TEST) require(process.env.TRICKPET_TEST)({ pets, meet, get wins() { return wins; }, set wins(v) { wins = v; }, get cfg() { return cfg; }, send, setCfg, startChase, openSettings, handleUrl, hide, show, sleepPet, wakePet, petMenu, jumpTo, tryJumpUp, get settingsWin() { return settingsWin; } });
});
app.on("window-all-closed", () => { /* 트레이에 남아 있음 */ });
app.on("will-quit", () => { globalShortcut.unregisterAll(); stopWindowWatch(); });
