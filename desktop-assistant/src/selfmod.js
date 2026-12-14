/* 비서가 자기 앱을 고칠 때의 안전장치 (이 파일과 boot.js 는 비서가 고치지 못함)
   - 이번 실행에서 처음 고치기 직전에 코드 파일을 통째로 백업
   - 처음 설치 상태도 한 벌 보관 (설정 → 처음 상태로 되돌리기)
   - 적용(reload) 전에 문법 검사, 켜지다 실패하면 다음 실행 때 자동 복구 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const APP = __dirname;
const LOCKED = new Set(["boot.js", "selfmod.js", "package.json"]);
const RENDERER = new Set(["index.html", "vn.js", "vn.css", "preload.js"]);
const CODE_EXT = /\.(js|css|html|json|txt)$/i;
let UD = "", VER = "", snapThisRun = null;
const startMtime = {};

const inside = (r, d) => { const a = path.resolve(r).toLowerCase(), b = path.resolve(d).toLowerCase(); return a === b || a.startsWith(b + path.sep); };
const isApp = (p) => inside(p, APP);
const isLocked = (p) => isApp(p) && path.dirname(path.resolve(p)).toLowerCase() === APP.toLowerCase() && LOCKED.has(path.basename(p));
// 백업 대상: 앱 폴더 바로 아래 코드 파일 (data·lib 같은 큰 폴더는 제외, 대신 data 안의 .js 는 포함)
function codeFiles() {
  const out = [];
  for (const f of fs.readdirSync(APP)) if (CODE_EXT.test(f) && fs.statSync(path.join(APP, f)).isFile()) out.push(f);
  const D = path.join(APP, "data");
  if (fs.existsSync(D)) for (const f of fs.readdirSync(D)) if (/\.js$/.test(f)) out.push("data/" + f);
  return out;
}
const bdir = () => path.join(UD, "app-backup");
function copyCode(to) {
  for (const f of codeFiles()) { const t = path.join(to, f); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(APP, f), t); }
}
function init(userData, version) {
  UD = userData; VER = version;
  for (const f of codeFiles()) try { startMtime[f] = fs.statSync(path.join(APP, f)).mtimeMs; } catch (e) { /* 무시 */ }
  const orig = path.join(bdir(), "original-" + VER);
  if (!fs.existsSync(orig)) { try { copyCode(orig); } catch (e) { /* 무시 */ } }
}
function snapshot() { // 이번 실행에서 처음 고치기 직전 1번
  if (snapThisRun) return snapThisRun;
  const d = path.join(bdir(), new Date().toISOString().replace(/[:.]/g, "-") + "_v" + VER);
  copyCode(d); snapThisRun = d;
  // 오래된 백업 정리 (최근 8개만)
  const all = fs.readdirSync(bdir()).filter((x) => /^\d{4}-/.test(x)).sort();
  for (const x of all.slice(0, Math.max(0, all.length - 8))) fs.rmSync(path.join(bdir(), x), { recursive: true, force: true });
  return d;
}
function restore(from) {
  if (!from || !fs.existsSync(from)) return false;
  const walk = (d, rel = "") => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), r = rel ? rel + "/" + f : f; if (fs.statSync(p).isDirectory()) walk(p, r); else if (!LOCKED.has(r)) { fs.mkdirSync(path.dirname(path.join(APP, r)), { recursive: true }); fs.copyFileSync(p, path.join(APP, r)); } } };
  walk(from); return true;
}
const latest = () => { try { const a = fs.readdirSync(bdir()).filter((x) => /^\d{4}-/.test(x) && x.endsWith("_v" + VER)).sort(); return a.length ? path.join(bdir(), a[a.length - 1]) : null; } catch (e) { return null; } };
const original = () => path.join(bdir(), "original-" + VER);
function changed() {
  const r = { files: [], renderer: false, main: false };
  for (const f of codeFiles()) { let m = 0; try { m = fs.statSync(path.join(APP, f)).mtimeMs; } catch (e) { continue; } if (m !== startMtime[f]) { r.files.push(f); if (RENDERER.has(f) || f.startsWith("data/")) r.renderer = true; else r.main = true; } }
  return r;
}
function checkSyntax() {
  const errs = [];
  for (const f of codeFiles()) {
    const p = path.join(APP, f), src = fs.readFileSync(p, "utf8");
    try {
      if (/\.js$/.test(f)) new vm.Script(f.startsWith("data/") || RENDERER.has(f) ? src : `(function(exports,require,module,__filename,__dirname){${src}\n})`, { filename: f });
      else if (/\.json$/.test(f)) JSON.parse(src);
    } catch (e) { errs.push(`${f}: ${e.message}${e.stack && /:(\d+)/.test(e.stack.split("\n")[0]) ? "" : ""}`); }
  }
  return errs;
}
// 켜지기 표시: 켤 때 pending 을 쓰고, 화면이 다 뜨면 지움. 다음 실행 때 pending 이 남아 있으면 = 지난번에 못 켜짐
const bootFile = () => path.join(UD, "boot-pending.json");
function bootStart() {
  let failed = false, info = null;
  try { info = JSON.parse(fs.readFileSync(bootFile(), "utf8")); failed = !!info; } catch (e) { /* 없음 */ }
  try { fs.writeFileSync(bootFile(), JSON.stringify({ t: Date.now() })); } catch (e) { /* 무시 */ }
  return failed;
}
// 마지막으로 잘 켜졌던 상태 (켜질 때마다 바뀐 게 있으면 한 벌 보관)
const goodFile = () => path.join(UD, "app-backup", "last-good.json"), goodDir = () => path.join(UD, "app-backup", "last-good");
const mtimes = () => { const m = {}; for (const f of codeFiles()) try { m[f] = fs.statSync(path.join(APP, f)).mtimeMs; } catch (e) { /* 무시 */ } return m; };
const stamp = () => ({ ver: VER, app: APP }); // 다른 버전·다른 폴더에 설치하면 예전 백업으로 덮지 않게
function readGood() { try { const g = JSON.parse(fs.readFileSync(goodFile(), "utf8")); return g && g.meta && g.meta.ver === VER && g.meta.app === APP ? g.m : null; } catch (e) { return null; } }
function differsFromGood() {
  const g = readGood(); if (!g) return false;
  const m = mtimes(); return Object.keys(m).some((f) => m[f] !== g[f]) || Object.keys(g).some((f) => !(f in m));
}
function bootOk() {
  try { fs.rmSync(bootFile(), { force: true }); } catch (e) { /* 무시 */ }
  try {
    if (!fs.existsSync(goodDir()) || !readGood() || differsFromGood()) { fs.rmSync(goodDir(), { recursive: true, force: true }); copyCode(goodDir()); fs.writeFileSync(goodFile(), JSON.stringify({ meta: stamp(), m: mtimes() })); }
  } catch (e) { /* 무시 */ }
}
const lastGood = () => (readGood() && fs.existsSync(goodDir()) ? goodDir() : null);

module.exports = { lastGood, differsFromGood, APP, init, isApp, isLocked, snapshot, restore, latest, original, changed, checkSyntax, bootStart, bootOk, codeFiles };
