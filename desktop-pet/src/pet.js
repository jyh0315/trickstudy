/* 트릭스터디 펫 — 사도 창 하나 (그림 · 입력 · 반응 · 대사)
   위치는 메인 프로세스가 옮기고, 여기서는 "잡았다/놓았다/바쁘다" 같은 신호만 보냄 */
"use strict";
const api = window.petAPI;
const $ = (id) => document.getElementById(id);
const stage = $("stage"), fb = $("fallback"), bubble = $("bubble"), badge = $("badge"), tag = $("tag");
const HOSTS = [
  (d, f) => "https://jyh0315.github.io/trickstudy-assets/l2d/" + d.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "") + "/" + f,
  (d, f) => "https://lootandwaifus.com/l2d/trickcal/" + encodeURIComponent(d) + "/" + encodeURIComponent(f),
];
const IS_MAC = /Mac/.test(navigator.platform);
let me = null, player = null, anims = [], idles = [], dir = 1, sleeping = false, ready = false, useFallback = false;
let cfg = { sound: true, volume: 40, talk: "normal", battery: true }, aff = 0, lv = 1;
const rand = (a) => a[Math.floor(Math.random() * a.length)];
const L = (kind, vars) => lineFor(me.id, kind, vars);
const busy = (ms) => api.send({ busy: ms });

// 이음새 선 방지: 텍스처 알파를 미리 곱해서 올림 (사이트와 같은 방식)
(function patchPMA() {
  const T = window.spine && spine.GLTexture;
  if (!T || T.__pma) return;
  T.__pma = true; T.DISABLE_UNPACK_PREMULTIPLIED_ALPHA_WEBGL = false;
  const up = T.prototype.update;
  T.prototype.update = function (mip) {
    const gl = this.context.gl;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    try { up.call(this, mip); } finally { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
  };
})();

/* ───── 말풍선 · 효과 ───── */
let sayT = 0, sayUntil = 0;
function say(t, ms, cls) {
  if (!t) return;
  ms = ms || Math.min(6000, 1800 + t.length * 90);
  bubble.className = cls || ""; bubble.textContent = t;
  requestAnimationFrame(() => bubble.classList.add("on"));
  sayUntil = Date.now() + ms;
  clearTimeout(sayT); sayT = setTimeout(() => bubble.classList.remove("on"), ms);
}
const talking = () => Date.now() < sayUntil;
function fx(ch, n = 1) {
  for (let k = 0; k < n; k++) setTimeout(() => {
    const e = document.createElement("div"); e.className = "fx"; e.textContent = ch;
    e.style.left = (38 + Math.random() * 24) + "%"; e.style.top = (26 + Math.random() * 10) + "%"; e.style.setProperty("--dx", (Math.random() * 30 - 15) + "px");
    document.body.appendChild(e); setTimeout(() => e.remove(), 1700);
  }, k * 180);
}
let zzT = 0;
function zz(on) {
  clearInterval(zzT); document.querySelectorAll(".zz").forEach((e) => e.remove());
  if (!on) return;
  const one = () => { const e = document.createElement("div"); e.className = "zz"; e.textContent = rand(["z", "Z", "z"]); e.style.left = (dir > 0 ? 56 : 34) + "%"; e.style.top = "30%"; document.body.appendChild(e); setTimeout(() => e.remove(), 2600); };
  one(); zzT = setInterval(one, 1300);
}
function updTag() { tag.textContent = `${me.name} 💗Lv.${lv}`; }

/* ───── 사도 불러오기 ───── */
function showFallback() {
  useFallback = true;
  fb.src = `data/chibi/${me.id}.webp`;
  fb.onerror = () => { fb.src = "icons/icon.png"; };
  fb.style.display = "block"; setDir(dir);
  onReady();
}
function load() {
  const d = PET_DATA[me.id] || PET_DATA.erpin;
  const file = (d.skins[Math.min(me.skin || 0, d.skins.length - 1)] || d.skins[0])[0];
  const bases = HOSTS.map((h) => h(d.dir, file));
  let hi = 0;
  const tryHost = () => {
    if (hi >= bases.length) return showFallback();
    const base = bases[hi];
    stage.innerHTML = "";
    const host = document.createElement("div");
    stage.appendChild(host);
    let done = false;
    const giveUp = setTimeout(() => { if (done) return; done = true; try { player.dispose(); } catch (e) { /* 무시 */ } hi++; tryHost(); }, 20000);
    player = new spine.SpinePlayer(host, {
      skelUrl: base + ".skel.asset", atlasUrl: base + ".atlas.asset",
      showControls: false, showLoading: false, alpha: true, backgroundColor: "#00000000", premultipliedAlpha: true, preserveDrawingBuffer: true,
      viewport: { padLeft: 0, padRight: 0, padTop: 0, padBottom: 0, transitionTime: 0 },
      success: (p) => {
        if (done) return; done = true; clearTimeout(giveUp);
        const data = p.skeleton.data;
        anims = data.animations.map((a) => a.name);
        idles = anims.filter((n) => /^Idle_/.test(n));
        const sk = data.skins.find((x) => x.name === "Normal") || data.skins.find((x) => x.name !== "default");
        if (sk) { p.skeleton.setSkin(sk); p.skeleton.setSlotsToSetupPose(); }
        p.animationState.data.defaultMix = 0.2;
        p.animationState.setAnimation(0, idles[0] || anims[0], true);
        p.animationState.apply(p.skeleton); p.skeleton.updateWorldTransform();
        // 발(0)부터 머리 위까지, 모든 사도 비슷한 크기로 · 위쪽은 말풍선 자리
        const off = new spine.Vector2(), size = new spine.Vector2();
        p.skeleton.getBounds(off, size);
        const ok = Number.isFinite(off.y) && size.y > 0 && size.y < 5000;
        const top = ok ? Math.min(Math.max(off.y + size.y + 20, 650), 1000) : 820;
        const H = top + 230, W = H * (innerWidth / Math.max(1, innerHeight));
        Object.assign(p.config.viewport, { x: -W / 2, y: -14, width: W, height: H });
        p.setViewport(p.animationState.getCurrent(0).animation.name);
        p.skeleton.scaleX = -dir; // 사도 그림은 원래 왼쪽을 봄
        setupLook(p);
        if (p.paused) p.play();
        onReady();
      },
      error: () => { if (done) return; done = true; clearTimeout(giveUp); try { player.dispose(); } catch (e) { /* 무시 */ } hi++; tryHost(); },
    });
  };
  tryHost();
}
function onReady() {
  if (ready) return;
  ready = true; api.send({ ready: true });
  if (me.firstRun) {
    setTimeout(() => { say(`💡 오른쪽 클릭 = 메뉴 · 끌어서 던지기 · 꾹 누르기 = 쓰다듬기 · 휠 = 간지럼 · ${IS_MAC ? "⌘⌥P" : "Ctrl+Alt+P"} = 숨기기`, 11000, "tip"); api.send({ seenTip: true }); }, 1200);
    setTimeout(() => { say(L("welcome")); react("happy"); }, 13000);
  } else setTimeout(() => { const t = timeKind(); say(t && Math.random() < 0.6 ? L(t) : L("welcome")); react(t === "lunch" ? "eat" : "happy"); }, 1500 + me.i * 1700);
  if (me.lead) watchBattery();
}

/* ───── 표정 · 동작 ───── */
const pick = (re) => anims.filter((n) => re.test(n));
const MOOD = {
  happy: /^(Happy|Smile|Laugh|Dance|Proud|Pride)_/, shy: /^(Shy|Happy)_/, angry: /^(Angry|Mad|Sulky)_/, sulky: /^(Sulky|Angry|Sad)_/,
  sad: /^(Sad|Sorry|Tear)_/, dizzy: /^(Dizzy|Panic|Surprise|Sweat)_/, surprise: /^(Surprise|Panic)_/, sleep: /^(Sleep|Tired|Close)_/,
  eat: /^(Eat|Smell)_/, dance: /^(Dance|Happy)_/, think: /^(Thinking|Think|Serious|Idle)_/, laugh: /^(Laugh|Happy|Smile)_/, proud: /^(Proud|Pride|Taunt|Happy)_/,
  talk: /^(Smile|Happy|Idle|Thinking)_/,
};
function react(kind, hold) {
  if (useFallback) { fb.animate([{ transform: `translateX(-50%) scaleX(${-dir}) translateY(0)` }, { transform: `translateX(-50%) scaleX(${-dir}) translateY(-10px)` }, { transform: `translateX(-50%) scaleX(${-dir}) translateY(0)` }], { duration: 400 }); return; }
  if (!player || !anims.length) return;
  const st = player.animationState;
  let seq = [];
  if (kind === "touch" && anims.includes("Touch_Idle") && anims.includes("Touch_End")) seq = ["Touch_Idle", "Touch_End"];
  else if (kind === "pat" && anims.some((n) => /^Pat_/.test(n))) seq = pick(/^Pat_Idle/).slice(0, 1).concat(anims.includes("Pat_End") ? ["Pat_End"] : []);
  else if (kind === "tickle" && anims.some((n) => /^Tickle_/.test(n))) { const ti = pick(/^Tickle_Idle/); seq = (ti.length ? [rand(ti)] : []).concat(anims.includes("Tickle_End") ? ["Tickle_End"] : []); }
  if (!seq.length) {
    const h = pick(MOOD[kind] || MOOD.happy);
    if (h.length) seq = [rand(h)];
    else { const f = pick(MOOD.happy); if (f.length) seq = [rand(f)]; }
  }
  if (!seq.length) return;
  const loop = kind === "sleep" || hold;
  st.setAnimation(0, seq[0], loop && seq.length === 1);
  seq.slice(1).forEach((n) => st.addAnimation(0, n, false, 0));
  if (!(loop && seq.length === 1)) st.addAnimation(0, rand(idles.length ? idles : [anims[0]]), true, 0);
  const dur = seq.reduce((a, n) => a + (player.skeleton.data.findAnimation(n) || { duration: 1 }).duration, 0);
  if (!loop) busy(Math.min(5000, dur * 1000 + 300));
}
function backToIdle() { if (player && anims.length) player.animationState.setAnimation(0, rand(idles.length ? idles : [anims[0]]), true); }
function setDir(d) {
  dir = d;
  if (player && player.skeleton) player.skeleton.scaleX = -d;
  if (useFallback) fb.style.transform = `translateX(-50%) scaleX(${-d})`;
}
/* 마우스 바라보기: 머리 뼈 각도를 살짝 더함 */
let lookT = 0, lookA = 0;
function setupLook(p) {
  const sk = p.skeleton;
  const head = ["Head", "S1_Head", "S2_Head", "S3_Head", "Head_Root", "S1_Head_Root", "S3_Head_Root"].map((n) => sk.findBone(n)).find(Boolean);
  if (!head) return;
  const uw = sk.updateWorldTransform.bind(sk);
  sk.updateWorldTransform = (...a) => {
    lookA += (lookT - lookA) * 0.12;
    if (Math.abs(lookA) < 0.05) return uw(...a);
    head.rotation += lookA;
    try { return uw(...a); } finally { head.rotation -= lookA; }
  };
}
function setLook(v) {
  if (!v || sleeping) { lookT = 0; return; }
  const up = Math.atan2(-v.dy, Math.max(60, Math.abs(v.dx))) * 180 / Math.PI;
  lookT = Math.max(-14, Math.min(16, up * 0.35));
}

/* ───── 대사 (사도 실제 대사 + 말투별 상황 대사) ───── */
const timeKind = () => { const h = new Date().getHours(); return h < 5 ? "late" : h < 10 ? "morning" : h >= 11 && h < 14 ? "lunch" : h >= 17 && h < 20 ? "evening" : h >= 23 ? "late" : h >= 21 ? "night" : null; };
// 볼 당기기 · 꿀밤 · 쓰다듬기: 지금 스킨 + 호감도에 맞는 실제 대사 (음성 파일이 있으면 같이)
function touchLine(kind) {
  const T = typeof SADO_TOUCH !== "undefined" && SADO_TOUCH[me.id]; if (!T || !T[kind]) return null;
  const bands = lv >= 20 ? ["20", "10", "0"] : lv >= 10 ? ["10", "0"] : ["0"];
  const opts = [];
  for (const b of bands) { const row = T[kind][b]; if (!row) continue; const lines = row[me.skin] || row[0]; if (lines) opts.push(...lines); }
  return opts.length ? rand(opts) : null;
}
let voiceEl = null;
function voiceFile(kind) {
  if (!cfg.sound || typeof VOICES === "undefined" || !VOICES.includes(me.id) || kind === "knock") return null;
  return (me.skin && (VOICE_SKINS[me.id] || []).includes(me.skin) ? `${me.id}_s${me.skin}` : me.id) + "-" + kind;
}
function playVoice(file) {
  try { if (voiceEl) voiceEl.pause(); voiceEl = new Audio(`data/voice/${file}.mp3`); voiceEl.volume = (cfg.volume || 40) / 100; voiceEl.play().catch(() => {}); } catch (e) { /* 무시 */ }
}
function touchSay(kind) { // kind: pull · knock · pat
  const gen = { pull: "poke", knock: "head", pat: "pat" }[kind];
  const vf = voiceFile(kind), vt = vf && typeof VOICE_TEXT !== "undefined" && VOICE_TEXT[vf];
  if (vf && vt && Math.random() < 0.45) { playVoice(vf); say(vt); return; }
  const t = Math.random() < 0.7 ? touchLine(kind) : null;
  const n = (s) => String(s || "").replace(/[^가-힣a-zA-Z0-9]/g, "");
  if (t && vf && vt && n(vt) === n(t)) playVoice(vf);
  say(t || L(gen));
}

/* ───── 호감도 ───── */
function setAff(p, quiet) {
  const old = lv; aff = p; lv = affLevelOf(p); updTag();
  if (!quiet && lv > old) {
    const v = typeof SADO_VOICE !== "undefined" && SADO_VOICE[me.id];
    const al = v && Array.isArray(v.aff) && v.aff.length ? v.aff[Math.min(v.aff.length - 1, Math.floor((lv - 2) / 4))] : null;
    setTimeout(() => { say(`💗 호감도 Lv.${lv}! ` + (al && al.length ? rand(al) : L("lvup")), 5000); react("shy"); fx("💗", 4); }, 1800);
  }
}
let affToday = { d: "", n: 0 };
function gain(n) { // 찌르기 같은 건 하루에 너무 많이 오르지 않게
  const d = new Date().toDateString(); if (affToday.d !== d) affToday = { d, n: 0 };
  if (n <= 1 && affToday.n > 60) return;
  affToday.n += n; api.send({ aff: n });
}

/* ───── 메인에서 오는 일들 ───── */
const EVENTS = {
  chat: () => {
    if (talking()) return;
    const t = Math.random() < 0.35 && timeKind();
    if (!t && Math.random() < 0.3) { react(rand(["proud", "happy", "think", "dance", "eat"])); return; } // 말 없이 포즈만
    const k = t || "chat"; say(L(k));
    if (k === "late" || k === "night") { react("sleep"); setTimeout(() => !sleeping && backToIdle(), 3500); busy(3500); }
    else react(k === "lunch" ? "eat" : rand(["happy", "think", "talk", "happy"]));
  },
  sleep: (m) => { if (sleeping) return; sleeping = true; lookT = 0; if (!m.quiet || Math.random() < 0.5) say(L("sleep"), 3500); react("sleep"); zz(true); },
  wake: (m) => wakeUp(m.talk),
  back: () => { wakeUp(); say(L("back")); react("happy"); fx("❗"); },
  resume: () => { wakeUp(); say(L("resume")); react("happy"); },
  land: (m) => { if (m.h > 170) { say(L("dropHi")); react("dizzy"); fx("💫"); } else if (m.h > 40) { say(L("dropLo")); react("happy"); } },
  bonk: () => { say(L("bonk"), 1600); react("surprise"); fx("💥"); },
  throw: () => { say(L("throw"), 1800); react("surprise"); },
  chime: (m) => { const h = m.h, t = h < 5 || h >= 23 ? "late" : null; say(t ? L(t) : L("chime", { h: h % 12 || 12 })); react(t ? "sleep" : "happy"); if (t) setTimeout(() => !sleeping && backToIdle(), 3000); fx("🔔"); },
  batteryLow: (m) => { say(L("batteryLow", { b: m.b }), 5000); react("surprise"); fx("🔋"); },
  batteryCrit: (m) => { say(L("batteryCrit", { b: m.b }), 6000); react("dizzy"); fx("🪫", 2); },
  charge: () => { if (talking()) return; say(L("charge")); react("happy"); fx("⚡"); },
  snack: () => { wakeUp(); say(L("snack"), 2200); react("surprise"); },
  eat: () => { say(L("eat")); react("eat"); fx("💗", 3); setTimeout(() => react("happy"), 1400); },
  chaseStart: () => { wakeUp(); say(L("chaseStart")); react("happy"); },
  caught: () => { say(L("caught")); react("proud"); fx("⭐", 3); },
  chaseEnd: () => { say(L("chaseEnd")); react("dizzy"); fx("💦"); },
  focusStart: (m) => { wakeUp(); say(L("focusStart", { m: m.m })); react("proud"); fx("🔥"); },
  focusMid: () => { say(L("focusMid")); react("happy"); },
  focusDone: (m) => { say(L("focusDone", { m: m.m }), 5000); react("dance"); fx("🎉", 4); },
  breakStart: (m) => { say(L("breakStart", { m: m.m })); react("happy"); fx("☕"); },
  breakEnd: () => { say(L("breakEnd")); react("proud"); },
  appear: () => { say(L("appear")); react("happy"); },
  partner: () => { say(L("partner"), 4000); react("happy"); fx("💗", 3); },
  welcome: () => { say(L("welcome")); react("happy"); },
};
function wakeUp(talk) {
  if (!sleeping) return;
  sleeping = false; zz(false); backToIdle();
  if (talk) { say(L("wake")); react("surprise"); }
}
api.on((m) => {
  if (!ready && !m.init) { if (m.timer !== undefined || m.cfg) { /* 준비 전 신호는 아래에서 처리 */ } }
  if (m.dir) setDir(m.dir);
  if ("look" in m) setLook(m.look);
  if (m.cfg) Object.assign(cfg, m.cfg);
  if (typeof m.aff === "number") setAff(m.aff);
  if (m.say) { say(m.say, m.ms); if (m.react) react(m.react); }
  if (m.act === "pat") { wakeUp(); react("pat"); touchSay("pat"); fx("💗", 2); gain(2); }
  if (m.act === "dance") { wakeUp(); react("dance"); say(L("dance")); fx("♪", 3); }
  if ("timer" in m) {
    if (!m.timer) badge.classList.remove("on");
    else { const s = Math.ceil(m.timer.left / 1000); badge.textContent = `${m.timer.kind === "focus" ? "🔥" : "☕"} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; badge.classList.toggle("break", m.timer.kind !== "focus"); badge.classList.add("on"); }
  }
  if (m.event && EVENTS[m.event]) { if (!ready) setTimeout(() => EVENTS[m.event](m), 3000); else EVENTS[m.event](m); }
});

/* ───── 배터리 (대표 사도만) ───── */
function watchBattery() {
  if (!navigator.getBattery) return;
  navigator.getBattery().then((b) => {
    const warned = {};
    const check = () => {
      if (!cfg.battery) return;
      if (b.charging) { warned[20] = warned[10] = false; return; }
      const pct = Math.round(b.level * 100);
      if (pct <= 10 && !warned[10]) { warned[10] = warned[20] = true; EVENTS.batteryCrit({ b: pct }); }
      else if (pct <= 20 && !warned[20]) { warned[20] = true; EVENTS.batteryLow({ b: pct }); }
    };
    b.addEventListener("levelchange", check); b.addEventListener("chargingchange", check); setTimeout(check, 8000);
  }).catch(() => {});
}

/* ───── 마우스: 그림이 있는 곳만 누를 수 있고, 나머지는 뒤의 창으로 통과 ───── */
let hot = false;
const px = new Uint8Array(4 * 81);
function hitAt(x, y) {
  if (bubble.classList.contains("tip") && bubble.classList.contains("on")) { const r = bubble.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true; }
  if (useFallback) { const r = fb.getBoundingClientRect(); return x > r.left + r.width * 0.15 && x < r.right - r.width * 0.15 && y > r.top + r.height * 0.1 && y < r.bottom; }
  const c = player && player.canvas; if (!c || !c.clientWidth) return false;
  const gl = player.context && player.context.gl; if (!gl) return false;
  const k = c.width / c.clientWidth, cx = Math.floor(x * k), cy = Math.floor(c.height - y * k);
  const x0 = Math.max(0, cx - 4), y0 = Math.max(0, cy - 4), w = Math.min(9, c.width - x0), h = Math.min(9, c.height - y0);
  if (w <= 0 || h <= 0) return false;
  try { gl.readPixels(x0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); } catch (e) { return false; }
  for (let i = 3; i < w * h * 4; i += 4) if (px[i] > 40) return true;
  return false;
}
function setHot(v) {
  if (v === hot) return;
  hot = v; document.body.classList.toggle("hot", v);
  api.send({ interactive: v });
  if (v) hoverStart(); else clearTimeout(hoverT);
}
let lastMove = 0;
document.addEventListener("mousemove", (e) => {
  if (down) return;
  const t = performance.now(); if (t - lastMove < 25) return; lastMove = t;
  setHot(hitAt(e.clientX, e.clientY));
});
document.addEventListener("mouseleave", () => { if (!down) setHot(false); });
let hoverT = 0, lastHover = 0;
function hoverStart() {
  clearTimeout(hoverT);
  hoverT = setTimeout(() => {
    if (down || sleeping || talking() || cfg.talk === "quiet" || Date.now() - lastHover < 60000 || Math.random() > 0.35) return;
    lastHover = Date.now(); say(L("hover")); react("shy");
  }, 900);
}

/* 누르기 = 콕(머리는 꿀밤, 몸은 볼 당기기 · 연타하면 화냄) · 끌기 = 옮기기/던지기 · 꾹 = 쓰다듬기(오래 누르면 잠듦) · 휠 = 간지럼 · 두 번 = 점프 */
let down = null, moved = false, longT = 0, sleepT = 0, clicks = [], sulkUntil = 0, sulkHits = 0, grabT = 0;
const zone = (e) => { const v = e.clientY / innerHeight; return v < 0.52 ? "head" : v > 0.88 ? "feet" : "body"; };
stage.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  down = { x: e.screenX, y: e.screenY, cx: e.clientX, cy: e.clientY, zone: zone(e) }; moved = false;
  stage.setPointerCapture(e.pointerId);
  clearTimeout(longT); clearTimeout(sleepT); clearTimeout(hoverT);
  if (bubble.classList.contains("tip")) { bubble.classList.remove("on"); bubble.className = ""; }
  if (sleeping) { wakeUp(true); api.send({ wake: true }); down.done = true; return; }
  if (Date.now() < sulkUntil) return;
  longT = setTimeout(() => {
    if (moved || !down) return;
    react("pat", true); touchSay("pat"); down.pat = true; fx("💗", 2); gain(2); busy(4000);
    sleepT = setTimeout(() => { if (down && down.pat && !moved) { say(L("sleepyPat"), 3500); react("sleep"); sleeping = true; zz(true); api.send({ sleep: true }); } }, 2600);
  }, 550);
});
stage.addEventListener("pointermove", (e) => {
  if (!down) return;
  const dx = e.screenX - down.x, dy = e.screenY - down.y;
  if (!moved && Math.hypot(dx, dy) < 5) return;
  if (!moved) {
    moved = true; clearTimeout(longT); clearTimeout(sleepT);
    if (sleeping) { sleeping = false; zz(false); }
    document.body.classList.add("grab"); react("dizzy", true); say(L("grab"));
    api.send({ grab: { x: down.cx, y: down.cy } });
    clearInterval(grabT); grabT = setInterval(() => say(L("grab"), 1800), 2800);
  }
});
function poke(where) {
  const now = Date.now();
  if (now < sulkUntil) { // 삐진 동안엔 몇 번 더 눌러 줘야 풀림
    if (++sulkHits >= 4) { sulkUntil = 0; sulkHits = 0; clicks = []; say(L("makeup")); react("shy"); fx("💗"); }
    else { say(L("sulkyHit"), 1500); react("sulky"); }
    return;
  }
  clicks = clicks.filter((t) => now - t < 2500); clicks.push(now);
  const n = clicks.length;
  if (n >= 9) { sulkUntil = now + 15000; sulkHits = 0; clicks = []; say(L("sulky"), 4000); react("sulky"); fx("💢"); api.send({ sulk: true }); return; }
  if (n >= 6) { say(L("angry")); react("angry"); fx("💢"); return; }
  if (n >= 4) { say(L("combo")); react(rand(["angry", "dizzy"])); return; }
  gain(1);
  if (where === "head") { touchSay("knock"); react(Math.random() < 0.5 ? "surprise" : "shy"); fx(rand(["💫", "❗"])); return; }
  if (where === "feet") { say(L("tickle")); react("tickle"); return; }
  const r = Math.random();
  if (r < 0.1) { const t = timeKind(); if (t) { say(L(t)); react(t === "lunch" ? "eat" : "happy"); return; } }
  if (r < 0.16) { say(L("dance")); react("dance"); fx("♪", 2); return; }
  react("touch"); touchSay("pull");
}
const up = (e) => {
  if (!down) return;
  clearTimeout(longT); clearTimeout(sleepT); clearInterval(grabT);
  document.body.classList.remove("grab");
  if (moved) { api.send({ drop: true }); backToIdle(); }
  else if (down.pat) { if (!sleeping) backToIdle(); }
  else if (!down.done) poke(down.zone);
  down = null;
  setTimeout(() => setHot(hitAt(e.clientX, e.clientY)), 50);
};
stage.addEventListener("pointerup", up);
stage.addEventListener("pointercancel", up);
stage.addEventListener("dblclick", () => { if (sleeping || Date.now() < sulkUntil) return; api.send({ jump: true }); say(L("jump"), 1200); react("happy"); });
let wheelAt = 0;
stage.addEventListener("wheel", (e) => {
  e.preventDefault();
  const t = Date.now(); if (t - wheelAt < 1300) return; wheelAt = t;
  if (sleeping) { wakeUp(true); api.send({ wake: true }); return; }
  say(L("tickle")); react("tickle"); fx("✨"); gain(1);
}, { passive: false });
document.addEventListener("contextmenu", (e) => { e.preventDefault(); api.send({ menu: true }); });

/* ───── 시작 ───── */
api.init().then((info) => {
  if (!info) return;
  me = info; dir = info.dir || 1;
  Object.assign(cfg, { sound: info.sound, volume: info.volume, talk: info.talk, battery: info.battery });
  setAff(info.aff || 0, true);
  const w = innerWidth; document.body.style.setProperty("--fs", (w < 170 ? 11 : w < 230 ? 12 : w < 300 ? 14 : 16) + "px");
  load();
});
