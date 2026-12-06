/* =========================================================
   🧬 생명 올림피아드 정복 캠프 (2026.12.6 ~ 12.31)
   - 캠프 12/27~12/31, 12/31 시험. 캠프 전까지 캠벨 생명과학(12판) 1~56장을 한 바퀴
   - 📚 플래너: 하루 공부 시간(평일·주말·날짜별) · 노트필기:문제풀이 비율 · 장마다 상태(새로/약함/복습만/자신/건너뜀)를 정하면
     장 분량에 맞춰 노트·문제 시간을 나누고, 오늘부터 캠프 전날까지 날짜별로 자동 배치
     (노트가 한 장 앞서 가고 문제가 뒤따라가는 순서, 하루 계획을 못 채우면 다음 날부터 자동으로 다시 배치)
   - 본 학습 마감(기본 12/24) 뒤 캠프 전까지는 단원별 총복습
   - 생명 과목으로 집중하면 오늘 할 일에 시간이 쌓임 (플래너의 ▶ 로 시작하면 그 일에)
   - 미션 · 출석 · 상점은 기말고사 대작전과 같은 방식, 화폐는 🧬 DNA 조각
   - 이벤트 기간엔 생명 과목 피로(하루 90분 넘으면 보상 절반)가 없음
   테스트: 주소 뒤에 ?bio=on / ?bio=after (되돌리기: ?bio=off)
   ========================================================= */
const BIO_CH = [ // [장 제목, 대략적인 쪽수(시간 배분 가중치)]
  ["진화, 생명과학의 주제, 과학적 탐구", 26], ["생명의 화학적 기초", 18], ["물과 생명", 14], ["탄소와 생물 분자의 다양성", 12],
  ["생체 거대분자의 구조와 기능", 28], ["세포 탐험", 32], ["막의 구조와 기능", 20], ["대사의 개요", 22], ["세포호흡과 발효", 24],
  ["광합성", 24], ["세포 신호전달", 22], ["세포주기", 20], ["감수분열과 유성생활사", 14], ["멘델과 유전자 개념", 26],
  ["유전의 염색체적 기초", 20], ["유전의 분자적 기초", 22], ["유전자 발현: 유전자에서 단백질로", 30], ["유전자 발현의 조절", 30],
  ["바이러스", 16], ["DNA 기술과 생명공학", 26], ["유전체와 그 진화", 24], ["변이를 동반한 계승: 다윈의 생명관", 20],
  ["집단의 진화", 20], ["종의 기원", 20], ["지구 생명의 역사", 28], ["계통과 생명의 나무", 20], ["세균과 고세균", 20],
  ["원생생물", 24], ["식물 다양성 Ⅰ: 식물의 육상 진출", 18], ["식물 다양성 Ⅱ: 종자식물의 진화", 18], ["균류", 18],
  ["동물 다양성 개관", 14], ["무척추동물 개론", 32], ["척추동물의 기원과 진화", 38], ["관다발식물의 구조, 생장, 발생", 24],
  ["관다발식물의 자원 획득과 수송", 20], ["토양과 식물 영양", 16], ["속씨식물의 생식과 생명공학", 20],
  ["내외부 신호에 대한 식물의 반응", 26], ["동물 형태와 기능의 기본 원리", 20], ["동물의 영양", 22], ["순환과 기체교환", 30],
  ["면역계", 24], ["삼투조절과 배설", 20], ["호르몬과 내분비계", 22], ["동물의 생식", 22], ["동물의 발생", 24],
  ["뉴런, 시냅스, 신호전달", 18], ["신경계", 22], ["감각과 운동 기전", 30], ["동물의 행동", 24], ["생태학과 생물권 개론", 26],
  ["개체군 생태학", 22], ["군집 생태학", 22], ["생태계와 복원생태학", 20], ["보전생물학과 지구 변화", 24],
];
const BIO_UNITS = [
  { n: "Ⅰ", name: "생명의 화학", from: 1, to: 5 }, { n: "Ⅱ", name: "세포", from: 6, to: 12 },
  { n: "Ⅲ", name: "유전학", from: 13, to: 21 }, { n: "Ⅳ", name: "진화의 기작", from: 22, to: 25 },
  { n: "Ⅴ", name: "생물 다양성의 진화사", from: 26, to: 34 }, { n: "Ⅵ", name: "식물의 형태와 기능", from: 35, to: 39 },
  { n: "Ⅶ", name: "동물의 형태와 기능", from: 40, to: 51 }, { n: "Ⅷ", name: "생태학", from: 52, to: 56 },
];
const BIO = {
  id: "bio2026",
  title: "생명 올림피아드 정복 캠프",
  sub: "캠프 전까지 캠벨 1~56장을 노트필기 + 문제풀이로 한 바퀴!",
  start: "2026-12-06", end: "2026-12-31",
  studyEnd: "2026-12-24",                         // 기본 본 학습 마감 (그 뒤 캠프 전까지 총복습)
  camp: { start: "2026-12-27", end: "2026-12-31" }, exam: "2026-12-31",
  shopDays: 4, afterDays: 7,
  coin: { name: "DNA 조각", icon: "🧬" },
  focusBonus: 1.3,   // 생명 집중 보상 배율
  coinPerMin: 5,     // 생명 집중 n분마다 DNA 조각 1
  taskCoin: 3, chapterCoin: 5,
  cast: ["kyarot", "posher", "mynx"],
  daily: [
    { id: "plan", title: "오늘 플래너 계획 다 하기", goal: 1, coin: 20 },
    { id: "note", title: "노트필기 60분", goal: 60, coin: 10 },
    { id: "prob", title: "문제풀이 60분", goal: 60, coin: 10 },
    { id: "bio", title: "생명 집중 120분", goal: 120, coin: 10 },
  ],
  stamps: [
    { label: "1회", reward: { elif: 300 }, text: "엘리프 300" },
    { label: "2회", reward: { coin: 20 }, text: "DNA 조각 20" },
    { label: "3회", reward: { candy: 40, item: "R" }, text: "별사탕 40 + R 아티팩트" },
    { label: "4회", reward: { coin: 30 }, text: "DNA 조각 30" },
    { label: "5회", reward: { elif: 500 }, text: "엘리프 500" },
    { label: "6회", reward: { coin: 40, item: "SR" }, text: "DNA 40 + SR 아티팩트" },
    { label: "7회", reward: { coin: 60, item: "SSR" }, text: "DNA 60 + SSR 아티팩트 + 칭호 「생명 개근러」" },
  ],
  shop: [
    { id: "title", icon: "🏅", name: "한정 칭호 「올림피아드 국가대표」", cost: 150, limit: 1 },
    { id: "frame", icon: "🧬", name: "한정 프레임 「이중나선」", cost: 200, limit: 1 },
    { id: "theme", icon: "🔬", name: "한정 테마 「생명 실험실」", cost: 150, limit: 1 },
    { id: "badge", icon: "🧪", name: "한정 뱃지 「생명 올림피아드」", cost: 100, limit: 1 },
    { id: "ssr", icon: "🎫", name: "★★★ 사도 선택권", cost: 400, limit: 1, desc: "아직 없는 ★★★ 사도 1명을 골라 영입" },
    { id: "snack", icon: "🧃", name: "캠프 간식", cost: 40, limit: 3, desc: "대표 사도 호감도 +100" },
    { id: "box_ssr", icon: "art:SSR", name: "SSR 아티팩트 상자", cost: 220, limit: 2, desc: "SSR 아티팩트 1개 (대표 사도 전용이 잘 나와요)" },
    { id: "box_sr", icon: "art:SR", name: "SR 아티팩트 상자", cost: 80, limit: 5, desc: "SR 아티팩트 1개" },
    { id: "elif", icon: "💎", name: "엘리프 500", cost: 30, limit: 5 },
    { id: "candy", icon: "🍬", name: "별사탕 50", cost: 30, limit: 3 },
  ],
  lines: {
    idle: ["생명 올림피아드까지 같이 달려요! 오늘 플래너 확인했어요?", "캠벨 몇 장까지 왔어요? 노트 다음엔 문제도 잊지 말기!", "세포호흡이든 생태학이든, 교주님이면 다 할 수 있어요!", "오늘 분량만 끝내면 캠프 가는 길이 훨씬 가벼워져요!"],
    cheer: ["오늘 분량, 노트부터 차근차근!", "문제 풀다 막히면 노트를 다시 보면 돼요!", "DNA 조각 모으는 중~ 집중 집중!"],
    done: ["한 장 더 끝! 캠벨 정복이 가까워져요!", "노트랑 문제 둘 다 챙기는 교주님, 최고예요!"],
  },
  reviewLines: { idle: ["이제 총복습 기간! 틀렸던 문제 위주로 훑어봐요!", "단원 하나씩 정리하면서 캠프 갈 준비해요!"] },
  campLines: { idle: ["캠프 잘 다녀와요! 거기서도 교주님은 최고예요!", "캠프 수업 들은 거, 자기 전에 한 번만 훑어봐요!", "캠프 밥은 맛있어요? 잘 먹어야 공부도 잘 돼요!"] },
  examLines: { idle: ["오늘 올림피아드 시험! 준비한 만큼 다 나올 거예요!", "모르는 문제는 넘기고, 아는 문제부터 확실히!", "긴장되면 심호흡! 교주님 화이팅!"] },
};

/* 이벤트 한정 꾸미기 (프로필) */
const bioState = (s) => (s.ev && s.ev[BIO.id]) || { bought: {}, stamps: [], done: {} };
const bioAllDone = (s) => { const d = bioState(s).done || {}; return BIO_CH.every((_, i) => d["N" + (i + 1)] && d["P" + (i + 1)]); };
PROFILE_TITLES.push(
  { id: "ev_bio", label: "올림피아드 국가대표", cond: "생명 올림피아드 캠프 상점", ok: (s) => !!bioState(s).bought.title },
  { id: "ev_bio_att", label: "생명 개근러", cond: "생명 올림피아드 캠프 출석 7회", ok: (s) => bioState(s).stamps.length >= 7 },
  { id: "ev_campbell", label: "캠벨 완주", cond: "캠벨 56장 노트·문제 모두 끝내기", ok: bioAllDone },
);
PROFILE_FRAMES.push({ id: "dna", label: "이중나선", cond: "생명 올림피아드 캠프 상점", ok: (s) => !!bioState(s).bought.frame });
PROFILE_THEMES.push({ id: "lab", label: "생명 실험실", cond: "생명 올림피아드 캠프 상점", ok: (s) => !!bioState(s).bought.theme });
PROFILE_BADGES.push(
  { id: "ev_bio", icon: "🧪", label: "생명 올림피아드", ok: (s) => !!bioState(s).bought.badge },
  { id: "ev_campbell", icon: "📗", label: "캠벨 완주", ok: bioAllDone },
);

(() => {
"use strict";
const TS = window.TS;
if (!TS) return;
const $ = (id) => document.getElementById(id);
const S = () => TS.state;
const esc = TS.esc;
const addDays = (key, n) => { const d = new Date(key + "T00:00"); d.setDate(d.getDate() + n); return TS.dateKey(d); };
const fmtDate = (key) => { const d = new Date(key + "T00:00"); return `${d.getMonth() + 1}.${d.getDate()}(${"일월화수목금토"[d.getDay()]})`; };
const dayDiff = (key) => Math.round((new Date(key + "T00:00") - new Date(TS.today() + "T00:00")) / 864e5);
const dayRange = (a, b) => { const out = []; for (let d = a; d <= b && out.length < 400; d = addDays(d, 1)) out.push(d); return out; };
const isWeekend = (d) => { const w = new Date(d + "T00:00").getDay(); return w === 0 || w === 6; };
const isBioSubj = (s) => /생명|생물|bio/i.test(s || "");
const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);
const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);

/* ───── 기간 ───── */
const forced = (() => {
  try {
    const q = new URLSearchParams(location.search).get("bio");
    if (q === "off") sessionStorage.removeItem("bio-force");
    else if (["on", "after"].includes(q)) sessionStorage.setItem("bio-force", q);
    return sessionStorage.getItem("bio-force");
  } catch (e) { return null; }
})();
function status() {
  if (forced) return forced;
  const t = TS.today();
  if (t < BIO.start) return "none";
  if (t <= BIO.end) return "on";
  if (t <= addDays(BIO.end, BIO.afterDays)) return "after";
  return "none";
}
const isOn = () => status() === "on";
const shopOpen = () => isOn() || (status() === "after" && (forced === "after" || TS.today() <= addDays(BIO.end, BIO.shopDays)));
function phase(d) {
  if (d > BIO.exam) return "after";
  if (d === BIO.exam) return "exam";
  if (d >= BIO.camp.start) return "camp";
  if (d > plan().studyEnd) return "review";
  return "study";
}

/* ───── 상태 ───── */
function ev() {
  const s = S();
  if (!s.ev) s.ev = {};
  if (!s.ev[BIO.id]) s.ev[BIO.id] = { charm: 0, earned: 0, stamps: [], daily: { d: "" }, claimed: {}, once: [], bought: {}, total: 0, frac: 0, prog: {}, done: {}, camp: {}, plan: null };
  const e = s.ev[BIO.id];
  if (e.daily.d !== TS.today()) e.daily = { d: TS.today(), plan: 0, note: 0, prob: 0, bio: 0, doneIds: [] };
  return e;
}
function plan() {
  const e = ev();
  if (!e.plan) { const t = TS.today(); e.plan = { start: t < BIO.start ? BIO.start : t, studyEnd: BIO.studyEnd, wk: 180, we: 300, ratio: 55, off: {}, ch: {}, saved: false }; }
  return e.plan;
}
function give(n) {
  if (!isOn() || n <= 0) return 0;
  const e = ev(); e.charm += n; e.earned += n;
  return n;
}
// 장 상태: 시간 가중치
const CH_ST = [["new", "새로 공부", 1], ["weak", "약함 ⚠️", 1.3], ["rev", "복습만", 0.6], ["ok", "자신 있음", 0.3], ["skip", "건너뜀", 0]];
const FAC = Object.fromEntries(CH_ST.map(([k, , f]) => [k, f]));
const BUFFER = 0.9; // 하루 시간의 90%만 채워서 계획 → 조금 못 해도 바로 밀리지 않게
const cap = (d) => { const p = plan(); return p.off[d] != null ? p.off[d] : isWeekend(d) ? p.we : p.wk; };

/* ───── 시간 배분: 장마다 노트·문제 목표 시간 ───── */
let memo = { k: "", v: null };
function targets() {
  const p = plan(), key = JSON.stringify([p.start, p.studyEnd, p.wk, p.we, p.ratio, p.off, p.ch]);
  if (memo.k === key) return memo.v;
  const studyCap = dayRange(p.start, p.studyEnd).reduce((s, d) => s + cap(d), 0) * BUFFER;
  const revCap = dayRange(addDays(p.studyEnd, 1), addDays(BIO.camp.start, -1)).reduce((s, d) => s + cap(d), 0) * BUFFER;
  const w = BIO_CH.map((c, i) => c[1] * (FAC[p.ch[i + 1]] ?? 1));
  const W = w.reduce((a, b) => a + b, 0) || 1, k = studyCap / W, r = p.ratio / 100;
  const T = {};
  w.forEach((x, i) => { if (!x) return; T["N" + (i + 1)] = r5(Math.max(10, x * k * r)); T["P" + (i + 1)] = r5(Math.max(10, x * k * (1 - r))); });
  const uw = BIO_UNITS.map((u) => w.slice(u.from - 1, u.to).reduce((a, b) => a + b, 0)), UW = uw.reduce((a, b) => a + b, 0) || 1;
  if (revCap > 0) BIO_UNITS.forEach((u, j) => { if (uw[j]) T["R" + (j + 1)] = r5(Math.max(15, (revCap * uw[j]) / UW)); });
  memo = { k: key, v: T };
  return T;
}
// 순서: 노트가 한 장 앞서 가고 문제가 뒤따라감 (N1, N2, P1, N3, P2 …) → 단원 총복습
function order() {
  const T = targets(), chs = BIO_CH.map((_, i) => i + 1).filter((n) => T["N" + n]), ids = [];
  chs.forEach((n, i) => { ids.push("N" + n); if (i) ids.push("P" + chs[i - 1]); });
  if (chs.length) ids.push("P" + chs[chs.length - 1]);
  BIO_UNITS.forEach((u, j) => { if (T["R" + (j + 1)]) ids.push("R" + (j + 1)); });
  return ids;
}
const leftOf = (id) => { const e = ev(), T = targets(); return e.done[id] || !T[id] ? 0 : Math.max(0, T[id] - (e.prog[id] || 0)); };
// 오늘부터 캠프 전날까지 날짜별로 채움 (오늘은 이미 한 시간만큼 뺌)
function schedule() {
  const e = ev(), p = plan(), t = TS.today();
  const from = t > p.start ? t : p.start, to = addDays(BIO.camp.start, -1);
  const q = order().map((id) => ({ id, left: leftOf(id) })).filter((x) => x.left > 0);
  const need = q.reduce((s, x) => s + x.left, 0);
  const days = {}; let qi = 0, avail = 0;
  for (const d of dayRange(from, to)) {
    let c = cap(d);
    if (d === t) c = Math.max(0, c - e.daily.plan);
    avail += c;
    const list = [];
    while (qi < q.length && c >= 10) {
      const x = q[qi]; let m = Math.min(x.left, c);
      if (x.left - m > 0 && x.left - m < 15) m = x.left; // 15분 안 되는 자투리는 남기지 않음
      list.push({ id: x.id, min: m });
      x.left -= m; c -= m; if (x.left <= 0) qi++;
    }
    days[d] = list;
  }
  const over = q.slice(qi).reduce((s, x) => s + x.left, 0);
  return { days, need, avail, over, from, to };
}
function label(id, long) {
  const k = id[0], n = +id.slice(1);
  if (k === "R") { const u = BIO_UNITS[n - 1]; return long ? `${u.n} ${u.name} 총복습 (${u.from}~${u.to}장)` : `${u.n} 총복습`; }
  return long ? `${n}장 ${BIO_CH[n - 1][0]}` : `${n}장 ${k === "N" ? "노트" : "문제"}`;
}
const KIND = { N: ["📝", "노트필기", "kn"], P: ["✏️", "문제풀이", "kp"], R: ["🔁", "총복습", "kr"] };
const chDone = (n) => { const e = ev(), T = targets(); return !T["N" + n] || (e.done["N" + n] && e.done["P" + n]); };

/* ───── 기록 ───── */
function logMin(id, min) {
  const e = ev(), T = targets();
  if (!T[id]) return false;
  e.prog[id] = (e.prog[id] || 0) + min;
  e.daily.plan += min;
  if (id[0] === "N") e.daily.note += min; else e.daily.prob += min;
  if (!e.done[id] && e.prog[id] >= T[id]) { complete(id, true); return true; }
  return false;
}
function complete(id, quiet) {
  const e = ev();
  if (e.done[id]) return;
  e.done[id] = true; e.daily.doneIds.push(id);
  let got = give(BIO.taskCoin);
  const k = id[0], n = +id.slice(1);
  if (k !== "R" && e.done["N" + n] && e.done["P" + n]) got += give(BIO.chapterCoin);
  TS.sfx("coin");
  if (!quiet || got) TS.toast(`✅ ${label(id)} 끝!${got ? ` ${BIO.coin.icon} +${got}` : ""}`);
  if (k !== "R" && chDone(n)) { const u = BIO_UNITS.find((x) => n >= x.from && n <= x.to); if (u && unitProg(u) >= unitGoal(u)) { TS.confetti(80); TS.toast(`🎉 ${u.n} ${u.name} 완주! 미션 보상을 받아요`); } }
  TS.save();
}
function undo(id) {
  const e = ev();
  if (!e.done[id]) return;
  e.done[id] = false;
  e.daily.doneIds = e.daily.doneIds.filter((x) => x !== id);
  if (isOn()) { const back = Math.min(e.charm, BIO.taskCoin); e.charm -= back; e.earned -= back; }
  TS.save();
}
const todayList = () => (schedule().days[TS.today()] || []).filter((x) => !ev().done[x.id]);
function nextTask() {
  const t = todayList()[0];
  if (t) return t.id;
  return order().find((id) => leftOf(id) > 0) || "";
}
function bioSubject() {
  const s = S().settings, hit = s.subjects.find(isBioSubj);
  if (hit) return hit;
  s.subjects.push("생명"); TS.save();
  return "생명";
}
function startTask(id) {
  const t = S().timer;
  if (t.running || t.remain) { TS.toast("타이머가 이미 진행 중이에요 — 끝나거나 그만둔 뒤에 눌러 주세요"); return TS.go("timer"); }
  t.mode = "focus"; t.subject = bioSubject(); t.tag = "bio:" + id; t.todoId = "";
  TS.save(); TS.go("timer");
  TS.timer.start();
  TS.toast(`🧬 ${label(id)} 집중 시작!`);
}

/* ───── 집중 · 보상 연결 ───── */
if (typeof BALANCE !== "undefined") BALANCE.exempt = (subj) => isOn() && isBioSubj(subj);
TS.rewardHooks.push((rw) => {
  if (!isOn() || !isBioSubj(rw.subject)) return;
  rw.eff *= BIO.focusBonus;
  rw.notes.push(`🧬 올림피아드 ×${BIO.focusBonus}`);
});
TS.on("focus", ({ min, tag, subject, extras }) => {
  if (!isOn() || !isBioSubj(subject)) return;
  const e = ev();
  e.daily.bio += min; e.total += min;
  e.frac = (e.frac || 0) + min;
  const c = Math.floor(e.frac / BIO.coinPerMin); e.frac -= c * BIO.coinPerMin;
  if (give(c)) extras.push(`${BIO.coin.icon} +${c}`);
  if (plan().saved && phase(TS.today()) !== "camp" && phase(TS.today()) !== "exam") {
    let id = tag && tag.startsWith("bio:") ? tag.slice(4) : "";
    if (!id || e.done[id] || !targets()[id]) id = nextTask();
    // 그 일을 다 채우고 남은 시간은 다음 일로 이어서 (한 번 집중하는 동안 다음 장으로 넘어간 것으로)
    let rest = min, guard = 0;
    while (id && rest > 0 && guard++ < 20) {
      const l = leftOf(id), take = l > 0 ? Math.min(l, rest) : rest;
      const fin = logMin(id, take);
      extras.push(`📚 ${label(id)} +${take}분${fin ? " ✅" : ""}`);
      rest -= take;
      if (rest > 0) { const nx = nextTask(); if (!nx || nx === id) { logMin(id, rest); break; } id = nx; }
    }
  }
  TS.save();
});
window.BioEvent = { label: (tag) => (tag && tag.startsWith("bio:") ? label(tag.slice(4)) : ""), isOn, status };
TS.lineHooks.push((c, kind) => {
  if (!isOn()) return [];
  const ph = phase(TS.today());
  const set = ph === "exam" ? BIO.examLines : ph === "camp" ? BIO.campLines : ph === "review" ? { ...BIO.lines, idle: BIO.reviewLines.idle.concat(BIO.lines.idle) } : BIO.lines;
  return set[kind] || [];
});

/* 출석 도장 */
function stampCheck() {
  if (!isOn() || !S().started) return;
  const e = ev(), t = TS.today();
  if (e.stamps.includes(t) || e.stamps.length >= BIO.stamps.length) return;
  e.stamps.push(t);
  const st = BIO.stamps[e.stamps.length - 1], r = st.reward;
  if (r.elif) TS.addElif(r.elif);
  if (r.candy) TS.addCandy(r.candy);
  if (r.coin) give(r.coin);
  const drop = r.item ? TS.randomItem(r.item, S().partner) : null;
  if (drop) TS.addItem(drop.id);
  TS.save();
  TS.sfx("level"); TS.confetti(60);
  TS.modal(`<h2>🧬 올림피아드 출석!</h2>
    <p><b>${esc(BIO.title)}</b> ${st.label} 출석!</p>
    <div class="stamp-row">${BIO.stamps.map((x, i) => `<div class="stamp bio ${i < e.stamps.length ? "on" : ""}"><span>${i < e.stamps.length ? "🧬" : i + 1}</span><small>${x.label}</small></div>`).join("")}</div>
    <div class="reward-row"><span class="reward-chip">🎁 ${esc(st.text)}</span>${drop ? TS.itemChip(drop.id) : ""}</div>
    <div class="modal-actions"><button class="btn white" data-close>닫기</button><button class="btn mint" data-close data-go="olymp">플래너 열기</button></div>`);
}
TS.on("start", stampCheck);

/* ───── 미션 ───── */
const unitGoal = (u) => u.to - u.from + 1;
const unitProg = (u) => { let n = 0; for (let c = u.from; c <= u.to; c++) if (chDone(c)) n++; return n; };
const allN = () => BIO_CH.filter((_, i) => { const T = targets(); return !T["N" + (i + 1)] || ev().done["N" + (i + 1)]; }).length;
const allP = () => BIO_CH.filter((_, i) => { const T = targets(); return !T["P" + (i + 1)] || ev().done["P" + (i + 1)]; }).length;
const ONCE = [
  { id: "setup", title: "플래너로 캠프까지 계획 세우기", goal: 1, coin: 20, prog: () => (plan().saved ? 1 : 0) },
  ...BIO_UNITS.map((u, j) => ({ id: "u" + (j + 1), title: `${u.n} ${u.name} (${u.from}~${u.to}장) 노트·문제 완주`, goal: unitGoal(u), coin: 30, prog: () => unitProg(u) })),
  { id: "allN", title: "캠벨 56장 노트필기 완주", goal: 56, coin: 100, prog: allN },
  { id: "allP", title: "캠벨 56장 문제풀이 완주", goal: 56, coin: 100, prog: allP },
  { id: "t3000", title: "생명 집중 누적 3,000분", goal: 3000, coin: 80, prog: () => ev().total },
];
function dailyProg(m) {
  const e = ev();
  if (m.id === "plan") { const ph = phase(TS.today()); return (ph === "study" || ph === "review") && plan().saved && e.daily.plan > 0 && !todayList().length ? 1 : 0; }
  return e.daily[m.id] || 0;
}
const dailyList = () => BIO.daily.filter((m) => m.id !== "plan" || ["study", "review"].includes(phase(TS.today())));
const dailyClaimed = (m) => (ev().claimed[TS.today()] || []).includes(m.id);
const dailyReady = (m) => isOn() && !dailyClaimed(m) && dailyProg(m) >= m.goal;
const onceReady = (m) => shopOpen() && !ev().once.includes(m.id) && m.prog() >= m.goal;
const readyCount = () => dailyList().filter(dailyReady).length + ONCE.filter(onceReady).length;

/* ───── 화면 ───── */
let pane = "";
const P = () => $("bio-pane");
function hero() {
  const st = status(), e = ev(), t = TS.today(), ph = phase(t);
  const dc = dayDiff(BIO.camp.start), dx = dayDiff(BIO.exam);
  const msg = st === "after" ? (shopOpen() ? "이벤트 종료 · 상점 교환 기간" : "이벤트 종료")
    : ph === "exam" ? "오늘 시험! 준비한 만큼 다 보여 줘요 💪" : ph === "camp" ? `🏕 캠프 중 · 시험 D-${dx}`
    : ph === "review" ? `🔁 총복습 기간 · 캠프 D-${dc}` : `캠프 D-${dc} · 시험 D-${dx}`;
  return `<div class="ev-hero bio-hero">
    <div class="ev-hero-text">
      <span class="ev-tag">기간 한정 이벤트</span>
      <h2 class="ev-title">🧬 ${esc(BIO.title)}</h2>
      <p class="ev-sub">${esc(BIO.sub)}</p>
      <p class="ev-period">🏕 캠프 ${fmtDate(BIO.camp.start)} ~ ${fmtDate(BIO.camp.end)} · 시험 ${fmtDate(BIO.exam)}</p>
      <p class="ev-exam bio">${msg}</p>
      <div class="ev-chips">
        <span class="ev-coin">${BIO.coin.icon} ${esc(BIO.coin.name)} <b>${e.charm.toLocaleString()}</b></span>
        ${st === "on" ? `<span class="ev-bonus">🧬 생명 집중 보상 ×${BIO.focusBonus}</span><span class="ev-bonus">🔋 생명 피로 없음</span><span class="ev-bonus">${BIO.coin.icon} 생명 ${BIO.coinPerMin}분 = 1</span>` : ""}
      </div>
    </div>
    <div class="ev-cast">${BIO.cast.map((id, i) => `<img src="${TS.portrait(TS.SADO_MAP[id])}" onerror="this.src='${TS.chibiSrc(TS.SADO_MAP[id])}'" style="--r:${[-8, 0, 8][i]}deg" alt="">`).join("")}
      <span class="ev-cast-say">캠벨 정복하러 가자!</span></div>
  </div>`;
}
const PANES = [["plan", "📚 플래너"], ["mission", "🎯 미션"], ["stamp", "💌 출석"], ["shop", "🛍️ 상점"]];
function render() {
  const el = $("view-olymp");
  if (!el) return;
  if (!pane) pane = status() === "after" ? (shopOpen() ? "shop" : "stamp") : "plan";
  const rc = readyCount();
  el.innerHTML = `${hero()}
    <div class="seg ev-seg">${PANES.map(([k, l]) => `<button data-bpp="${k}" class="${k === pane ? "on" : ""}">${l}${k === "mission" && rc ? '<em class="dot"></em>' : ""}</button>`).join("")}</div>
    <div id="bio-pane"></div>`;
  el.querySelectorAll("[data-bpp]").forEach((b) => (b.onclick = () => { pane = b.dataset.bpp; TS.sfx("click"); render(); }));
  ({ plan: panePlan, mission: paneMission, stamp: paneStamp, shop: paneShop }[pane] || panePlan)();
}
TS.views.olymp = render;

/* 📚 플래너 */
let openSet = null, openUnits = {}, showAll = false;
function panePlan() {
  const e = ev(), p = plan(), T = targets(), t = TS.today(), ph = phase(t);
  const sc = schedule();
  const nDone = allN(), pDone = allP(), rIds = Object.keys(T).filter((k) => k[0] === "R"), rDone = rIds.filter((k) => e.done[k]).length;
  const total = Object.keys(T).reduce((s, k) => s + T[k], 0), doneMin = Object.keys(T).reduce((s, k) => s + (e.done[k] ? T[k] : Math.min(T[k], e.prog[k] || 0)), 0);
  const restDays = dayRange(sc.from, sc.to).filter((d) => cap(d) > 0).length || 1;
  const pace = !p.saved || !["study", "review"].includes(ph) ? "" : sc.over > 0
    ? `<span class="bp-pace bad">⚠️ 캠프 전까지 ${hm(sc.over)} 모자라요 — 하루 ${hm(r5(sc.over / restDays))} 더 하거나, 아래 장 목록에서 몇 장을 ‘복습만·자신 있음’으로 바꿔 보세요</span>`
    : sc.avail - sc.need > sc.avail * 0.15 ? `<span class="bp-pace good">🌿 여유 있어요 — 캠프 전까지 ${hm(sc.avail - sc.need)} 남아요</span>`
    : `<span class="bp-pace ok">👍 계획대로 가고 있어요</span>`;
  if (openSet === null) openSet = !p.saved;
  const bar = (a, b) => `<span class="bar"><i style="width:${b ? Math.min(100, (a / b) * 100) : 0}%"></i></span>`;
  P().innerHTML = `
    ${!p.saved ? `<p class="ev-lock">📚 먼저 아래 <b>⚙️ 계획 설정</b>에서 하루 공부 시간과 노트:문제 비율을 정하고 <b>계획 짜기</b>를 눌러 주세요. 캠벨 56장을 캠프 전까지 날짜별로 나눠 드려요.</p>` : ""}
    <div class="card bp-sum">
      <div class="bp-stat"><b>📝 노트필기</b><span>${nDone} / 56장</span>${bar(nDone, 56)}</div>
      <div class="bp-stat"><b>✏️ 문제풀이</b><span>${pDone} / 56장</span>${bar(pDone, 56)}</div>
      <div class="bp-stat"><b>🔁 총복습</b><span>${rDone} / ${rIds.length}단원</span>${bar(rDone, rIds.length)}</div>
      <div class="bp-stat"><b>⏱ 전체 진도</b><span>${hm(doneMin)} / ${hm(total)}</span>${bar(doneMin, total)}</div>
      ${pace ? `<div class="bp-pacebox">${pace}</div>` : ""}
    </div>
    ${todayCard(sc, ph)}
    ${calCard(sc)}
    ${setCard()}
    ${chCard()}`;
  bindPlan();
}
function taskRow(id, min, done) {
  const e = ev(), T = targets(), [ic, kind, cls] = KIND[id[0]], pr = Math.min(T[id] || 0, e.prog[id] || 0);
  return `<li class="bp-task ${cls} ${done ? "done" : ""}">
    <span class="bp-k">${ic} ${kind}</span>
    <div class="bp-tx"><b>${esc(label(id, true))}</b>
      <small><em class="bp-km">${ic} ${kind} · </em>${done ? "✅ 끝!" : `오늘 ${hm(min)}`} · 진행 ${pr}/${T[id] || 0}분</small>
      <span class="bar"><i style="width:${T[id] ? (done ? 100 : (pr / T[id]) * 100) : 0}%"></i></span></div>
    <div class="bp-act">${done ? `<button class="btn small white" data-bp-undo="${id}" title="끝낸 걸 되돌리기">↺</button>`
      : `<button class="btn small mint" data-bp-start="${id}" title="생명 과목으로 집중 시작 (이 일에 시간이 쌓여요)">▶ 집중</button><button class="btn small white" data-bp-log="${id}" title="타이머 없이 한 시간 적기">＋시간</button><button class="btn small yellow" data-bp-done="${id}" title="다 했어요">✓</button>`}</div></li>`;
}
function todayCard(sc, ph) {
  const e = ev(), t = TS.today(), p = plan();
  if (!p.saved) return "";
  if (ph === "camp" || ph === "exam") {
    const weak = BIO_CH.map((c, i) => i + 1).filter((n) => p.ch[n] === "weak" || !chDone(n));
    return `<div class="card bp-today"><h3 class="card-title">${ph === "exam" ? "🔥 오늘은 시험 날!" : "🏕 캠프 중 — 자기 전에 훑어볼 것"}</h3>
      <p class="hint" style="margin:0 0 8px">${ph === "exam" ? "모르는 문제는 넘기고, 아는 문제부터 확실히! 아래는 마지막으로 눈에 담아 둘 장이에요." : "캠프 수업이 먼저예요. 약하다고 표시했거나 아직 덜 끝낸 장을 짧게 훑어봐요."}</p>
      ${weak.length ? `<div class="bp-chk">${weak.map((n) => `<label><input type="checkbox" data-bp-camp="${n}" ${e.camp[t + ":" + n] ? "checked" : ""}> ${n}장 ${esc(BIO_CH[n - 1][0])}${p.ch[n] === "weak" ? " ⚠️" : ""}</label>`).join("")}</div>` : `<p>전부 끝냈어요! 푹 자고 컨디션 챙기기 💤</p>`}</div>`;
  }
  if (ph === "after") return "";
  const list = sc.days[t] || [], doneToday = e.daily.doneIds;
  const planned = list.reduce((s, x) => s + x.min, 0);
  return `<div class="card bp-today"><h3 class="card-title">📌 오늘 할 일 <span class="hint" style="margin:0 0 0 auto">오늘 ${hm(cap(t))} 계획 · 한 시간 ${hm(e.daily.plan)}</span></h3>
    ${cap(t) === 0 ? `<p class="hint">오늘은 쉬는 날로 정했어요. 쉬는 것도 계획이에요 🌙</p>` : ""}
    <ul class="bp-list">${doneToday.map((id) => taskRow(id, 0, true)).join("")}${list.slice(0, showAll ? 99 : 6).map((x) => taskRow(x.id, x.min, false)).join("")}</ul>
    ${list.length > 6 ? `<button class="btn white small bp-more" data-bp-more>${showAll ? "접기 ▲" : `나머지 ${list.length - 6}개 더 보기 ▼ (${hm(list.slice(6).reduce((s, x) => s + x.min, 0))})`}</button>` : ""}
    ${!list.length && cap(t) > 0 ? `<p class="bp-clear">🎉 오늘 계획 끝! 더 하고 싶으면 내일 분량을 미리 당겨도 돼요 (생명 과목으로 집중하면 다음 일에 쌓여요)</p>` : planned ? `<p class="hint" style="margin:6px 0 0">💡 생명 과목으로 집중하면 위에서부터 차례로 시간이 쌓여요. 다른 일을 먼저 하려면 그 줄의 ▶ 를 눌러요.</p>` : ""}</div>`;
}
function calCard(sc) {
  const p = plan();
  if (!p.saved) return "";
  const t = TS.today(), rows = [];
  for (const d of dayRange(sc.from, BIO.exam)) {
    const ph = phase(d), list = sc.days[d] || [];
    const tag = { study: "", review: '<em class="bp-ph review">총복습</em>', camp: '<em class="bp-ph camp">🏕 캠프</em>', exam: '<em class="bp-ph exam">🔥 시험</em>' }[ph] || "";
    const chips = ph === "camp" || ph === "exam" ? "" : list.map((x) => `<span class="bp-chip ${KIND[x.id[0]][2]}">${esc(label(x.id))} ${x.min}′</span>`).join("") || (cap(d) ? '<span class="bp-none">비어 있음</span>' : '<span class="bp-none">쉬는 날</span>');
    rows.push(`<div class="bp-day ${d === t ? "today" : ""} ${isWeekend(d) ? "we" : ""}" ${ph === "study" || ph === "review" ? `data-bp-day="${d}"` : ""}>
      <span class="bp-date">${fmtDate(d)}${d === t ? " <b>오늘</b>" : ""}</span>${tag}
      ${ph === "study" || ph === "review" ? `<span class="bp-cap">${hm(cap(d))}</span>` : ""}
      <div class="bp-chips">${chips}</div></div>`);
  }
  return `<details class="card bp-cal" ${p.saved ? "open" : ""}><summary class="card-title">🗓 날짜별 계획 <span class="hint" style="margin:0 0 0 auto">날짜를 누르면 그날 공부 시간을 바꿀 수 있어요</span></summary>
    <div class="bp-days">${rows.join("")}</div></details>`;
}
function setCard() {
  const p = plan();
  return `<details class="card bp-set" ${openSet ? "open" : ""}><summary class="card-title">⚙️ 계획 설정</summary>
    <div class="bp-form">
      <label>시작일 <input type="date" id="bp-start" value="${p.start}" min="${BIO.start}" max="${addDays(BIO.camp.start, -2)}"></label>
      <label>본 학습 마감 <input type="date" id="bp-end" value="${p.studyEnd}" min="${BIO.start}" max="${addDays(BIO.camp.start, -1)}"><small>그다음 날부터 캠프 전날(${fmtDate(addDays(BIO.camp.start, -1))})까지 단원별 총복습</small></label>
      <label>평일 하루 <input type="number" id="bp-wk" value="${p.wk}" min="0" max="900" step="10"> 분</label>
      <label>주말 하루 <input type="number" id="bp-we" value="${p.we}" min="0" max="900" step="10"> 분</label>
      <label class="bp-ratio">노트필기 <b id="bp-rn">${p.ratio}%</b> : 문제풀이 <b id="bp-rp">${100 - p.ratio}%</b>
        <input type="range" id="bp-ratio" min="20" max="80" step="5" value="${p.ratio}"></label>
    </div>
    <p class="hint">장마다 쪽수에 맞춰 시간을 나누고(하루 시간의 90%만 채워서 조금 못 해도 버틸 수 있게), 노트가 한 장 앞서 가고 그 장의 문제가 뒤따라오는 순서로 날짜에 배치해요. 못 한 건 다음 날부터 자동으로 다시 배치돼요.</p>
    <div class="modal-actions" style="justify-content:flex-start"><button class="btn pink" id="bp-save">${p.saved ? "💾 바꾼 설정으로 다시 짜기" : "📚 계획 짜기"}</button></div></details>`;
}
function chCard() {
  const p = plan(), e = ev(), T = targets();
  const opt = (n) => CH_ST.map(([k, l]) => `<option value="${k}" ${(p.ch[n] || "new") === k ? "selected" : ""}>${l}</option>`).join("");
  const mini = (id) => (T[id] ? `<span class="bp-mini ${e.done[id] ? "ok" : ""}" title="${id[0] === "N" ? "노트" : "문제"} ${Math.min(T[id], e.prog[id] || 0)}/${T[id]}분"><b>${id[0] === "N" ? "📝" : "✏️"}</b><i style="width:${e.done[id] ? 100 : Math.min(100, ((e.prog[id] || 0) / T[id]) * 100)}%"></i><em>${T[id]}′</em></span>` : "");
  return `<div class="card bp-chs"><h3 class="card-title">📗 캠벨 1~56장 <span class="hint" style="margin:0 0 0 auto">약한 장은 ‘약함’, 아는 장은 ‘복습만·자신 있음’으로 바꾸면 시간이 다시 나뉘어요</span></h3>
    ${BIO_UNITS.map((u, j) => `<details class="bp-unit" data-bp-unit="${j}" ${openUnits[j] ? "open" : ""}><summary><b>${u.n} ${esc(u.name)}</b> <small>${u.from}~${u.to}장 · 완주 ${unitProg(u)}/${unitGoal(u)}${T["R" + (j + 1)] ? ` · 총복습 ${e.done["R" + (j + 1)] ? "✅" : T["R" + (j + 1)] + "′"}` : ""}</small></summary>
      ${Array.from({ length: unitGoal(u) }, (_, k) => u.from + k).map((n) => `<div class="bp-ch ${chDone(n) ? "fin" : ""}">
        <span class="bp-cn">${n}</span><span class="bp-ct">${esc(BIO_CH[n - 1][0])}</span>
        <select data-bp-st="${n}">${opt(n)}</select>
        <span class="bp-minis">${mini("N" + n)}${mini("P" + n)}</span></div>`).join("")}</details>`).join("")}</div>`;
}
function bindPlan() {
  const root = P(), e = ev(), p = plan();
  const q = (s) => root.querySelector(s);
  root.querySelectorAll("[data-bp-start]").forEach((b) => (b.onclick = () => startTask(b.dataset.bpStart)));
  root.querySelectorAll("[data-bp-done]").forEach((b) => (b.onclick = () => { complete(b.dataset.bpDone); TS.refresh(); }));
  root.querySelectorAll("[data-bp-undo]").forEach((b) => (b.onclick = () => { undo(b.dataset.bpUndo); TS.refresh(); }));
  root.querySelectorAll("[data-bp-log]").forEach((b) => (b.onclick = () => logModal(b.dataset.bpLog)));
  root.querySelectorAll("[data-bp-day]").forEach((b) => (b.onclick = () => dayModal(b.dataset.bpDay)));
  const more = q("[data-bp-more]"); if (more) more.onclick = () => { showAll = !showAll; panePlan(); };
  root.querySelectorAll("[data-bp-camp]").forEach((b) => (b.onchange = () => { e.camp[TS.today() + ":" + b.dataset.bpCamp] = b.checked; TS.save(); }));
  root.querySelectorAll("[data-bp-st]").forEach((s) => (s.onchange = () => { p.ch[s.dataset.bpSt] = s.value; if (s.value === "new") delete p.ch[s.dataset.bpSt]; TS.save(); render(); }));
  root.querySelectorAll("[data-bp-unit]").forEach((d) => d.addEventListener("toggle", () => { openUnits[d.dataset.bpUnit] = d.open; }));
  const set = q(".bp-set"); if (set) set.addEventListener("toggle", () => { openSet = set.open; });
  const ratio = q("#bp-ratio");
  if (ratio) ratio.oninput = () => { q("#bp-rn").textContent = ratio.value + "%"; q("#bp-rp").textContent = 100 - ratio.value + "%"; };
  const save = q("#bp-save");
  if (save) save.onclick = () => {
    const st = q("#bp-start").value, en = q("#bp-end").value, wk = +q("#bp-wk").value, we = +q("#bp-we").value;
    if (!st || !en || en < st) return TS.toast("마감일은 시작일보다 뒤여야 해요");
    if (en >= BIO.camp.start) return TS.toast(`본 학습 마감은 캠프(${fmtDate(BIO.camp.start)}) 전이어야 해요`);
    if (!(wk >= 0 && we >= 0) || (!wk && !we)) return TS.toast("하루 공부 시간을 적어 주세요");
    const first = !p.saved;
    Object.assign(p, { start: st, studyEnd: en, wk: Math.min(900, Math.round(wk)), we: Math.min(900, Math.round(we)), ratio: +ratio.value, saved: true });
    openSet = false;
    TS.save(); TS.sfx("level");
    TS.toast(first ? "📚 계획을 짰어요! 오늘 할 일부터 시작해요" : "💾 바꾼 설정으로 다시 나눴어요");
    if (first) TS.confetti(60);
    TS.refresh();
  };
}
function logModal(id) {
  TS.modal(`<h2>＋ 시간 적기</h2><p><b>${esc(label(id, true))}</b> · ${KIND[id[0]][1]}</p>
    <p class="hint">타이머 없이 공부한 시간을 적어요. (진도에만 쌓이고 DNA 조각·엘리프는 집중 타이머로 할 때만 받아요)</p>
    <div class="bp-quick">${[15, 30, 45, 60, 90].map((m) => `<button class="btn white small" data-bp-q="${m}">${m}분</button>`).join("")}</div>
    <label class="bp-form" style="display:block;margin-top:8px">직접 <input type="number" id="bp-logm" min="5" max="600" step="5" value="30"> 분</label>
    <div class="modal-actions"><button class="btn white" data-close>취소</button><button class="btn pink" id="bp-logok">적기</button></div>`, (el, close) => {
    const inp = el.querySelector("#bp-logm");
    el.querySelectorAll("[data-bp-q]").forEach((b) => (b.onclick = () => { inp.value = b.dataset.bpQ; }));
    el.querySelector("#bp-logok").onclick = () => {
      const m = Math.round(+inp.value);
      if (!(m > 0 && m <= 600)) return TS.toast("5~600분 사이로 적어 주세요");
      const fin = logMin(id, m);
      TS.save(); close(); TS.toast(`📚 ${label(id)} +${m}분${fin ? " — 끝!" : ""}`); TS.refresh();
    };
  });
}
function dayModal(d) {
  const p = plan(), base = isWeekend(d) ? p.we : p.wk;
  TS.modal(`<h2>🗓 ${fmtDate(d)} 공부 시간</h2>
    <p class="hint">이날만 따로 정해요. 0분 = 쉬는 날 (계획이 다른 날로 나뉘어 가요)</p>
    <label class="bp-form" style="display:block"><input type="number" id="bp-dm" min="0" max="900" step="10" value="${cap(d)}"> 분 <small>(기본 ${hm(base)})</small></label>
    <div class="modal-actions"><button class="btn white" id="bp-dreset">기본으로</button><button class="btn white" id="bp-doff">쉬는 날</button><button class="btn pink" id="bp-dok">저장</button></div>`, (el, close) => {
    const done = () => { TS.save(); close(); TS.refresh(); };
    el.querySelector("#bp-dreset").onclick = () => { delete p.off[d]; done(); };
    el.querySelector("#bp-doff").onclick = () => { p.off[d] = 0; done(); };
    el.querySelector("#bp-dok").onclick = () => { const m = Math.round(+el.querySelector("#bp-dm").value); if (!(m >= 0 && m <= 900)) return TS.toast("0~900분"); if (m === base) delete p.off[d]; else p.off[d] = m; done(); };
  });
}

/* 🎯 미션 */
function missionHTML(m, prog, ready, done, key) {
  const pg = Math.min(m.goal, prog);
  return `<div class="quest ${done ? "claimed" : ""} ${ready ? "ready" : ""}">
    <div><div class="quest-title">${esc(m.title)}</div><div class="quest-rw"><span>${BIO.coin.icon} ${m.coin}</span></div></div>
    <span class="bar"><i style="width:${(pg / m.goal) * 100}%"></i></span><span class="quest-prog">${pg.toLocaleString()} / ${m.goal.toLocaleString()}</span>
    <button class="btn small ${ready ? "yellow" : "white"}" data-bp-claim="${key}" ${ready ? "" : "disabled"}>${done ? "완료" : ready ? "받기!" : status() === "after" ? "종료" : "진행 중"}</button></div>`;
}
function paneMission() {
  const ended = status() === "after";
  P().innerHTML = `${ended ? `<p class="ev-lock">⏰ 이벤트는 ${fmtDate(BIO.end)}에 끝났어요. ${shopOpen() ? `아직 안 받은 기간 미션 보상은 받을 수 있고, DNA 조각은 ${fmtDate(addDays(BIO.end, BIO.shopDays))}까지 상점에서 쓸 수 있어요.` : "참여해 주셔서 고마워요!"}</p>` : ""}
    ${ended ? "" : `<div class="card"><h3 class="card-title">📆 오늘의 미션 <span class="hint" style="margin:0 0 0 auto">매일 자정 초기화</span></h3>
      <div class="quest-list">${dailyList().map((m) => missionHTML(m, dailyProg(m), dailyReady(m), dailyClaimed(m), "d:" + m.id)).join("")}</div></div>`}
    <div class="card"><h3 class="card-title">🏁 기간 미션</h3>
      <div class="quest-list">${ONCE.map((m) => missionHTML(m, m.prog(), onceReady(m), ev().once.includes(m.id), "o:" + m.id)).join("")}</div></div>`;
  P().querySelectorAll("[data-bp-claim]").forEach((b) => (b.onclick = () => {
    const [k, id] = b.dataset.bpClaim.split(":"), e = ev();
    if (k === "d") {
      const m = BIO.daily.find((x) => x.id === id);
      if (!dailyReady(m)) return;
      (e.claimed[TS.today()] = e.claimed[TS.today()] || []).push(id);
      give(m.coin); TS.toast(`${BIO.coin.icon} ${m.title} — ${BIO.coin.name} +${m.coin}`);
    } else {
      const m = ONCE.find((x) => x.id === id);
      if (!onceReady(m)) return;
      e.once.push(id);
      e.charm += m.coin; e.earned += m.coin; // 교환 기간에도 받을 수 있게
      TS.toast(`${BIO.coin.icon} ${m.title} — ${BIO.coin.name} +${m.coin}`);
    }
    TS.sfx("coin"); TS.save(); TS.refresh();
  }));
}

/* 💌 출석 */
function paneStamp() {
  const e = ev();
  P().innerHTML = `<div class="card"><h3 class="card-title">💌 출석 도장 <span class="count">${e.stamps.length} / ${BIO.stamps.length}</span></h3>
    <div class="stamp-row big">${BIO.stamps.map((x, i) => `<div class="stamp bio ${i < e.stamps.length ? "on" : ""}"><span>${i < e.stamps.length ? "🧬" : i + 1}</span><small>${x.label}</small><em>${esc(x.text)}</em></div>`).join("")}</div>
    <p class="hint">이벤트 기간(${fmtDate(BIO.start)} ~ ${fmtDate(BIO.end)})에 접속한 날마다 도장이 하나씩 찍혀요. 7개 다 모으면 한정 칭호 「생명 개근러」!</p></div>`;
}

/* 🛍️ 상점 */
function boxIcon(rar) {
  const pick = ARTIFACTS.filter((x) => x.rarity === rar).slice(0, 3);
  return `<span class="box-stack r-${rar}">${pick.map((x) => TS.itemIcon(x)).join("")}</span>`;
}
function paneShop() {
  const e = ev(), open = shopOpen();
  P().innerHTML = `<div class="card"><h3 class="card-title">🛍️ 기간 한정 상점 <span class="ev-coin" style="margin-left:auto">${BIO.coin.icon} <b>${e.charm.toLocaleString()}</b></span></h3>
    <p class="hint" style="margin:0 0 12px">${open ? `상점은 ${fmtDate(addDays(BIO.end, BIO.shopDays))}까지 열려요. 한정 꾸미기는 이벤트가 끝나도 계속 쓸 수 있어요!` : "상점이 닫혔어요."}</p>
    <div class="shop-grid">${BIO.shop.map((it) => {
      const n = e.bought[it.id] || 0, sold = n >= it.limit;
      return `<div class="shop-item ${sold ? "sold" : ""}">
        <span class="si-icon">${it.icon === "💎" ? '<i class="ic-elif" style="width:34px;height:34px"></i>' : it.icon.startsWith("art:") ? boxIcon(it.icon.slice(4)) : it.icon}</span>
        <b>${esc(it.name)}</b>${it.desc ? `<small>${esc(it.desc)}</small>` : ""}
        <span class="si-limit">${sold ? "품절" : `남은 수량 ${it.limit - n}`}</span>
        <button class="btn small ${sold ? "white" : "pink"}" data-bp-buy="${it.id}" ${!open || sold || e.charm < it.cost ? "disabled" : ""}>${BIO.coin.icon} ${it.cost}</button></div>`;
    }).join("")}</div></div>`;
  P().querySelectorAll("[data-bp-buy]").forEach((b) => (b.onclick = () => buy(BIO.shop.find((x) => x.id === b.dataset.bpBuy))));
}
function buy(it) {
  const e = ev();
  if (!shopOpen() || e.charm < it.cost || (e.bought[it.id] || 0) >= it.limit) return;
  const finish = (msg) => { e.charm -= it.cost; e.bought[it.id] = (e.bought[it.id] || 0) + 1; TS.sfx("r2"); TS.toast(msg); TS.save(); TS.refresh(); };
  if (it.id === "elif") { TS.addElif(500); return finish("💎 엘리프 +500"); }
  if (it.id === "candy") { TS.addCandy(50); return finish("🍬 별사탕 +50"); }
  if (it.id.startsWith("box_")) {
    const got = TS.randomItem(it.id === "box_ssr" ? "SSR" : "SR", S().partner);
    TS.addItem(got.id); finish(`🎁 ${got.name} 획득!`);
    TS.modal(`<h2>🎁 상자 열기!</h2><div class="reward-row big">${TS.itemChip(got.id)}</div>
      <p class="hint">🎁 선물하기 → 🎒 가방에서 사도에게 줄 수 있어요</p>
      <div class="modal-actions"><button class="btn yellow" data-close>좋아!</button></div>`);
    return;
  }
  if (it.id === "snack") {
    const p = S().partner;
    if (window.Affection) window.Affection.gain(p, 100);
    TS.say("캠프 간식이다! 이거 먹고 올림피아드 금메달 따는 거예요!");
    return finish(`🧃 ${TS.SADO_MAP[p].name}에게 캠프 간식! 💗+100`);
  }
  if (it.id === "ssr") {
    const cand = SADO.filter((c) => c.rarity === 3 && !S().owned[c.id]);
    if (!cand.length) return TS.toast("이미 ★★★ 사도를 전부 갖고 있어요!");
    TS.modal(`<h2>🎫 ★★★ 사도 선택권</h2><p>영입할 사도를 골라주세요!</p>
      <div class="pick-grid">${cand.map((c) => `<button data-bp-ssr="${c.id}"><img src="${TS.chibiSrc(c)}" alt=""><span>${esc(c.name)}</span></button>`).join("")}</div>`,
      (el, close) => el.querySelectorAll("[data-bp-ssr]").forEach((bt) => (bt.onclick = () => {
        const c = TS.SADO_MAP[bt.dataset.bpSsr];
        S().owned[c.id] = { n: 1, emo: c.emote ? 1 : 0 };
        close(); TS.confetti(100); finish(`🎫 ${c.name} 영입!`);
      })));
    return;
  }
  const lb = { title: "칭호", frame: "프레임", theme: "테마", badge: "뱃지" }[it.id];
  finish(`${it.icon} 한정 ${lb} 획득! 프로필 꾸미기에서 장착하세요`);
}

/* ───── 탭 · 로비 배너 · 시작 화면 ───── */
function mountUI() {
  if ($("tab-olymp")) return;
  const tab = document.createElement("button");
  tab.dataset.view = "olymp"; tab.id = "tab-olymp"; tab.className = "tab-olymp hidden";
  tab.innerHTML = '<i>🧬</i><span>올림피아드</span><em class="dot hidden" id="dot-olymp"></em>';
  const after = $("tab-event") || document.querySelector('#tabs [data-view="lobby"]');
  if (after) after.after(tab);
  const sec = document.createElement("section"); sec.className = "view"; sec.id = "view-olymp";
  const evView = $("view-event"); if (evView) evView.after(sec);
  const bn = document.createElement("div"); bn.className = "ev-banner bio hidden"; bn.id = "olymp-banner";
  const evb = $("event-banner"); if (evb) evb.after(bn);
}
function renderBanner() {
  const el = $("olymp-banner"), st = status();
  if (!el) return;
  el.classList.toggle("hidden", st === "none");
  if (st === "none") return;
  const e = ev(), t = TS.today(), ph = phase(t), rc = readyCount();
  const left = plan().saved && (ph === "study" || ph === "review") ? todayList() : [];
  const line = st === "after" ? (shopOpen() ? "이벤트 종료 · 상점 교환 기간이에요" : "참여해 주셔서 고마워요!")
    : !plan().saved ? "플래너로 캠벨 56장 계획부터 세워요!"
    : ph === "exam" ? "오늘 시험! 준비한 만큼 다 보여 줘요 💪" : ph === "camp" ? `캠프 중 · 시험 D-${dayDiff(BIO.exam)}`
    : `캠프 D-${dayDiff(BIO.camp.start)} · 노트 ${allN()}/56 · 문제 ${allP()}/56 · 오늘 남은 일 ${left.length}개`;
  el.innerHTML = `<div class="evb-text"><span class="ev-tag">${st === "after" ? "종료" : ph === "camp" ? "🏕 캠프 중" : ph === "exam" ? "🔥 시험 날" : "진행 중"}</span>
      <b>🧬 ${esc(BIO.title)}</b><small>${line}</small></div>
    <span class="ev-coin">${BIO.coin.icon} <b>${e.charm}</b></span>
    <button class="btn mint" data-go="olymp">${rc ? `🎁 보상 ${rc}개` : "플래너 열기"}</button>`;
}
TS.on("refresh", () => {
  mountUI();
  const st = status(), tab = $("tab-olymp");
  if (tab) { tab.classList.toggle("hidden", st === "none"); const d = $("dot-olymp"); if (d) d.classList.toggle("hidden", !readyCount()); }
  if (TS.view === "lobby") renderBanner();
});
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountUI); else mountUI();
if (window.TitleScreen) {
  const orig = window.TitleScreen.show;
  window.TitleScreen.show = (done) => {
    orig(done);
    const t = $("title");
    if (!t || !isOn() || t.querySelector(".ttl-event")) return;
    const ph = phase(TS.today());
    const r = document.createElement("div");
    r.className = "ttl-event bio";
    r.innerHTML = `<span>${ph === "camp" ? "🏕 캠프 중" : ph === "exam" ? "🔥 오늘 시험" : "🧬 진행 중"}</span><b>🧬 ${esc(BIO.title)}</b><small>${ph === "exam" ? "교주님 화이팅!" : `캠프 D-${Math.max(0, dayDiff(BIO.camp.start))} · 시험 ${fmtDate(BIO.exam)}`}</small>`;
    t.appendChild(r);
  };
}
})();
