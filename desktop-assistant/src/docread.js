/* 문서 글자 꺼내기: 한글(hwp·hwpx), 워드(docx), 파워포인트(pptx), 엑셀(xlsx), 글자 파일
   PDF·사진은 Claude Code 의 Read 도구가 직접 읽음 */
"use strict";
const fs = require("fs"), zlib = require("zlib"), path = require("path");

/* ── zip (docx·pptx·xlsx·hwpx) ── */
function unzip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error("zip 이 아니에요");
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const files = {};
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nl).toString("utf8");
    files[name] = () => { const lnl = buf.readUInt16LE(off + 26), lxl = buf.readUInt16LE(off + 28); const d = buf.slice(off + 30 + lnl + lxl, off + 30 + lnl + lxl + csize); return method === 0 ? d : zlib.inflateRawSync(d); };
    p += 46 + nl + xl + cl;
  }
  return files;
}
const unxml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&");
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true });

function docx(z) {
  const x = z["word/document.xml"]().toString("utf8");
  return unxml(x.replace(/<w:tab\/>/g, "\t").replace(/<w:br\/>/g, "\n").replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, ""));
}
function pptx(z) {
  return Object.keys(z).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort(natural).map((n, i) =>
    `[슬라이드 ${i + 1}]\n` + unxml(z[n]().toString("utf8").replace(/<\/a:p>/g, "\n").replace(/<[^>]+>/g, "")).trim()).join("\n\n");
}
function xlsx(z) {
  const ss = z["xl/sharedStrings.xml"] ? [...z["xl/sharedStrings.xml"]().toString("utf8").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => unxml(m[1].replace(/<[^>]+>/g, ""))) : [];
  return Object.keys(z).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort(natural).map((n, i) => {
    const rows = [...z[n]().toString("utf8").matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) =>
      [...r[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)].map((c) => { const v = (c[2].match(/<v>([\s\S]*?)<\/v>/) || c[2].match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] || ""; return /t="s"/.test(c[1]) ? ss[+v] || "" : unxml(v); }).join("\t"));
    return `[시트 ${i + 1}]\n` + rows.join("\n");
  }).join("\n\n");
}
function hwpx(z) {
  return Object.keys(z).filter((n) => /^Contents\/section\d+\.xml$/i.test(n)).sort(natural).map((n) =>
    unxml(z[n]().toString("utf8").replace(/<hp:tab[^>]*\/>/g, "\t").replace(/<hp:lineBreak[^>]*\/>/g, "\n").replace(/<\/hp:p>/g, "\n").replace(/<[^>]+>/g, ""))).join("\n");
}

/* ── 한글 hwp (OLE 복합 문서) ── */
function cfb(buf) {
  if (buf.readUInt32LE(0) !== 0xe011cfd0) throw new Error("hwp 형식이 아니에요");
  const ss = 1 << buf.readUInt16LE(30), mss = 1 << buf.readUInt16LE(32);
  const nFat = buf.readUInt32LE(44), dirStart = buf.readInt32LE(48), miniCut = buf.readUInt32LE(56), mfStart = buf.readInt32LE(60), difStart = buf.readInt32LE(68), nDif = buf.readUInt32LE(72);
  const sec = (i) => buf.slice(512 + i * ss, 512 + (i + 1) * ss);
  const fatSecs = []; for (let k = 0; k < 109 && fatSecs.length < nFat; k++) fatSecs.push(buf.readInt32LE(76 + k * 4));
  for (let d = difStart, k = 0; k < nDif && d >= 0; k++) { const s = sec(d); for (let j = 0; j < ss / 4 - 1 && fatSecs.length < nFat; j++) fatSecs.push(s.readInt32LE(j * 4)); d = s.readInt32LE(ss - 4); }
  const fat = []; for (const f of fatSecs) { const s = sec(f); for (let j = 0; j < ss / 4; j++) fat.push(s.readInt32LE(j * 4)); }
  const chain = (st) => { const out = []; for (let s = st, g = 0; s >= 0 && g < 1e6; g++) { out.push(sec(s)); s = fat[s]; } return Buffer.concat(out); };
  const dir = chain(dirStart), ents = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) { const nl = dir.readUInt16LE(o + 64); ents.push({ name: dir.slice(o, o + Math.max(0, nl - 2)).toString("utf16le"), type: dir[o + 66], left: dir.readInt32LE(o + 68), right: dir.readInt32LE(o + 72), child: dir.readInt32LE(o + 76), start: dir.readInt32LE(o + 116), size: dir.readUInt32LE(o + 120) }); }
  const root = ents[0], ministream = root.start >= 0 ? chain(root.start) : Buffer.alloc(0);
  const mfat = []; if (mfStart >= 0) { const m = chain(mfStart); for (let j = 0; j < m.length / 4; j++) mfat.push(m.readInt32LE(j * 4)); }
  const read = (e) => {
    if (e.size < miniCut) { const out = []; for (let s = e.start, g = 0; s >= 0 && g < 1e6; g++) { out.push(ministream.slice(s * mss, (s + 1) * mss)); s = mfat[s]; } return Buffer.concat(out).slice(0, e.size); }
    return chain(e.start).slice(0, e.size);
  };
  // 이름 → 항목 (저장소 안 자식은 트리)
  const kids = (i) => { const out = []; const walk = (n) => { if (n < 0 || n >= ents.length) return; walk(ents[n].left); out.push(ents[n]); walk(ents[n].right); }; walk(ents[i].child); return out; };
  return { ents, read, kids, find: (name, inside) => (inside ? kids(ents.indexOf(inside)) : kids(0)).find((e) => e.name === name) };
}
function hwp(buf) {
  const f = cfb(buf);
  const head = f.find("FileHeader"); const hb = head ? f.read(head) : null;
  const compressed = hb ? (hb.readUInt32LE(36) & 1) === 1 : true, encrypted = hb ? (hb.readUInt32LE(36) & 2) === 2 : false;
  if (encrypted) throw new Error("암호가 걸린 한글 파일이라 못 열어요");
  const body = f.find("BodyText"); let text = "";
  if (body) {
    const secs = f.kids(f.ents.indexOf(body)).filter((e) => /^Section\d+$/.test(e.name)).sort((a, b) => natural(a.name, b.name));
    for (const s of secs) {
      let d = f.read(s); if (compressed) { try { d = zlib.inflateRawSync(d); } catch (e) { continue; } }
      for (let p = 0; p + 4 <= d.length;) {
        const h = d.readUInt32LE(p), tag = h & 0x3ff; let size = (h >>> 20) & 0xfff; p += 4;
        if (size === 0xfff) { size = d.readUInt32LE(p); p += 4; }
        if (tag === 67) text += paraText(d.slice(p, p + size)) + "\n"; // HWPTAG_PARA_TEXT
        p += size;
      }
    }
  }
  if (!text.trim()) { const pv = f.find("PrvText"); if (pv) text = f.read(pv).toString("utf16le"); }
  return text;
}
function paraText(b) {
  let s = "";
  for (let i = 0; i + 1 < b.length;) {
    const c = b.readUInt16LE(i);
    if (c < 32) {
      if ([1, 2, 3, 11, 12, 14, 15, 16, 17, 18, 21, 22, 23].includes(c) || (c >= 4 && c <= 9)) { i += 16; if (c === 9) s += "\t"; continue; } // 8글자짜리 조판 부호
      if (c === 10 || c === 13) s += "\n";
      i += 2; continue;
    }
    s += String.fromCharCode(c); i += 2;
  }
  return s;
}

const TEXT_EXT = new Set([".txt", ".md", ".csv", ".tsv", ".json", ".log", ".ini", ".xml", ".html", ".htm", ".js", ".py", ".java", ".c", ".cpp", ".css", ".srt", ".smi", ".yaml", ".yml"]);
function readText(file) {
  const b = fs.readFileSync(file);
  if (b[0] === 0xff && b[1] === 0xfe) return b.slice(2).toString("utf16le");
  const u = b.toString("utf8");
  if (!u.includes("�")) return u.replace(/^﻿/, "");
  try { return new TextDecoder("euc-kr").decode(b); } catch (e) { return u; } // 옛날 한국어 파일(CP949)
}
function extract(file) {
  const ext = path.extname(file).toLowerCase();
  if (TEXT_EXT.has(ext)) return readText(file);
  const buf = fs.readFileSync(file);
  if (ext === ".hwp") return hwp(buf);
  if ([".docx", ".pptx", ".xlsx", ".hwpx"].includes(ext)) {
    const z = unzip(buf);
    return ext === ".docx" ? docx(z) : ext === ".pptx" ? pptx(z) : ext === ".xlsx" ? xlsx(z) : hwpx(z);
  }
  return null;
}
module.exports = { extract, TEXT_EXT };
