/* 설정 창 */
"use strict";
const api = window.petAPI;
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const IDS = Object.keys(PET_DATA).sort((a, b) => PET_DATA[a].n.localeCompare(PET_DATA[b].n, "ko"));
let cfg = null, slot = 0;

const chibi = (id) => `data/chibi/${id}.webp`;
function skinNames(id) {
  const d = PET_DATA[id], T = typeof SADO_TOUCH !== "undefined" && SADO_TOUCH[id];
  return d.skins.map((s, i) => (T && T.skins && T.skins.length === d.skins.length ? T.skins[i] : i === 0 ? "기본" : s[1].replace("Skin", "스킨")));
}
function renderSlots() {
  const html = cfg.pets.map((p, i) => {
    const d = PET_DATA[p.id] || { n: p.id, skins: [[0, "기본"]] };
    const names = skinNames(p.id), lv = affLevelOf(cfg.aff[p.id] || 0);
    return `<div class="slot ${slot === i ? "on" : ""}" data-slot="${i}">
      <img src="${chibi(p.id)}" alt="">
      <div><div class="nm">${esc(d.n)} <small style="color:#e0577f">💗Lv.${lv}</small></div><div class="sub">${i === 0 ? "대표 사도" : "친구"}</div>
      ${names.length > 1 ? `<select data-skin="${i}">${names.map((n, k) => `<option value="${k}" ${k === (p.skin || 0) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>` : ""}</div>
      ${i > 0 ? `<button class="x" data-rm="${i}" title="돌려보내기">✕</button>` : ""}
    </div>`;
  }).join("") + (cfg.pets.length < 3 ? `<div class="slot add ${slot >= cfg.pets.length ? "on" : ""}" data-slot="${cfg.pets.length}">＋ 친구 부르기</div>` : "");
  $("slots").innerHTML = html;
  $("mode").innerHTML = slot === 0 ? "👑 <b>대표 사도</b>를 골라요" : slot < cfg.pets.length ? `👭 <b>${slot}번 친구</b>를 바꿔요` : "👭 새로 부를 <b>친구</b>를 골라요";
}
function renderGrid() {
  const q = $("q").value.trim();
  const cur = cfg.pets[slot] && cfg.pets[slot].id;
  $("grid").innerHTML = IDS.filter((id) => !q || PET_DATA[id].n.includes(q) || id.includes(q.toLowerCase())).map((id) => {
    const a = cfg.aff[id] || 0;
    return `<button data-id="${id}" class="${id === cur ? "on" : ""}"><img src="${chibi(id)}" alt="" loading="lazy">${esc(PET_DATA[id].n)}${a ? `<span class="lv">💗Lv.${affLevelOf(a)}</span>` : ""}</button>`;
  }).join("");
}
function renderOpts() {
  document.querySelectorAll(".seg[data-k]").forEach((s) => s.querySelectorAll("button").forEach((b) => b.classList.toggle("on", String(cfg[s.dataset.k]) === b.dataset.v)));
  document.querySelectorAll("input[type=checkbox][data-k]").forEach((i) => (i.checked = !!cfg[i.dataset.k]));
  document.querySelectorAll("input[type=range][data-k], select[data-k]").forEach((i) => { if (i.id !== "displaySel") i.value = String(cfg[i.dataset.k]); });
  $("displaySel").innerHTML = `<option value="primary">주 화면</option>` + cfg.displays.map((d) => `<option value="${d.id}">${esc(d.label)}</option>`).join("");
  $("displaySel").value = cfg.displays.some((d) => d.id === String(cfg.display)) ? String(cfg.display) : "primary";
  $("hk").textContent = cfg.platform === "darwin" ? "⌘+⌥+P" : "Ctrl+Alt+P";
  const f = cfg.focus, t = todayMin(f);
  $("stToday").textContent = `${t}분`;
  $("stTotal").textContent = f.total >= 60 ? `${Math.floor(f.total / 60)}시간 ${f.total % 60}분` : `${f.total}분`;
  $("stSess").textContent = `${f.sessions}번`;
  const fn = cfg.focusNow;
  $("focusBtns").innerHTML = fn ? `<button class="btn" data-stop="1">⏹ 그만하기</button>` : [25, 50, 90].map((m) => `<button class="btn pink" data-focus="${m}">🔥 ${m}분</button>`).join("") + `<button class="btn" data-focus="5" data-kind="break">☕ 5분 쉬기</button>`;
  $("focusNow").textContent = fn ? `${fn.kind === "focus" ? "🔥 집중" : "☕ 휴식"} 중 · ${Math.ceil(fn.left / 60000)}분 남음 (대표 사도 머리 옆에 시간이 보여요)` : "누르면 대표 사도가 옆에서 시간을 재고 응원해 줘요. 끝나면 알림이 와요.";
  $("ver").textContent = `버전 ${cfg.version}`;
  $("rowShortcut").hidden = cfg.platform !== "win32";
}
function todayMin(f) { const d = new Date(); return f.day === `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` ? f.min : 0; }
function render() { renderSlots(); renderGrid(); renderOpts(); }

/* 입력 */
$("slots").addEventListener("click", (e) => {
  const rm = e.target.closest("[data-rm]");
  if (rm) { const pets = cfg.pets.slice(); pets.splice(+rm.dataset.rm, 1); slot = 0; api.setCfg({ pets }); return; }
  if (e.target.closest("select")) return;
  const s = e.target.closest("[data-slot]"); if (!s) return;
  slot = +s.dataset.slot; renderSlots(); renderGrid(); showTab("sado");
});
$("slots").addEventListener("change", (e) => {
  const s = e.target.closest("[data-skin]"); if (!s) return;
  const pets = cfg.pets.map((p) => ({ ...p })); pets[+s.dataset.skin].skin = +s.value; api.setCfg({ pets });
});
$("grid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-id]"); if (!b) return;
  const pets = cfg.pets.map((p) => ({ ...p }));
  const i = Math.min(slot, pets.length);
  if (pets.some((p, k) => p.id === b.dataset.id && k !== i)) { b.animate([{ transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "none" }], { duration: 250 }); return; } // 같은 사도 두 명은 안 됨
  pets[i] = { id: b.dataset.id, skin: 0 };
  if (i >= cfg.pets.length) slot = i;
  api.setCfg({ pets });
});
$("q").addEventListener("input", renderGrid);
document.addEventListener("click", (e) => {
  const sb = e.target.closest(".seg[data-k] button");
  if (sb) { const s = sb.parentElement; api.setCfg({ [s.dataset.k]: s.dataset.num ? +sb.dataset.v : sb.dataset.v }); }
  const c = e.target.closest("[data-cmd]"); if (c) api.cmd({ [c.dataset.cmd]: true });
  const f = e.target.closest("[data-focus]"); if (f) api.cmd({ focus: +f.dataset.focus, kind: f.dataset.kind || "focus" });
  if (e.target.closest("[data-stop]")) api.cmd({ stopFocus: true });
  const t = e.target.closest("#tabs [data-t]"); if (t) showTab(t.dataset.t);
});
document.addEventListener("change", (e) => {
  const i = e.target.closest("[data-k]"); if (!i || i.classList.contains("seg")) return;
  const v = i.type === "checkbox" ? i.checked : i.dataset.num ? +i.value : i.value;
  api.setCfg({ [i.dataset.k]: v });
});
function showTab(t) {
  document.querySelectorAll("#tabs [data-t]").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
  for (const s of ["sado", "opts", "help"]) $("t-" + s).hidden = s !== t;
}

api.onCfg((c) => { cfg = c; if (slot > cfg.pets.length) slot = cfg.pets.length; render(); });
api.onToast((t) => { $("toast").textContent = t; setTimeout(() => ($("toast").textContent = ""), 4000); });
api.onTab((t) => { if (t === "friends") { slot = Math.min(cfg.pets.length, 2); render(); showTab("sado"); } });
api.getCfg().then((c) => {
  cfg = c;
  const tab = new URLSearchParams(location.search).get("tab");
  if (tab === "friends") slot = Math.min(cfg.pets.length, 2);
  render();
});
setInterval(() => api.getCfg().then((c) => { cfg = c; renderOpts(); }), 15000);
