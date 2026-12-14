// 트릭컬 비서 빌드: 사이트 데이터 복사 → 아이콘 → 윈도우 zip (리눅스는 테스트용)
// 사용: node build.mjs [win] [linux]   (아무것도 안 주면 win)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(HERE, "..");
const PET = path.join(SITE, "desktop-pet");
const SRC = path.join(HERE, "src");
const OUT = path.join(HERE, "out");
const CACHE = process.env.ELECTRON_CACHE || path.join(HERE, "cache");
const ELECTRON = "45.6.1";
const VERSION = "0.4.0";
const NAME = "트릭컬 비서", FOLDER = "TrickcalSecretary";
const targets = process.argv.slice(2).length ? process.argv.slice(2) : ["win"];
const sh = (cmd, opt = {}) => execSync(cmd, { stdio: "inherit", ...opt });
const rm = (p) => fs.rmSync(p, { recursive: true, force: true });
const mk = (p) => fs.mkdirSync(p, { recursive: true });

/* 1. 사이트 데이터 → src/data */
function data() {
  const D = path.join(SRC, "data"), L = path.join(SRC, "lib");
  mk(D); mk(L);
  const c = { window: {} }; vm.createContext(c);
  vm.runInContext(["sado.js", "spine-data.js", "ssbg-list.js"].map((f) => fs.readFileSync(path.join(SITE, "js", f), "utf8")).join("\n") + ";this.A=SADO;this.D=SPINE_DATA;this.B=SS_BACKGROUNDS;", c);
  const info = Object.fromEntries(c.A.map((s) => [s.id, { en: s.en, r: s.rarity, p: s.pers }]));
  const names = Object.fromEntries(c.A.map((s) => [s.id, s.name]));
  const pets = {};
  for (const [id, v] of Object.entries(c.D)) pets[id] = { n: names[id] || id, dir: v.dir, skins: v.skins };
  const app = fs.readFileSync(path.join(SITE, "js/app.js"), "utf8");
  const voices = app.match(/const VOICES = new Set\("([^"]+)"/)[1].split(" ");
  const vskins = vm.runInNewContext("(" + app.match(/const VOICE_SKINS = (\{[^;]+\});/)[1] + ")");
  fs.writeFileSync(path.join(D, "sado-data.js"), "/* 자동 생성 (build.mjs) */\n" +
    `const PET_DATA = ${JSON.stringify(pets)};\nconst SADO_INFO = ${JSON.stringify(info)};\nconst VOICES = ${JSON.stringify(voices)};\nconst VOICE_SKINS = ${JSON.stringify(vskins)};\n`);
  for (const f of ["sado-voice.js", "sado-touch.js", "voice-text.js", "battle-lines.js"]) fs.copyFileSync(path.join(SITE, "js", f), path.join(D, f));
  for (const [dir, ext, from] of [["chibi", ".webp", "chibi"], ["voice", ".mp3", "voice"], ["bg", ".webp", "ssbg"]]) {
    const to = path.join(D, dir); rm(to); mk(to);
    for (const f of fs.readdirSync(path.join(SITE, "assets", from))) if (f.endsWith(ext)) fs.copyFileSync(path.join(SITE, "assets", from, f), path.join(to, f));
  }
  fs.writeFileSync(path.join(D, "bg-list.js"), `const SS_BG = ${JSON.stringify(c.B.map((b) => b + ".webp").filter((f) => fs.existsSync(path.join(D, "bg", f))))};\n`);
  fs.copyFileSync(path.join(SITE, "assets/title-bg.webp"), path.join(D, "title-bg.webp"));
  fs.copyFileSync(path.join(SITE, "js/vendor/spine-player.min.js"), path.join(L, "spine-player.min.js"));
  fs.copyFileSync(path.join(SITE, "js/vendor/SPINE-LICENSE.txt"), path.join(L, "SPINE-LICENSE.txt"));
  fs.copyFileSync(path.join(SITE, "css/spine-player.css"), path.join(L, "spine-player.css"));
  fs.copyFileSync(path.join(PET, "src/lib/Jua.ttf"), path.join(L, "Jua.ttf"));
  console.log("데이터:", Object.keys(pets).length, "사도,", voices.length, "목소리 사도,", c.B.length, "배경");
}

/* 2. 아이콘 (에르핀 치비) */
function icons() {
  const I = path.join(SRC, "icons"); mk(I);
  const src = path.join(SITE, "assets/chibi/erpin.webp");
  const png = (s, out) => execFileSync("convert", [src, "-resize", `${s}x${s}`, "-background", "none", "-gravity", "center", "-extent", `${s}x${s}`, out]);
  png(512, path.join(I, "icon.png")); png(16, path.join(I, "tray.png")); png(32, path.join(I, "tray@2x.png"));
  execFileSync("convert", [src, "-background", "none", "-gravity", "center", "-define", "icon:auto-resize=256,128,64,48,32,16", path.join(I, "icon.ico")]);
}

/* 3. 앱 폴더 */
function appDir(to) {
  rm(to); mk(to);
  fs.cpSync(SRC, to, { recursive: true });
  fs.writeFileSync(path.join(to, "package.json"), JSON.stringify({ name: "trickcal-secretary", productName: NAME, version: VERSION, main: "boot.js", description: "트릭컬 사도와 함께하는 미연시 AI 비서", author: "trickstudy" }, null, 1));
}
function electronZip(plat) {
  mk(CACHE);
  const f = path.join(CACHE, `electron-v${ELECTRON}-${plat}.zip`);
  if (!fs.existsSync(f)) sh(`curl -sSLf -o "${f}" https://github.com/electron/electron/releases/download/v${ELECTRON}/electron-v${ELECTRON}-${plat}.zip`);
  return f;
}
const README = `﻿트릭컬 비서 ${VERSION} — 사도와 함께하는 미연시 AI 비서 (윈도우)
==================================================

[처음 한 번]
1. 이 폴더를 원하는 곳(예: 문서)에 통째로 옮기고 ${FOLDER}.exe 를 실행해요.
   - "Windows의 PC 보호" 파란 창이 뜨면 → 「추가 정보」 → 「실행」
2. 「AI 두뇌 연결하기」 창이 뜨면:
   ① 「설치하기」 → PowerShell 창에서 Claude Code 가 설치돼요 (끝나면 창 닫기)
   ② 「로그인하기」 → 브라우저에서 Claude 계정(Pro·Max 구독)으로 로그인 → 허용
   ③ 「다시 확인」 → ✅ 두 개면 끝!
   ※ API 키는 필요 없어요. 비서가 쓰는 만큼 Claude 구독 사용량에 같이 잡혀요.
3. 사도를 고르고 말을 걸어 보세요.

[할 수 있는 일] (말로 부탁하면 돼요)
- 파일 정리: "다운로드 폴더 정리해 줘", "바탕화면 종류별로 정리해 줘", "큰 파일 찾아 줘", "중복 파일 있어?"
  → 옮기기·이름 바꾸기·휴지통 전에는 항상 목록을 보여 주고 허락을 받아요. 「작업」에서 되돌리기도 돼요.
- 파일 찾기: "지난주에 받은 PDF 어디 있지?", "과제 들어간 한글 파일 찾아 줘"
- 문서 요약: PDF·한글(hwp·hwpx)·워드·PPT·엑셀·사진 속 글자 → "이 파일 요약해 줘: (경로)"
- 할 일·알림: "내일 아침 9시에 과제 제출 알려 줘", "매일 밤 11시에 자라고 해 줘", "오늘 할 일 정리하자"
- PC 잡일: "크롬 열어 줘", "소리 줄여 줘", "배터리랑 저장 공간 어때?", 인터넷 검색
- 명령어(PowerShell): "와이파이 비밀번호 확인해 줘", "카톡 설치해 줘", "시작할 때 켜지는 프로그램 보여 줘"
  → 조회는 바로, 바꾸기·설치·지우기는 허락 카드 (빨간 카드는 특히 조심!)
- 파일 쓰기: "바탕화면에 회의록 워드로 만들어 줘", "가계부 엑셀 만들어 줘", "이 메모에 한 줄 추가해 줘"
  → 새 파일은 바로 만들고, 원래 있던 파일을 바꿀 때는 허락 카드
- 화면 보기: "지금 화면 이 오류 뭐야?" (비서 창은 잠깐 숨기고 찍어요)
- 클립보드: 글을 복사(Ctrl+C)하고 "복사한 거 번역해서 다시 복사해 줘" → Ctrl+V
- 구글(Gmail·캘린더): claude.ai → 설정 → 커넥터에서 Gmail·Google Calendar 를 「연결」
  → 비서 설정 → 「다시 확인」 → "오늘 일정 알려 줘", "안 읽은 메일 요약해 줘", "금요일 3시 치과 일정 넣어 줘"
  → 메일 보내기·일정 추가는 허락 카드 (기본은 초안으로 저장)

[미연시]
- 사도 볼을 잡고 끌면 늘어나요 · 머리 = 쓰다듬기 · 몸 = 콕 (게임 실제 대사·목소리)
- 대화·일을 할수록 호감도가 오르고, Lv.3·5·8·11·15 에서 특별 이벤트가 열려요 (💌 추억에 남아요)
- 선택지가 나오면 골라서 대답할 수 있어요. 사도마다 대화와 호감도가 따로 이어져요.

[사도와의 생활]
- 아침·밤 인사: 켠 시간에 따라 인사가 달라요 (새벽엔 얼른 자라고 잔소리!)
- 기분 게이지(하트 아래): 오래 안 불러 주면 시무룩 → 삐짐, 칭찬·쓰다듬기로 풀려요
- 먼저 말 걸기: 조용히 있으면 사도가 먼저 말을 걸어요 (설정에서 15분~2시간·끄기). 창을 숨겨 두면 알림으로.
- 놀러 오는 사도: 가끔 친한 사도가 놀러 와서 둘이 티격태격 (설정 → 「다른 사도 불러 보기」)
- 사도 일기: 하루가 끝나면 그날 같이 한 일을 사도가 일기로 써서 「추억」에 남겨요
- 생일·기념일: 설정에 내 생일을 적어 두면 그날 깜짝 축하, 만난 지 100일·1년도 챙겨요
- 해금: 호감도가 오르면 새 배경·새 스킨이 열려요

[편하게 쓰기]
- Ctrl+Alt+Space: 부르기/숨기기 · ✕ 는 트레이로 숨기기 (끄기는 트레이 아이콘 → 끄기)
- 설정 → 「컴퓨터 켤 때 같이 켜기」 를 켜면 알림을 놓치지 않아요.

[비서가 앱 스스로 고치기]
- "사도 좀 더 크게 해 줘", "대화창 색 파랗게 바꿔 줘" 처럼 말하면 비서가 직접 앱을 고치고, 화면을 새로 고쳐 적용해요.
- 고치기 전 상태는 자동 백업. 마음에 안 들면 설정 → 「비서가 고친 앱 되돌리기」.
- 고친 뒤 앱이 안 켜지면 다음에 켤 때 마지막으로 잘 되던 상태로 자동으로 되돌려요.
- 새 버전 zip 으로 바꾸면 비서가 고친 내용은 사라져요.

[허락 받기] (설정에서 바꿀 수 있어요)
- 기본: 위험한 것만 — 영구 삭제·디스크·시스템 손상 위험 명령, 메일 보내기만 물어봐요. 나머지는 바로 해요.
- 파일 옮기기는 「작업」에서 되돌릴 수 있고, 지우기는 휴지통으로만 가요.

[안전]
- 윈도우·프로그램 폴더·AppData 같은 시스템 폴더는 건드리지 않아요. 지우기는 휴지통으로만.
- 대화·설정은 이 노트북에만 저장돼요 (%APPDATA%\\TrickstudySecretary).

팬 제작 · 개인 용도 · 원저작권 에피드게임즈 · AI: Anthropic Claude (Claude Code)
`;

/* 4-1. 윈도우 */
async function win() {
  const W = path.join(OUT, "win"), dir = path.join(W, FOLDER); rm(W); mk(dir);
  sh(`unzip -q "${electronZip("win32-x64")}" -d "${dir}"`);
  rm(path.join(dir, "resources/default_app.asar"));
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".pdb")) rm(path.join(dir, f));
  for (const f of fs.readdirSync(path.join(dir, "locales"))) if (!["ko.pak", "en-US.pak"].includes(f)) rm(path.join(dir, "locales", f));
  appDir(path.join(dir, "resources/app"));
  const exe = path.join(dir, `${FOLDER}.exe`);
  fs.renameSync(path.join(dir, "electron.exe"), exe);
  const ResEdit = await import(path.join(PET, "node_modules/resedit/dist/index.js")).catch(() => import("resedit"));
  const PE = await import(path.join(PET, "node_modules/pe-library/dist/index.js")).catch(() => import("pe-library"));
  const exeData = PE.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
  const res = PE.NtExecutableResource.from(exeData);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(SRC, "icons/icon.ico")));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groups.length ? groups[0].id : 1, groups.length ? groups[0].lang : 1033, ico.icons.map((i) => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  if (vi) {
    const lang = vi.getAllLanguagesForStringValues()[0] || { lang: 1033, codepage: 1200 };
    vi.setStringValues(lang, { FileDescription: NAME, ProductName: NAME, InternalName: FOLDER, OriginalFilename: `${FOLDER}.exe`, CompanyName: "trickstudy", LegalCopyright: "팬 제작 · 원저작권 에피드게임즈" });
    const [a, b, c2] = VERSION.split(".").map(Number); vi.setFileVersion(a, b, c2, 0, 1033); vi.setProductVersion(a, b, c2, 0, 1033);
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(exeData);
  fs.writeFileSync(exe, Buffer.from(exeData.generate()));
  fs.writeFileSync(path.join(dir, "README.txt"), README.replace(/\n/g, "\r\n"));
  const zip = path.join(OUT, `TrickcalSecretary-${VERSION}-windows.zip`); rm(zip);
  sh(`cd "${W}" && zip -qr -9 "${zip}" "${FOLDER}"`);
  console.log("윈도우:", zip, (fs.statSync(zip).size / 1e6).toFixed(1) + "MB");
}
function linux() {
  const X = path.join(OUT, "linux"); rm(X); mk(X);
  sh(`unzip -q "${electronZip("linux-x64")}" -d "${X}"`);
  rm(path.join(X, "resources/default_app.asar"));
  appDir(path.join(X, "resources/app"));
  console.log("리눅스(테스트):", X);
}

mk(OUT);
data(); icons();
if (targets.includes("win")) await win();
if (targets.includes("linux")) linux();
