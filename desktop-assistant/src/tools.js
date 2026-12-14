/* 비서 도구들 — 파일 정리·찾기 · 문서 읽기 · 알림·할 일 · PC 잡일
   바꾸는 도구(옮기기·이름·휴지통·되돌리기)는 실행 전에 교주 허락(approve)을 거침 */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const { execFile } = require("child_process");
const { extract } = require("./docread");

const HOME = os.homedir();
const WIN = process.platform === "win32";

/* ───── 경로 · 안전 ───── */
const KNOWN = () => {
  const k = { "바탕화면": path.join(HOME, "Desktop"), "다운로드": path.join(HOME, "Downloads"), "문서": path.join(HOME, "Documents"), "사진": path.join(HOME, "Pictures"), "음악": path.join(HOME, "Music"), "동영상": path.join(HOME, "Videos") };
  // OneDrive 로 바탕화면·문서가 옮겨진 경우
  for (const od of [process.env.OneDrive, path.join(HOME, "OneDrive")]) if (od && fs.existsSync(od)) for (const [n, sub] of [["바탕화면", ["Desktop", "바탕 화면"]], ["문서", ["Documents", "문서"]], ["사진", ["Pictures", "사진"]]])
    for (const s of sub) { const p = path.join(od, s); if (fs.existsSync(p) && !fs.existsSync(k[n])) k[n] = p; }
  return k;
};
function resolveP(p) {
  if (!p) throw new Error("경로가 비었어요");
  p = String(p).trim().replace(/^["']|["']$/g, "");
  const k = KNOWN(); if (k[p]) return k[p];
  for (const [n, v] of Object.entries(k)) if (p.startsWith(n + "/") || p.startsWith(n + "\\")) return path.join(v, p.slice(n.length + 1));
  if (p.startsWith("~")) p = path.join(HOME, p.slice(1));
  return path.resolve(HOME, p);
}
const BLOCK = WIN
  ? [/^[a-z]:\\windows(\\|$)/i, /^[a-z]:\\program files( \(x86\))?(\\|$)/i, /^[a-z]:\\programdata(\\|$)/i, /\\appdata(\\|$)/i, /^[a-z]:\\\$recycle\.bin/i, /^[a-z]:\\system volume information/i, /^[a-z]:\\?$/i]
  : [/^\/(system|bin|sbin|usr|etc|var|private|library|applications)(\/|$)/i, /\/library(\/|$)/i, /^\/?$/];
const PROTECT = []; // 비서 앱 자기 폴더 (스스로 고치다 망가지지 않게)
const inside = (r, d) => { const a = r.toLowerCase(), b = d.toLowerCase(); return a === b || a.startsWith(b + path.sep); };
function guard(p) { // 바꾸는 작업이 시스템 폴더를 건드리지 않게
  const r = path.resolve(p);
  if (BLOCK.some((re) => re.test(r)) || r === HOME) throw new Error(`시스템·중요 폴더라서 건드리지 않아요: ${r}`);
  if (PROTECT.some((d) => inside(r, d))) throw new Error(`비서 앱 자신의 폴더라서 건드리지 않아요 (앱을 고치거나 바꾸는 건 만든 사람에게 부탁해 주세요): ${r}`);
  return r;
}
const SKIP_DIR = new Set(["node_modules", ".git", "AppData", "$Recycle.Bin", "System Volume Information", "Windows", "Program Files", "Program Files (x86)", "ProgramData", "Library", ".cache", ".npm", ".vscode", "__pycache__"]);
const CAT = {
  "사진": ["jpg", "jpeg", "png", "gif", "webp", "heic", "bmp", "svg", "raw", "tif", "tiff"], "동영상": ["mp4", "mov", "avi", "mkv", "wmv", "webm", "m4v"],
  "음악": ["mp3", "wav", "flac", "m4a", "aac", "ogg"], "문서": ["pdf", "hwp", "hwpx", "doc", "docx", "txt", "rtf", "md", "odt"],
  "표": ["xls", "xlsx", "csv", "ods"], "발표": ["ppt", "pptx", "key", "odp"], "압축": ["zip", "rar", "7z", "alz", "egg", "tar", "gz"],
  "설치파일": ["exe", "msi", "dmg", "pkg", "apk"], "코드": ["js", "py", "java", "c", "cpp", "html", "css", "ipynb", "json"],
};
const catOf = (f) => { const e = path.extname(f).slice(1).toLowerCase(); for (const [c, l] of Object.entries(CAT)) if (l.includes(e)) return c; return "기타"; };
const mb = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + "GB" : n >= 1e6 ? (n / 1e6).toFixed(1) + "MB" : Math.max(1, Math.round(n / 1e3)) + "KB");
const day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function walk(root, fn, o = {}) {
  const max = o.max || 200000, depthMax = o.depth == null ? 12 : o.depth; let n = 0;
  const go = (dir, depth) => {
    if (n >= max) return;
    let list; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const d of list) {
      if (n >= max) return;
      if (!o.hidden && (d.name.startsWith(".") || d.name.startsWith("~$") || d.name === "desktop.ini" || d.name === "Thumbs.db")) continue;
      const p = path.join(dir, d.name);
      if (d.isDirectory()) { if (!SKIP_DIR.has(d.name) && depth < depthMax) { if (fn(p, null, true) !== false) go(p, depth + 1); } continue; }
      if (!d.isFile()) continue;
      let st; try { st = fs.statSync(p); } catch (e) { continue; }
      n++; fn(p, st, false);
    }
  };
  go(root, 0);
  return n;
}

/* ───── 데이터 (알림 · 할 일 · 되돌리기 기록) ───── */
let store = null, saveFn = () => {};
function useStore(s, save) { store = s; saveFn = save; for (const k of ["reminders", "todos", "undo", "history"]) if (!Array.isArray(store[k])) store[k] = []; }
const uid = () => Math.random().toString(36).slice(2, 8);
function logHistory(text) { store.history.unshift({ t: Date.now(), text }); store.history = store.history.slice(0, 200); saveFn(); }

/* ───── 시간 해석 (알림용) ───── */
function parseWhen(s) {
  s = String(s || "").trim(); const now = new Date();
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{2}/.test(s)) { const d = new Date(s.replace(" ", "T")); if (!isNaN(d)) return d; }
  let m = s.match(/^(\d+)\s*(분|시간|초)\s*(뒤|후)?$/); if (m) return new Date(Date.now() + +m[1] * (m[2] === "분" ? 60e3 : m[2] === "초" ? 1e3 : 3600e3));
  m = s.match(/^(\d{1,2}):(\d{2})$/); if (m) { const d = new Date(now); d.setHours(+m[1], +m[2], 0, 0); if (d <= now) d.setDate(d.getDate() + 1); return d; }
  const d = new Date(s); if (!isNaN(d)) return d;
  throw new Error(`시간을 못 알아들었어요: "${s}" (예: 2026-12-14T15:00, 15:00, 30분 뒤)`);
}
function nextRepeat(r) {
  const d = new Date(r.at);
  if (r.repeat === "daily") d.setDate(d.getDate() + 1);
  else if (r.repeat === "weekly") d.setDate(d.getDate() + 7);
  else if (r.repeat === "weekdays") { do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6); }
  else return null;
  return d.getTime();
}

/* ───── 파일 옮기기 (같은 이름 있으면 (2) 붙임, 드라이브가 다르면 복사 후 지움) ───── */
function freeName(p) {
  if (!fs.existsSync(p)) return p;
  const ext = path.extname(p), base = p.slice(0, p.length - ext.length);
  for (let k = 2; k < 1000; k++) { const q = `${base} (${k})${ext}`; if (!fs.existsSync(q)) return q; }
  throw new Error("같은 이름이 너무 많아요: " + p);
}
function moveOne(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  try { fs.renameSync(from, to); } catch (e) {
    if (e.code !== "EXDEV") throw e;
    fs.cpSync(from, to, { recursive: true, errorOnExist: true }); fs.rmSync(from, { recursive: true, force: true });
  }
}
function doMoves(pairs, label) {
  const done = [], fail = [];
  for (const [f, t] of pairs) {
    try {
      const from = guard(resolveP(f)); let to = resolveP(t);
      if (!fs.existsSync(from)) throw new Error("없는 파일");
      const isDir = fs.existsSync(to) ? fs.statSync(to).isDirectory()
        : /[\\/]$/.test(t) || (!path.extname(to) && !!path.extname(from)); // 확장자 없는 새 경로 = 폴더로 옮기기
      if (isDir) to = path.join(to, path.basename(from));
      to = guard(freeName(to));
      if (path.resolve(from) === path.resolve(to)) continue;
      moveOne(from, to); done.push([from, to]);
    } catch (e) { fail.push(`${f} → ${e.message}`); }
  }
  if (done.length) { store.undo.unshift({ id: uid(), t: Date.now(), label, moves: done }); store.undo = store.undo.slice(0, 30); logHistory(`${label}: ${done.length}개`); }
  saveFn();
  return { done, fail };
}

/* ───── 도구 정의 ───── */
const S = (props, req) => ({ type: "object", properties: props, required: req || [] });
const str = (d) => ({ type: "string", description: d }), num = (d) => ({ type: "number", description: d }), bool = (d) => ({ type: "boolean", description: d });
const TOOLS = [
  // 파일 (읽기만)
  { name: "list_folder", risk: 0, label: (a) => `📂 「${short(a.path)}」 폴더 살펴보는 중`, description: "폴더 안의 파일·폴더 목록을 봄 (크기·수정일·종류별 개수 포함). path 에는 실제 경로나 '다운로드', '바탕화면', '문서', '사진' 같은 이름을 써도 됨.",
    inputSchema: S({ path: str("폴더 경로"), depth: num("하위 폴더 몇 단계까지 (기본 1, 최대 3)"), limit: num("최대 항목 수 (기본 200)") }, ["path"]) },
  { name: "find_files", risk: 0, label: (a) => `🔍 ${a.name_contains ? "「" + a.name_contains + "」 " : ""}파일 찾는 중`, description: "조건으로 파일 찾기 (이름 일부, 확장자, 수정 날짜, 크기). root 생략하면 사용자 폴더 전체.",
    inputSchema: S({ root: str("찾을 폴더 (기본: 사용자 폴더 전체)"), name_contains: str("파일 이름에 들어간 글자 (대소문자 무시, 공백으로 여러 낱말 = 모두 포함)"), extensions: { type: "array", items: { type: "string" }, description: "확장자 목록 예: [\"pdf\",\"hwp\"]" }, modified_after: str("이 날짜 이후 수정 (YYYY-MM-DD)"), modified_before: str("이 날짜 이전 수정 (YYYY-MM-DD)"), min_size_mb: num("최소 크기 MB"), max_results: num("최대 개수 (기본 80)") }) },
  { name: "folder_report", risk: 0, label: (a) => `📊 「${short(a.path)}」 분석 중`, description: "폴더 전체 분석: 총 용량, 종류별 개수·용량, 가장 큰 파일, 오래된 파일, 중복 의심 파일(같은 이름·크기). 정리 계획 세울 때 먼저 쓰기.",
    inputSchema: S({ path: str("폴더 경로") }, ["path"]) },
  { name: "read_document", risk: 0, label: (a) => `📖 「${path.basename(String(a.path || ""))}」 읽는 중`, description: "문서의 글자를 꺼내 읽음: 한글(hwp·hwpx), 워드(docx), 파워포인트(pptx), 엑셀(xlsx), txt·md·csv 등. PDF·사진은 Read 도구로 읽기.",
    inputSchema: S({ path: str("파일 경로"), max_chars: num("최대 글자 수 (기본 30000)") }, ["path"]) },
  // 파일 (바꾸기 — 허락 필요)
  { name: "move_files", risk: 2, label: (a) => `📦 파일 ${(a.moves || []).length}개 옮기는 중`, description: "파일·폴더 여러 개를 옮김 (없는 폴더는 만들어짐, 같은 이름은 (2) 붙임). 실행 전에 앱이 교주에게 목록을 보여주고 허락받음. 되돌리기 가능.",
    inputSchema: S({ moves: { type: "array", items: S({ from: str("원래 경로"), to: str("새 경로 (파일 이름까지) 또는 옮길 폴더") }, ["from", "to"]) }, reason: str("왜 이렇게 옮기는지 한 줄 (교주에게 보여줌)") }, ["moves"]) },
  { name: "rename_files", risk: 2, label: (a) => `✏️ 이름 ${(a.renames || []).length}개 바꾸는 중`, description: "같은 폴더 안에서 이름만 바꿈. 되돌리기 가능.",
    inputSchema: S({ renames: { type: "array", items: S({ path: str("파일 경로"), new_name: str("새 이름 (확장자 포함)") }, ["path", "new_name"]) }, reason: str("한 줄 설명") }, ["renames"]) },
  { name: "make_folder", risk: 1, label: (a) => `📁 「${short(a.path)}」 폴더 만드는 중`, description: "새 폴더 만들기.", inputSchema: S({ path: str("만들 폴더 경로") }, ["path"]) },
  { name: "trash_files", risk: 3, label: (a) => `🗑️ ${(a.paths || []).length}개 휴지통으로`, description: "파일을 휴지통으로 보냄 (완전 삭제 아님, 휴지통에서 복원 가능). 반드시 교주가 원할 때만.",
    inputSchema: S({ paths: { type: "array", items: { type: "string" } }, reason: str("한 줄 설명") }, ["paths"]) },
  { name: "undo_last", risk: 2, label: () => "↩️ 방금 정리 되돌리는 중", description: "가장 최근의 옮기기·이름 바꾸기를 되돌림.", inputSchema: S({}) },
  // 알림 · 할 일
  { name: "add_reminder", risk: 0, label: (a) => `⏰ 「${a.text}」 알림 맞추는 중`, description: "알림 예약. 그 시간이 되면 사도가 알려줌. when: '2026-12-14T15:00' 또는 '15:00' 또는 '30분 뒤'. repeat: none|daily|weekdays|weekly",
    inputSchema: S({ when: str("시간"), text: str("알릴 내용"), repeat: { type: "string", enum: ["none", "daily", "weekdays", "weekly"] } }, ["when", "text"]) },
  { name: "list_reminders", risk: 0, label: () => "⏰ 알림 목록 보는 중", description: "예약된 알림 목록.", inputSchema: S({}) },
  { name: "remove_reminder", risk: 0, label: () => "⏰ 알림 지우는 중", description: "알림 지우기 (id).", inputSchema: S({ id: str("알림 id") }, ["id"]) },
  { name: "todo", risk: 0, label: (a) => `📝 할 일 ${({ add: "추가", done: "완료", remove: "지우기", list: "보기" })[a.action] || ""}`, description: "할 일 목록 관리. action: add(text, due?) · done(id) · undo(id) · remove(id) · list",
    inputSchema: S({ action: { type: "string", enum: ["add", "done", "undo", "remove", "list"] }, text: str("할 일 (add)"), due: str("마감 YYYY-MM-DD (선택)"), id: str("할 일 id") }, ["action"]) },
  // PC
  { name: "open_item", risk: 0, label: (a) => `🚀 「${short(a.target)}」 여는 중`, description: "파일·폴더·웹 주소·프로그램 열기. 프로그램은 이름(예: 메모장, 계산기, 크롬, 엣지, 탐색기, 설정, 작업관리자) 또는 실행 파일 경로.",
    inputSchema: S({ target: str("열 것") }, ["target"]) },
  { name: "system_status", risk: 0, label: () => "💻 노트북 상태 확인 중", description: "배터리, 드라이브별 남은 용량, 메모리, 켜진 시간.", inputSchema: S({}) },
  { name: "volume", risk: 0, label: (a) => `🔊 소리 ${({ up: "키우는", down: "줄이는", mute: "끄는/켜는" })[a.action] || ""} 중`, description: "소리 크기 조절 (윈도우). action: up|down|mute, steps: 1칸=2%",
    inputSchema: S({ action: { type: "string", enum: ["up", "down", "mute"] }, steps: num("몇 칸 (기본 5)") }, ["action"]) },
  { name: "recent_actions", risk: 0, label: () => "📜 작업 기록 보는 중", description: "비서가 최근에 한 파일 작업 기록 (되돌리기 가능 여부 포함).", inputSchema: S({}) },
];
const short = (p) => { p = String(p || ""); const k = KNOWN(); for (const [n, v] of Object.entries(k)) if (p === v) return n; return p.length > 32 ? "…" + p.slice(-30) : p; };
const power = require("./power");
TOOLS.push(...power.TOOLS);
const BY = Object.fromEntries(TOOLS.map((t) => [t.name, t]));

/* ───── 실행 ───── */
const IMPL = {
  list_folder(a) {
    const root = resolveP(a.path); if (!fs.existsSync(root)) throw new Error("그런 폴더가 없어요: " + root);
    const depth = Math.min(3, Math.max(1, a.depth || 1)), limit = Math.min(1000, a.limit || 200), rows = [], cats = {};
    let dirs = 0, files = 0, total = 0;
    walk(root, (p, st, isDir) => {
      const rel = path.relative(root, p);
      if (isDir) { dirs++; if (rows.length < limit) rows.push(`📁 ${rel}\\`); return; }
      files++; total += st.size; const c = catOf(p); cats[c] = (cats[c] || 0) + 1;
      if (rows.length < limit) rows.push(`${rel} · ${mb(st.size)} · ${day(st.mtimeMs)}`);
    }, { depth: depth - 1, max: 50000 });
    return `${root}\n폴더 ${dirs}개 · 파일 ${files}개 · ${mb(total)}\n종류: ${Object.entries(cats).sort((x, y) => y[1] - x[1]).map(([c, n]) => `${c} ${n}`).join(", ") || "없음"}\n` +
      rows.join("\n") + (files + dirs > rows.length ? `\n… (${files + dirs - rows.length}개 더 있음)` : "");
  },
  find_files(a) {
    const root = a.root ? resolveP(a.root) : HOME, words = String(a.name_contains || "").toLowerCase().split(/\s+/).filter(Boolean);
    const exts = (a.extensions || []).map((e) => String(e).replace(/^\./, "").toLowerCase());
    const after = a.modified_after ? new Date(a.modified_after).getTime() : 0, before = a.modified_before ? new Date(a.modified_before).getTime() + 864e5 : Infinity;
    const minB = (a.min_size_mb || 0) * 1e6, max = Math.min(300, a.max_results || 80), hits = [];
    const roots = a.root ? [root] : [root, ...extraDrives()];
    let scanned = 0;
    for (const r of roots) scanned += walk(r, (p, st, isDir) => {
      if (isDir) return;
      const n = path.basename(p).toLowerCase();
      if (words.length && !words.every((w) => n.includes(w))) return;
      if (exts.length && !exts.includes(path.extname(n).slice(1))) return;
      if (st.mtimeMs < after || st.mtimeMs > before || st.size < minB) return;
      hits.push([p, st]);
    }, { max: 300000 });
    hits.sort((x, y) => y[1].mtimeMs - x[1].mtimeMs);
    return `${scanned}개 파일 중 ${hits.length}개 찾음${hits.length > max ? ` (최근 것 ${max}개만)` : ""}\n` + hits.slice(0, max).map(([p, st]) => `${p} · ${mb(st.size)} · ${day(st.mtimeMs)}`).join("\n");
  },
  folder_report(a) {
    const root = resolveP(a.path); if (!fs.existsSync(root)) throw new Error("그런 폴더가 없어요: " + root);
    const cats = {}, all = [], seen = new Map(), dup = [];
    walk(root, (p, st, isDir) => {
      if (isDir) return;
      const c = catOf(p); cats[c] = cats[c] || { n: 0, b: 0 }; cats[c].n++; cats[c].b += st.size; all.push([p, st]);
      const key = path.basename(p).replace(/ \(\d+\)(?=\.[^.]+$)/, "").toLowerCase() + "|" + st.size;
      if (seen.has(key)) dup.push([seen.get(key), p, st.size]); else seen.set(key, p);
    }, { max: 100000 });
    const total = all.reduce((s, x) => s + x[1].size, 0), now = Date.now();
    const big = all.slice().sort((x, y) => y[1].size - x[1].size).slice(0, 15), old = all.filter((x) => now - x[1].mtimeMs > 365 * 864e5);
    return [`${root}: 파일 ${all.length}개 · ${mb(total)}`,
      "[종류별] " + Object.entries(cats).sort((x, y) => y[1].b - x[1].b).map(([c, v]) => `${c} ${v.n}개(${mb(v.b)})`).join(", "),
      "[큰 파일]\n" + big.map(([p, st]) => `${path.relative(root, p)} · ${mb(st.size)}`).join("\n"),
      `[1년 넘게 안 건드린 파일] ${old.length}개${old.length ? " (" + mb(old.reduce((s, x) => s + x[1].size, 0)) + ")" : ""}`,
      `[중복 의심(같은 이름·크기)] ${dup.length}쌍` + (dup.length ? "\n" + dup.slice(0, 25).map(([x, y, s]) => `${path.relative(root, y)} = ${path.relative(root, x)} · ${mb(s)}`).join("\n") : ""),
      `[최근 7일 새 파일] ${all.filter((x) => now - x[1].mtimeMs < 7 * 864e5).length}개`].join("\n");
  },
  read_document(a) {
    const p = resolveP(a.path); if (!fs.existsSync(p)) throw new Error("그런 파일이 없어요: " + p);
    const ext = path.extname(p).toLowerCase();
    if ([".pdf", ".png", ".jpg", ".jpeg", ".gif", ".webp"].includes(ext)) return `이 파일(${ext})은 Read 도구로 읽어 주세요: ${p}`;
    const t = extract(p); if (t == null) return `이 형식(${ext})은 글자를 꺼낼 수 없어요. (지원: hwp·hwpx·docx·pptx·xlsx·txt·md·csv 등)`;
    const max = Math.min(120000, a.max_chars || 30000), clean = t.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
    return `${p} (${clean.length}자${clean.length > max ? `, 앞 ${max}자만` : ""})\n\n` + clean.slice(0, max);
  },
  move_files(a) {
    const r = doMoves((a.moves || []).map((m) => [m.from, m.to]), a.reason || "파일 옮기기");
    return `옮김 ${r.done.length}개${r.fail.length ? `, 실패 ${r.fail.length}개:\n` + r.fail.join("\n") : ""}` + (r.done.length ? `\n(되돌리기: undo_last)` : "");
  },
  rename_files(a) {
    const pairs = (a.renames || []).map((x) => { const p = resolveP(x.path); return [p, path.join(path.dirname(p), String(x.new_name).replace(/[\\/:*?"<>|]/g, "_"))]; });
    const r = doMoves(pairs, a.reason || "이름 바꾸기");
    return `바꿈 ${r.done.length}개${r.fail.length ? `, 실패 ${r.fail.length}개:\n` + r.fail.join("\n") : ""}`;
  },
  make_folder(a) { const p = guard(resolveP(a.path)); fs.mkdirSync(p, { recursive: true }); logHistory("폴더 만들기: " + p); return "만듦: " + p; },
  async trash_files(a) {
    const { shell } = require("electron"); const ok = [], fail = [];
    for (const f of a.paths || []) { try { const p = guard(resolveP(f)); if (!fs.existsSync(p)) throw new Error("없는 파일"); await shell.trashItem(p); ok.push(p); } catch (e) { fail.push(`${f} → ${e.message}`); } }
    if (ok.length) logHistory(`휴지통으로: ${ok.length}개 (${a.reason || ""})`);
    return `휴지통으로 보냄 ${ok.length}개 (휴지통에서 복원 가능)${fail.length ? `, 실패:\n` + fail.join("\n") : ""}`;
  },
  undo_last() {
    const u = store.undo.shift(); if (!u) return "되돌릴 작업이 없어요.";
    let ok = 0; const fail = [];
    for (const [from, to] of u.moves.slice().reverse()) { try { if (fs.existsSync(from)) throw new Error("원래 자리에 이미 파일이 있음"); moveOne(to, from); ok++; } catch (e) { fail.push(`${to} → ${e.message}`); } }
    // 비게 된 폴더 정리
    for (const d of [...new Set(u.moves.map(([, to]) => path.dirname(to)))]) { try { if (!fs.readdirSync(d).length) fs.rmdirSync(d); } catch (e) { /* 무시 */ } }
    logHistory(`되돌리기: ${u.label} (${ok}개)`); saveFn();
    return `「${u.label}」 되돌림: ${ok}개 원래 자리로${fail.length ? `, 실패:\n` + fail.join("\n") : ""}`;
  },
  add_reminder(a) {
    const at = parseWhen(a.when).getTime(), r = { id: uid(), at, text: String(a.text), repeat: a.repeat && a.repeat !== "none" ? a.repeat : null };
    store.reminders.push(r); saveFn();
    return `알림 맞춤 (id ${r.id}): ${new Date(at).toLocaleString("ko-KR")} · ${r.text}${r.repeat ? " · 반복 " + r.repeat : ""}`;
  },
  list_reminders() {
    if (!store.reminders.length) return "예약된 알림이 없어요.";
    return store.reminders.slice().sort((x, y) => x.at - y.at).map((r) => `${r.id} · ${new Date(r.at).toLocaleString("ko-KR")} · ${r.text}${r.repeat ? " (반복 " + r.repeat + ")" : ""}`).join("\n");
  },
  remove_reminder(a) { const n = store.reminders.length; store.reminders = store.reminders.filter((r) => r.id !== a.id); saveFn(); return n === store.reminders.length ? "그런 알림이 없어요." : "지웠어요."; },
  todo(a) {
    const T = store.todos;
    if (a.action === "add") { const t = { id: uid(), text: String(a.text || ""), due: a.due || null, done: false, at: Date.now() }; T.push(t); saveFn(); return `추가 (id ${t.id}): ${t.text}${t.due ? " · 마감 " + t.due : ""}`; }
    const t = T.find((x) => x.id === a.id);
    if (a.action === "done" || a.action === "undo") { if (!t) return "그런 할 일이 없어요."; t.done = a.action === "done"; t.doneAt = Date.now(); saveFn(); return (t.done ? "완료: " : "다시 할 일로: ") + t.text; }
    if (a.action === "remove") { store.todos = T.filter((x) => x.id !== a.id); saveFn(); return t ? "지움: " + t.text : "그런 할 일이 없어요."; }
    const open = T.filter((x) => !x.done), done = T.filter((x) => x.done && Date.now() - (x.doneAt || 0) < 7 * 864e5);
    return (open.length ? "[할 일]\n" + open.map((x) => `${x.id} · ${x.text}${x.due ? " · 마감 " + x.due : ""}`).join("\n") : "할 일이 없어요.") + (done.length ? "\n[이번 주 끝낸 일]\n" + done.map((x) => `${x.id} · ${x.text}`).join("\n") : "");
  },
  async open_item(a) {
    const { shell } = require("electron"); const t = String(a.target || "").trim();
    if (/^(https?:|mailto:|ms-settings:)/i.test(t)) { await shell.openExternal(t); return "열었어요: " + t; }
    if (/^www\./i.test(t) || /^[\w-]+\.(com|net|org|kr|io|co\.kr)(\/|$)/i.test(t)) { await shell.openExternal("https://" + t); return "열었어요: https://" + t; }
    const APPS = { "메모장": "notepad", "계산기": "calc", "그림판": "mspaint", "탐색기": "explorer", "파일 탐색기": "explorer", "크롬": "chrome", "엣지": "msedge", "설정": "ms-settings:", "작업관리자": "taskmgr", "작업 관리자": "taskmgr", "명령 프롬프트": "cmd", "캡처": "snippingtool", "카톡": "kakaotalk", "카카오톡": "kakaotalk" };
    const k = KNOWN(); if (k[t]) { await shell.openPath(k[t]); return "열었어요: " + k[t]; }
    const p = resolveP(t);
    if (fs.existsSync(p)) { const e = await shell.openPath(p); return e ? "못 열었어요: " + e : "열었어요: " + p; }
    const app = APPS[t] || APPS[t.replace(/\s/g, "")] || t;
    if (app.endsWith(":")) { await shell.openExternal(app); return "열었어요: " + t; }
    if (!WIN) return "그 프로그램은 못 찾았어요: " + t;
    return new Promise((res) => execFile("cmd.exe", ["/c", "start", "", app], { windowsHide: true }, (err) => res(err ? `못 열었어요 (${t}): 이름을 정확히 알려 주시거나 실행 파일 경로로 알려 주세요.` : "열었어요: " + t)));
  },
  async system_status() {
    const out = [];
    const bat = await batteryFn().catch(() => null);
    if (bat) out.push(`배터리 ${Math.round(bat.level * 100)}%${bat.charging ? " (충전 중)" : ""}`);
    for (const d of drives()) { try { const s = fs.statfsSync(d); out.push(`${d} 남은 공간 ${mb(s.bavail * s.bsize)} / 전체 ${mb(s.blocks * s.bsize)}`); } catch (e) { /* 무시 */ } }
    out.push(`메모리 ${mb(os.totalmem() - os.freemem())} 사용 / ${mb(os.totalmem())}`);
    const up = os.uptime(); out.push(`켜진 지 ${Math.floor(up / 3600)}시간 ${Math.floor((up % 3600) / 60)}분`);
    out.push(`컴퓨터 이름 ${os.hostname()} · ${os.type()} ${os.release()}`);
    return out.join("\n");
  },
  volume(a) {
    if (!WIN) return "소리 조절은 윈도우에서만 돼요.";
    const key = { up: 175, down: 174, mute: 173 }[a.action], n = a.action === "mute" ? 1 : Math.min(50, a.steps || 5);
    const ps = `$w=New-Object -ComObject WScript.Shell; for($i=0;$i -lt ${n};$i++){$w.SendKeys([char]${key})}`;
    return new Promise((res) => execFile("powershell.exe", ["-NoProfile", "-Command", ps], { windowsHide: true }, (err) => res(err ? "소리 조절 실패: " + err.message : "됐어요.")));
  },
  recent_actions() {
    const h = store.history.slice(0, 20).map((x) => `${new Date(x.t).toLocaleString("ko-KR")} · ${x.text}`);
    return (h.length ? h.join("\n") : "아직 한 일이 없어요.") + (store.undo.length ? `\n되돌릴 수 있는 것: ${store.undo.map((u) => u.label).slice(0, 5).join(", ")}` : "");
  },
};
Object.assign(IMPL, power.IMPL);
power.setup({ guard, short });
power.useTools({ resolve: resolveP, free: freeName });
let batteryFn = async () => null;
function drives() {
  if (!WIN) return ["/"];
  const out = []; for (let c = 67; c <= 90; c++) { const d = String.fromCharCode(c) + ":\\"; if (fs.existsSync(d)) out.push(d); } return out;
}
const extraDrives = () => (WIN ? drives().filter((d) => !/^c:/i.test(d)) : []);

/* 허락 받을 때 보여줄 설명 */
function describe(name, a) {
  a = a || {};
  if (name === "move_files") {
    const groups = {}; for (const m of a.moves || []) { const to = String(m.to || ""); const k = path.extname(to) ? path.dirname(to) : to; (groups[k] = groups[k] || []).push(path.basename(String(m.from))); }
    return { title: `파일 ${(a.moves || []).length}개를 옮길게요`, reason: a.reason, items: Object.entries(groups).map(([k, v]) => `📁 ${short(k)} ← ${v.length}개: ${v.slice(0, 6).join(", ")}${v.length > 6 ? " …" : ""}`) };
  }
  if (name === "rename_files") return { title: `이름 ${(a.renames || []).length}개를 바꿀게요`, reason: a.reason, items: (a.renames || []).slice(0, 30).map((r) => `${path.basename(String(r.path))} → ${r.new_name}`) };
  if (name === "trash_files") return { title: `${(a.paths || []).length}개를 휴지통으로 보낼게요`, reason: a.reason, items: (a.paths || []).slice(0, 30).map((p) => short(p)), danger: true };
  if (name === "undo_last") { const u = store.undo[0]; return { title: u ? `「${u.label}」 (${u.moves.length}개)를 되돌릴게요` : "되돌릴 게 없어요", items: [] }; }
  if (name === "make_folder") return { title: `「${short(a.path)}」 폴더를 만들게요`, items: [] };
  return { title: `${name} 를 실행할게요`, items: [JSON.stringify(a).slice(0, 300)] };
}

async function call(name, args) {
  const f = IMPL[name]; if (!f) return { text: "그런 도구는 없어요: " + name, isError: true };
  try { const r = await f(args || {}); return r && typeof r === "object" && r.content ? r : { text: String(r) }; } catch (e) { return { text: "실패: " + e.message, isError: true }; }
}

function register(def, fn) { TOOLS.push(def); BY[def.name] = def; IMPL[def.name] = fn; }
module.exports = { register, protect: (d) => PROTECT.push(path.resolve(d)), power, guard, TOOLS, BY, call, describe, useStore, nextRepeat, KNOWN, setBattery: (f) => (batteryFn = f), HOME };
