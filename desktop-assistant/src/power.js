/* 강한 기능: 명령어(PowerShell)·파일 쓰기·화면·클립보드·구글 커넥터 허락 규칙
   "위험한 것만 허락" — 읽기·조회는 바로, 바꾸기·지우기·설치·보내기는 허락 카드 */
"use strict";
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const sm = require("./selfmod");

let guardFn = (p) => p, shortFn = (p) => p;
function setup(o) { guardFn = o.guard; shortFn = o.short; }

/* ───── 명령어 안전 판정 ───── */
const SAFE_VERB = /^(get|test|measure|select|where|sort|format|resolve|convertto|convertfrom|compare|group|find|search|join|split|out-string|out-host|write-output|write-host)\b/i;
const SAFE_CMD = new Set(("ls dir gci cat type gc pwd echo where select sort ft fl fw measure ? % foreach foreach-object where-object select-object sort-object " +
  "ipconfig systeminfo hostname whoami tasklist ping nslookup netstat where.exe tree date time ver chcp getmac route driverquery wmic " +
  "head tail wc grep find findstr uname df du free ps uptime file stat").split(" "));
const DANGER = /\b(remove-item|rm|rmdir|del|erase|rd|format-volume|format\s+[a-z]:|diskpart|clear-disk|initialize-disk|reg\s+delete|remove-itemproperty|stop-computer|restart-computer|shutdown|set-executionpolicy|bcdedit|cipher\s+\/w|takeown|icacls|net\s+user|disable-|uninstall|remove-appx|stop-process|taskkill|kill|mkfs)\b|-recurse\b.*-force\b|-force\b.*-recurse\b/i;
function splitCmds(cmd) {
  return String(cmd).replace(/`\r?\n/g, " ").split(/\r?\n|;|&&|\|\||\||\{|\}|\(|\)/).map((s) => s.trim()).filter(Boolean);
}
function shellRisk(cmd) {
  const c = String(cmd || "");
  if (DANGER.test(c) || /\bformat(\.com)?\s+[a-z]:/i.test(c)) return { safe: false, danger: true };
  if (/\]::|\.(delete|move|copy|kill|write\w*|create\w*|remove\w*|set\w*|start|invoke\w*)\s*\(/i.test(c)) return { safe: false };
  if (/(^|[^2])>{1,2}(?!\s*\$null)|\binvoke-expression\b|\biex\b|\bstart-process\b|&\s*["'$]|\bset-|\bnew-|\binstall|\bwinget\s+(install|upgrade|uninstall)|\bchoco\b|\bnpm\s+i|\bpip\s+install|\bmove-item\b|\bcopy-item\b|\brename-item\b|\bmv\b|\bcp\b|\bren\b/i.test(c)) return { safe: false };
  for (const seg of splitCmds(c)) {
    const first = seg.replace(/^[$\w]+\s*=\s*/, "").split(/\s+/)[0].toLowerCase().replace(/^\.\\|\.exe$/, "");
    if (!first || /^[$'"\d@\[]/.test(first) || /^-/.test(first)) continue; // 변수·값·옵션
    if (SAFE_VERB.test(first) || SAFE_CMD.has(first)) continue;
    if (/^(winget|git|node|python|py)$/.test(first) && /\b(list|search|show|--version|-v|status|log)\b/i.test(seg)) continue;
    return { safe: false };
  }
  return { safe: true };
}

/* ───── 커넥터(구글 등) ───── */
const isConnector = (n) => /^mcp__/.test(n) && !/^mcp__sec__/.test(n);
const READ_TOOL = /(^|_)(get|list|search|read|find|query|fetch|suggest|download|lookup|check|view|show)/i;
function connectorNice(n) {
  const m = n.match(/^mcp__(.+?)__(.+)$/) || [, n, ""];
  return { server: m[1].replace(/^claude_ai_|^claude\.ai\s*/i, "").replace(/_/g, " "), tool: m[2] };
}

/* ───── 내장 도구(Write·Edit·PowerShell…) 허락 규칙 ───── */
const clip = (s, n = 220) => { s = String(s == null ? "" : s); return s.length > n ? s.slice(0, n) + " …" : s; };
// 돌려줌: "allow" | { deny: msg } | { ask: {title, reason, items, danger} }
function judge(name, input) {
  input = input || {};
  if (name === "PowerShell" || name === "Bash") {
    const cmd = String(input.command || "");
    const r = shellRisk(cmd);
    if (r.safe) return "allow";
    return { sev: r.danger ? 3 : 1, ask: { title: r.danger ? "⚠️ 조심해야 하는 명령을 실행할게요" : "명령어를 실행할게요", reason: input.description || "", items: cmd.split(/\r?\n/).slice(0, 12).map((l) => clip(l, 160)), danger: !!r.danger, code: true } };
  }
  if (name === "Write" || name === "Edit" || name === "MultiEdit" || name === "NotebookEdit") {
    const f = String(input.file_path || input.notebook_path || "");
    if (f && sm.isApp(f)) { // 비서 앱 스스로 고치기: 잠긴 파일만 빼고, 고치기 전에 자동 백업
      if (sm.isLocked(f)) return { deny: `「${path.basename(f)}」 는 앱을 되살리는 안전장치 파일이라 고칠 수 없어요. 다른 파일을 고치세요.` };
      try { sm.snapshot(); } catch (e) { return { deny: "백업을 못 만들어서 고치지 않았어요: " + e.message }; }
      return { sev: 1, ask: { title: `비서 앱 「${path.basename(f)}」 를 고칠게요`, reason: "고치기 전 상태는 자동으로 백업돼요", items: name === "Write" ? ["(파일 전체 새로 쓰기)"] : (name === "MultiEdit" ? input.edits || [] : [input]).slice(0, 4).flatMap((e) => [`− ${clip(e.old_string, 100)}`, `+ ${clip(e.new_string, 100)}`]) } };
    }
    try { guardFn(f); } catch (e) { return { deny: e.message + " — 다른 곳(문서·바탕화면 등)에 하거나, 교주에게 사정을 말하세요." }; }
    const exists = fs.existsSync(f);
    if (name === "Write" && !exists) return "allow"; // 새 파일 만들기는 바로
    if (name === "Write") return { sev: 1, ask: { title: `「${path.basename(f)}」 내용을 새로 바꿔 쓸게요`, reason: shortFn(f), items: ["원래 내용은 사라져요. 새 내용 앞부분:", ...String(input.content || "").split(/\r?\n/).slice(0, 6).map((l) => clip(l, 120))], danger: true } };
    const edits = name === "MultiEdit" ? input.edits || [] : [input];
    return { sev: 1, ask: { title: `「${path.basename(f)}」 를 고칠게요 (${edits.length}군데)`, reason: shortFn(f), items: edits.slice(0, 4).flatMap((e) => [`− ${clip(e.old_string, 100)}`, `+ ${clip(e.new_string, 100)}`]) } };
  }
  if (isConnector(name)) {
    const { server, tool } = connectorNice(name);
    if (READ_TOOL.test(tool)) return "allow";
    const pick = ["to", "recipient", "subject", "summary", "title", "start", "startTime", "end", "body", "text", "description", "attendees", "location", "eventId", "messageId", "threadId"];
    const items = [];
    for (const k of pick) if (input[k] != null) items.push(`${k}: ${clip(typeof input[k] === "object" ? JSON.stringify(input[k]) : input[k], 140)}`);
    if (!items.length) items.push(clip(JSON.stringify(input), 300));
    const send = /send|reply|forward/i.test(tool), del = /delete|trash|remove|cancel/i.test(tool);
    return { sev: send || del ? 3 : 1, ask: { title: `${server}: ${send ? "메일을 보낼게요" : del ? "지울게요" : /event/i.test(tool) ? "일정을 바꿀게요" : tool + " 실행할게요"}`, reason: "", items, danger: send || del } };
  }
  return null; // 모름 → 호출한 쪽에서 판단
}

/* ───── 새 도구: 화면·클립보드·문서 만들기 ───── */
let E = null; // electron (메인에서 넣어줌)
let hideWin = async () => {}, showWin = () => {};
function attach(o) { E = o.electron; hideWin = o.hide; showWin = o.show; }

// 아주 작은 zip 쓰기 (deflate)
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc32(b) { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function zip(files) {
  const parts = [], central = []; let off = 0;
  for (const [name, text] of files) {
    const nm = Buffer.from(name), raw = Buffer.from(text, "utf8"), comp = zlib.deflateRawSync(raw), crc = crc32(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, nm, comp); central.push(c, nm); off += 30 + nm.length + comp.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}
const X = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function docx(text) {
  const run = (t, b, sz) => `<w:r><w:rPr><w:rFonts w:ascii="Malgun Gothic" w:eastAsia="맑은 고딕" w:hAnsi="Malgun Gothic"/>${b ? "<w:b/>" : ""}${sz ? `<w:sz w:val="${sz}"/>` : ""}</w:rPr><w:t xml:space="preserve">${X(t)}</w:t></w:r>`;
  const inline = (t) => t.split(/(\*\*[^*]+\*\*)/).map((p) => (/^\*\*.+\*\*$/.test(p) ? run(p.slice(2, -2), true) : p ? run(p) : "")).join("");
  const paras = String(text).split(/\r?\n/).map((l) => {
    let m;
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) return `<w:p><w:pPr><w:spacing w:before="200" w:after="80"/></w:pPr>${run(m[2], true, [36, 30, 26][m[1].length - 1])}</w:p>`;
    if ((m = l.match(/^\s*[-*•]\s+(.*)/))) return `<w:p><w:pPr><w:ind w:left="400" w:hanging="200"/></w:pPr>${run("• ")}${inline(m[1])}</w:p>`;
    return `<w:p>${inline(l)}</w:p>`;
  }).join("");
  return zip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
    ["word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paras}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`],
  ]);
}
function xlsx(rows) {
  const col = (i) => { let s = ""; i++; while (i) { s = String.fromCharCode(65 + ((i - 1) % 26)) + s; i = Math.floor((i - 1) / 26); } return s; };
  const data = rows.map((r, ri) => `<row r="${ri + 1}">${(r || []).map((v, ci) => {
    const ref = col(ci) + (ri + 1);
    if (typeof v === "number" || (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()) && v.trim().length < 15)) return `<c r="${ref}"${ri === 0 ? ' s="1"' : ""}><v>${Number(v)}</v></c>`;
    if (typeof v === "string" && /^=/.test(v)) return `<c r="${ref}"><f>${X(v.slice(1))}</f></c>`;
    return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ""}><is><t xml:space="preserve">${X(v)}</t></is></c>`;
  }).join("")}</row>`).join("");
  const W = "http://schemas.openxmlformats.org";
  return zip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${W}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${W}/package/2006/relationships"><Relationship Id="rId1" Type="${W}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${W}/spreadsheetml/2006/main" xmlns:r="${W}/officeDocument/2006/relationships"><sheets><sheet name="시트1" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${W}/package/2006/relationships"><Relationship Id="rId1" Type="${W}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${W}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${W}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><name val="맑은 고딕"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`],
    ["xl/worksheets/sheet1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${W}/spreadsheetml/2006/main"><sheetData>${data}</sheetData></worksheet>`],
  ]);
}

const S = (props, req) => ({ type: "object", properties: props, required: req || [] });
const str = (d) => ({ type: "string", description: d });
const TOOLS = [
  { name: "look_screen", risk: 0, label: () => "👀 화면 보는 중", description: "지금 교주의 컴퓨터 화면을 찍어서 봄 (비서 창은 잠깐 숨김). '이 화면 뭐야', '이 오류 뭐야', '이거 어떻게 해' 같은 질문에 사용. 교주가 화면 얘기를 할 때만 쓸 것.",
    inputSchema: S({ include_me: { type: "boolean", description: "비서 창도 같이 찍기 (기본 false)" } }) },
  { name: "clipboard_read", risk: 0, label: () => "📋 복사한 내용 보는 중", description: "교주가 복사(Ctrl+C)해 둔 글이나 그림을 읽음. '이거 요약해 줘/번역해 줘'처럼 붙여넣지 않고 말할 때.", inputSchema: S({}) },
  { name: "clipboard_write", risk: 0, label: () => "📋 복사해 두는 중", description: "글을 클립보드에 넣어 둠 → 교주가 Ctrl+V 로 붙여넣기. 번역·답장 초안·정리한 글을 건넬 때.", inputSchema: S({ text: str("복사해 둘 글") }, ["text"]) },
  { name: "make_document", risk: 1, label: (a) => `📝 「${path.basename(String(a.path || ""))}」 만드는 중`, description: "문서 파일 만들기. 확장자로 형식 결정: .docx(워드: content 에 글, '# 제목', '- 목록', **굵게** 지원), .xlsx(엑셀: rows 에 2차원 배열, 첫 줄은 머리글, '=SUM(B2:B5)' 같은 수식 가능), .txt/.md/.csv(content 그대로). 같은 이름이 있으면 (2) 를 붙임.",
    inputSchema: S({ path: str("저장할 경로 (예: 문서\\\\회의록.docx, 바탕화면\\\\가계부.xlsx)"), content: str("글 내용 (docx·txt·md·csv)"), rows: { type: "array", items: { type: "array", items: {} }, description: "엑셀 표 (xlsx)" } }, ["path"]) },
];
let resolveFn = (p) => p, freeFn = (p) => p;
const IMPL = {
  async look_screen(a) {
    if (!E) throw new Error("화면을 볼 수 없어요");
    if (!a.include_me) await hideWin();
    try {
      const d = E.screen.getPrimaryDisplay(), sc = d.scaleFactor || 1;
      const w = Math.round(d.size.width * sc), h = Math.round(d.size.height * sc), k = Math.min(1, 1600 / w);
      const src = await E.desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: Math.round(w * k), height: Math.round(h * k) } });
      if (!src.length) throw new Error("화면을 못 찍었어요");
      const jpg = src[0].thumbnail.toJPEG(80);
      return { content: [{ type: "image", data: jpg.toString("base64"), mimeType: "image/jpeg" }, { type: "text", text: `화면 (${d.size.width}x${d.size.height})` }] };
    } finally { if (!a.include_me) showWin(); }
  },
  async clipboard_read() { // 새 Electron 은 클립보드가 Promise 를 돌려줄 수 있음
    const t = await E.clipboard.readText();
    const img = typeof E.clipboard.readImage === "function" ? await E.clipboard.readImage() : null;
    if (img && !img.isEmpty()) {
      const s = img.getSize(), k = Math.min(1, 1600 / s.width);
      return { content: [{ type: "image", data: (k < 1 ? img.resize({ width: Math.round(s.width * k) }) : img).toJPEG(85).toString("base64"), mimeType: "image/jpeg" }, { type: "text", text: t ? "글: " + t.slice(0, 20000) : "(그림)" }] };
    }
    return t ? "복사된 글:\n" + t.slice(0, 30000) : "클립보드가 비어 있어요.";
  },
  async clipboard_write(a) { await E.clipboard.writeText(String(a.text || "")); return "복사해 뒀어요. 교주가 Ctrl+V 로 붙여넣으면 돼요."; },
  make_document(a) {
    let f = guardFn(resolveFn(String(a.path || "")));
    const ext = path.extname(f).toLowerCase();
    if (!ext) f += ".docx";
    f = freeFn(f); fs.mkdirSync(path.dirname(f), { recursive: true });
    const e2 = path.extname(f).toLowerCase();
    if (e2 === ".docx") fs.writeFileSync(f, docx(a.content || ""));
    else if (e2 === ".xlsx") fs.writeFileSync(f, xlsx(a.rows || String(a.content || "").split(/\r?\n/).map((l) => l.split(/\t|,/))));
    else if (e2 === ".csv") fs.writeFileSync(f, "﻿" + (a.content || (a.rows || []).map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(",")).join("\r\n")));
    else fs.writeFileSync(f, String(a.content || ""));
    return `만들었어요: ${f}`;
  },
};
function useTools(o) { resolveFn = o.resolve; freeFn = o.free; }

module.exports = { setup, attach, useTools, judge, shellRisk, isConnector, connectorNice, TOOLS, IMPL, docx, xlsx };
