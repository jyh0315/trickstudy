/* 트릭컬 비서 — 미연시 화면
   사도(Spine) · 대화창(한 글자씩) · 선택지 · 허락 카드 · 호감도 · 이벤트 · 패널(할 일·기록·작업·추억·사도·설정) */
"use strict";
const api = window.sec;
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rand = (a) => a[Math.floor(Math.random() * a.length)];
const HOSTS = [
  (d, f) => "https://jyh0315.github.io/trickstudy-assets/l2d/" + d.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "") + "/" + f,
  (d, f) => "https://lootandwaifus.com/l2d/trickcal/" + encodeURIComponent(d) + "/" + encodeURIComponent(f),
];
const BGM = ["02. Day Life.mp3", "03. Lounge.mp3", "04. Weekday Farm.mp3"].map((f) => "https://jyh0315.github.io/trickstudy-assets/bgm/" + encodeURIComponent(f));
let S = null, cfg = null, data = null, lv = 1, aff = 0;
const V = (id) => (typeof SADO_VOICE !== "undefined" && SADO_VOICE[id]) || {};
const me = () => ({ id: cfg.sado, name: (PET_DATA[cfg.sado] || {}).n || cfg.sado });
const callName = () => cfg.nick || V(cfg.sado).c || "교주님";

// 이음새 선 방지: 텍스처 알파 미리 곱하기
(function () { const T = window.spine && spine.GLTexture; if (!T || T.__pma) return; T.__pma = true; T.DISABLE_UNPACK_PREMULTIPLIED_ALPHA_WEBGL = false;
  const up = T.prototype.update; T.prototype.update = function (m) { const gl = this.context.gl; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); try { up.call(this, m); } finally { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); } }; })();

/* ───────── 사도 그림 ───────── */
let player = null, anims = [], idles = [], useFallback = false, loadedKey = "", cheek = null;
function loadSado() {
  const key = cfg.sado + ":" + (cfg.skin || 0); if (key === loadedKey) return; loadedKey = key;
  const host = $("spine"), fb = $("fallback"), d = PET_DATA[cfg.sado] || PET_DATA.erpin;
  const file = (d.skins[Math.min(cfg.skin || 0, d.skins.length - 1)] || d.skins[0])[0];
  try { if (player) player.dispose(); } catch (e) { /* 무시 */ }
  player = null; anims = []; idles = []; cheek = null; useFallback = false; fb.style.display = "none"; host.innerHTML = "";
  let hi = 0;
  const tryHost = () => {
    if (hi >= HOSTS.length) { useFallback = true; fb.src = `data/chibi/${cfg.sado}.webp`; fb.style.display = "block"; return; }
    const base = HOSTS[hi](d.dir, file), el = document.createElement("div"); host.innerHTML = ""; host.appendChild(el);
    let done = false; const giveUp = setTimeout(() => { if (!done) { done = true; hi++; tryHost(); } }, 20000);
    new spine.SpinePlayer(el, {
      skelUrl: base + ".skel.asset", atlasUrl: base + ".atlas.asset", showControls: false, showLoading: false, alpha: true, backgroundColor: "#00000000", premultipliedAlpha: true, preserveDrawingBuffer: false,
      viewport: { padLeft: 0, padRight: 0, padTop: 0, padBottom: 0, transitionTime: 0 },
      success: (p) => {
        if (done) return; done = true; clearTimeout(giveUp); player = p;
        const sd = p.skeleton.data; anims = sd.animations.map((a) => a.name); idles = anims.filter((n) => /^Idle_/.test(n));
        const sk = sd.skins.find((x) => x.name === "Normal") || sd.skins.find((x) => x.name !== "default"); if (sk) { p.skeleton.setSkin(sk); p.skeleton.setSlotsToSetupPose(); }
        p.animationState.data.defaultMix = 0.2; p.animationState.setAnimation(0, idles[0] || anims[0], true);
        fit(p); p.skeleton.scaleX = 1; cheek = cheekPull(p); setupLook(p);
        if (p.paused) p.play();
      },
      error: () => { if (done) return; done = true; clearTimeout(giveUp); hi++; tryHost(); },
    });
  };
  tryHost();
}
let fitBox = { top: 0.06, h: 0.75, half: 0.3 };
function fit(p) { // 기본 동작이 흔들리는 범위까지 재서 발이 바닥, 머리 위는 조금 여유
  const off = new spine.Vector2(), size = new spine.Vector2(), bb = [Infinity, Infinity, -Infinity, -Infinity];
  const cur = p.animationState.getCurrent(0), dur = (cur && cur.animation.duration) || 0;
  for (let k = 0; k <= 8; k++) {
    if (cur && dur) { cur.trackTime = (dur * k) / 8; p.animationState.apply(p.skeleton); p.skeleton.updateWorldTransform(); }
    p.skeleton.getBounds(off, size); if (!Number.isFinite(off.x) || !(size.y > 0)) continue;
    bb[0] = Math.min(bb[0], off.x); bb[1] = Math.min(bb[1], off.y); bb[2] = Math.max(bb[2], off.x + size.x); bb[3] = Math.max(bb[3], off.y + size.y);
    if (!dur) break;
  }
  if (cur) { cur.trackTime = 0; p.animationState.apply(p.skeleton); p.skeleton.updateWorldTransform(); }
  // 미연시처럼: 머리는 화면 위쪽, 아랫몸은 대화창 뒤. 크기 = 화면 높이의 (사도 크기 × 62%)
  const ok = Number.isFinite(bb[0]) && bb[3] - bb[1] > 50 && bb[3] - bb[1] < 5000, el = $("sado"), asp = el.clientWidth / Math.max(1, el.clientHeight);
  const sz = +getComputedStyle(el).getPropertyValue("--sz") || 1.2, k = 0.62 * sz, TOP = 0.06;
  const hc = ok ? bb[3] - bb[1] : 800, half = (ok ? Math.max(Math.abs(bb[0]), Math.abs(bb[2])) : 400) * 1.05;
  let H = hc / k; if (half * 2 > H * asp) H = (half * 2) / asp;
  const topW = (ok ? bb[3] : 800) + TOP * H;
  Object.assign(p.config.viewport, { x: -H * asp / 2, y: topW - H, width: H * asp, height: H });
  fitBox = { top: TOP, h: hc / H, half: half / (H * asp) };
  p.setViewport(p.animationState.getCurrent(0).animation.name);
}
let lookT = 0, lookA = 0;
function setupLook(p) {
  const sk = p.skeleton, head = ["Head", "S1_Head", "S2_Head", "S3_Head", "Head_Root", "S1_Head_Root", "S3_Head_Root"].map((n) => sk.findBone(n)).find(Boolean);
  if (!head) return; const uw = sk.updateWorldTransform.bind(sk);
  sk.updateWorldTransform = (...a) => { lookA += (lookT - lookA) * 0.1; if (Math.abs(lookA) < 0.05) return uw(...a); head.rotation += lookA; try { return uw(...a); } finally { head.rotation -= lookA; } };
}
document.addEventListener("mousemove", (e) => { // 마우스 쪽으로 고개 살짝
  const r = $("sado").getBoundingClientRect(), dy = e.clientY - (r.top + r.height * 0.3), dx = e.clientX - (r.left + r.width / 2);
  lookT = Math.max(-10, Math.min(12, (Math.atan2(-dy, Math.max(80, Math.abs(dx))) * 180 / Math.PI) * 0.3));
});
const pick = (re) => anims.filter((n) => re.test(n));
const MOOD = {
  평소: /^Idle_/, 기쁨: /^(Happy|Smile|Laugh)_/, 웃음: /^(Laugh|Happy|Smile)_/, 부끄: /^(Shy|Happy)_/, 놀람: /^(Surprise|Panic)_/, 당황: /^(Panic|Dizzy|Sweat|Surprise)_/,
  화남: /^(Angry|Mad)_/, 삐짐: /^(Sulky|Angry|Sad)_/, 슬픔: /^(Sad|Sorry|Tear)_/, 생각: /^(Thinking|Think|Serious)_/, 자신만만: /^(Proud|Pride|Taunt|Happy)_/,
  졸림: /^(Sleep|Tired|Close)_/, 신남: /^(Dance|Happy|Laugh)_/, touch: /^Touch_Idle$/, pat: /^Pat_Idle/, tickle: /^Tickle_Idle/,
};
let moodT = 0;
function mood(m, hold) {
  if (useFallback) { $("fallback").animate([{ transform: "translateX(-50%) translateY(0)" }, { transform: "translateX(-50%) translateY(-12px)" }, { transform: "translateX(-50%)" }], { duration: 400 }); return; }
  if (!player || !anims.length || !MOOD[m]) return;
  const list = pick(MOOD[m]); if (!list.length) return;
  const st = player.animationState, a = rand(list); clearTimeout(moodT);
  if (m === "평소") { st.setAnimation(0, a, true); return; }
  st.setAnimation(0, a, false);
  const end = m === "touch" ? "Touch_End" : m === "pat" ? "Pat_End" : m === "tickle" ? "Tickle_End" : null;
  if (end && anims.includes(end)) st.addAnimation(0, end, false, 0);
  st.addAnimation(0, rand(idles.length ? idles : [anims[0]]), true, 0);
}
function fx(ch, n = 1, x = 50, y = 30) {
  for (let k = 0; k < n; k++) setTimeout(() => {
    const e = document.createElement("div"); e.className = "fx"; e.textContent = ch;
    e.style.left = (x - 6 + Math.random() * 12) + "%"; e.style.top = (y + Math.random() * 8) + "%"; e.style.setProperty("--dx", (Math.random() * 40 - 20) + "px");
    $("fxl").appendChild(e); setTimeout(() => e.remove(), 1700);
  }, k * 160);
}

/* 볼 당기기 (펫과 같은 방식: 볼 뼈를 진짜로 끔) */
function cheekPull(p) {
  const sk = p.skeleton, bones = [sk.findBone("Character_Ball_Move"), ...sk.bones.filter((b) => /^(S\d+_)?(F_)?Ball_[LR]$/.test(b.data.name))].filter(Boolean);
  if (!bones.length || !anims.includes("Touch_Idle")) return null;
  const pull = { bone: null, wx: 0, wy: 0, start: null, on: false }, orig = sk.updateWorldTransform.bind(sk);
  sk.updateWorldTransform = (...a) => {
    if (pull.on) for (const sl of sk.slots) if (sl.attachment && /glow|shy|blush/i.test(sl.attachment.name)) sl.attachment = null;
    orig(...a); if (!pull.bone || (!pull.wx && !pull.wy)) return;
    const par = pull.bone.parent; if (!par) return;
    const o = { x: par.worldX, y: par.worldY }, t = { x: par.worldX + pull.wx, y: par.worldY + pull.wy }; par.worldToLocal(o); par.worldToLocal(t);
    const dx = t.x - o.x, dy = t.y - o.y; pull.bone.x += dx; pull.bone.y += dy; orig(...a); pull.bone.x -= dx; pull.bone.y -= dy;
  };
  const toWorld = (cx, cy) => { const r = p.canvas.getBoundingClientRect(); const v = p.sceneRenderer.camera.screenToWorld(new spine.Vector3(cx - r.left, cy - r.top, 0), r.width, r.height); return { x: v.x, y: v.y }; };
  const nearest = (w) => bones.reduce((a, b) => (Math.hypot(b.worldX - w.x, b.worldY - w.y) < Math.hypot(a.worldX - w.x, a.worldY - w.y) ? b : a));
  let springT = 0, offT = 0;
  return {
    near(cx, cy) { const w = toWorld(cx, cy), b = nearest(w), r = p.canvas.getBoundingClientRect(); return Math.hypot(b.worldX - w.x, b.worldY - w.y) * (r.width / p.config.viewport.width); },
    grab(cx, cy) { cancelAnimationFrame(springT); clearTimeout(offT); const w = toWorld(cx, cy); pull.bone = nearest(w); pull.start = w; pull.wx = pull.wy = 0; pull.on = true; p.animationState.setAnimation(0, "Touch_Idle", true); },
    move(cx, cy) { const w = toWorld(cx, cy); let dx = w.x - pull.start.x, dy = w.y - pull.start.y; const len = Math.hypot(dx, dy), max = 85; if (len > 0) { const k = (max * Math.tanh(len / (max * 1.6))) / len; dx *= k; dy *= k; } pull.wx = dx; pull.wy = dy; return len; },
    release() { const x0 = pull.wx, y0 = pull.wy, t0 = performance.now(); const step = (now) => { const t = (now - t0) / 1000, a = Math.exp(-6 * t) * Math.cos(22 * t); pull.wx = x0 * a; pull.wy = y0 * a; if (t < 0.7) { springT = requestAnimationFrame(step); return; } pull.wx = pull.wy = 0; if (anims.includes("Touch_End")) p.animationState.setAnimation(0, "Touch_End", false); p.animationState.addAnimation(0, rand(idles.length ? idles : [anims[0]]), true, 0); offT = setTimeout(() => (pull.on = false), 3000); }; springT = requestAnimationFrame(step); },
  };
}
/* 사도 만지기: 볼 = 당기기 · 머리 = 쓰다듬기 · 몸 = 콕 (대사는 게임 실제 대사, AI 안 씀) */
let touchDown = null, touchGain = { d: "", n: 0 };
function touchLine(kind) {
  const T = typeof SADO_TOUCH !== "undefined" && SADO_TOUCH[cfg.sado], bands = lv >= 9 ? ["20", "10", "0"] : lv >= 5 ? ["10", "0"] : ["0"], out = [];
  if (T && T[kind]) for (const b of bands) { const row = T[kind][b]; if (row) out.push(...(row[cfg.skin || 0] || row[0] || [])); }
  if (!out.length) { const v = V(cfg.sado)[kind === "pull" ? "poke" : kind === "knock" ? "knock" : "pat"]; if (v) out.push(...v); }
  return out.length ? rand(out) : null;
}
function voiceFor(kind) {
  if (!cfg.voice || typeof VOICES === "undefined" || !VOICES.includes(cfg.sado) || kind === "knock") return null;
  const f = (cfg.skin && (VOICE_SKINS[cfg.sado] || []).includes(cfg.skin) ? `${cfg.sado}_s${cfg.skin}` : cfg.sado) + "-" + kind;
  return typeof VOICE_TEXT !== "undefined" && VOICE_TEXT[f] ? f : null;
}
let voiceEl = null;
function playVoice(f) { try { if (voiceEl) voiceEl.pause(); voiceEl = new Audio(`data/voice/${f}.mp3`); voiceEl.volume = (cfg.voiceVol || 70) / 100; voiceEl.play().catch(() => {}); } catch (e) { /* 무시 */ } }
function applySize(v) { // 사도 크기 (설정) → 다시 맞추기
  $("sado").style.setProperty("--sz", v || cfg.sadoSize || 1.2);
  requestAnimationFrame(() => { try { if (player) fit(player); } catch (e) { /* 무시 */ } });
}
const confirmBox = (t) => window.confirm(t);
let bubbleT = 0;
function bubble(t) { // 하던 말(대화창)은 그대로 두고 머리 옆 말풍선으로
  const b = $("bubble"); b.innerHTML = `<b>${esc(me().name)}</b>${esc(t)}`; b.hidden = false;
  b.style.animation = "none"; void b.offsetWidth; b.style.animation = "";
  clearTimeout(bubbleT); bubbleT = setTimeout(() => (b.hidden = true), Math.min(7000, 2500 + t.length * 90));
}
function touchSay(kind) {
  const vf = voiceFor(kind); let t = null;
  if (vf && Math.random() < 0.5) { playVoice(vf); t = VOICE_TEXT[vf]; } else t = touchLine(kind);
  if (t) bubble(t);
  if (window.moodAdd) moodAdd(kind === "pat" ? 3 : kind === "pull" ? -2 : 1);
  const d = new Date().toDateString(); if (touchGain.d !== d) touchGain = { d, n: 0 };
  if (touchGain.n < 15) { touchGain.n++; api.aff(1, "touch"); }
}
$("sado").addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !inMain) return;
  const r = $("sado").getBoundingClientRect(), v = (e.clientY - r.top - fitBox.top * r.height) / (fitBox.h * r.height);
  if (v < 0 || v > 1 || Math.abs(e.clientX - (r.left + r.width / 2)) > fitBox.half * r.width) return; // 사도 바깥
  touchDown = { x: e.clientX, y: e.clientY, v };
  if (cheek && cheek.near(e.clientX, e.clientY) < Math.max(28, r.width * 0.06)) { touchDown.cheek = true; cheek.grab(e.clientX, e.clientY); $("sado").setPointerCapture(e.pointerId); }
});
$("sado").addEventListener("pointermove", (e) => { if (touchDown && touchDown.cheek) { const l = cheek.move(e.clientX, e.clientY); if (l > 10 && !touchDown.far) { touchDown.far = true; fx(rand(["💢", "❗", "💦"]), 1, 50, 30); } } });
$("sado").addEventListener("pointerup", () => {
  const t = touchDown; touchDown = null; if (!t) return;
  if (t.cheek) { cheek.release(); touchSay("pull"); return; }
  if (t.v < 0.45) { mood("pat"); fx("💗", 2, 50, 20); touchSay("pat"); } else { mood("touch"); fx(rand(["❗", "✨"]), 1, 50, 40); touchSay("knock"); }
});

/* ───────── 대화창 ───────── */
// 한 번의 대답 = 여러 줄(페이지). AI 가 보내는 글자는 흘러들어오면서 바로바로 보여 줌
const box = $("box"), textEl = $("text"), nameEl = $("name");
let lines = [], li = 0, shown = 0, typeT = 0, streaming = false, busyAI = false, choicesPending = null, log = [], pageWait = false, onPagesDone = null, eventMode = null;
const MOODS = ["평소", "기쁨", "웃음", "부끄", "놀람", "당황", "화남", "삐짐", "슬픔", "생각", "자신만만", "졸림", "신남"];
function parseLine(raw) {
  let t = raw.replace(/\*\*|__|^#+\s*|^[-*]\s+/g, "").trim(), m = null;
  const mm = t.match(/^\[([^\]]{1,6})\]\s*/); if (mm && MOODS.includes(mm[1])) { m = mm[1]; t = t.slice(mm[0].length); }
  let guest = false; if (/^@\s*/.test(t)) { guest = true; t = t.replace(/^@\s*/, ""); } // 놀러 온 사도의 대사
  const ch = t.match(/\[선택\s*[:：]\s*([^\]]+)\]/); let choices = null;
  if (ch) { choices = ch[1].split("|").map((s) => s.trim()).filter(Boolean).slice(0, 4); t = t.replace(ch[0], "").trim(); }
  t = t.replace(/\[(지금|호감도)[^\]]*\]/g, "").trim();
  return { mood: m, text: t, choices, guest };
}
let aiBuf = "";
function aiReset() { lines = []; li = 0; shown = 0; aiBuf = ""; choicesPending = null; pageWait = false; }
function aiFeed(chunk) { // 흘러온 글자 → 줄로
  aiBuf += chunk;
  const parts = aiBuf.split("\n");
  const full = parts.slice(0, -1), partial = parts[parts.length - 1];
  const base = lines.filter((l) => l.done).length;
  full.forEach((raw, k) => { if (!raw.trim()) return; addLine(raw, true); });
  aiBuf = partial;
  // 진행 중인 줄
  const last = lines[lines.length - 1];
  if (partial.trim()) { if (last && !last.done) Object.assign(last, parseLine(partial)); else lines.push({ ...parseLine(partial), done: false }); }
  void base; tick();
}
function addLine(raw, done) {
  const p = parseLine(raw), last = lines[lines.length - 1];
  if (p.choices) choicesPending = p.choices;
  if (!p.text) { if (last && !last.done) lines.pop(); return; }
  if (last && !last.done) Object.assign(last, p, { done }); else lines.push({ ...p, done });
}
function aiFinish() { if (aiBuf.trim()) addLine(aiBuf, true); aiBuf = ""; lines.forEach((l) => (l.done = true)); streaming = false; tick(); }
const SPEED = [0, 55, 32, 18, 6];
function tick() {
  clearTimeout(typeT);
  const L = lines[li];
  if (!L) { if (!streaming) pagesDone(); return; }
  if (shown === 0 && L.mood && !L.moodDone) { L.moodDone = true; if (L.guest && window.guestMood) guestMood(L.mood); else if (!L.keepMood) mood(L.mood); }
  setName(L.guest && window.guestName ? guestName() : me().name, false);
  const target = L.text;
  if (shown < target.length) {
    shown = Math.min(target.length, shown + (cfg.textSpeed >= 4 ? 4 : 1));
    render(); typeT = setTimeout(tick, SPEED[cfg.textSpeed] || 32); return;
  }
  render();
  if (!L.done) return; // 아직 흘러오는 중 → 더 오면 aiFeed 가 tick
  if (li < lines.length - 1 || streaming) { // 다음 줄이 있거나 올 예정
    if (li < lines.length - 1) { pageWait = true; box.classList.add("wait"); if (cfg.autoNext) typeT = setTimeout(advance, 1400 + target.length * 40); }
    return;
  }
  pagesDone();
}
function render() {
  const L = lines[li]; if (!L) return;
  textEl.innerHTML = esc(L.text.slice(0, shown));
  textEl.classList.toggle("event", !!eventMode);
}
function advance() {
  if (pageWait) { pageWait = false; box.classList.remove("wait"); li++; shown = 0; logLine(lines[li - 1]); tick(); return; }
  const L = lines[li]; if (L && shown < L.text.length) { shown = L.text.length; render(); tick(); }
}
let logged = new Set();
function logLine(L) { if (!L || logged.has(L)) return; logged.add(L); const who = L.guest && window.guestName ? guestName() : me().name; log.push({ who, text: L.text }); if (eventMode) eventMode.lines.push(eventMode.guest ? `${who}: ${L.text}` : L.text); }
function pagesDone() {
  const L = lines[li]; if (L) logLine(L);
  box.classList.remove("wait");
  if (choicesPending && !streaming) { showChoices(choicesPending); choicesPending = null; }
  if (!streaming && onPagesDone) { const f = onPagesDone; onPagesDone = null; f(); }
}
textEl.addEventListener("click", advance);
box.addEventListener("click", (e) => { if (e.target === box) advance(); });
document.addEventListener("keydown", (e) => {
  if (document.activeElement === $("msg")) return;
  if ((e.key === " " || e.key === "Enter") && inMain && $("approve").hidden && $("panel").hidden) { e.preventDefault(); advance(); }
});
function setName(n, isMe) { nameEl.textContent = n; nameEl.classList.toggle("me", !!isMe); }
function localLines(arr, then) { // AI 없이 대사 보여주기 (만지기·인사·알림)
  if (streaming) return;
  aiReset(); arr.forEach((x) => lines.push({ mood: x.mood || null, text: x.text, done: true, keepMood: x.keepMood, guest: !!x.guest })); onPagesDone = then || null; tick();
}
function showChoices(list) {
  // 선택지는 오른쪽에만 띄우고 나머지 화면(사도·메뉴·입력창)은 그대로 누를 수 있게
  const c = $("choices"); c.innerHTML = list.map((t, i) => `<button data-i="${i + 1}">${i + 1}. ${esc(t)}</button>`).join("") + `<button class="skip">✏️ 직접 말할래</button>`; c.classList.add("on");
  c.querySelectorAll("button").forEach((b) => (b.onclick = () => {
    c.classList.remove("on"); c.innerHTML = "";
    if (b.classList.contains("skip")) { $("msg").focus(); return; }
    userSay(list[+b.dataset.i - 1]);
  }));
}
document.addEventListener("keydown", (e) => { if (!$("choices").classList.contains("on") || document.activeElement === $("msg")) return; const b = $("choices").querySelector(`[data-i="${e.key}"]`); if (b) { e.preventDefault(); b.click(); } });
function setStatus(t) { const s = $("status"); if (t) { s.querySelector("span").textContent = t; s.classList.add("on"); } else s.classList.remove("on"); }

/* ───────── AI 주고받기 ───────── */
function userSay(text, opt = {}) {
  text = String(text || "").trim(); if (!text || busyAI) return;
  $("choices").classList.remove("on");
  if (!opt.hidden) { log.push({ who: callName(), text, me: true }); setName(callName(), true); textEl.innerHTML = `<span class="dim">${esc(text)}</span>`; }
  aiReset(); streaming = true; busyAI = true; setBusy(true); setStatus("💭 생각하는 중…");
  api.say(text, opt.hidden);
}
function setBusy(b) { $("send").disabled = b; $("stop").hidden = !b; }
api.onAI((m) => {
  if (m.type === "thinking") { if (!lines.length) setStatus("💭 생각하는 중…"); }
  else if (m.type === "block") { if (aiBuf.trim()) aiFeed("\n"); }
  else if (m.type === "delta") { setStatus(null); aiFeed(m.text); }
  else if (m.type === "tool") { if (aiBuf.trim()) aiFeed("\n"); setStatus(m.label); if (!lines.length || lines[lines.length - 1].done) mood("생각"); }
  else if (m.type === "done") {
    setStatus(null); busyAI = false; setBusy(false); aiFinish();
    if (m.reload) { // 비서가 앱을 고침 → 잠깐 뒤 적용
      toast(m.reload === "relaunch" ? "🔧 고친 걸 적용하려고 앱을 다시 켤게요…" : "🔧 고친 걸 적용할게요…");
      setTimeout(() => { try { sessionStorage.setItem("resume", "1"); } catch (e) { /* 무시 */ } api.selfmod("apply"); }, 5000);
    }
    if (m.error && !lines.length) localLines([{ mood: "당황", text: `으음… 문제가 생겼어요. (${String(m.error).slice(0, 120)})` }]);
    if (eventMode && !streaming) finishEvent();
  }
  else if (m.type === "fail") {
    setStatus(null); busyAI = false; setBusy(false); streaming = false;
    localLines([{ mood: "당황", text: `${callName()}, AI 연결이 끊겼어요… ${String(m.text || "").slice(0, 160)}` }]);
    if (/login|auth|로그인|401|credential/i.test(m.text || "")) setTimeout(() => openSetup(), 1500);
    eventMode = null; document.body.classList.remove("event");
  }
  else if (m.type === "limit" && m.info && m.info.status && m.info.status !== "allowed") toast(`구독 사용량 한도에 가까워요 (${m.info.rateLimitType || ""})`);
  else if (m.type === "init" && m.connectors) { cfg.connectors = m.connectors; if (!m.mcpOk) toast("비서 도구 연결에 실패했어요. 대화는 되지만 파일 작업이 안 될 수 있어요."); }
  else if (m.type === "init" && !m.mcpOk) toast("비서 도구 연결에 실패했어요. 대화는 되지만 파일 작업이 안 될 수 있어요.");
});
$("input").addEventListener("submit", (e) => { e.preventDefault(); const v = $("msg").value;
  if (otherMode && v.trim()) { otherMode = false; $("msg").value = ""; $("msg").placeholder = msgPh; grow(); $("send").disabled = true; log.push({ who: callName(), text: v, me: true }); answer(false, "교주가 이렇게 해 달래요: " + v.trim() + " — 이 말에 맞게 계획을 다시 세워서 다시 허락받으세요."); setStatus("💭 다시 생각하는 중…"); return; }
  if (!v.trim() || busyAI) return; $("msg").value = ""; grow(); userSay(v); });
$("msg").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("input").requestSubmit(); } });
const grow = () => { const m = $("msg"); m.style.height = "auto"; m.style.height = Math.min(m.scrollHeight, 140) + "px"; };
$("msg").addEventListener("input", grow);
$("stop").onclick = () => api.interrupt();
const QUICK = [["📥 다운로드 정리", "다운로드 폴더 좀 정리해 줘"], ["🖥️ 바탕화면 정리", "바탕화면 정리해 줘"], ["📝 오늘 할 일", "오늘 할 일 정리해 줘"], ["⏰ 알림 맞추기", "알림 맞춰 줘"], ["🔍 파일 찾기", "파일 좀 찾아 줘"], ["📖 문서 요약", "문서 요약해 줘"], ["💻 노트북 상태", "노트북 상태 알려 줘"]];
$("quick").innerHTML = QUICK.map(([l, t]) => `<button data-q="${esc(t)}">${l}</button>`).join("");
$("quick").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (!b) return; const q = b.dataset.q; if (/찾아 줘$|요약해 줘$|맞춰 줘$/.test(q)) { $("msg").value = q.replace(/ 줘$/, " 줘: "); $("msg").focus(); } else userSay(q); });

/* ───────── 허락 카드 ───────── */
let approveId = null;
api.onApprove((m) => {
  approveId = m.id; const a = $("approve");
  a.classList.toggle("danger", !!m.danger); a.classList.toggle("code", !!m.code);
  a.querySelector(".who").textContent = `${me().name}: ${callName()}, 이렇게 해도 될까요?`;
  a.querySelector("h3").textContent = m.title; a.querySelector(".why").textContent = m.reason || "";
  a.querySelector("ul").innerHTML = (m.items || []).map((x) => `<li>${esc(x)}</li>`).join("");
  a.hidden = false; mood("생각"); setStatus("✋ 허락 기다리는 중");
});
api.onApproveGone((id) => { if (id === approveId) $("approve").hidden = true; });
const answer = (allow, msg) => { if (!approveId) return; api.answer(approveId, allow, msg); approveId = null; $("approve").hidden = true; setStatus(allow ? "⚙️ 하는 중…" : null); mood(allow ? "기쁨" : "슬픔"); };
$("approve").querySelector(".yes").onclick = () => answer(true);
$("approve").querySelector(".no").onclick = () => answer(false);
let otherMode = false; const msgPh = $("msg").placeholder; // 「다르게 해줘」 → 입력창에 적으면 그게 대답
$("approve").querySelector(".other").onclick = () => {
  if (!approveId) return; otherMode = true; $("approve").hidden = true;
  setStatus("💬 어떻게 해 줄지 적어 주세요"); $("send").disabled = false;
  $("msg").placeholder = "예: 사진은 날짜별로 나눠 줘 / 설치 파일은 그냥 둬"; $("msg").focus();
};

/* ───────── 호감도 · 이벤트 ───────── */
let LV = [], MAX_LV = 15, EVENT_LV = [];
function showAff(a, l, prev, next) {
  aff = a; lv = l; $("lv").textContent = l;
  $("affBar").style.width = next ? Math.max(3, ((a - prev) / (next - prev)) * 100) + "%" : "100%";
  $("affTxt").textContent = next ? `${a - prev} / ${next - prev}` : "최고 레벨!";
}
api.onAff((m) => {
  showAff(m.aff, m.lv, m.prev, m.next); cfg.aff[cfg.sado] = m.aff;
  if (!m.up) return;
  const s = $("splash"); s.innerHTML = `💗 호감도 Lv.${m.lv}!<small>${esc(me().name)}와(과) 더 친해졌어요${window.unlockNote ? unlockNote(m.lv) : ""}</small>`; s.hidden = false; s.style.animation = "none"; void s.offsetWidth; s.style.animation = "";
  setTimeout(() => (s.hidden = true), 2700); fx("💗", 6, 50, 25);
  const al = V(cfg.sado).aff; const line = Array.isArray(al) && al.length ? rand([].concat(al[Math.min(al.length - 1, Math.floor((m.lv - 1) / 3))] || [])) : null;
  const after = () => { if (m.event) startEvent(m.lv); };
  if (!busyAI && line) setTimeout(() => localLines([{ mood: "부끄", text: line }], after), 900); else if (m.event) pendingEvent = m.lv;
});
let pendingEvent = 0;
const PLACES = ["교단 정원", "엘리아스 광장", "밤하늘 언덕", "교단 식당", "도서관", "축제 거리", "바닷가", "별빛 옥상"];
function startEvent(level) {
  if (busyAI) { pendingEvent = level; return; }
  eventMode = { lv: level, lines: [] }; document.body.classList.add("event");
  setBg(rand(BG_LIST), true);
  userSay(`(시스템: 호감도가 Lv.${level}이 되었다. 특별 이벤트 장면이다. 교주와 단둘이 「${rand(PLACES)}」에서 보내는 짧은 에피소드를 5~7줄로 연기해. 비서 일 얘기는 하지 말고, ${me().name}다운 고민·추억·속마음을 조금 보여 줘. 레벨이 높을수록 더 다정하게. 마지막 줄에 [선택: …] 으로 교주의 대답 2~3개.)`, { hidden: true });
}
function finishEvent() {
  const ev = eventMode; eventMode = null;
  if (ev) { const all = lines.map((l) => l.text).filter(Boolean); if (all.length > ev.lines.length) ev.lines = all; } // 아직 안 넘긴 페이지까지
  if (ev && ev.lines.length) { const mm = { title: `💗 Lv.${ev.lv} 이벤트`, lines: ev.lines }; api.memory(mm); (cfg.memories = cfg.memories || []).unshift({ t: Date.now(), sado: cfg.sado, ...mm }); }
  setTimeout(() => { document.body.classList.remove("event"); setBg(null); }, 4000);
}

/* ───────── 배경 · 음악 ───────── */
const BG_LIST = typeof SS_BG !== "undefined" ? SS_BG : [];
function setBg(file, force) {
  const h = new Date().getHours();
  document.body.classList.toggle("night", h >= 21 || h < 5); document.body.classList.toggle("dusk", h >= 17 && h < 21);
  let f = file;
  if (!f) {
    if (cfg.bg && cfg.bg !== "auto") f = cfg.bg;
    else { const d = new Date(), U = window.unlockedBgs ? unlockedBgs() : BG_LIST; f = U[(d.getDate() * 7 + d.getMonth() * 13 + cfg.sado.length) % Math.max(1, U.length)]; }
  }
  if (f) $("bg").style.backgroundImage = `url("data/bg/${f}")`;
  void force;
}
let bgm = null;
function setBgm() {
  if (!cfg.bgm) { if (bgm) bgm.pause(); return; }
  if (!bgm) { bgm = new Audio(rand(BGM)); bgm.loop = true; }
  bgm.volume = (cfg.bgmVol || 35) / 100 * 0.6; bgm.play().catch(() => {});
}

/* ───────── 패널 ───────── */
const panel = $("panel");
function openPanel(kind) {
  const P = PANELS[kind]; if (!P) return;
  panel.hidden = false; panel.className = P.wide ? "wide" : ""; panel.dataset.kind = kind;
  panel.querySelector("h2").textContent = P.title; panel.querySelector(".pb").innerHTML = P.html(); if (P.bind) P.bind(panel.querySelector(".pb"));
}
const closePanel = () => { panel.hidden = true; };
panel.querySelector(".x").onclick = closePanel;
document.querySelectorAll("#menu [data-p]").forEach((b) => (b.onclick = () => (panel.dataset.kind === b.dataset.p && !panel.hidden ? closePanel() : openPanel(b.dataset.p))));
const when = (t) => new Date(t).toLocaleString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
const PANELS = {
  todo: {
    title: "📝 할 일 · ⏰ 알림",
    html: () => {
      const open = data.todos.filter((t) => !t.done), done = data.todos.filter((t) => t.done);
      return `<form id="tdAdd" style="display:flex;gap:6px"><input type="text" id="tdText" placeholder="할 일 직접 추가" style="flex:1"><button class="btn pink">추가</button></form>
      <div class="sec">할 일 ${open.length}</div>${open.map((t) => `<div class="row"><span>☐ ${esc(t.text)}${t.due ? ` <small>· ${esc(t.due)}</small>` : ""}</span><button class="mini" data-tg="${t.id}">완료</button><button class="mini" data-rm="${t.id}">✕</button></div>`).join("") || `<p class="hint">없어요. 사도에게 "오늘 할 일 정리해 줘" 라고 말해 봐요.</p>`}
      ${done.length ? `<div class="sec">끝낸 일 ${done.length} <button class="mini" id="clr">비우기</button></div>` + done.map((t) => `<div class="row done"><span>☑ ${esc(t.text)}</span><button class="mini" data-tg="${t.id}">되살리기</button></div>`).join("") : ""}
      <div class="sec">알림 ${data.reminders.length}</div>${data.reminders.slice().sort((a, b) => a.at - b.at).map((r) => `<div class="row"><span>⏰ ${when(r.at)} · ${esc(r.text)}${r.repeat ? ` <small>(${({ daily: "매일", weekdays: "평일", weekly: "매주" })[r.repeat]})</small>` : ""}</span><button class="mini" data-rr="${r.id}">✕</button></div>`).join("") || `<p class="hint">"내일 9시에 과제 제출 알려 줘" 처럼 말하면 맞춰 줘요.</p>`}`;
    },
    bind: (el) => {
      el.querySelector("#tdAdd").onsubmit = async (e) => { e.preventDefault(); const t = el.querySelector("#tdText").value.trim(); if (!t) return; data = await api.dataOp({ op: "todoAdd", text: t }); openPanel("todo"); };
      el.onclick = async (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.tg) { data = await api.dataOp({ op: "todoToggle", id: b.dataset.tg }); const t = data.todos.find((x) => x.id === b.dataset.tg); if (t && t.done) { fx("⭐", 3); if (!busyAI) localLines([{ mood: "기쁨", text: rand(V(cfg.sado).done || ["잘했어요!"]) }]); } }
        else if (b.dataset.rm) data = await api.dataOp({ op: "todoRemove", id: b.dataset.rm });
        else if (b.dataset.rr) data = await api.dataOp({ op: "remindRemove", id: b.dataset.rr });
        else if (b.id === "clr") data = await api.dataOp({ op: "clearDone" });
        else return;
        openPanel("todo");
      };
    },
  },
  log: { title: "📜 대화 기록", html: () => `<div class="log">${log.slice(-200).map((l) => `<p><b class="${l.me ? "me" : ""}">${esc(l.who)}</b> ${esc(l.text)}</p>`).join("") || `<p class="hint">아직 대화가 없어요.</p>`}</div>`, bind: (el) => (el.scrollTop = 1e9) },
  work: {
    title: "🗂️ 비서가 한 일",
    html: () => `${data.undo.length ? `<div class="sec">되돌릴 수 있는 정리</div>` + data.undo.slice(0, 8).map((u, i) => `<div class="row"><span>${esc(u.label)} · ${u.n}개 <small>${when(u.t)}</small></span>${i === 0 ? `<button class="mini" id="undo">되돌리기</button>` : ""}</div>`).join("") : ""}
      <div class="sec">기록</div>${data.history.map((h) => `<div class="row"><span>${esc(h.text)} <small>${when(h.t)}</small></span></div>`).join("") || `<p class="hint">아직 한 일이 없어요.</p>`}
      <p class="hint">파일을 옮기거나 이름을 바꾸기 전에는 꼭 허락을 받아요. 휴지통으로 보낸 건 윈도우 휴지통에서 복원할 수 있어요.</p>`,
    bind: (el) => { const u = el.querySelector("#undo"); if (u) u.onclick = () => { closePanel(); userSay("방금 한 정리 되돌려 줘 (undo_last)"); }; },
  },
  mem: {
    title: "💌 추억", wide: false,
    html: () => { const m = (cfg.memories || []); return m.length ? m.map((x) => `<div class="mem"><h4>${esc((PET_DATA[x.sado] || {}).n || x.sado)} · ${esc(x.title)} <small>${when(x.t)}</small></h4>${esc((x.lines || []).join("\n"))}</div>`).join("") : `<p class="hint">호감도 Lv.${EVENT_LV.join(" · ")} 이 되면 특별한 이벤트가 열리고 여기에 남아요.</p>`; },
  },
  pick: {
    title: "👥 사도 고르기", wide: true,
    html: () => {
      const d = PET_DATA[cfg.sado], T = typeof SADO_TOUCH !== "undefined" && SADO_TOUCH[cfg.sado];
      const skins = d ? d.skins.map((s, i) => (T && T.skins && T.skins.length === d.skins.length ? T.skins[i] : i ? s[1] : "기본")) : [];
      const ids = Object.keys(PET_DATA).sort((a, b) => PET_DATA[a].n.localeCompare(PET_DATA[b].n, "ko"));
      return `<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><input type="text" id="pq" placeholder="이름 찾기" style="flex:1">
        ${skins.length > 1 ? `스킨 <select id="skinSel">${skins.map((n, i) => { const need = window.skinNeedLv ? skinNeedLv(i) : 1, lock = need > affLv(cfg.aff[cfg.sado] || 0); return `<option value="${i}" ${i === (cfg.skin || 0) ? "selected" : ""} ${lock ? "disabled" : ""}>${lock ? `🔒 Lv.${need} · ` : ""}${esc(n)}</option>`; }).join("")}</select>` : ""}</div>
        <div class="grid" id="pgrid">${ids.map((id) => `<button data-id="${id}" class="${id === cfg.sado ? "on" : ""}"><img src="data/chibi/${id}.webp" loading="lazy" alt="">${esc(PET_DATA[id].n)}${cfg.aff[id] ? `<small>💗${affLv(cfg.aff[id])}</small>` : ""}</button>`).join("")}</div>
        <p class="hint">사도마다 대화와 호감도가 따로 이어져요. 할 일·알림·작업 기록은 같이 써요.</p>`;
    },
    bind: (el) => {
      el.querySelector("#pq").oninput = (e) => { const q = e.target.value.trim(); el.querySelectorAll("#pgrid button").forEach((b) => (b.hidden = q && !PET_DATA[b.dataset.id].n.includes(q))); };
      const ss = el.querySelector("#skinSel"); if (ss) ss.onchange = async () => { cfg = await api.setCfg({ skin: +ss.value }); loadSado(); };
      el.querySelector("#pgrid").onclick = async (e) => {
        const b = e.target.closest("[data-id]"); if (!b || busyAI) return;
        cfg = await api.setCfg({ sado: b.dataset.id, skin: 0 }); closePanel(); await enterMain(true);
      };
    },
  },
  opts: {
    title: "⚙️ 설정", wide: true,
    html: () => `
      <div class="sec">🤖 AI 연결</div>
      <div class="row"><span>${S.installed ? `Claude Code ${esc(S.version || "")} · ${S.loggedIn ? "✅ 로그인됨" : "❌ 로그인 안 됨"}` : "❌ Claude Code 가 설치되지 않았어요"}</span><button class="btn" id="oCheck">다시 확인</button><button class="btn" id="oSetup">연결 도우미</button></div>
      <div class="row"><span>AI 모델</span><select data-k="model"><option value="">기본 (구독 기본값)</option><option value="sonnet">Sonnet (빠름·절약)</option><option value="opus">Opus (가장 똑똑함)</option><option value="haiku">Haiku (가장 빠름)</option></select></div>
      <div class="row"><span>허락 받기</span><select data-k="askLevel"><option value="few">위험한 것만 (영구 삭제·디스크·메일 보내기)</option><option value="all">바꾸는 건 다 물어보기</option><option value="none">안 물어보기 (전부 알아서)</option></select></div>
      <div class="row"><span>비서가 고친 앱 되돌리기</span><button class="btn" id="oUndoSelf">마지막으로 고치기 전으로</button><button class="btn" id="oOrigSelf">처음 설치 상태로</button></div>
      <div class="row"><span>구독 사용량 보기</span><button class="btn" data-open="usage">claude.ai 에서 보기</button></div>
      <div class="sec">🔗 구글 연결 (Gmail · 캘린더)</div>
      <div class="row"><span>${(cfg.connectors || []).filter((c) => c.ok).length ? cfg.connectors.filter((c) => c.ok).map((c) => `✅ ${esc(c.name.replace(/^plugin:[^:]+:/, ""))}`).join(" · ") : "아직 연결된 게 없어요 (대화를 한 번 해야 확인돼요)"}</span><button class="btn" data-open="connectors">claude.ai 에서 연결하기</button></div>
      <div class="row small"><span>claude.ai → 설정 → 커넥터 에서 Gmail · Google Calendar 를 「연결」 한 뒤, 여기서 「다시 확인」 을 누르면 켜져요.</span></div>
      <div class="sec">💬 대화</div>
      <div class="row"><span>나를 부르는 말 (비우면 사도 기본값: ${esc(V(cfg.sado).c || "교주님")})</span><input type="text" data-k="nick" value="${esc(cfg.nick || "")}" placeholder="교주님"></div>
      <div class="row"><span>사도 크기</span><input type="range" min="0.8" max="1.6" step="0.05" data-k="sadoSize" data-num="1"></div>
      <div class="row"><span>글자 속도</span><select data-k="textSpeed" data-num="1"><option value="1">느리게</option><option value="2">보통</option><option value="3">빠르게</option><option value="4">아주 빠르게</option></select></div>
      <div class="row"><span>자동으로 넘기기</span><input type="checkbox" data-k="autoNext"></div>
      <div class="sec">🎵 소리</div>
      <div class="row"><span>배경 음악</span><input type="checkbox" data-k="bgm"><input type="range" min="0" max="100" data-k="bgmVol" data-num="1"></div>
      <div class="row"><span>사도 목소리 (만질 때)</span><input type="checkbox" data-k="voice"><input type="range" min="0" max="100" data-k="voiceVol" data-num="1"></div>
      <div class="sec">🖼️ 배경 <button class="mini" data-bg="auto">날마다 바뀜</button></div>
      <div class="bgs">${BG_LIST.map((f, i) => { const need = window.bgNeedLv ? bgNeedLv(i) : 1, lock = need > topLv(); return `<button data-bg="${f}" ${lock ? `data-lock="${need}"` : ""} class="${cfg.bg === f ? "on" : ""}${lock ? " lock" : ""}" style="background-image:url('data/bg/${f}')">${lock ? `<span>🔒Lv.${need}</span>` : ""}</button>`; }).join("")}</div>
      <p class="hint">🔒 배경은 사도 호감도(가장 높은 사도 기준)가 오르면 열려요.</p>
      <div class="sec">💻 노트북</div>
      <div class="row"><span>컴퓨터 켤 때 같이 켜기 (트레이에 숨어서)</span><input type="checkbox" data-k="autostart"></div>
      <div class="row"><span>Ctrl+Alt+Space 로 부르기/숨기기</span><input type="checkbox" data-k="hotkey"></div>
      <div class="row"><span>설정·기록 폴더</span><button class="btn" data-open="folder">열기</button></div>
      <p class="hint">버전 ${esc(S.appVersion || "")} · 팬 제작 · 원저작권 에피드게임즈 · AI 는 Anthropic Claude (Claude Code)</p>`,
    bind: (el) => {
      el.querySelectorAll("[data-k]").forEach((i) => { const v = cfg[i.dataset.k]; if (i.type === "checkbox") i.checked = !!v; else i.value = v == null ? "" : String(v); });
      el.addEventListener("change", async (e) => {
        const i = e.target.closest("[data-k]"); if (!i) return;
        const v = i.type === "checkbox" ? i.checked : i.dataset.num ? +i.value : i.value;
        cfg = await api.setCfg({ [i.dataset.k]: v });
        if (["bgm", "bgmVol"].includes(i.dataset.k)) setBgm();
      });
      el.addEventListener("input", (e) => { const i = e.target.closest("[data-k=sadoSize]"); if (i) applySize(+i.value); });
      el.addEventListener("click", async (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.lock) { toast(`호감도 Lv.${b.dataset.lock} 이 되면 열려요!`); return; }
        if (b.dataset.bg) { cfg = await api.setCfg({ bg: b.dataset.bg }); setBg(null); el.querySelectorAll("[data-bg]").forEach((x) => x.classList.toggle("on", x === b)); }
        if (b.dataset.open) api.open(b.dataset.open);
        if (b.id === "oCheck") { S = { ...S, ...(await api.status()) }; openPanel("opts"); toast(S.loggedIn ? "연결 OK!" : "아직 준비가 안 됐어요"); }
        if (b.id === "oSetup") openSetup();
        if (b.id === "oUndoSelf" || b.id === "oOrigSelf") {
          if (!confirmBox(b.id === "oOrigSelf" ? "비서가 고친 걸 전부 지우고 처음 설치 상태로 돌아갈까요? (앱이 다시 켜져요)" : "비서가 마지막으로 고치기 전 상태로 돌아갈까요? (앱이 다시 켜져요)")) return;
          try { sessionStorage.setItem("resume", "1"); } catch (e) { /* 무시 */ }
          if (!(await api.selfmod(b.id === "oOrigSelf" ? "original" : "undo"))) toast("되돌릴 백업이 없어요 (아직 고친 적이 없어요)");
        }
      });
    },
  },
};
const affLv = (p) => { let l = 1; for (let i = 0; i < LV.length; i++) if (p >= LV[i]) l = i + 1; return l; };

/* ───────── 타이틀 · 준비 · 시작 ───────── */
let inMain = false;
function showTitle() {
  inMain = false; closePanel(); $("title").classList.remove("out");
  const t = $("title"); t.querySelector(".tsado img").src = `data/chibi/${cfg.sado}.webp`; t.querySelector(".tsado span").textContent = `${me().name} · 💗Lv.${affLv(cfg.aff[cfg.sado] || 0)}`;

}
function openSetup() {
  $("setup").hidden = false;
  const s1 = $("s1"), s2 = $("s2");
  s1.classList.toggle("ok", !!S.installed); s1.querySelector(".st").textContent = S.installed ? `✅ ${S.version || "설치됨"}` : "❌";
  s2.classList.toggle("ok", !!S.loggedIn); s2.querySelector(".st").textContent = S.loggedIn ? "✅ 로그인됨" : S.installed ? "❌" : "";
  s2.querySelector("button").disabled = !S.installed;
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b && b.closest("#setup")) api.open(b.dataset.open); });
$("recheck").onclick = async () => { $("recheck").textContent = "확인 중…"; S = { ...S, ...(await api.status()) }; $("recheck").textContent = "🔄 다시 확인"; openSetup(); if (S.loggedIn) { $("setup").hidden = true; toast("연결 완료! 이제 대화할 수 있어요"); if (!inMain) enterMain(); } };
$("skipSetup").onclick = () => { $("setup").hidden = true; if (!inMain) enterMain(); };
$("tStart").onclick = () => { if (!S.loggedIn) openSetup(); else enterMain(); };
$("tPick").onclick = () => { $("title").classList.add("out"); inMain = true; openPanel("pick"); loadSado(); setBg(null); };
$("tMem").onclick = () => { $("title").classList.add("out"); inMain = true; openPanel("mem"); loadSado(); setBg(null); };
$("tOpts").onclick = () => { $("title").classList.add("out"); inMain = true; openPanel("opts"); loadSado(); setBg(null); };
$("tQuit").onclick = () => api.win("quit");
$("toTitle").onclick = () => { if (!busyAI) showTitle(); };
document.querySelectorAll("#bar [data-win]").forEach((b) => (b.onclick = () => api.win(b.dataset.win)));

async function enterMain(switched) {
  $("title").classList.add("out"); inMain = true; closePanel();
  loadSado(); setBg(null); setBgm();
  const a = cfg.aff[cfg.sado] || 0, l = affLv(a); showAff(a, l, LV[l - 1] || 0, LV[l] || null);
  setName(me().name); textEl.textContent = "";
  $("barInfo").textContent = `· ${me().name}`;
  if (!S.loggedIn) { localLines([{ mood: "당황", text: `${callName()}! 아직 AI 연결이 안 돼서 말을 잘 못 해요… 설정 → 연결 도우미를 봐 주세요!` }]); return; }
  if (cfg.seen && window.lifeEnter) { await lifeEnter(switched); return; } // 인사·기념일·일기·기분 (life.js)
  await api.greetCheck();
  if (!cfg.seen) { cfg = await api.setCfg({ seen: true }); userSay(`(시스템: ${callName()}와 처음 만나는 장면. 오늘부터 이 노트북의 비서가 된 걸 캐릭터답게 기뻐하며 자기소개하고, 할 수 있는 일(파일 정리·찾기, 문서 요약, 할 일·알림, PC 잡일)을 3~4줄로 소개해. 마지막 줄 [선택: 다운로드 폴더 정리해 줘 | 오늘 할 일 정리하자 | 그냥 얘기하자])`, { hidden: true }); return; }
  if (first || switched) {
    const todo = data.todos.filter((t) => !t.done).map((t) => t.text).slice(0, 5), soon = data.reminders.filter((r) => r.at - Date.now() < 864e5).map((r) => `${when(r.at)} ${r.text}`).slice(0, 4);
    userSay(`(시스템: ${switched ? "교주가 방금 너를 비서로 불렀다. 반갑게 짧게 인사해." : "교주가 오늘 처음 비서 화면을 열었다. 지금 시간에 맞게 인사해."} 남은 할 일: ${todo.join(", ") || "없음"} / 24시간 안 알림: ${soon.join(", ") || "없음"}. 있으면 한 줄로 챙겨 주고, 전체 2~3줄.)`, { hidden: true });
    return;
  }
  const v = V(cfg.sado); localLines([{ mood: "기쁨", text: rand([...(v.idle || []), ...(v.partner || [])].filter(Boolean)) || `${callName()}, 다시 오셨네요!` }]);
}
api.onData((d) => { data = d; if (!panel.hidden && ["todo", "work"].includes(panel.dataset.kind)) openPanel(panel.dataset.kind); });
api.onRemind((r) => {
  fx("⏰", 2, 50, 20);
  if (inMain && !busyAI) localLines([{ mood: "놀람", text: `${callName()}! 알림이에요 — ${r.text}` }]);
  else toast(`⏰ ${r.text}`);
});
let toastT = 0;
function toast(t) { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove("on"), 3500); }
window.addEventListener("resize", () => { if (player) fit(player); });

api.init().then((info) => {
  setTimeout(() => applySize(), 0);
  S = { ...info.status, appVersion: info.version }; cfg = info.cfg; data = info.data; LV = info.LV; MAX_LV = info.MAX_LV; EVENT_LV = info.EVENT_LV;
  document.querySelector("#title .ver").textContent = `v${info.version} · 팬 제작 · 원저작권 에피드게임즈`;
  let resume = info.resumed; try { if (sessionStorage.getItem("resume")) { resume = true; sessionStorage.removeItem("resume"); } } catch (e) { /* 무시 */ }
  if (resume && S.loggedIn) { setBg(null); enterMain(false).then(() => toast("🔧 고친 게 적용됐어요!")); }
  else { showTitle(); setBg(null); }
  if (info.recovered) setTimeout(() => toast("⚠️ 비서가 고친 앱이 제대로 안 켜져서, 마지막으로 잘 되던 상태로 되돌렸어요"), 1500);
  if (!S.loggedIn) setTimeout(openSetup, 600);
  setInterval(() => { if (pendingEvent && !busyAI && inMain) { const l = pendingEvent; pendingEvent = 0; startEvent(l); } }, 3000);
  setInterval(() => setBg(null), 10 * 60e3); // 시간대(저녁·밤) 색 바꾸기
});
void MAX_LV;
