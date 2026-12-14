/* 트릭컬 비서 — 사도와의 생활 (vn.js 다음에 읽힘)
   · 아침·밤 인사  · 기분 게이지  · 사도 일기  · 생일·기념일  · 호감도 해금  · 놀러 오는 사도  · 먼저 말 걸기 */
"use strict";

const DAY = 864e5;
const dk = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todosLeft = () => (data && data.todos ? data.todos.filter((t) => !t.done).map((t) => t.text).slice(0, 5) : []);
const soonRem = () => (data && data.reminders ? data.reminders.filter((r) => r.at - Date.now() < DAY).map((r) => `${when(r.at)} ${r.text}`).slice(0, 4) : []);

/* ───────── 호감도 해금 (배경·스킨) ───────── */
function topLv() { return Math.max(1, ...Object.values(cfg.aff || {}).map((a) => affLv(a || 0))); }
function bgNeedLv(i) { return i < 30 ? 1 : Math.min(15, 2 + Math.floor((i - 30) / 9)); } // 처음 30개 + 레벨마다 9개
function unlockedBgs() { const L = topLv(); return BG_LIST.filter((f, i) => bgNeedLv(i) <= L); }
function skinNeedLv(i) { return i === 0 ? 1 : Math.min(15, 2 + i * 3); } // 스킨1 Lv5 · 스킨2 Lv8 · 스킨3 Lv11 · 그 뒤 Lv15
function unlockNote(l) {
  const bgs = BG_LIST.filter((f, i) => bgNeedLv(i) === l).length, d = PET_DATA[cfg.sado], sk = d ? d.skins.filter((s, i) => i && skinNeedLv(i) === l).length : 0;
  const out = []; if (bgs && l >= topLv()) out.push(`새 배경 ${bgs}개`); if (sk) out.push(`새 스킨 ${sk}개`);
  return out.length ? `<br>🔓 ${out.join(" · ")} 해금!` : "";
}

/* ───────── 기분 게이지 ───────── */
const MOOD_FACE = [[80, "😆", "신남"], [60, "😊", "기분 좋음"], [40, "🙂", "보통"], [20, "😟", "시무룩"], [0, "😤", "삐짐"]];
const moodOf = () => ((cfg.moods || {})[cfg.sado] || { v: 60, t: Date.now() });
function moodShow() {
  const v = Math.round(moodOf().v), f = MOOD_FACE.find((x) => v >= x[0]);
  $("moodTxt").textContent = `${f[1]} ${f[2]}`; $("moodBar").style.width = v + "%";
}
let moodSaveT = 0;
function moodSet(v) {
  cfg.moods = cfg.moods || {}; cfg.moods[cfg.sado] = { v: Math.max(0, Math.min(100, v)), t: Date.now() };
  moodShow(); clearTimeout(moodSaveT); moodSaveT = setTimeout(() => api.setCfg({ moods: cfg.moods }), 800);
}
function moodAdd(n) { moodSet(moodOf().v + n); }
function moodDecay() { // 2시간 넘게 안 불러 주면 시간당 -4 (최저 5)
  const m = moodOf(), last = Math.max(m.t || 0, (cfg.lastTalk || {})[cfg.sado] || 0), h = (Date.now() - last) / 36e5;
  if (h > 2) moodSet(Math.max(5, m.v - Math.floor((h - 2) * 4))); else moodShow();
}
const PRAISE = /고마워|고마워요|감사|잘했|최고|귀여|예뻐|이뻐|사랑해|좋아해|착하|멋지|천재|대단|수고했|든든|짱/;
const SCOLD = /바보|멍청|짜증|싫어|꺼져|닥쳐|시끄러|못생|쓸모없/;
const _userSay = userSay;
userSay = function (text, opt = {}) { // eslint-disable-line no-global-assign
  if (!opt.hidden) {
    lastAct = Date.now();
    if (PRAISE.test(text)) { moodAdd(8); fx("💖", 2, 50, 22); } else if (SCOLD.test(text)) { moodAdd(-10); fx("💢", 1, 50, 25); } else moodAdd(2);
  }
  return _userSay(text, opt);
};

/* ───────── 인사 · 기념일 · 일기 ───────── */
const BAND = (h) => (h < 5 ? "새벽" : h < 11 ? "아침" : h < 17 ? "낮" : h < 21 ? "저녁" : "밤");
const BAND_TIP = {
  새벽: "이 시간까지 안 자고 있는 걸 진심으로 걱정해. 밤샘하면 안 된다고, 얼른 자라고 캐릭터답게 잔소리해.",
  아침: "좋은 아침 인사. 잘 잤는지 묻고, 오늘 하루를 응원해.",
  낮: "점심은 먹었는지 챙기며 반갑게 인사해.",
  저녁: "오늘 하루 수고했다고 인사하고, 저녁은 먹었는지 물어봐.",
  밤: "늦은 시간이니 무리하지 말라고, 너무 늦게 자지 말라고 다정하게 말해.",
};
function moodTip() {
  const v = moodOf().v;
  return v < 20 ? "너는 지금 교주가 오래 안 불러 줘서 단단히 삐져 있다. 처음엔 토라진 티를 내고(그래도 귀엽게), 교주가 달래 주면 풀린다."
    : v < 40 ? "너는 조금 시무룩하다. 살짝 서운한 티를 낸다."
    : v >= 80 ? "너는 지금 기분이 아주 좋다. 신나서 들떠 있다." : "";
}
function specialDay(meet) {
  const t = new Date(), md = dk(t).slice(5), out = [];
  if (cfg.birthday && /^\d{2}-\d{2}$/.test(cfg.birthday) && cfg.birthday === md) out.push({ key: "bday" + t.getFullYear(), kind: "bday" });
  if (meet) {
    const days = Math.round((new Date(dk(t)) - new Date(meet)) / DAY);
    if (days > 0 && meet.slice(5) === md) out.push({ key: "y" + days, kind: "year", n: Math.round(days / 365) });
    else if (days > 0 && days % 100 === 0) out.push({ key: "d" + days, kind: "days", n: days });
  }
  return out.filter((x) => !(cfg.celebrated || {})[cfg.sado + "|" + x.key])[0] || null;
}
async function celebrate(sp) {
  cfg.celebrated = { ...(cfg.celebrated || {}), [cfg.sado + "|" + sp.key]: 1 }; api.setCfg({ celebrated: cfg.celebrated });
  document.body.classList.add("event"); eventMode = { lv: 0, lines: [], title: sp.kind === "bday" ? "🎂 교주 생일" : sp.kind === "year" ? `💐 만난 지 ${sp.n}년` : `💐 만난 지 ${sp.n}일` };
  const em = sp.kind === "bday" ? ["🎂", "🎉", "🎁"] : ["💐", "💗", "✨"]; let k = 0; const fxT = setInterval(() => { fx(rand(em), 2, 20 + Math.random() * 60, 15 + Math.random() * 30); if (++k > 10) clearInterval(fxT); }, 350);
  moodAdd(15);
  const bd = V(cfg.sado).bday ? `(실제 생일 축하 대사 예: ${[].concat(V(cfg.sado).bday).slice(0, 2).join(" / ")})` : "";
  userSay(`(시스템: 특별한 날 연출. ${sp.kind === "bday" ? `오늘은 교주의 생일이다! ${bd} 몰래 준비한 것처럼 깜짝 축하해 줘.` : `오늘은 교주와 처음 만난 지 ${sp.kind === "year" ? sp.n + "년" : sp.n + "일"}째 되는 기념일이다. 그동안의 추억을 떠올리며 고마운 마음을 전해.`} 5~7줄, 비서 일 얘기는 빼고 ${me().name}다운 진심으로. 마지막 줄에 [선택: …] 으로 교주의 대답 2~3개.)`, { hidden: true });
}
// 끝난 날의 일기 쓰기 (따로 조용히) → 다 쓰면 알려 줌
let diaryBusy = false;
async function diaryCheck(includeToday) {
  if (diaryBusy || !S.loggedIn) return; diaryBusy = true;
  try {
    const today = dk(), dates = (await api.diaryList()).filter((d) => d < today || (includeToday && d === today)).sort().slice(-3);
    for (const d of dates) {
      const mm = await api.diaryWrite(d); if (!mm) continue;
      (cfg.memories = cfg.memories || []).unshift(mm); cfg.memories.sort((a, b) => b.t - a.t);
      const msg = `${d === today ? "오늘" : d === dk(new Date(Date.now() - DAY)) ? "어제" : d.slice(5).replace("-", "월 ") + "일"} 일기를 써 뒀어요. 「추억」에서 볼 수 있어요! (보면 안 되는데…)`;
      if (inMain && !busyAI && !streaming) localLines([{ mood: "부끄", text: `${callName()}, ${msg}` }]); else toast("📔 " + me().name + ": " + msg);
    }
  } catch (e) { /* 다음에 */ } finally { diaryBusy = false; }
}
async function lifeEnter(switched) {
  const g = await api.greetCheck(); lastAct = Date.now();
  moodDecay(); if (moodOf().v < 20) mood("삐짐");
  const sp = specialDay(g.firstMet);
  setTimeout(() => diaryCheck(false), 4000);
  if (sp && !switched) return celebrate(sp);
  const h = new Date().getHours(), band = BAND(h), prevBand = g.prevAt ? BAND(new Date(g.prevAt).getHours()) : "";
  const gap = g.prevAt ? (Date.now() - g.prevAt) / 36e5 : 99;
  const away = g.lastTalk ? (Date.now() - g.lastTalk) / 36e5 : 0;
  if (g.first || switched || (band !== prevBand && gap >= 3) || band === "새벽" && gap >= 1) {
    const todo = todosLeft(), soon = soonRem();
    userSay(`(시스템: ${switched ? "교주가 방금 너를 비서로 불렀다. 반갑게." : g.first ? "교주가 오늘 처음 비서 화면을 열었다." : "교주가 몇 시간 만에 다시 왔다."} 지금은 ${band}(${h}시). ${BAND_TIP[band]} ${away > 24 ? `교주가 ${Math.floor(away / 24)}일 동안 말을 안 걸어 줬다.` : ""} ${moodTip()} 남은 할 일: ${todo.join(", ") || "없음"} / 24시간 안 알림: ${soon.join(", ") || "없음"} — 있으면 한 줄로 챙겨. 전체 2~3줄.)`, { hidden: true });
    return;
  }
  const v = V(cfg.sado), m = moodOf().v;
  localLines([{ mood: m < 20 ? "삐짐" : "기쁨", text: m < 20 ? `…흥. ${callName()}, 이제야 왔어요?` : rand([...(v.idle || []), ...(v.partner || [])].filter(Boolean)) || `${callName()}, 다시 오셨네요!` }]);
}

/* ───────── 놀러 오는 사도 ───────── */
let guest = null; // { id, name, player, anims }
function guestName() { return guest ? guest.name : ""; }
function guestMood(m) {
  if (!guest || !guest.player || !MOOD[m]) return;
  const list = guest.anims.filter((n) => MOOD[m].test(n)); if (!list.length) return;
  const st = guest.player.animationState; st.setAnimation(0, rand(list), m === "평소");
  if (m !== "평소") st.addAnimation(0, rand(guest.anims.filter((n) => /^Idle_/.test(n)).concat(guest.anims[0])), true, 0);
}
function pickGuest() {
  const T = typeof SADO_TALKS !== "undefined" ? SADO_TALKS : [];
  const pals = [...new Set(T.filter((c) => c.some((x) => x[0] === cfg.sado)).flatMap((c) => c.map((x) => x[0])).filter((id) => id !== cfg.sado && PET_DATA[id]))];
  const pool = pals.length ? pals : Object.keys(PET_DATA).filter((id) => id !== cfg.sado && SADO_VOICE[id]);
  return rand(pool);
}
function loadGuest(id) {
  return new Promise((res) => {
    const host = $("guest"), d = PET_DATA[id]; host.innerHTML = ""; if (!d) return res(false);
    const file = d.skins[0][0]; let hi = 0;
    const tryHost = () => {
      if (hi >= HOSTS.length) return res(false);
      const el = document.createElement("div"); host.innerHTML = ""; host.appendChild(el); const base = HOSTS[hi](d.dir, file);
      let done = false; const gu = setTimeout(() => { if (!done) { done = true; hi++; tryHost(); } }, 20000);
      new spine.SpinePlayer(el, {
        skelUrl: base + ".skel.asset", atlasUrl: base + ".atlas.asset", showControls: false, showLoading: false, alpha: true, backgroundColor: "#00000000", premultipliedAlpha: true,
        viewport: { padLeft: 0, padRight: 0, padTop: 0, padBottom: 0, transitionTime: 0 },
        success: (p) => {
          if (done) return; done = true; clearTimeout(gu);
          const sd = p.skeleton.data, an = sd.animations.map((a) => a.name), idl = an.filter((n) => /^Idle_/.test(n));
          const sk = sd.skins.find((x) => x.name === "Normal") || sd.skins.find((x) => x.name !== "default"); if (sk) { p.skeleton.setSkin(sk); p.skeleton.setSlotsToSetupPose(); }
          p.animationState.data.defaultMix = 0.2; p.animationState.setAnimation(0, idl[0] || an[0], true);
          // 크기: 주인공보다 조금 작게, 머리는 위쪽
          const off = new spine.Vector2(), size = new spine.Vector2(); p.animationState.apply(p.skeleton); p.skeleton.updateWorldTransform(); p.skeleton.getBounds(off, size);
          const hc = size.y > 50 && size.y < 5000 ? size.y : 800, top = size.y > 50 ? off.y + size.y : 800, asp = host.clientWidth / Math.max(1, host.clientHeight);
          let H = hc / (0.62 * ((cfg.sadoSize || 1.2) * 0.9)); const half = Math.max(Math.abs(off.x), Math.abs(off.x + size.x)) * 1.05; if (half * 2 > H * asp) H = half * 2 / asp;
          Object.assign(p.config.viewport, { x: -H * asp / 2, y: top + 0.1 * H - H, width: H * asp, height: H }); p.setViewport(p.animationState.getCurrent(0).animation.name);
          p.skeleton.scaleX = -1; // 주인공 쪽을 보게
          guest = { id, name: d.n, player: p, anims: an }; res(true);
        },
        error: () => { if (done) return; done = true; clearTimeout(gu); hi++; tryHost(); },
      });
    };
    tryHost();
  });
}
async function guestVisit(id) {
  if (busyAI || guest || !inMain) return false;
  id = id || pickGuest(); if (!id) return false;
  cfg.guestDay = dk(); api.setCfg({ guestDay: cfg.guestDay });
  if (!(await loadGuest(id))) return false;
  document.body.classList.add("guest"); $("guest").classList.add("on"); fx("🎈", 2, 22, 30);
  const gv = V(id), TONE = { jon: "존댓말", da: "하십시오체", ban: "반말", old: "옛말투(~거라)", hao: "하오체" }[gv.s] || "자기 말투";
  const ex = [].concat(gv.idle || [], gv.aside || [], gv.poke || []).slice(0, 5).join(" / ");
  const talk = (typeof SADO_TALKS !== "undefined" ? SADO_TALKS : []).find((c) => c.some((x) => x[0] === cfg.sado) && c.some((x) => x[0] === id));
  eventMode = { lv: 0, lines: [], guest: id, title: `🎈 ${guest.name} 방문` };
  userSay(`(시스템: ${guest.name}(이)가 갑자기 놀러 왔다! ${guest.name}의 말투: ${TONE}, 실제 대사 예: ${ex}. ${talk ? `둘이 게임에서 나눈 대화: ${talk.map((x) => `${PET_DATA[x[0]].n}: ${x[1]}`).join(" / ")}.` : ""} ` +
    `둘이 교주 앞에서 짧게 티격태격하는 장면을 5~7줄로. ${guest.name}의 대사는 기분 태그 바로 뒤에 @ 를 붙여 써 (예: [웃음] @ 흥, 내가 더 잘하거든?). 너(${me().name})의 대사는 평소처럼. 둘 다 각자 말투 그대로. 비서 일 얘기는 빼고, 마지막 줄에 [선택: …] 으로 교주의 대답 2~3개.)`, { hidden: true });
  return true;
}
function guestLeave() {
  if (!guest) return; const g = guest; guest = null;
  $("guest").classList.remove("on"); document.body.classList.remove("guest");
  setTimeout(() => { try { g.player.dispose(); } catch (e) { /* 무시 */ } $("guest").innerHTML = ""; }, 900);
}
// 이벤트(방문·기념일) 끝 → 추억 저장 + 손님 돌려보내기
const _finishEvent = finishEvent;
finishEvent = function () { // eslint-disable-line no-global-assign
  const ev = eventMode;
  if (ev && (ev.guest || ev.title)) {
    eventMode = null;
    const all = lines.filter((l) => l.text).map((l) => (ev.guest ? `${l.guest && guest ? guest.name : me().name}: ${l.text}` : l.text)); if (all.length > ev.lines.length) ev.lines = all;
    if (ev.lines.length) { const mm = { title: ev.title, lines: ev.lines }; api.memory(mm); (cfg.memories = cfg.memories || []).unshift({ t: Date.now(), sado: cfg.sado, ...mm }); }
    if (ev.guest) { moodAdd(5); if (guest) guest.since = Date.now(); }
    setTimeout(() => { document.body.classList.remove("event"); setBg(null); }, 4000);
    return;
  }
  return _finishEvent();
};

// 손님은 이야기가 다 끝나고 교주가 한동안 조용하면 인사하고 돌아감 (대답하면 더 머묾)
setInterval(() => {
  if (!guest || !guest.since || busyAI || streaming || pageWait || li < lines.length - 1 || eventMode) return;
  if (Date.now() - Math.max(lastAct, guest.since) < 45e3) return;
  const g = guest; g.since = 0;
  localLines([{ guest: true, mood: "기쁨", text: rand(["그럼 난 이만 갈게. 또 올게!", "다음에 또 놀자~", "슬슬 가 볼게! 교주, 안녕~"]) }], () => setTimeout(() => { if (guest === g) guestLeave(); }, 1800));
}, 5e3);

/* ───────── 먼저 말 걸기 ───────── */
let lastAct = Date.now(), lastProactive = Date.now();
["pointerdown", "keydown", "wheel"].forEach((ev) => document.addEventListener(ev, () => (lastAct = Date.now()), { passive: true }));
function proactiveCount(n) {
  const d = dk(), p = cfg.proactiveDay && cfg.proactiveDay.d === d ? cfg.proactiveDay : { d, n: 0 };
  if (n) { p.n += n; cfg.proactiveDay = p; api.setCfg({ proactiveDay: p }); }
  return p.n;
}
function proactiveTick() {
  const mins = +cfg.proactive || 0; if (!mins || !inMain || !S || !S.loggedIn) return;
  const idle = Date.now() - Math.max(lastAct, lastProactive), h = new Date().getHours();
  if (idle < mins * 60e3 || busyAI || streaming || eventMode || !$("approve").hidden || !$("panel").hidden) return;
  if (h >= 2 && h < 7) return; // 자는 시간엔 조용히
  lastProactive = Date.now();
  const v = V(cfg.sado);
  if (document.hidden) { // 창이 숨어 있으면 알림 한 번 (AI 안 씀)
    const line = rand([...(v.idle || []), ...(v.call || []), ...(v.partner || [])].filter(Boolean)) || `${callName()}~ 뭐 해요?`;
    api.notify({ title: `💬 ${me().name}`, body: line }); moodAdd(-3); return;
  }
  const n = proactiveCount(0);
  if (n >= 12) { localLines([{ mood: "졸림", text: rand(v.idle || [`${callName()}… 심심해요.`]) }]); return; } // 하루 AI 말걸기 12번까지
  proactiveCount(1);
  if (cfg.guestDay !== dk() && Math.random() < 0.3) { guestVisit(); return; }
  const m = Math.round(idle / 60e3), todo = todosLeft();
  userSay(`(시스템: 교주가 ${m}분째 조용하다. 지금 ${new Date().getHours()}시. ${moodTip()} 먼저 짧게(1~2줄) 말을 걸어. ${rand(["심심하다고 장난치기", "교주가 뭐 하는지 궁금해하기", "물 마시기·스트레칭 챙기기", "너의 일상 이야기 하나 꺼내기", todo.length ? `남은 할 일(${todo.join(", ")}) 하나 슬쩍 챙기기` : "오늘 있었던 일 묻기"])} 중심으로, 매번 다르게. 질문으로 끝나면 [선택: …] 2~3개.)`, { hidden: true });
}
setInterval(proactiveTick, 20e3);
setInterval(() => { if (inMain) moodDecay(); const h = new Date().getHours(); if (inMain && h === 23 && new Date().getMinutes() >= 30) diaryCheck(true); }, 10 * 60e3);

/* ───────── 설정 화면에 항목 추가 ───────── */
(function () {
  const P = PANELS.opts, html = P.html;
  P.html = () => html().replace('<div class="sec">💬 대화</div>', `<div class="sec">💕 사도와의 생활</div>
      <div class="row"><span>먼저 말 걸기 (조용히 있으면)</span><select data-k="proactive" data-num="1"><option value="0">끔</option><option value="15">15분</option><option value="30">30분</option><option value="60">1시간</option><option value="120">2시간</option></select></div>
      <div class="row"><span>내 생일 (월-일, 예: 03-15)</span><input type="text" data-k="birthday" placeholder="MM-DD" maxlength="5" style="width:90px"></div>
      <div class="row"><span>${esc(me().name)}와(과) 처음 만난 날: ${esc((cfg.firstMet || {})[cfg.sado] || "오늘")}</span><button class="btn" id="oGuest">다른 사도 불러 보기</button><button class="btn" id="oDiary">오늘 일기 써 줘</button></div>
      <div class="sec">💬 대화</div>`);
  const bind = P.bind;
  P.bind = (el) => {
    bind(el);
    el.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.id === "oGuest") { closePanel(); if (!(await guestVisit())) toast("지금은 부를 수 없어요 (대화 중이거나 이미 손님이 있어요)"); }
      if (b.id === "oDiary") {
        closePanel();
        if (!(await api.diaryList()).includes(dk())) { toast("오늘은 아직 같이 한 일이 적어서 쓸 게 없대요 (이미 썼거나)"); return; }
        toast("📔 일기 쓰는 중… (조금 걸려요)"); await diaryCheck(true);
      }
    });
  };
})();
// 추억: 일기는 줄바꿈 그대로
PANELS.mem.html = () => { const m = (cfg.memories || []); return m.length ? m.map((x) => `<div class="mem ${x.kind || ""}"><h4>${esc((PET_DATA[x.sado] || {}).n || x.sado)} · ${esc(x.title)} <small>${when(x.t)}</small></h4>${esc((x.lines || []).join("\n"))}</div>`).join("") : `<p class="hint">호감도 Lv.${EVENT_LV.join(" · ")} 이벤트, 사도 일기, 기념일, 놀러 온 사도와의 일이 여기에 남아요.</p>`; };

// 처음 화면 들어갈 때 기분 표시
const _loadSado = loadSado;
loadSado = function () { _loadSado(); try { moodShow(); } catch (e) { /* cfg 전 */ } }; // eslint-disable-line no-global-assign
