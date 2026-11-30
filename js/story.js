/* =========================================================
   📖 스토리 — 게임 대화 장면처럼 재생 (배경 + 움직이는 사도 + 대사창)
   - 대본(STORY, story-data.js)을 한 줄씩 읽어서 연출
   - 공부 시간으로 다음 화가 열림 (STORY_MIN_PER_EP 분마다 1화, 첫 화는 무료)

   대본 한 줄 형식 (필요한 것만 적으면 됨)
     { bg: "assets/ssbg/012.webp" }            배경 바꾸기
     { loc: "요정 마을 광장" }                    장소 표시
     { title: "챕터 1", sub: "최소한 잼은 발라줘" } 제목 카드
     { in: "erpin", at: "L" }                   사도 등장 (L·C·R)  · { out: "erpin" } 퇴장
         왼쪽(L)에 선 사도는 자동으로 좌우 반전(오른쪽을 봄). flip: 1/0 으로 직접 지정, 대사 줄에 flip 을 주면 돌아봄
     { s: "erpin", t: "대사 *강조할 말*", f: "happy", e: "!", st: "shout" }   (*…* 는 초록색 강조)
         s = 말하는 사도(id) 또는 "me"(교주) / f = 표정·동작 / e = 감정 스티커 / st = shout·think
     { n: "나레이션" }  { shake: 1 }  { flash: 1 }  { wait: 800 }
     { cg: "assets/story/cg/s1c1/003.webp" }  CG 보이기 (.webm 이면 움직이는 CG) · { cg: "" } 닫기 · { clear: 1 } 무대의 사도 모두 퇴장
     { sfx: "gun" }  효과음 (gun boom pop magic crowd run knock door pull bonk drop eat gulp ominous)
     { music: "02. Day Life.mp3" }  배경음악 바꾸기 (assets/bgm, 천천히 넘어감) · music: "" 은 끄기 / 화에 bgm: 을 적으면 첫 곡
     { choice: ["보기1", "보기2"], r: ["보기1 고르면 나올 대사", "보기2 대사"] }  (r는 교주 대신 첫 사도가 반응)
   f(표정): happy angry sad surprise shy dizzy proud talk eat dance touch pat tickle
   e(스티커): ! ? !? ♥ 💧 💢 … ✨ 💡
   ========================================================= */
const STORY_MIN_PER_EP = 60;

(() => {
"use strict";
const TS = window.TS;
const $ = (id) => document.getElementById(id);
const esc = TS.esc;
const S = () => TS.state;

function st() {
  const s = S(); if (!s.story) s.story = { base: s.stats.totalMin, seen: [] }; if (s.story.base2 == null) s.story.base2 = s.stats.totalMin;
  // 테마극장이 별사탕 구매로 바뀌면서 지금까지 본 테마극장 기록은 한 번 초기화
  if (!s.story.ttReset && typeof STORY !== "undefined") { const tt = new Set(STORY.filter((c) => c.season === "테마극장").flatMap((c) => c.eps.map((e) => e.id))); s.story.seen = s.story.seen.filter((x) => !tt.has(x)); s.story.ttBought = []; s.story.ttReset = 1; }
  return s.story;
}
// ?preview 로 열면 시작 화면 없이 스토리 탭으로, 모든 화 열림 + 대본 보기 (구성 확인용, 보상 없음)
const PREVIEW = new URLSearchParams(location.search).has("preview");
// hide: true 인 챕터(원작 메인 스토리 등 준비 중)는 미리보기에서만
const chapters = () => STORY.filter((ch) => PREVIEW || !ch.hide);
const allEps = () => chapters().flatMap((ch) => ch.eps.map((ep) => ({ ...ep, ch })));
// 스토리가 열린 뒤(이번 업데이트부터) 공부한 시간
const studied = () => Math.max(0, S().stats.totalMin - st().base2);
// 화마다 need(분)를 채우면 열림. need 가 없으면 화 순서 × STORY_MIN_PER_EP
const needOf = (ep, i) => (ep.need != null ? ep.need : i * STORY_MIN_PER_EP);
// 🎭 테마극장은 공부 시간이 아니라 별사탕으로 한 편씩 구매해서 봄
const TT_PRICE = 100;
const isTheme = (ch) => !!ch && ch.season === "테마극장";
const ttBought = () => { const s = st(); if (!s.ttBought) s.ttBought = []; return s.ttBought; };
const isOpen = (ep, i) => PREVIEW || (ep && isTheme(ep.ch) ? ttBought().includes(ep.ch.id) : studied() >= needOf(ep, i));
function buyTheme(id) {
  const s = S(); if (ttBought().includes(id)) return true;
  if (s.candy < TT_PRICE) { TS.toast && TS.toast(`별사탕이 ${TT_PRICE - s.candy}개 모자라요`); return false; }
  s.candy -= TT_PRICE; ttBought().push(id); TS.sfx("coin"); TS.save(); TS.refresh(); return true;
}
const unlockedN = () => allEps().filter((e, i) => isOpen(e, i)).length;
// 아직 안 열린 화 중 가장 먼저 열릴 화
const nextEp = () => { const L = allEps().map((ep, i) => ({ ep, need: needOf(ep, i) })).filter((x) => !isTheme(x.ep.ch) && x.need > studied()).sort((a, b) => a.need - b.need); return L[0] || null; };
const nextIn = () => { const x = nextEp(); return x ? Math.max(0, x.need - studied()) : 0; };
const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);

/* ───── 스토리 탭 ───── */
// 탭: 메인 스토리 / 테마극장 / 사도 이야기 (마지막으로 본 탭을 기억)
const TAB_KEY = "story-tab";
const tabOf = (ch) => (/^시즌/.test(ch.season) ? "main" : ch.season === "테마극장" ? "theme" : "side");
const getTab = () => { try { return localStorage.getItem(TAB_KEY) || "main"; } catch (e) { return "main"; } };
const setTab = (t) => { try { localStorage.setItem(TAB_KEY, t); } catch (e) { /* 무시 */ } };
const ttNum = (ch) => { const m = /^tt(\d+)$/.exec(ch.id); return m ? +m[1] : 0; };
const thumbOf = (ch) => { for (const ep of ch.eps) for (const L of ep.lines) if (typeof L.cg === "string" && L.cg && !/\.webm$/.test(L.cg)) return L.cg; for (const ep of ch.eps) for (const L of ep.lines) if (L.bg) return L.bg; return ""; };
let themeFilter = "all", themeQuery = "";

function epItems(ch, eps, seen, list) {
  return (list || ch.eps).map((ep) => {
    const i = eps.findIndex((x) => x.id === ep.id), lock = !isOpen(eps[i], i);
    return `<li class="${lock ? "lock" : ""} ${seen.has(ep.id) ? "seen" : ""}">
      <button ${lock ? "disabled" : ""} data-play="${ep.id}">
        <b>${ch.eps.indexOf(ep) + 1}화</b><span>${esc(ep.title)}</span>
        <em>${lock ? (isTheme(ch) ? `🔒 🍬 ${TT_PRICE}개로 열기` : `🔒 공부 ${hm(Math.max(0, needOf(ep, i) - studied()))} 더`) : seen.has(ep.id) ? "✔ 다시 보기" : "NEW"}</em>
      </button>${PREVIEW ? `<button class="story-script" data-script="${ep.id}">📜 대본</button>` : ""}</li>`;
  }).join("");
}
function chInfo(ch, eps, seen) {
  const idx = ch.eps.map((ep) => eps.findIndex((x) => x.id === ep.id));
  const nOpen = idx.filter((k) => isOpen(eps[k], k)).length, nSeen = ch.eps.filter((ep) => seen.has(ep.id)).length;
  return { idx, nOpen, nSeen, state: !nOpen ? (isTheme(ch) ? `🍬 ${TT_PRICE}` : "🔒") : nSeen === ch.eps.length ? "✔ 다 봄" : `${nSeen} / ${ch.eps.length}화` };
}
// 접는 카드 (메인 스토리 · 사도 이야기 · 예고편)
function chDetails(ch, eps, seen, firstNew, isCur) {
  const { nOpen, state } = chInfo(ch, eps, seen);
  const list = ch.fold ? ch.eps.filter((ep, n) => { const k = eps.findIndex((x) => x.id === ep.id); return isOpen(eps[k], k) || ch.eps.slice(0, n).filter((q) => { const r = eps.findIndex((x) => x.id === q.id); return !isOpen(eps[r], r); }).length < 3; }) : ch.eps;
  return `<details class="card story-ch story-chd" ${isCur && !ch.fold ? "open" : ""}>
    <summary class="card-title">${esc(ch.season)} · ${esc(ch.name)} <small>${esc(ch.title)}</small><em>${state}</em></summary>
    ${ch.fold ? `<details class="story-fold" open><summary>${nOpen} / ${ch.eps.length}화 열림 · 눌러서 펼치기</summary>` : ""}
    <ol class="story-eps">${epItems(ch, eps, seen, list)}</ol>${ch.fold ? "</details>" : ""}
  </details>`;
}
// 테마극장: 썸네일 카드 그리드 → 누르면 화 목록 창
function themeCard(ch, eps, seen, num) {
  const { nOpen, nSeen, state } = chInfo(ch, eps, seen);
  const n = num || ttNum(ch), th = thumbOf(ch), cast = num ? `${ch.season} · ${ch.name} · ${ch.eps.length}화` : (ch.title || "").replace(/^주연:\s*/, ""), nm = num && ch.title ? ch.title : ch.name;
  const hasNew = nOpen > nSeen;
  const kind = !nOpen ? "lock" : nSeen === ch.eps.length ? "done" : nSeen ? "ing" : "new";
  return `<button class="tt-card ${kind}" data-tt="${ch.id}" data-kind="${kind}" data-q="${esc((ch.name + " " + cast + " " + n).toLowerCase())}">
    <span class="tt-thumb">${th ? `<img src="${th}" alt="" loading="lazy">` : ""}<i class="tt-no">#${String(n).padStart(2, "0")}</i>${hasNew ? '<i class="tt-new">NEW</i>' : ""}</span>
    <b class="tt-name">${esc(nm)}</b>
    <small class="tt-cast">${esc(cast)}</small>
    <span class="tt-foot"><span class="bar"><i style="width:${(nSeen / ch.eps.length) * 100}%"></i></span><em>${state}</em></span>
  </button>`;
}
function openTheme(id) {
  const ch = chapters().find((c) => c.id === id); if (!ch) return;
  const eps = allEps(), seen = new Set(st().seen), th = thumbOf(ch);
  const first = ch.eps.find((ep) => { const k = eps.findIndex((x) => x.id === ep.id); return isOpen(eps[k], k) && !seen.has(ep.id); });
  TS.modal(`<div class="tt-modal">
    ${th ? `<div class="tt-hero"><img src="${th}" alt=""><span><i>${tabOf(ch) === "main" ? `📖 ${esc(ch.season)}` : `🎭 테마극장 #${String(ttNum(ch)).padStart(2, "0")}`}</i><b>${esc(ch.name)}</b><small>${esc(ch.title)}</small></span></div>` : `<h2>${esc(ch.name)}</h2>`}
    ${isTheme(ch) && !ttBought().includes(ch.id) && !PREVIEW ? `<button class="btn pink tt-go" id="tt-buy" ${S().candy < TT_PRICE ? "disabled" : ""}>🍬 별사탕 ${TT_PRICE}개로 구매 (가진 별사탕 ${S().candy})</button>` : ""}
    ${first ? `<button class="btn yellow tt-go" data-play="${first.id}">▶ 이어 보기 — ${ch.eps.indexOf(first) + 1}화 ${esc(first.title)}</button>` : ""}
    <ol class="story-eps">${epItems(ch, eps, seen)}</ol>
    <div class="modal-actions"><button class="btn" data-close>닫기</button></div></div>`, (m, close) => {
    m.querySelectorAll("[data-play]").forEach((b) => (b.onclick = () => { close(); play(b.dataset.play); }));
    m.querySelectorAll("[data-script]").forEach((b) => (b.onclick = () => showScript(b.dataset.script)));
    const buy = m.querySelector("#tt-buy"); if (buy) buy.onclick = () => { if (buyTheme(id)) { close(); openTheme(id); } };
  }, { cls: "tt-modal-wrap" });
}
function applyThemeFilter(el) {
  const q = themeQuery.trim().toLowerCase();
  let shown = 0;
  el.querySelectorAll(".tt-card").forEach((c) => {
    const k = c.dataset.kind;
    const okF = themeFilter === "all" || (themeFilter === "todo" ? k === "new" || k === "ing" : themeFilter === "done" ? k === "done" : k === "lock");
    const ok = okF && (!q || c.dataset.q.includes(q));
    c.hidden = !ok; if (ok) shown++;
  });
  const e = el.querySelector(".tt-empty"); if (e) e.hidden = shown > 0;
}

function render() {
  const el = $("view-story");
  const eps = allEps(), open = unlockedN(), seen = new Set(st().seen);
  const firstNew = eps.findIndex((e, i) => isOpen(e, i) && !seen.has(e.id));
  const tab = getTab();
  const chs = chapters();
  const count = (t) => { const L = chs.filter((c) => tabOf(c) === t); const n = L.reduce((a, c) => a + c.eps.filter((ep) => { const k = eps.findIndex((x) => x.id === ep.id); return isOpen(eps[k], k) && !seen.has(ep.id); }).length, 0); return n; };
  const badge = (t) => { const n = count(t); return n ? `<i class="st-badge">${n}</i>` : ""; };
  // 지금 볼 차례 챕터 (메인/사도 탭에서 펼쳐 둘 것)
  const curCh = (() => { if (firstNew >= 0) return eps[firstNew].ch.id; const L = chs.filter((c) => c.eps.some((ep) => { const k = eps.findIndex((x) => x.id === ep.id); return isOpen(eps[k], k); })); return L.length ? L[L.length - 1].id : ""; })();
  let body = "";
  const bar = (n, what) => { const fb = (k, label) => `<button data-ttf="${k}" class="${themeFilter === k ? "on" : ""}">${label}</button>`; return `<div class="card tt-bar">
        <input type="search" class="tt-search" placeholder="🔍 ${what}" value="${esc(themeQuery)}">
        <div class="seg small">${fb("all", "전체")}${fb("todo", "볼 거리")}${fb("done", "다 본 것")}${fb("lock", "잠김")}</div>
        <small class="hint">전체 ${n}편 · 카드를 누르면 화 목록이 열려요</small>
      </div>`; };
  if (tab === "cg" || tab === "video") {
    body = ""; // 아래 CG 앨범 · 특별 영상 카드가 채움
  } else if (tab === "main") {
    const L = chs.filter((c) => tabOf(c) === "main");
    body = `${bar(L.length, "챕터 이름이나 시즌으로 찾기")}
      <div class="tt-grid">${L.map((c, k) => themeCard(c, eps, seen, k + 1)).join("")}</div>
      <p class="hint tt-empty" hidden>조건에 맞는 이야기가 없어요.</p>`;
  } else if (tab === "theme") {
    const L = chs.filter((c) => tabOf(c) === "theme");
    const full = L.filter((c) => ttNum(c)).sort((a, b) => ttNum(a) - ttNum(b)), rest = L.filter((c) => !ttNum(c));
    const fb = (k, label) => `<button data-ttf="${k}" class="${themeFilter === k ? "on" : ""}">${label}</button>`;
    body = `<div class="card tt-bar">
        <input type="search" class="tt-search" placeholder="🔍 사도 이름이나 제목으로 찾기" value="${esc(themeQuery)}">
        <div class="seg small">${fb("all", "전체")}${fb("todo", "볼 거리")}${fb("done", "다 본 것")}${fb("lock", "잠김")}</div>
        <small class="hint">전체 ${full.length}편 · 카드를 누르면 화 목록이 열려요</small>
      </div>
      <div class="tt-grid">${full.map((c) => themeCard(c, eps, seen)).join("")}</div>
      <p class="hint tt-empty" hidden>조건에 맞는 테마극장이 없어요.</p>
      ${rest.map((c) => chDetails(c, eps, seen, firstNew, false)).join("")}`;
  } else {
    body = chs.filter((c) => tabOf(c) === tab).map((c) => chDetails(c, eps, seen, firstNew, c.id === curCh)).join("") || '<div class="card"><p class="hint">이야기를 준비하고 있어요!</p></div>';
  }
  el.dataset.tab = tab;
  el.innerHTML = `
    <div class="card story-head">
      <h2 class="ribbon">사도 이야기</h2>
      <p>공부할수록 다음 이야기가 열려요.
        ${open < eps.length ? `다음 화까지 공부 <b>${hm(nextIn())}</b> 남았어요.` : "지금 있는 이야기는 모두 열렸어요!"}</p>
      <div class="story-prog"><span class="bar"><i style="width:${(() => { const x = nextEp(); if (!x) return 100; const prevNeed = Math.max(0, ...eps.map((e, k) => needOf(e, k)).filter((n) => n <= studied())); return Math.min(100, ((studied() - prevNeed) / Math.max(1, x.need - prevNeed)) * 100).toFixed(1); })()}%"></i></span>
        <small>${Math.min(open, eps.length)} / ${eps.length}화 열림 · 본 화 ${seen.size}</small></div>
      ${firstNew >= 0 ? `<button class="btn yellow" data-play="${eps[firstNew].id}">▶ 이어 보기 — ${esc(eps[firstNew].title)}</button>` : ""}
    </div>
    <div class="seg story-tabs">
      <button data-stab="main" class="${tab === "main" ? "on" : ""}">📖 메인 스토리${badge("main")}</button>
      <button data-stab="theme" class="${tab === "theme" ? "on" : ""}">🎭 테마극장${badge("theme")}</button>
      <button data-stab="side" class="${tab === "side" ? "on" : ""}">💬 사도 이야기${badge("side")}</button>
      <button data-stab="cg" class="${tab === "cg" ? "on" : ""}">🖼️ CG 앨범</button>
      <button data-stab="video" class="${tab === "video" ? "on" : ""}">🎞️ 특별 영상</button>
    </div>
    ${body}
    <p class="hint">시즌 1은 원작 메인 스토리 줄거리(「트릭컬 스토리 정리」)를, 사도 이야기는 「트릭컬 사도 정리」의 대사·말투를 바탕으로 새로 쓴 팬 창작이에요.</p>`;
  el.querySelectorAll("[data-play]").forEach((b) => (b.onclick = () => play(b.dataset.play)));
  el.querySelectorAll("[data-script]").forEach((b) => (b.onclick = () => showScript(b.dataset.script)));
  el.querySelectorAll("[data-stab]").forEach((b) => (b.onclick = () => { setTab(b.dataset.stab); TS.refresh(); }));
  el.querySelectorAll("[data-tt]").forEach((b) => (b.onclick = () => openTheme(b.dataset.tt)));
  el.querySelectorAll("[data-ttf]").forEach((b) => (b.onclick = () => { themeFilter = b.dataset.ttf; el.querySelectorAll("[data-ttf]").forEach((x) => x.classList.toggle("on", x === b)); applyThemeFilter(el); }));
  const sq = el.querySelector(".tt-search"); if (sq) sq.oninput = () => { themeQuery = sq.value; applyThemeFilter(el); };
  if (tab === "theme" || tab === "main") applyThemeFilter(el);
  if (PREVIEW) el.insertAdjacentHTML("afterbegin", '<div class="card story-preview-note">🔍 <b>미리보기 모드</b> — 모든 화가 열려 있고 📜 대본으로 구성을 볼 수 있어요. 여기서 본 건 기록·보상에 반영되지 않아요.</div>');
}
/* 대본 보기 (미리보기 모드) */
function showScript(id) {
  const ep = allEps().find((e) => e.id === id);
  if (!ep) return;
  const tag = (t) => `<span class="sc-tag">${t}</span>`;
  const rows = ep.lines.map((L) => {
    const meta = [];
    if (L.bg) meta.push(tag("배경 " + L.bg.split("/").pop()));
    if (L.loc) meta.push(tag("📍 " + esc(L.loc)));
    if (L.title) meta.push(tag("제목 " + esc(L.title + " · " + (L.sub || ""))));
    if (L.in) meta.push(tag(`등장 ${esc(nameOf(L.in))} (${L.at || "C"})`));
    if (L.out) meta.push(tag(`퇴장 ${esc(nameOf(L.out))}`));
    if (L.shake) meta.push(tag("흔들림")); if (L.flash) meta.push(tag("번쩍"));
    let body = "";
    if (L.s) body = `<b>${esc(nameOf(L.s))}</b>${L.f ? `<i>${esc(L.f)}</i>` : ""}${L.e ? `<i>${esc(L.e)}</i>` : ""}${L.st ? `<i>${L.st === "shout" ? "외침" : "속마음"}</i>` : ""} ${esc(fmtT(L.t).replace(/\*/g, ""))}`;
    else if (L.n) body = `<em>${esc(fmtT(L.n))}</em>`;
    else if (L.choice) body = `<b>선택지</b> ${L.choice.map((c, k) => `${k + 1}) ${esc(c)}`).join(" / ")}`;
    return `<li>${meta.join("")}${body ? `<p>${body}</p>` : ""}</li>`;
  }).join("");
  TS.modal(`<h2>📜 ${esc(ep.title)}</h2><ol class="story-sc">${rows}</ol>
    <div class="modal-actions"><button class="btn yellow" data-close>닫기</button></div>`);
}
if (PREVIEW && window.TitleScreen) window.TitleScreen.show = (done) => { done(); }; // 미리보기: 시작 화면 건너뜀
/* ───── 🎞️ 특별 영상 (움직이는 CG): 공부 시간으로 하나씩 열림 ───── */
function videoCard() {
  if (typeof CG_VIDEOS === "undefined" || !CG_VIDEOS.length) return "";
  return `<div class="card story-ch"><h3 class="card-title">🎞️ 특별 영상 <small>움직이는 CG ${CG_VIDEOS.filter((v) => PREVIEW || studied() >= v.need).length} / ${CG_VIDEOS.length}</small></h3>
    <div class="cgv-grid">${(() => {
      // 열린 영상 전부 + 다음에 열릴 3개만 (나머지는 개수만)
      const L = CG_VIDEOS.slice().sort((a, b) => a.need - b.need);
      const open = L.filter((v) => PREVIEW || studied() >= v.need), lock = L.filter((v) => !(PREVIEW || studied() >= v.need));
      window.__cgvMore = Math.max(0, lock.length - 3);
      return open.concat(lock.slice(0, 3));
    })().map((v) => {
      const open = PREVIEW || studied() >= v.need;
      return `<button class="cgv ${open ? "" : "lock"}" ${open ? `data-cgv="${v.id}"` : "disabled"}>
        <img src="https://jyh0315.github.io/trickstudy-assets/video/${v.id}.jpg" alt="" loading="lazy"><b>${esc(v.title)}</b>${(() => { const f = fromOf(v.id); return f ? `<small class="cgv-from">${esc(f.label)}</small>` : ""; })()}
        <em>${open ? "▶ 보기" : `🔒 공부 ${hm(Math.max(0, v.need - studied()))} 더`}</em></button>`;
    }).join("")}</div>${window.__cgvMore ? `<p class="hint" style="margin:8px 0 0">🔒 그 밖에 ${window.__cgvMore}개가 더 기다리고 있어요. 공부할수록 하나씩 열려요!</p>` : ""}</div>`;
}
function playVideo(id) {
  const v = CG_VIDEOS.find((x) => x.id === id); if (!v) return;
  // 화면 가득, 기본 재생바 없이: 누르면 일시정지/재생, 아래 얇은 진행선, 위에 제목·닫기
  const ov = document.createElement("div");
  ov.className = "cgv-overlay";
  ov.innerHTML = `<video src="https://jyh0315.github.io/trickstudy-assets/video/${v.id}.webm" poster="https://jyh0315.github.io/trickstudy-assets/video/${v.id}.jpg" autoplay loop playsinline></video>
    <div class="cgv-top"><b>🎞️ ${esc(v.title)}${(() => { const f = fromOf(v.id); return f ? ` <small>— ${esc(f.label)}</small>` : ""; })()}</b><button class="cgv-x" title="닫기">✕</button></div>
    <div class="cgv-pause">❚❚</div><div class="cgv-line"><i></i></div>`;
  document.body.appendChild(ov);
  const vid = ov.querySelector("video"), line = ov.querySelector(".cgv-line i");
  if (window.BGM && window.BGM.pauseFor) window.BGM.pauseFor("video");
  let raf = 0; const tick = () => { if (vid.duration) line.style.width = (vid.currentTime / vid.duration) * 100 + "%"; raf = requestAnimationFrame(tick); }; tick();
  let hideT = 0; const wake = () => { ov.classList.add("ui"); clearTimeout(hideT); hideT = setTimeout(() => ov.classList.remove("ui"), 2200); }; wake();
  const close = () => { cancelAnimationFrame(raf); ov.remove(); document.removeEventListener("keydown", key); if (window.BGM && window.BGM.resumeFrom) window.BGM.resumeFrom("video"); };
  const key = (e) => { if (e.key === "Escape") close(); if (e.key === " ") { e.preventDefault(); toggle(); } };
  const toggle = () => { if (vid.paused) { vid.play(); ov.classList.remove("paused"); } else { vid.pause(); ov.classList.add("paused"); } wake(); };
  document.addEventListener("keydown", key);
  ov.addEventListener("pointermove", wake);
  ov.onclick = (e) => { if (e.target.closest(".cgv-x")) return close(); toggle(); };
}
TS.on("refresh", (view) => {
  if (view !== "story") return;
  const el = $("view-story"); if (!el || el.querySelector(".cgv-grid") || el.dataset.tab !== "video") return;
  const hint = el.querySelector(":scope > p.hint");
  (hint || el.lastElementChild).insertAdjacentHTML("beforebegin", videoCard());
  el.querySelectorAll("[data-cgv]").forEach((b) => (b.onclick = () => playVideo(b.dataset.cgv)));
});
TS.views.story = render;

/* ───── 재생기 ───── */
const SLOTS = { L: "29%", C: "50%", R: "69%" };
const STICKER = { "!": "❗", "?": "❓", "!?": "⁉️", "♥": "💗", "💧": "💧", "💢": "💢", "…": "💬", "✨": "✨", "💡": "💡" };
let P = null; // 재생 중 상태

/* ───── 이야기 배경음악 (로비 음악은 잠깐 멈춤) ───── */
const music = new Audio(); music.loop = true;
let fadeT = 0;
const mVol = () => (window.BGM && window.BGM.vol != null ? window.BGM.vol : 0.4);
function setMusic(file) {
  clearInterval(fadeT);
  const to = file ? "https://jyh0315.github.io/trickstudy-assets/bgm/" + encodeURIComponent(file) : "";
  if (to && music.src.endsWith(encodeURIComponent(file)) && !music.paused) return;
  const swap = () => {
    if (!to) { music.pause(); return; }
    music.src = to; music.volume = 0; music.play().catch(() => {});
    fadeT = setInterval(() => { music.volume = Math.min(mVol(), music.volume + mVol() / 15); if (music.volume >= mVol()) clearInterval(fadeT); }, 60);
  };
  if (music.paused || !music.src) return swap();
  fadeT = setInterval(() => { music.volume = Math.max(0, music.volume - mVol() / 10); if (music.volume <= 0.01) { clearInterval(fadeT); swap(); } }, 50); // 지금 곡을 줄이고 다음 곡
}
function stopMusic() { clearInterval(fadeT); fadeT = setInterval(() => { music.volume = Math.max(0, music.volume - 0.04); if (music.volume <= 0.01) { clearInterval(fadeT); music.pause(); } }, 40); }

function play(epId, opts) {
  // epId 대신 화 객체를 바로 줄 수도 있음 (데이트 등). opts.date: 대사록·되감기·건너뛰기 없음, opts.onEnd(결과) → 끝 카드 HTML
  const ep = typeof epId === "object" ? epId : allEps().find((e) => e.id === epId);
  if (!ep || P) return;
  const root = document.createElement("div");
  root.id = "story";
  // 게임(트릭컬 스토리) 화면과 같은 1280×640 무대를 만들고 화면 크기에 맞춰 통째로 확대·축소
  root.innerHTML = `<div class="sp-zone">
    <div class="sp-bg"></div><div class="sp-bg next"></div>
    <div class="sp-stage"></div>
    <div class="sp-fade"></div>
    <div class="sp-loc hidden"></div>
    <div class="sp-titlecard hidden"><small></small><b></b></div>
    <div class="sp-choice hidden"></div>
    <div class="sp-box narr">
      <div class="sp-pf"><span class="sp-pf-in"></span></div>
      <div class="sp-name"><span></span></div>
      <div class="sp-text"></div>
      <span class="sp-next"></span>
    </div>
    <div class="sp-ctrl">
      <button class="sp-btn" data-c="back" title="이전 대사로 (← · Backspace)">◀<br>이전</button>
      <button class="sp-btn" data-c="log" title="지난 대사 모아 보기 (↑ · 휠 위로)">📜<br>대사록</button>
      <button class="sp-btn" data-c="nextep" title="다 보면 다음 화 바로 재생">다음화<br>자동재생</button>
      <button class="sp-btn" data-c="auto" title="대사 자동 넘김">대사<br><b>AUTO</b></button>
      <button class="sp-btn menu" data-c="menu" title="메뉴"><i></i><i></i><i></i></button>
      <div class="sp-menu hidden">
        <button data-c="log">📜 지난 대사</button>
        <button data-c="skip">⏭ 건너뛰기</button>
        <button data-c="howto">✋ 만지는 법</button>
        <button data-c="close">🚪 나가기</button>
      </div>
    </div>
    <div class="sp-log hidden"><div class="sp-log-in"></div><button class="btn white small" data-c="logclose">닫기</button></div>
  </div>`;
  document.body.appendChild(root);
  document.body.classList.add("story-open");
  // 테마극장은 교주가 나오지 않는 이야기라 선택지(직접 넣은 것·자동으로 붙는 것 모두) 없이 진행
  const isTT = ep.tt != null || /^tt/.test(String(ep.id));
  const lines0 = ep.noAuto ? ep.lines.slice() : enrich(ep.lines);
  P = { ep: { ...ep, lines: isTT ? lines0.filter((l) => !l.choice) : lines0 }, root, i: -1, actors: {}, seq: 0, typing: null, auto: false, autoT: 0, log: [], wait: false, done: false, opts: opts || {}, picks: [], touchKind: "" };
  if (P.opts.date) root.classList.add("sp-date");
  if (window.BGM && window.BGM.pauseFor) window.BGM.pauseFor("story");
  if (ep.bgm && S().settings.sound !== false) setMusic(ep.bgm);
  root.addEventListener("click", (e) => {
    // 크롬은 클릭 안에서 깨운 오디오만 소리가 남 → 누를 때마다 깨워 둠 (말소리·효과음)
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch (_) { /* 무시 */ }
    const c = e.target.closest("[data-c]");
    if (c) return ctrl(c.dataset.c);
    if (e.target.closest(".sp-choice, .sp-log")) return;
    advance();
  });
  document.addEventListener("keydown", onKey);
  root.addEventListener("wheel", (e) => { if (e.target.closest(".sp-log") || P.opts.date) return; if (e.deltaY < -20) ctrl("log"); else if (e.deltaY > 20 && root.querySelector(".sp-log").classList.contains("hidden")) advance(); }, { passive: true });
  bindTouch(root);
  prefetchActors(P.ep);
  fit(); window.addEventListener("resize", fit);
  syncBtns();
  advance();
  setTimeout(() => touchTip(false), 2200);
}
// 휴대폰 세로 화면: 무대(그림)만 줄이고, 대사창·선택지·버튼·대사록은 무대 밖으로 꺼내 원래 글씨 크기로 (통째로 줄이면 글씨가 6px 정도로 작아짐)
const PORT_UI = [".sp-choice", ".sp-box", ".sp-ctrl", ".sp-log"];
function fit() {
  if (!P) return;
  const W = window.innerWidth, H = window.innerHeight, port = H > W * 1.15;
  const zone = P.root.querySelector(".sp-zone");
  if (port !== P.root.classList.contains("sp-portrait")) {
    P.root.classList.toggle("sp-portrait", port);
    for (const sel of PORT_UI) {
      const el = P.root.querySelector(sel); if (!el) continue;
      if (port) P.root.appendChild(el); else zone.appendChild(el);
    }
  }
  // 세로: 가운데 900px 만 보이게 잘라 그림을 조금 더 크게, 화면 위쪽에 둠
  const k = port ? Math.min(W / 900, (H * 0.6) / 720) : Math.min(W / 1280, H / 720);
  zone.style.transform = port ? `translate(-50%, -64%) scale(${k})` : `translate(-50%, -50%) scale(${k})`;
}
function onKey(e) {
  if (!P) return;
  if (e.key === "Escape") return close();
  if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") { e.preventDefault(); advance(); }
  if (P.opts.date) return; // 데이트: 되감기·대사록 없음
  if (e.key === "ArrowLeft" || e.key === "Backspace") { e.preventDefault(); back(); }
  if (e.key === "ArrowUp") { e.preventDefault(); ctrl("log"); }
}
function ctrl(c) {
  const menu = P.root.querySelector(".sp-menu");
  if (c !== "menu") menu.classList.add("hidden");
  if (c === "menu") return menu.classList.toggle("hidden");
  if (P.opts.date && /^(back|log|skip|nextep)$/.test(c)) return;
  if (c === "nextep") { st().nextAuto = !st().nextAuto; TS.save(); return syncBtns(); }
  if (c === "close") return close();
  if (c === "howto") return touchTip(true);
  if (c === "back") return back();
  if (c === "auto") { P.auto = !P.auto; syncBtns(); if (P.auto && !P.typing && !P.wait) scheduleAuto(); return; }
  if (c === "skip") { // 선택지·끝까지 건너뛰기
    while (P.i < P.ep.lines.length - 1) {
      const L = P.ep.lines[P.i + 1];
      if (L.choice) break;
      P.i++;
      silentApply(L);
    }
    finishTyping();
    return advance();
  }
  if (c === "log") {
    const lg = P.root.querySelector(".sp-log");
    lg.querySelector(".sp-log-in").innerHTML = P.log.map((x) => `<p>${x.who ? `<b>${esc(x.who)}</b>` : ""}${esc(x.t)}</p>`).join("") || "<p>아직 대사가 없어요.</p>";
    lg.classList.remove("hidden");
    const inn = lg.querySelector(".sp-log-in"); inn.scrollTop = inn.scrollHeight; // 가장 최근 대사부터
    return;
  }
  if (c === "logclose") P.root.querySelector(".sp-log").classList.add("hidden");
}
// 건너뛸 때 배경·등장인물만 맞춰 둠
function silentApply(L) {
  if (L.bg) setBg(L.bg, true);
  P.skipping = 1;
  if (L.clear) Object.keys(P.actors).forEach(leave);
  if (L.cg != null) showCg(L.cg); else if (L.clear) showCg(""); // 장면이 바뀌면 남은 CG도 치움
  if (L.in) enter(L.in, L.at || "C", null, L.flip);
  P.skipping = 0;
  if (L.out) leave(L.out);
  if (L.s || L.n) P.log.push({ who: L.s ? nameOf(L.s) : "", t: fmtT(L.t || L.n) });
}
/* ◀ 이전 대사: 0번 줄부터 그 앞까지 무대 상태(배경·CG·사도)를 다시 계산해 맞추고, 그 대사를 다시 보여 줌 */
function back() {
  if (!P || P.done) return;
  const L = P.ep.lines, cur = Math.min(P.i, L.length - 1);
  let target = -1;
  for (let j = cur - 1; j >= 0; j--) if (L[j].s || L[j].n) { target = j; break; }
  if (target < 0) return TS.toast && TS.toast("첫 대사예요");
  clearTimeout(P.typing); P.typing = null; clearTimeout(P.autoT);
  P.wait = false;
  P.root.querySelector(".sp-choice").classList.add("hidden");
  P.root.querySelector(".sp-titlecard").classList.add("hidden");
  P.root.querySelector(".sp-fade").classList.remove("on");
  // 0 ~ target-1 까지 무대 상태 계산
  let bg = null, cg = "", cast = new Map();
  const log = [];
  for (let j = 0; j < target; j++) {
    const x = L[j];
    if (x.bg) bg = x.bg;
    if (x.clear) { cast = new Map(); if (x.cg == null) cg = ""; }
    if (x.cg != null) cg = x.cg;
    if (x.in) cast.set(x.in, { at: x.at || "C", flip: x.flip });
    if (x.out) cast.delete(x.out);
    if (x.s || x.n) log.push({ who: x.s ? nameOf(x.s) : "", t: fmtT(x.t || x.n) });
  }
  // 그 대사 줄 자체의 등장·CG는 run 이 다시 처리하므로, 그 줄에서 새로 나오는 사도는 빼 둠
  P.skipping = 1;
  if (bg) { setBg(bg, true); P.hadBg = true; }
  showCg(cg);
  Object.keys(P.actors).forEach((id) => { if (!cast.has(id)) leave(id); });
  cast.forEach((v, id) => enter(id, v.at, null, v.flip));
  P.skipping = 0;
  P.log = log;
  P.i = target - 1;
  // 배경이 바뀌는 줄로 되돌아가면 페이드 없이 바로
  const t = L[target];
  if (t.bg) { setBg(t.bg, true); P.hadBg = true; P.i = target; run({ ...t, bg: null }); }
  else advance();
  TS.sfx && TS.sfx("click");
}
/* 등장 사도 미리 받아 두기: 이 화 + 다음 화에 나오는 움직이는 사도 파일을 먼저 불러 둠 (등장할 때 빈 화면으로 기다리지 않게) */
const PREFETCHED = new Set();
function prefetchActors(ep) {
  if (typeof SPINE_DATA === "undefined" || typeof SPINE_HOSTS === "undefined" || !window.Live) return;
  const all = allEps(), k = all.findIndex((e) => e.id === ep.id);
  const ids = new Set();
  [ep, k >= 0 ? all[k + 1] : null].filter(Boolean).forEach((e) => e.lines.forEach((l) => { if (l.in) ids.add(l.in); }));
  let delay = 0;
  ids.forEach((id) => {
    const d = SPINE_DATA[id]; if (!d || PREFETCHED.has(id)) return;
    PREFETCHED.add(id);
    const skin = d.skins[Math.min(window.Live.curSkin ? window.Live.curSkin(id) : 0, d.skins.length - 1)][0];
    const h = SPINE_HOSTS[0], base = h.url + h.dir(d.dir) + "/" + skin;
    // 앞쪽 사도부터 조금씩 나눠서 (한꺼번에 몰리지 않게)
    setTimeout(() => {
      fetch(encodeURI(base + ".atlas.asset")).then((r) => r.ok ? r.text() : "").then((t) => {
        const tex = (t.split("\n").find((x) => /\.(webp|png)\s*$/.test(x)) || "").trim();
        if (tex) { const im = new Image(); im.src = encodeURI(h.url + h.dir(d.dir) + "/" + tex); }
      }).catch(() => {});
      fetch(encodeURI(base + ".skel.asset")).catch(() => {});
    }, delay);
    delay += 120;
  });
}
function syncBtns() {
  P.root.querySelector('[data-c="auto"]').classList.toggle("on", P.auto);
  P.root.querySelector('[data-c="nextep"]').classList.toggle("on", !!st().nextAuto);
}
function scheduleAuto() { clearTimeout(P.autoT); if (P.auto) P.autoT = setTimeout(advance, 1400); }

function advance() {
  if (!P || P.wait) return;
  if (P.typing) return finishTyping();
  clearTimeout(P.autoT);
  P.i++;
  const L = P.ep.lines[P.i];
  if (!L) return end();
  run(L);
}
function run(L) {
  // 장면 전환: 화면이 천천히 어두워졌다가 새 배경으로 밝아짐 (첫 배경은 바로)
  if (L.bg && P.hadBg) {
    const fade = P.root.querySelector(".sp-fade");
    P.wait = true;
    fade.classList.add("on");
    setTimeout(() => {
      if (!P) return;
      setBg(L.bg, true);
      fade.classList.remove("on");
      setTimeout(() => { if (!P) return; P.wait = false; run({ ...L, bg: null }); }, 700);
    }, 750);
    return;
  }
  const box = P.root.querySelector(".sp-box");
  let speak = false;
  if (L.bg) { setBg(L.bg, true); P.hadBg = true; }
  if (L.music != null && S().settings.sound !== false) setMusic(L.music);
  if (L.sfx) sfxPlay(L.sfx);
  if (L.clear) Object.keys(P.actors).forEach(leave); // 무대 비우기
  if (L.cg != null) showCg(L.cg); else if (L.clear) showCg(""); // 장면이 바뀌면 남은 CG도 치움
  if (!P.skipping) setTimeout(() => preMount(P ? P.i : 0), 60);
  if (L.in) enter(L.in, L.at || "C", L.f, L.flip);
  else if (L.flip != null && L.s && P.actors[L.s]) { P.actors[L.s].flip = L.flip; P.actors[L.s].el.classList.toggle("flip", !!L.flip); } // 말하면서 돌아보기
  if (L.out) leave(L.out);
  if (L.loc) showLoc(L.loc);
  if (L.shake) { P.root.classList.remove("shake"); void P.root.offsetWidth; P.root.classList.add("shake"); TS.sfx("poke"); }
  if (L.flash) { P.root.classList.remove("flash-w"); void P.root.offsetWidth; P.root.classList.add("flash-w"); }
  if (L.title) return titleCard(L);
  if (L.choice) return choice(L);
  if (L.touch) return touchWait(L);
  if (L.n && !L.s) P.root.classList.remove("cg-talk");
  if (L.s || L.n) {
    speak = true;
    const me = L.s === "me", who = L.s ? nameOf(L.s) : "";
    // 나레이션은 프로필·이름표 없이 가운데 정렬
    box.className = "sp-box" + (L.st ? " " + L.st : "") + (L.s ? "" : " narr");
    if (L.st === "shout") { box.style.animation = "none"; void box.offsetWidth; box.style.animation = ""; }
    if (L.s) {
      P.root.querySelector(".sp-name span").textContent = who;
      const pic = picOf(L.s);
      P.root.querySelector(".sp-pf-in").innerHTML = pic ? `<img src="${pic}" alt="">` : `<b>${me ? "📖" : esc(who.slice(0, 1))}</b>`;
    }
    if (L.s && L.s !== "me" && !P.actors[L.s] && TS.SADO_MAP[L.s] && !P.skipping) enter(L.s, Object.keys(P.actors).length % 2 ? "R" : "L", L.f);
    // CG 가 떠 있는데 무대의 사도가 말하면: CG는 위쪽 액자로 작아지고 사도들이 앞에 나와 연기 (나레이션이면 다시 크게)
    { const cgOn = !!P.root.querySelector(".sp-cg.on"), actorTalk = cgOn && !!L.s && L.s !== "me" && !!P.actors[L.s];
      if (actorTalk) P.cgSpeaks = (P.cgSpeaks || 0) + 1;
      P.root.classList.toggle("cg-talk", actorTalk && P.cgSpeaks > 1); }
    // 말하는 사도는 밝게·살짝 앞으로, 나머지는 살짝 어둡게
    for (const [id, a] of Object.entries(P.actors)) { a.el.classList.toggle("dim", !!L.s && !me && id !== L.s); a.el.classList.toggle("speak", id === L.s); }
    if (L.s && L.s !== "me" && P.actors[L.s] && !P.skipping) { listeners(L); if (L.st === "shout") punch(P.actors[L.s]); }
    if (L.n && !L.s && !P.skipping) narrate(L.n);
    const a = P.actors[L.s];
    if (a) {
      if (L.f && a.live) a.live.play(L.f);
      a.el.classList.remove("talk"); void a.el.offsetWidth; a.el.classList.add("talk");
      if (L.e) sticker(a, L.e);
    }
    const t = fmtT(L.t || L.n);
    P.log.push({ who, t: t.replace(/\*/g, "") });
    type(t, L.s);
  }
  if (L.wait) { P.wait = true; setTimeout(() => { if (!P) return; P.wait = false; advance(); }, L.wait); return; }
  if (!speak) advance(); // 대사가 없는 줄은 바로 다음
}
const fmtT = (t) => String(t || "").replace(/\{me\}/g, S().name || "교주").replace(/\{partner\}/g, (TS.SADO_MAP[S().partner] || {}).name || "");
// 사도 목록에 없는 등장인물(영춘 등)은 story-data.js 의 STORY_NPC 에서 이름·그림을 가져옴
const npc = (id) => (typeof STORY_NPC !== "undefined" && STORY_NPC[id]) || null;
const nameOf = (id) => (id === "me" ? S().name || "교주" : (TS.SADO_MAP[id] || npc(id) || {}).name || id);
const picOf = (id) => (TS.SADO_MAP[id] ? TS.chibiSrc(TS.SADO_MAP[id]) : npc(id) ? npc(id).img : "");
const colorOf = (id) => (id === "me" ? "#ff7fa8" : (PERS[(TS.SADO_MAP[id] || {}).pers] || {}).color || "#7d8aa0");

// *강조* → 초록 글씨. 글자마다 <span>을 미리 깔아 두고 하나씩 보이게 해서 줄바꿈·위치가 흔들리지 않음
/* ───── 소리: 사도 음성 + 말소리 톡톡 ─────
   - 대사가 받아 둔 음성 대사와 같으면 그 음성을 그대로
   - 그 밖의 대사는 글자가 나올 때 사도마다 다른 높이의 '톡톡' 말소리 */
let actx = null;
const vVol = () => (typeof S().settings.voiceVol === "number" ? S().settings.voiceVol : 40) / 100;
const soundOn = () => S().settings.sound !== false;
const norm = (t) => String(t || "").replace(/[^가-힣a-zA-Z0-9]/g, "");
let VT_IDX = null;
function voiceFileFor(id, text) {
  if (typeof VOICE_TEXT === "undefined") return null;
  if (!VT_IDX) { VT_IDX = {}; for (const [k, v] of Object.entries(VOICE_TEXT)) { const sid = k.replace(/(_s\d+)?-(pull|pat)$/, ""); (VT_IDX[sid] = VT_IDX[sid] || []).push([k, norm(v)]); } }
  const t = norm(text); if (t.length < 4) return null;
  const hit = (VT_IDX[id] || []).find(([, v]) => v && (v === t || (v.length >= 6 && t.includes(v)) || (t.length >= 6 && v.includes(t))));
  return hit ? hit[0] : null;
}
function playFile(key) {
  if (!soundOn()) return 0;
  const a = new Audio(`assets/voice/${key}.mp3`); a.volume = vVol(); a.play().catch(() => {});
  if (P) P.voiceUntil = Date.now() + 2500;
  return 1;
}
// 사도마다 정해진 말소리 높이·음색 (성격 따라 음색)
function blipOf(id) {
  if (!id) return null;
  if (id === "me") return { f: 300, w: "sine" };
  let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c = TS.SADO_MAP[id], pers = c ? c.pers : "";
  const w = { pure: "triangle", jolly: "square", mad: "sawtooth", cool: "sine", gloomy: "sine", special: "triangle" }[pers] || "triangle";
  const base = { pure: 620, jolly: 680, mad: 560, cool: 430, gloomy: 380, special: 520 }[pers] || 520;
  return { f: base + (h % 9) * 18 - 70, w };
}
function blip(b) {
  if (!b || !soundOn() || (P && P.voiceUntil > Date.now())) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = b.w; o.frequency.setValueAtTime(b.f * (0.94 + Math.random() * 0.12), t);
    const v = 0.22 * Math.max(0.2, vVol()) * (b.w === "square" || b.w === "sawtooth" ? 0.45 : 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.06);
  } catch (e) { /* 소리 못 냄 */ }
}

/* 효과음 (대본에 { sfx: "gun" }) — 파일 없이 소리를 만들어 냄
   gun 총소리 · boom 폭발 · pop 뿅 · magic 반짝 · crowd 웅성웅성 · run 다다닥 · knock 똑똑
   pull 쑤욱 · bonk 꽁 · drop 휘잉~ · eat 냠냠 · gulp 꿀꺽 · ominous 불길함 · door 쾅 */
function sfxPlay(kind) {
  if (!soundOn()) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const A = actx, t0 = A.currentTime, V = 0.6 * Math.max(0.15, vVol());
    const out = A.createGain(); out.gain.value = V; out.connect(A.destination);
    const noise = (dur) => { const b = A.createBuffer(1, Math.max(1, A.sampleRate * dur), A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = A.createBufferSource(); s.buffer = b; return s; };
    const env = (node, t, a, peak, d) => { const g = A.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); node.connect(g).connect(out); return g; };
    const tone = (type, f1, f2, t, dur, peak = 0.3) => { const o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); env(o, t, 0.005, peak, dur); o.start(t); o.stop(t + dur + 0.05); };
    const burst = (t, dur, freq, type = "lowpass", peak = 0.5, q = 0.7) => { const n = noise(dur + 0.05), f = A.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; n.connect(f); env(f, t, 0.003, peak, dur); n.start(t); n.stop(t + dur + 0.05); };
    ({
      gun: () => { burst(t0, 0.18, 2500, "highpass", 0.9); tone("sine", 140, 40, t0, 0.25, 0.8); burst(t0 + 0.05, 0.6, 800, "lowpass", 0.15); },
      boom: () => { burst(t0, 1.4, 400, "lowpass", 1); tone("sine", 90, 25, t0, 1.2, 0.9); burst(t0, 0.25, 3000, "highpass", 0.5); },
      pop: () => tone("sine", 500, 1300, t0, 0.12, 0.4),
      magic: () => [0, 1, 2, 3, 4].forEach((i) => tone("triangle", 880 * Math.pow(1.26, i), 0, t0 + i * 0.07, 0.25, 0.18)),
      crowd: () => { for (let i = 0; i < 6; i++) burst(t0 + i * 0.18, 0.35, 500 + Math.random() * 600, "bandpass", 0.25, 3); },
      run: () => { for (let i = 0; i < 7; i++) tone("sine", 120, 60, t0 + i * 0.11, 0.07, 0.5); },
      knock: () => { for (let i = 0; i < 3; i++) { tone("square", 180, 90, t0 + i * 0.18, 0.06, 0.25); burst(t0 + i * 0.18, 0.05, 1500, "bandpass", 0.3, 2); } },
      door: () => { burst(t0, 0.3, 300, "lowpass", 0.9); tone("sine", 70, 40, t0, 0.3, 0.7); },
      pull: () => tone("sine", 180, 1000, t0, 0.45, 0.35),
      bonk: () => { tone("square", 260, 130, t0, 0.12, 0.3); tone("sine", 520, 260, t0, 0.15, 0.25); },
      drop: () => tone("triangle", 1100, 140, t0, 0.6, 0.3),
      eat: () => [0, 1, 2].forEach((i) => burst(t0 + i * 0.16, 0.06, 1200, "bandpass", 0.5, 4)),
      gulp: () => { tone("sine", 300, 120, t0, 0.15, 0.4); tone("sine", 260, 100, t0 + 0.2, 0.15, 0.35); },
      ominous: () => { const o = A.createOscillator(), l = A.createOscillator(), lg = A.createGain(); o.type = "sawtooth"; o.frequency.value = 55; l.frequency.value = 3; lg.gain.value = 8; l.connect(lg).connect(o.frequency); const f = A.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 300; o.connect(f); env(f, t0, 0.4, 0.35, 2.2); o.start(t0); l.start(t0); o.stop(t0 + 2.8); l.stop(t0 + 2.8); },
    }[kind] || (() => TS.sfx(kind)))();
  } catch (e) { /* 소리 못 냄 */ }
}

function type(text, who) {
  // 받아 둔 음성과 같은 대사면 진짜 음성
  if (who && who !== "me") { const key = voiceFileFor(who, text); if (key) playFile(key); }
  const bl = blipOf(who);
  const el = P.root.querySelector(".sp-text");
  const chars = [];
  text.split(/(\*[^*]+\*)/).forEach((part) => {
    const hl = /^\*[^*]+\*$/.test(part);
    [...(hl ? part.slice(1, -1) : part)].forEach((ch) => chars.push(`<span${hl ? ' class="hl"' : ""}>${esc(ch)}</span>`));
  });
  el.innerHTML = `<div class="sp-tx">${chars.join("")}</div>`;
  P.spans = [...el.querySelectorAll("span")];
  P.root.querySelector(".sp-next").classList.remove("on");
  let k = 0;
  const step = () => {
    if (!P) return;
    for (let n = 0; n < 2 && k < P.spans.length; n++) P.spans[k++].classList.add("on"); // 한 번에 2글자
    if (bl && (k % 4 === 2 || k % 4 === 3) && /[가-힣a-zA-Z0-9]/.test(P.spans[k - 1].textContent)) blip(bl);
    if (k >= P.spans.length) { P.typing = null; P.root.querySelector(".sp-next").classList.add("on"); scheduleAuto(); return; }
    P.typing = setTimeout(step, 30);
  };
  P.typing = setTimeout(step, 30);
}
function finishTyping() {
  if (!P.typing) return;
  clearTimeout(P.typing); P.typing = null;
  P.spans.forEach((x) => x.classList.add("on"));
  P.root.querySelector(".sp-next").classList.add("on");
  scheduleAuto();
}
/* CG: 무대 위를 덮는 일러스트 (대사창은 그 위에). { cg: "경로" } 보이기 · { cg: "" } 닫기 */
// 원래 위치를 찾은 특별 영상: 그 CG 그림이 나올 때 영상으로 바꿔 보여 줌 (cg-video-map.js)
const VID_OF = (() => { const m = {}; if (typeof CG_VIDEO_FROM !== "undefined") for (const [id, p] of Object.entries(CG_VIDEO_FROM)) m[`assets/story/cg/${p}.webp`] = `https://jyh0315.github.io/trickstudy-assets/video/${id}.webm`; return m; })();
const KIND_KO = { main: "메인 스토리", theme: "테마극장" };
function fromOf(id) {
  const p = typeof CG_VIDEO_FROM !== "undefined" && CG_VIDEO_FROM[id]; if (!p) return null;
  const [kind, ep] = p.split("/"), e = typeof CG_CATALOG !== "undefined" && CG_CATALOG[kind].find((x) => x.ep === +ep);
  return { kind, ep: +ep, label: `${KIND_KO[kind]} Ep.${+ep}${e ? " · " + e.t : ""}` };
}
function showCg(src) {
  P.cgSpeaks = 0; // 새 CG: 처음 한 줄은 크게 보여 주고, 그다음 대사부터 위쪽 액자로
  if (src && VID_OF[src]) src = VID_OF[src];
  let el = P.root.querySelector(".sp-cg");
  if (!el) { el = document.createElement("div"); el.className = "sp-cg"; P.root.querySelector(".sp-stage").after(el); }
  if (!src) { el.classList.remove("on"); const v = el.querySelector("video"); if (v) setTimeout(() => v.pause(), 600); return; }
  // .webm 이면 움직이는 CG(영상)
  const isV = /\.webm$/.test(src);
  const put = () => {
    el.innerHTML = isV ? `<video src="${src}" poster="${src.replace(/\.webm$/, ".jpg")}" autoplay muted loop playsinline></video>` : `<img src="${src}" alt="">`;
  };
  const cur = el.querySelector("img,video"), curSrc = (cur && cur.getAttribute("src")) || "";
  if (el.classList.contains("on") && cur && !curSrc.endsWith(src)) { el.classList.add("swap"); setTimeout(() => { put(); el.classList.remove("swap"); }, 250); }
  else if (!cur || !curSrc.endsWith(src)) put();
  el.classList.add("on");
}
function setBg(src, instant) {
  const [a, b] = P.root.querySelectorAll(".sp-bg");
  const cur = a.classList.contains("next") ? b : a, nx = cur === a ? b : a;
  nx.style.backgroundImage = `url('${src}')`;
  P.root.style.setProperty("--spbg", `url('${new URL(src, location.href).href}')`); // 무대 밖 여백은 흐린 배경으로
  nx.classList.remove("next"); cur.classList.add("next");
  if (instant) nx.style.transition = "none"; else nx.style.transition = "";
}
// 사도 그림은 기본이 왼쪽을 봄 → 왼쪽(L) 자리면 좌우 반전해서 가운데(상대)를 보게. 대본에서 flip: 1/0 으로 직접 정할 수도 있음
const faceFlip = (at, flip) => (flip != null ? !!flip : at === "L");
/* 무대 자리 정리: 같은 자리에 둘 이상 서면 겹쳐 보이니까 사람 수에 맞춰 고르게 벌려 세움
   (대본의 L·C·R 순서는 그대로, 많아지면 조금 작게) */
const slotPct = (at) => parseFloat(SLOTS[at] || at) || 50;
const SPREAD = { 1: [50], 2: [31, 69], 3: [20, 50, 80], 4: [15, 38, 62, 85], 5: [12, 31, 50, 69, 88] };
function layout() {
  const list = Object.values(P.actors).sort((a, b) => a.want - b.want || a.seq - b.seq);
  const n = list.length; if (!n) return;
  const clash = list.some((a, i) => i && a.want - list[i - 1].want < 30);
  const pos = clash || n > 3 ? SPREAD[Math.min(n, 5)] || list.map((_, i) => 8 + (84 * i) / (n - 1)) : list.map((a) => a.want);
  const sc = n >= 5 ? 0.74 : n === 4 ? 0.84 : 1;
  list.forEach((a, i) => {
    const x = pos[i];
    a.el.style.left = x + "%";
    a.el.style.scale = sc === 1 ? "" : String(sc);
    a.el.style.transformOrigin = "50% 100%";
    a.el.classList.toggle("flip", a.flip != null ? !!a.flip : x < 45);
  });
}
/* 미리 무대 뒤에 세워 두기: 앞으로 몇 줄 안에 등장할 사도를 보이지 않게 먼저 불러 둠 → 등장하는 순간 바로 움직임 */
function preMount(fromIdx) {
  if (!P || !window.Live) return;
  if (!P.pre) P.pre = {};
  const L = P.ep.lines;
  for (let j = fromIdx + 1, n = 0; j < L.length && n < 8; j++, n++) {
    const id = L[j].in;
    if (!id || P.actors[id] || P.pre[id] || !TS.SADO_MAP[id]) continue;
    const el = document.createElement("div");
    el.className = "sp-actor pre";
    P.root.querySelector(".sp-stage").appendChild(el);
    el.innerHTML = `<div class="sp-sticker"></div>`;
    const a = { id, el, live: null, want: 50, flip: null, seq: 0, pre: true };
    a.live = window.Live.mount(el, id, { frame: "story", onReady: (ctrl) => { a.ctrl = ctrl; if (a.f && a.live) a.live.play(a.f); }, onFail: () => { a.failed = true; } });
    if (a.live) P.pre[id] = a; else el.remove();
  }
}
function enter(id, at, f, flip) {
  if (!P.actors[id] && P.pre && P.pre[id]) { // 미리 불러 둔 사도를 무대로
    const a = P.pre[id]; delete P.pre[id];
    a.pre = false; a.want = slotPct(at); a.flip = flip; a.seq = ++P.seq;
    a.el.style.setProperty("--fx", a.want < 50 ? "-180px" : a.want > 50 ? "180px" : "0px");
    a.el.classList.remove("pre"); a.el.style.left = SLOTS[at] || at; a.el.classList.toggle("flip", faceFlip(at, flip));
    if (a.failed && !a.el.querySelector(".sp-img")) a.el.insertAdjacentHTML("beforeend", `<img class="sp-img" src="${picOf(id)}" alt="">`);
    if (f) { if (a.ctrl) a.live.play(f); else a.f = f; }
    P.actors[id] = a; layout();
    requestAnimationFrame(() => a.el.classList.add("in"));
    return;
  }
  if (P.actors[id]) { const a0 = P.actors[id]; a0.want = slotPct(at); a0.flip = flip; a0.seq = ++P.seq; layout(); return; }
  const c = TS.SADO_MAP[id], N = npc(id);
  if (!c && !N) return;
  const el = document.createElement("div");
  el.className = "sp-actor" + (faceFlip(at, flip) ? " flip" : "");
  el.style.left = SLOTS[at] || at;
  el.style.setProperty("--fx", slotPct(at) < 50 ? "-180px" : slotPct(at) > 50 ? "180px" : "0px");
  el.innerHTML = `<div class="sp-sticker"></div>`;
  P.root.querySelector(".sp-stage").appendChild(el);
  const a = { id, el, live: null, want: slotPct(at), flip, seq: ++P.seq };
  const fallback = () => { if (!el.querySelector(".sp-img")) el.insertAdjacentHTML("beforeend", `<img class="sp-img" src="${picOf(id)}" alt="">`); };
  a.live = c && window.Live ? window.Live.mount(el, id, { frame: "story", onReady: (ctrl) => { a.ctrl = ctrl; if (f) a.live.play(f); }, onFail: fallback }) : null;
  if (!a.live) fallback();
  P.actors[id] = a;
  layout();
  requestAnimationFrame(() => el.classList.add("in"));

}
function leave(id) {
  const a = P.actors[id];
  if (!a) return;
  delete P.actors[id];
  a.el.style.setProperty("--fx", parseFloat(a.el.style.left) < 50 ? "-180px" : "180px"); // 가까운 쪽으로 걸어 나감
  a.el.classList.add("out");
  layout();
  setTimeout(() => { if (a.live) a.live.dispose(); a.el.remove(); }, 500);
}
function sticker(a, e) {
  const s = a.el.querySelector(".sp-sticker");
  s.textContent = STICKER[e] || e;
  s.classList.remove("on"); void s.offsetWidth; s.classList.add("on");
}
function showLoc(text) {
  const el = P.root.querySelector(".sp-loc");
  el.textContent = "📍 " + text;
  el.classList.remove("hidden", "on"); void el.offsetWidth; el.classList.add("on");
}
function titleCard(L) {
  const el = P.root.querySelector(".sp-titlecard");
  el.querySelector("small").textContent = L.title;
  el.querySelector("b").textContent = L.sub || "";
  el.classList.remove("hidden");
  P.wait = true;
  TS.sfx("r2");
  setTimeout(() => { if (!P) return; el.classList.add("hidden"); P.wait = false; advance(); }, 2600);
}
function choice(L) {
  const el = P.root.querySelector(".sp-choice");
  P.wait = true;
  el.innerHTML = L.choice.map((t, i) => `<button data-ci="${i}">${L.icons && L.icons[i] ? `<i class="sp-ci">${L.icons[i]}</i>` : ""}${esc(fmtT(t))}</button>`).join("");
  P.choiceN = (P.choiceN || 0) + 1; const cKey = `${P.ep.id}:${P.choiceN}`;
  el.classList.remove("hidden");
  el.querySelectorAll("[data-ci]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    el.classList.add("hidden");
    P.wait = false;
    TS.sfx("click");
    const k = +b.dataset.ci;
    P.picks.push(k);
    P.log.push({ who: nameOf("me"), t: fmtT(L.choice[k]) });
    // 고른 보기에 대한 반응 한 줄을 끼워 넣음
    if (L.r && L.r[k]) P.ep.lines.splice(P.i + 1, 0, typeof L.r[k] === "string" ? { s: L.by || Object.keys(P.actors)[0], t: L.r[k] } : L.r[k]);
    // 고른 행동대로 그 사도가 바로 움직임 + 마음에 드는 대답이면 호감도 (그 선택지에서 처음 한 번)
    const R0 = L.r && L.r[k], a = R0 && typeof R0 === "object" && P.actors[R0.s];
    if (a) doAct(a, R0.touchAct);
    if (a && R0.aff) choiceLove(a, R0.aff, cKey);
    advance();
  }));
}

// 선택지에서 고른 행동 → 사도 동작
function doAct(a, act) {
  if (!a || !a.live || !a.ctrl) return;
  if (act === "pat") { holdAnim(a, "pat"); hearts(a); setTimeout(() => holdOff(a, "pat"), 1600); TS.sfx("poke"); }
  else if (act === "knock") { a.live.play("smash"); popFx(a, "콩!"); TS.sfx("poke"); }
  else if (act === "pull") { a.live.play("surprise"); popFx(a, "쭈욱"); TS.sfx("poke"); }
  else if (act === "eat") { a.live.play("eat"); popFx(a, "🍪"); TS.sfx("coin"); }
  else if (act === "five") { a.live.play("happy"); popFx(a, "짝!"); TS.sfx("click"); }
}
function choiceLove(a, n, key) {
  const s = st(); if (!s.choiceAff) s.choiceAff = {};
  if (s.choiceAff[key] || !S().owned[a.id]) return;
  s.choiceAff[key] = 1;
  if (window.Affection && window.Affection.gain) window.Affection.gain(a.id, n);
  popFx(a, `💗+${n}`, "love"); TS.save();
}
// 사도 머리 위에 잠깐 뜨는 글자 (콩!·💗+1 등)
function popFx(a, text, cls) {
  const f = document.createElement("span"); f.className = "sp-pop" + (cls ? " " + cls : ""); f.textContent = text;
  a.el.appendChild(f); setTimeout(() => f.remove(), 1300);
}

/* 만지기 순간 (데이트): { touch: "사도id", prompt: "…", r: { pat:[줄…], smash:[…], tickle:[…], pull:[…] } }
   버튼을 누르거나 사도를 직접 만지면(길게=쓰다듬기 · 톡=꿀밤 · 문지르기=간지럽히기 · 볼 끌기=볼 당기기) 그 반응 줄이 이어짐 */
const TOUCH_KINDS = [["pat", "✋ 쓰다듬기"], ["smash", "🔨 꿀밤"], ["tickle", "🤭 간지럽히기"], ["pull", "😆 볼 당기기"]];
function touchWait(L) {
  P.wait = true; P.touchL = L;
  const box = P.root.querySelector(".sp-box");
  box.className = "sp-box narr"; P.root.querySelector(".sp-text").textContent = fmtT(L.prompt || "…어떻게 할까?");
  const el = P.root.querySelector(".sp-choice");
  el.innerHTML = TOUCH_KINDS.map(([k, t]) => `<button data-tk="${k}">${t}</button>`).join("") + '<small class="sp-tk-hint">사도를 직접 만져도 돼요</small>';
  el.classList.remove("hidden"); el.classList.add("touch");
  el.querySelectorAll("[data-tk]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); touchPick(b.dataset.tk, false); }));
}
function touchPick(kind, byHand) {
  if (!P || !P.touchL) return;
  const L = P.touchL; P.touchL = null; P.touchKind = kind;
  const el = P.root.querySelector(".sp-choice"); el.classList.add("hidden"); el.classList.remove("touch");
  const a = P.actors[L.touch];
  if (a && a.live && !byHand) {
    if (kind === "smash") { a.live.play("smash"); TS.sfx("poke"); }
    else if (kind === "pull") { a.live.play("surprise"); TS.sfx("poke"); }
    else { holdAnim(a, kind); setTimeout(() => holdOff(a, kind), kind === "tickle" ? 3200 : 1800); if (kind === "pat") hearts(a); }
  }
  const lines = (L.r && L.r[kind]) || [];
  P.ep.lines.splice(P.i + 1, 0, ...lines.map((x) => (typeof x === "string" ? { s: L.touch, t: x } : x)));
  setTimeout(() => { if (!P) return; P.wait = false; advance(); }, kind === "tickle" ? 2600 : 1300);
}

/* ───── 🎬 연출 보강: CG+대사만 이어지는 화도 사도가 무대에 나와 움직이게 (재생할 때 자동으로)
   - 말하는 사도가 무대에 없으면 등장시킴 (무대가 꽉 차면 가장 오래 말 안 한 사도가 퇴장)
   - CG 위로 대사가 3줄 넘게 이어지면 CG를 닫고 사도들이 연기 (바로 다음 CG가 이어지면 그대로)
   - 표정(f)이 없는 대사는 말투로 표정을 골라 줌 */
function moodOf(t) {
  t = String(t || "");
  if (/!\?|\?!|[!?]{3}|헉|엥\?|뭐라고|설마/.test(t)) return "surprise";
  if (/흑|훌쩍|ㅠ|미안|죄송|슬퍼|흐윽/.test(t)) return "sad";
  if (/용서 못|이익|바보|이놈|화났|짜증|으으+!|가만 안/.test(t)) return "angry";
  if (/부끄|쑥스|그, 그|에헤|으, 응/.test(t)) return "shy";
  if (/하하|헤헤|후후|히히|깔깔|키득|좋아|최고|♪|♥|~!|야호|신난/.test(t)) return "happy";
  if (/당연|역시 나|훗|에헴|대단하지/.test(t)) return "proud";
  return "";
}
// ───── 🗳️ 선택지 ─────
// 교주에게 하는 질문: 질문 종류(괜찮아? / 같이 할래? / 뭐·왜·어디? / 그 밖)에 맞는 대답 세 가지 + 사도 말투(반말·존댓말)에 맞춘 반응
// r: [반말, 존댓말, 표정, 호감도(처음 고를 때 한 번)]
const ASK_YOU = /교주|너(?!무)|당신|주인님|\{me\}/;
const Q_TYPES = [
  { re: /왔어|왔어요|왔구나|일어났|안녕|오셨|오랜만/,
    opts: ["응, 왔어!", "(손을 흔들어 준다)", "보고 싶어서 왔지~"],
    r: [["헤헤, 기다렸어!", "헤헤, 기다렸어요!", "happy", 1],
        ["…응, 안녕.", "…네, 안녕하세요.", "shy", 1],
        ["에, 에엑?! 그, 그런 말을 갑자기…", "에, 에엑?! 그, 그런 말씀을 갑자기…", "shy", 2]] },
  { re: /어때|어떠|어떻게 생각|보여\?|멋있|멋지|귀엽|예쁘|맛있|잘했|대단하/,
    opts: ["최고야!", "음… 조금 애매한데?", "(말없이 엄지를 척 든다)"],
    r: [["헤헤, 그치? 그럴 줄 알았어!", "헤헤, 그쵸? 그럴 줄 알았어요!", "proud", 2],
        ["윽… 솔직하네.", "윽… 솔직하시네요.", "sad", 0],
        ["히히, 엄지까지!", "히히, 엄지까지요!", "happy", 2]] },
  { re: /괜찮|아프|아파|다쳤|힘들|피곤|무섭|무서워/,
    opts: ["괜찮아, 걱정 마.", "사실… 조금 힘들어.", "(씩 웃으며 엄지를 들어 보인다)"],
    r: [["다행이다… 걱정했잖아!", "다행이에요… 걱정했잖아요!", "happy", 2],
        ["에엑?! 그럼 무리하지 말고 좀 쉬어!", "에엑?! 그럼 무리하지 마시고 좀 쉬세요!", "surprise", 2],
        ["헤헤, 그 표정 보니까 안심된다!", "헤헤, 그 표정 보니까 안심돼요!", "happy", 1]] },
  { re: /할래|갈래|볼래|먹을래|줄래|올래|할까|갈까|볼까|먹을까|하자|가자|같이 (가|하|놀|먹)/,
    opts: ["좋아, 같이 하자!", "음… 다음에 하자.", "(대답 대신 손을 내민다)"],
    r: [["앗싸! 약속한 거다?", "앗싸! 약속한 거예요?", "happy", 2],
        ["칫… 다음엔 꼭이야.", "칫… 다음엔 꼭이에요.", "sad", 0],
        ["에, 에헤헤… 손까지?", "에, 에헤헤… 손까지요?", "shy", 2]] },
  { re: /뭐|무슨|어디|누구|누가|왜|어떻게|어째서|언제|몇|얼마|어느/,
    opts: ["그건 말이지… (아는 척한다)", "나도 잘 모르겠는걸.", "그건 비밀~"],
    r: [["오오! …근데 그거 방금 지어낸 거지?", "오오! …근데 그거 방금 지어내신 거죠?", "surprise", 1],
        ["그럼 같이 알아보자!", "그럼 같이 알아봐요!", "happy", 1],
        ["치사해! 알려 줘!", "치사해요! 알려 주세요!", "angry", 0]] },
  { re: /./,
    opts: ["응, 그렇지!", "아니, 아닌 것 같아.", "(말없이 고개를 끄덕인다)"],
    r: [["그치? 나도 그렇게 생각했어!", "그쵸? 저도 그렇게 생각했어요!", "happy", 2],
        ["에엑? 진짜? …다시 생각해 볼게.", "에엑? 진짜요? …다시 생각해 볼게요.", "surprise", 0],
        ["…응. 고마워.", "…네. 고마워요.", "shy", 1]] },
];
// 반말/존댓말: 데이터의 말투 표시(s) + 교주에게 직접 하는 실제 대사(쓰다듬기·볼 당기기·연락 등)를 같이 봄
//  (에슈르처럼 혼잣말은 반말이어도 교주에게는 존댓말을 쓰는 사도가 있어서)
const POLITE_END = /(요|욧|니다|니까|세요|죠|까요|습니까|십시오)[\s.!?~⋯…♪♥)」”]*$/;
const STYLE = new Map();
const casualOf = (id) => {
  if (STYLE.has(id)) return STYLE.get(id);
  const v = typeof voiceOf === "function" ? voiceOf(id) : null;
  let ban = !v || v.s === "ban" || v.s === "old";
  if (v && v.s === "ban") {
    const L = ["pat", "poke", "call", "partner", "bday", "sorry", "knock", "unfav"].flatMap((k) => v[k] || []).concat((v.aff || []).flat()).filter((t) => typeof t === "string" && /[가-힣][\s.!?~⋯…♪♥)」”]*$/.test(t));
    if (L.length >= 15 && L.filter((t) => POLITE_END.test(t)).length / L.length >= 0.55) ban = false;
  }
  STYLE.set(id, ban); return ban;
};
const callOf = (id) => { const v = typeof voiceOf === "function" ? voiceOf(id) : null; return (v && v.c) || "교주"; };
// 여러 문장이면 마지막 문장(실제 질문)만 보고 종류를 고름
const lastSent = (t) => { const a = String(t || "").split(/(?<=[.!…⋯?])\s+/); return a[a.length - 1]; };
// 교주에게 묻는 질문인지: 교주를 부르거나(교주, / 교주님은 …), 둘만 있는 무대에서 '너·당신'에게 묻는 말
//  되묻는 말(…네? …잖아?)·부정 질문(안 돼요?)은 대답하기 어색해서 뺌
function asksMe(t, alone) {
  const q = lastSent(t);
  if (!/\?[」'"…)]*\s*$/.test(q) || /\?!|!\?/.test(q)                       // 「…?!」 따지는 말은 빼고
    || /(네|군|구나|잖아|거든|는데|던데)요?[?…]*$/.test(q)                          // 되묻는 말
    || /(라고|다고|냐고|아니야|아니에요|아냐|아닌가)요?[?…]*$/.test(q)              // 놀라서 되묻기·부정
    || /(안|못) ?[가-힣]*\?/.test(q)) return false;
  if (/(^|[\s…(])(교주님?|주인님|\{me\})([,.!?…~]|$|\s|은 |는 |도 )/.test(t)) return true;
  return alone && /(^|[\s…])(너|당신|네가|니가)/.test(q);
}
function askChoice(id, t) {
  const q = lastSent(t), Q = Q_TYPES.find((x) => x.re.test(q)), ban = casualOf(id), call = callOf(id);
  return { choice: Q.opts.slice(), auto: 1, r: Q.r.map(([a, b, f, aff]) => ({ s: id, t: (ban ? a : b).replace(/\{c\}/g, call), f, aff })) };
}
// 교주의 행동: 바로 앞 사도의 기분에 맞춘 행동 하나 + 장난 하나 (쓰다듬기·꿀밤·볼 당기기·못 들은 척)
// [보기, 동작, [반말, 존댓말, 표정, 호감도], 아이콘]
const CTX_ACTS = {
  sad:      ["(토닥토닥 위로해 준다)", "pat", ["…고마워. 조금 나아졌어.", "…고마워요. 조금 나아졌어요.", "shy", 2], "🤝"],
  angry:    ["(간식을 슬쩍 건넨다)", "eat", ["흥… 이걸로 봐줄게.", "흥… 이걸로 봐드릴게요.", "eat", 2], "🍪"],
  happy:    ["(하이파이브를 한다)", "five", ["하이파이브! 헤헤, 오늘 손발이 척척인데?", "하이파이브! 헤헤, 오늘 손발이 척척이네요!", "happy", 2], "🙌"],
  surprise: ["(어깨를 토닥이며 진정시킨다)", "pat", ["후우… 고마워, 좀 진정됐어.", "후우… 고마워요, 좀 진정됐어요.", "shy", 1], "🤝"],
  other:    ["(엄지를 척 들어 준다)", "five", ["흐흥, 그렇지?", "흐흥, 그렇죠?", "proud", 1], "👍"],
};
const ACTS = [
  ["(머리를 쓰다듬어 준다)", "pat", ["에, 에헤헤… 갑자기 왜 그래?", "에, 에헤헤… 갑자기 왜 그러세요?", "shy", 2], "✋"],
  ["(머리를 콩 쥐어박는다)", "knock", ["아얏! 갑자기 왜 때려!", "아얏! 갑자기 왜 때리세요!", "angry", 0], "🔨"],
  ["(볼을 쭉 당겨 본다)", "pull", ["으에에… 볼 늘어나잖아!", "으에에… 볼 늘어나잖아요!", "surprise", 0], "😆"],
  ["(못 들은 척한다)", "", ["…지금 듣고 있는 거야?!", "…지금 듣고 계신 거예요?!", "angry", 0], "🙉"],
];
function actReact(id, n, mood) {
  const [txt, kind, [ban, jon, f, aff], icon] = mood ? CTX_ACTS[mood] || CTX_ACTS.other : ACTS[n % ACTS.length];
  // 쓰다듬기·꿀밤·볼 당기기는 그 사도의 실제 상호작용 대사(스킨·호감도 맞춤)가 있으면 그걸로
  const real = !mood && ["pat", "knock", "pull"].includes(kind) && TS.touchLine ? TS.touchLine(id, kind) : null;
  return { txt, icon, line: { s: id, t: real || (casualOf(id) ? ban : jon), f, touchAct: kind, aff } };
}
// 대사 말투로 붙이는 감정 스티커
const MOOD_STICKER = { surprise: "!", angry: "💢", sad: "💧", shy: "♥", proud: "✨" };
function enrich(lines) {
  const out = [], stage = new Map(), SL = ["C", "R", "L", "R", "L"];
  let cgOn = false, cgN = 0, k = 0, lastChoice = -99, asks = 0, myCh = 0, stickN = 0, lastMood = "";
  lines.forEach((x, i) => { if (x.choice) lastChoice = Math.max(lastChoice, i - 99); });
  const canAct = (id) => id && id !== "me" && TS.SADO_MAP[id];
  for (let i = 0; i < lines.length; i++) {
    const L = { ...lines[i] };
    if (L.clear) { stage.clear(); cgOn = false; }
    if (L.cg != null) { cgOn = !!L.cg; cgN = 0; }
    if (L.in) stage.set(L.in, i);
    if (L.out) stage.delete(L.out);
    if (canAct(L.s) && !stage.has(L.s) && !L.in) {
      if (stage.size >= 4) { const old = [...stage.entries()].sort((a, b) => a[1] - b[1])[0][0]; out.push({ out: old }); stage.delete(old); }
      out.push({ in: L.s, at: SL[stage.size] || "C" });
      stage.set(L.s, i);
    }
    if (L.s && stage.has(L.s)) stage.set(L.s, i);
    if (canAct(L.s)) {
      const m = moodOf(L.t); k++;
      if (!L.f) { if (m) L.f = m; else if (k % 3 === 0) L.f = "talk"; }
      lastMood = m || (/[!！]/.test(L.t || "") ? "happy" : "") || lastMood;
      // 감정 스티커: 3줄에 한 번쯤, 이미 정해진 스티커가 없을 때만
      if (!L.e && m && MOOD_STICKER[m] && stickN <= 0) { L.e = /!\?|\?!/.test(L.t || "") ? "!?" : MOOD_STICKER[m]; stickN = 3; }
      stickN--;
    }
    out.push(L);
    // 교주 대사 → 「원래 대사 / 다른 행동」 선택지 (한 화에 2번까지, 바로 앞에 말한 사도가 반응)
    if (L.s === "me" && L.st !== "think" && L.t && myCh < 2 && i - lastChoice > 5 && Object.keys(L).every((k2) => ["s", "t", "st"].includes(k2))) {
      const who = [...stage.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]).find(canAct);
      if (who) {
        out.pop();
        const c1 = actReact(who, i, lastMood || "other"), c2 = actReact(who, i + myCh);
        out.push({ choice: [L.t, c1.txt, c2.txt], icons: ["💬", c1.icon, c2.icon], auto: 1, r: [null, c1.line, c2.line] });
        myCh++; lastChoice = i;
      }
    }
    // 교주에게 하는 질문이면 가끔 선택지 (원래 선택지 근처·교주가 바로 대답하는 곳은 빼고, 한 화에 3번까지)
    const nx = lines[i + 1] || {};
    if (canAct(L.s) && asksMe(L.t, stage.size <= 1) && nx.s !== "me" && !nx.choice
      && asks < 3 && i - lastChoice > 6 && !lines.slice(Math.max(0, i - 5), i + 6).some((x) => x.choice)) {
      out.push(askChoice(L.s, L.t)); asks++; lastChoice = i;
    }
    if (cgOn && (L.s || L.n)) {
      cgN++;
      const soon = lines.slice(i + 1, i + 3).some((x) => x.cg != null);
      if (cgN >= 3 && !soon) { out.push({ cg: "" }); cgOn = false; }
    }
  }
  // 그래도 선택지가 하나도 없는 화: 가운데쯤 사도가 말한 뒤에 「가만히 듣기 / 다른 행동」 하나
  if (!out.some((x) => x.choice) && out.length > 10) {
    for (let j = Math.floor(out.length / 2); j < out.length - 2; j++) {
      const x = out[j];
      if (canAct(x.s) && !x.st && !out.slice(j - 3, j + 1).some((y) => y.cg)) {
        const a = actReact(x.s, j, moodOf(x.t) || "other"), b = actReact(x.s, j + 1);
        out.splice(j + 1, 0, { choice: ["(가만히 이야기를 듣는다)", a.txt, b.txt], icons: ["👂", a.icon, b.icon], auto: 1, r: [null, a.line, b.line] });
        break;
      }
    }
  }
  return out;
}

/* ───── 🎬 무대 연출 ───── */
// 듣는 사도 반응: 놀라운 말·외침·신나는 말에는 옆 사도도 같이 놀라거나 웃음 (최대 2명)
const LISTEN = { surprise: "surprise", angry: "surprise", happy: "happy", sad: "sad" };
function listeners(L) {
  const m = L.f && LISTEN[L.f]; if (!m || !(L.st === "shout" || L.f === "surprise" || Math.random() < 0.45)) return;
  Object.values(P.actors).filter((a) => a.id !== L.s && a.live && a.ctrl && a.ctrl.busyUntil !== Infinity).slice(0, 2).forEach((a, i) => {
    if (Math.random() < 0.6) setTimeout(() => { if (!P || !P.actors[a.id]) return; a.live.play(m); if (i === 0 && m === "surprise") sticker(a, "!"); }, 260 + i * 170);
  });
}
// 외침: 말하는 사도 쪽으로 카메라가 살짝 '쿵' 다가감
function punch(a) {
  const z = P.root.querySelector(".sp-zone"); z.style.setProperty("--px", (parseFloat(a.el.style.left) || 50) + "%");
  P.root.classList.remove("punch"); void z.offsetWidth; P.root.classList.add("punch");
  clearTimeout(P.punchT); P.punchT = setTimeout(() => P && P.root.classList.remove("punch"), 450);
}
// 나레이션에 무대 위 사도 이름 + 행동이 나오면 그 동작을 (예: "에르핀이 빵을 베어 물었다" → 먹기)
const NARR_ACTS = [
  [/먹|베어 물|냠|씹|삼켰|마셨|마시/, "eat"], [/춤|빙글|덩실|흥얼/, "dance"], [/쓰러|넘어졌|어질|비틀|기절|나가떨어/, "dizzy"],
  [/울었|울음|눈물|훌쩍|시무룩|고개를 떨|풀이 죽/, "sad"], [/놀라|깜짝|흠칫|화들짝|얼어붙|굳었/, "surprise"],
  [/화를|씩씩|버럭|노려|소리를 질|발끈|째려/, "angry"], [/웃었|웃으|미소|활짝|신나|폴짝|깔깔/, "happy"],
  [/으쓱|뿌듯|가슴을 폈|자랑|우쭐/, "proud"], [/얼굴이 빨개|부끄|쑥스|머뭇|우물쭈물/, "shy"],
];
function narrate(text) {
  const t = fmtT(text), all = /모두|다 같이|일제히|다들/.test(t);
  Object.values(P.actors).forEach((a, i) => {
    if (!a.live || !a.ctrl || a.ctrl.busyUntil === Infinity) return;
    const c = TS.SADO_MAP[a.id]; if (!c) return;
    const at = [c.name, TS.shortName(c)].map((n) => t.indexOf(n)).filter((x) => x >= 0).sort((x, y) => x - y)[0];
    if (at == null && !all) return;
    const part = at == null ? t : t.slice(at, at + 40);
    const hit = NARR_ACTS.find(([re]) => re.test(part)); if (!hit) return;
    setTimeout(() => { if (P && P.actors[a.id]) a.live.play(hit[1]); }, 150 + i * 120);
  });
}

/* 화 끝 */
function end() {
  if (P.done) return;
  if (P.opts.onEnd) { // 데이트 등: 끝 카드는 부른 쪽이 만듦
    P.done = true;
    const html = P.opts.onEnd({ touch: P.touchKind, picks: P.picks });
    const box = document.createElement("div"); box.className = "sp-end";
    box.innerHTML = `<div class="sp-end-card">${html}<button class="btn yellow" id="sp-endok">확인</button></div>`;
    P.root.appendChild(box);
    box.querySelector("#sp-endok").onclick = (e) => { e.stopPropagation(); close(); };
    return;
  }
  P.done = true;
  const ep = P.ep, s = st(), first = !s.seen.includes(ep.id);
  if (first && !PREVIEW) { s.seen.push(ep.id); TS.addElif(50); }
  TS.save();
  const box = document.createElement("div");
  box.className = "sp-end";
  box.innerHTML = `<div class="sp-end-card">
      <h3>📖 ${esc(ep.title)} 끝!</h3>
      ${first ? '<p class="reward-chip"><i class="ic-elif"></i>+50 처음 본 보상</p>' : ""}
      <p class="hint">${nextEp() ? `다음 화까지 공부 ${hm(nextIn())}` : "지금 있는 이야기를 모두 봤어요!"}</p>
      <button class="btn yellow" id="sp-endok">확인</button></div>`;
  P.root.appendChild(box);
  box.querySelector("#sp-endok").onclick = (e) => { e.stopPropagation(); close(); };
  // 다음화 자동재생: 열린 다음 화가 있으면 이어서
  const eps = allEps(), i = eps.findIndex((x) => x.id === ep.id), nx = eps[i + 1];
  if (s.nextAuto && nx && isOpen(nx, i + 1)) setTimeout(() => { if (P && P.ep.id === ep.id) { close(); play(nx.id); } }, 1500);
}
function close() {
  if (!P) return;
  clearTimeout(P.typing); clearTimeout(P.autoT);
  Object.values(P.actors).forEach((a) => a.live && a.live.dispose());
  Object.values(P.pre || {}).forEach((a) => a.live && a.live.dispose());
  P.root.remove();
  P = null;
  document.body.classList.remove("story-open");
  document.removeEventListener("keydown", onKey);
  window.removeEventListener("resize", fit);
  stopMusic();
  if (window.BGM && window.BGM.resumeFrom) window.BGM.resumeFrom("story");
  if (TS.view === "story") render();
}


/* ───── 이야기 중에도 사도 만지기 ─────
   볼 근처를 누르고 끌기 = 볼 당기기 · 길게 누르기 = 쓰다듬기 · 문지르기 = 간지럽히기 · 머리를 빠르게 두 번 톡 = 꿀밤
   그냥 누르면 평소처럼 다음 대사 (만진 뒤 따라오는 클릭은 넘기지 않음)
   만지면 호감도 +1 (하루 10번까지) */
const TOUCH_LINES = {
  knock: ["아얏! 왜 때려요!", "으앗, 머리는 안 돼요!", "히잉… 아프잖아요."],
  pat: ["헤헤… 쓰다듬어 주는 거예요?", "기분 좋아요~", "더 해줘요!"],
  tickle: ["꺄하하! 간지러워요!", "그, 그만~ 히히히!", "간지럼은 반칙이에요!"],
  pull: ["으에에… 볼 늘어나요!", "아야야, 놔 주세요~", "볼은 장난감이 아니에요!"],
};
function actorAt(x, y) {
  const list = Object.values(P.actors).filter((a) => a.ctrl && a.ctrl.ready).sort((a, b) => (+getComputedStyle(b.el).zIndex || 0) - (+getComputedStyle(a.el).zIndex || 0) || b.seq - a.seq);
  // 몸통 근처(가운데 쪽)만 — 투명한 여백을 눌렀을 땐 대사 넘기기
  return list.find((a) => { const r = a.el.getBoundingClientRect(); return Math.abs(x - (r.left + r.width / 2)) < r.width * 0.2 && y > r.top + r.height * 0.12 && y < r.bottom - r.height * 0.05; });
}
function reactLine(a, kind) {
  const v = kind === "tickle" ? null : kind === "knock" ? { text: (TS.touchLine && TS.touchLine(a.id, "knock")) || "", silent: true } : TS.touchVoice ? TS.touchVoice(a.id, kind) : TS.voice(a.id, kind);
  const text = (v && v.text) || TS.fmt(TS.rand(TOUCH_LINES[kind]), TS.SADO_MAP[a.id]);
  let b = a.el.querySelector(".sp-react");
  if (!b) { b = document.createElement("div"); b.className = "sp-react"; a.el.appendChild(b); }
  b.textContent = text; b.classList.remove("on"); void b.offsetWidth; b.classList.add("on");
  clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove("on"), 2600);
  if (!v || v.silent) TS.sfx("poke");
  touchLove(a);
}
function touchLove(a) {
  const s = st(), d = TS.today();
  if (!s.touchAff || s.touchAff.d !== d) s.touchAff = { d, n: 0 };
  if (s.touchAff.n >= 10 || !S().owned[a.id] || !window.Affection || !window.Affection.gain) return;
  s.touchAff.n++; window.Affection.gain(a.id, 1); TS.save();
  setTimeout(() => popFx(a, "💗+1", "love"), 500);
}
// 머리 부분 (꿀밤 두 번 톡 자리)
function headAt(x, y) {
  return Object.values(P.actors).filter((a) => a.ctrl && a.ctrl.ready).sort((a, b) => b.seq - a.seq)
    .find((a) => { const r = a.el.getBoundingClientRect(); return Math.abs(x - (r.left + r.width / 2)) < r.width * 0.17 && y > r.top + r.height * 0.1 && y < r.top + r.height * 0.45; });
}
function bonk(a) {
  a.live.play("smash"); popFx(a, TS.rand(["콩!", "딱!", "꿀밤!"])); TS.sfx("poke");
  P.root.classList.remove("shake"); void P.root.offsetWidth; P.root.classList.add("shake");
  reactLine(a, "knock");
}
// 처음 이야기를 볼 때 한 번: 만지는 법 안내 (메뉴의 「✋ 만지는 법」으로 다시 보기)
const TIP_KEY = "trickstudy-story-touch-tip";
function touchTip(force) {
  if (!P || P.opts.date) return;
  try { if (!force && localStorage.getItem(TIP_KEY)) return; localStorage.setItem(TIP_KEY, "1"); } catch (e) { /* 무시 */ }
  const el = document.createElement("div"); el.className = "sp-tip";
  el.innerHTML = `<b>✋ 이야기 속 사도도 만질 수 있어요</b><span>😆 볼 근처를 누르고 끌기 = 볼 당기기</span><span>💗 길게 누르기 = 쓰다듬기 · 🤭 문지르기 = 간지럼</span><span>🔨 머리를 빠르게 두 번 톡 = 꿀밤</span>`;
  (P.root.classList.contains("sp-portrait") ? P.root : P.root.querySelector(".sp-zone")).appendChild(el);
  setTimeout(() => el.classList.add("bye"), 6500); setTimeout(() => el.remove(), 7200);
}
const T_HOLD = { pat: ["Pat_Idle", "Pat_End"], tickle: ["Tickle_Idle_1", "Tickle_End", "Tickle_Idle_2"] };
function holdAnim(a, kind) {
  const c = a.ctrl, [loop, , alt] = T_HOLD[kind];
  if (!c.anims.includes(loop)) { a.live.play(kind === "pat" ? "happy" : "shy"); return; }
  c.player.animationState.setAnimation(0, loop, true); c.busyUntil = Infinity;
  // 간지럼: 참다가 계속하면 깔깔
  clearTimeout(a.laughT);
  a.laughing = false;
  if (alt && c.anims.includes(alt)) a.laughT = setTimeout(() => { if (c.busyUntil === Infinity) { c.player.animationState.setAnimation(0, alt, true); a.laughing = true; } }, 2200);
}
function holdOff(a, kind) {
  const c = a.ctrl; if (!c || !c.player) return;
  const [loop, end] = T_HOLD[kind];
  clearTimeout(a.laughT);
  if (a.laughing) { a.laughing = false; setTimeout(() => holdOff(a, kind), 2000); return; } // 웃던 중이면 조금 더 웃다가
  if (!c.anims.includes(loop)) return;
  const st = c.player.animationState;
  let dur = 0; const rest = kind === "tickle" && c.anims.includes(end) ? 1.3 : 0;
  if (c.anims.includes(end)) { st.setAnimation(0, end, false); dur = c.player.skeleton.data.findAnimation(end).duration; }
  st.addAnimation(0, c.idles[0] || c.anims[0], true, rest ? dur + rest : 0);
  c.busyUntil = Date.now() + (dur + rest) * 1000;
}
function bindTouch(root) {
  let d = null, used = false, tapT = 0, tapA = null, hoverRaf = 0;
  root.addEventListener("pointerdown", (e) => {
    used = false; d = null;
    if (e.target.closest("[data-c], .sp-choice, .sp-log, .sp-box, .sp-end")) return;
    const a = actorAt(e.clientX, e.clientY); if (!a) return;
    d = { a, x: e.clientX, y: e.clientY, moved: 0, kind: "" };
    d.t0 = Date.now();
    if (!a.pull && window.Live && window.Live.cheekPull) a.pull = window.Live.cheekPull(a.ctrl) || false;
    // 볼 근처(넉넉하게)를 누르면 '끌기 시작할 때' 볼 당기기 — 그냥 톡 누른 건 톡으로 (머리 두 번 톡 = 꿀밤·다음 대사)
    if (a.pull && a.pull.near(e.clientX, e.clientY) < a.el.getBoundingClientRect().width * 0.17) { e.preventDefault(); d.cheek = true; }
    try { root.setPointerCapture(e.pointerId); } catch (_) { /* 무시 */ }
    d.timer = setTimeout(() => {
      if (!d || d.kind || d.moved > 20) return;
      d.kind = "pat"; used = true; holdAnim(a, "pat"); reactLine(a, "pat"); hearts(a);
    }, 550);
  });
  root.addEventListener("pointermove", (e) => {
    if (!d) { // 볼 위에 마우스를 올리면 잡을 수 있다는 표시 (손 모양)
      if (e.pointerType !== "mouse" || hoverRaf || !P) return;
      hoverRaf = requestAnimationFrame(() => {
        hoverRaf = 0; if (!P) return;
        const a = actorAt(e.clientX, e.clientY);
        if (a && a.pull === undefined && window.Live && window.Live.cheekPull) a.pull = window.Live.cheekPull(a.ctrl) || false;
        root.style.cursor = a && a.pull && a.pull.near(e.clientX, e.clientY) < a.el.getBoundingClientRect().width * 0.17 ? "grab" : "";
      });
      return;
    }
    if (d.kind === "pull") { d.a.pull.move(e.clientX, e.clientY); return; }
    d.moved += Math.hypot(e.movementX || 0, e.movementY || 0);
    if (d.cheek && !d.kind && d.moved > 6) {
      clearTimeout(d.timer); d.kind = "pull"; used = true; root.style.cursor = "grabbing";
      d.a.pull.grab(d.x, d.y); d.a.pull.move(e.clientX, e.clientY); reactLine(d.a, "pull");
      return;
    }
    if (!d.kind && d.moved > 90) { clearTimeout(d.timer); d.kind = "tickle"; used = true; holdAnim(d.a, "tickle"); reactLine(d.a, "tickle"); }
  });
  const up = () => {
    if (!d) return;
    clearTimeout(d.timer);
    if (d.kind === "pull") { d.a.pull.release(); root.style.cursor = ""; }
    else if (d.kind) { const { a, kind } = d; setTimeout(() => holdOff(a, kind), 600); }
    // 데이트의 만지기 순간: 직접 만진 것으로 고름 (톡 누르기 = 꿀밤)
    if (P && P.touchL && d.a.id === P.touchL.touch) {
      if (d.kind) touchPick(d.kind, true);
      else if (Date.now() - d.t0 < 350 && d.moved < 15) { used = true; d.a.live && d.a.live.play("smash"); TS.sfx("poke"); touchPick("smash", true); }
    }
    d = null;
  };
  root.addEventListener("pointerup", up);
  root.addEventListener("pointercancel", up);
  // 만진 뒤 따라오는 클릭은 대사 넘기기로 치지 않음
  // 머리를 누르면 잠깐(0.26초) 기다렸다가: 한 번이면 다음 대사, 빠르게 두 번이면 꿀밤
  root.addEventListener("click", (e) => {
    if (used) { used = false; e.stopImmediatePropagation(); return; }
    if (!P || P.done || P.touchL || e.target.closest("[data-c], .sp-choice, .sp-log, .sp-box, .sp-end, .sp-menu")) return;
    const a = headAt(e.clientX, e.clientY); if (!a) return;
    e.stopImmediatePropagation();
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch (_) { /* 무시 */ }
    if (tapT && tapA === a) { clearTimeout(tapT); tapT = 0; bonk(a); return; }
    clearTimeout(tapT); tapA = a;
    tapT = setTimeout(() => { tapT = 0; if (P) advance(); }, 260);
  }, true);
}
function hearts(a) {
  for (let i = 0; i < 5; i++) {
    const h = document.createElement("span");
    h.className = "sp-heart"; h.textContent = TS.rand(["💗", "💕", "💖"]);
    h.style.left = 38 + Math.random() * 24 + "%"; h.style.animationDelay = i * 0.12 + "s";
    a.el.appendChild(h); setTimeout(() => h.remove(), 1800);
  }
}
window.Story = { play, render, _P: () => (PREVIEW ? P : null), _enrich: (l) => enrich(l) };
})();
