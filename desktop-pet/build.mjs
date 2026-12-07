// 트릭스터디 펫(데스크톱) 빌드: 사이트 데이터 복사 → 아이콘 → 윈도우/맥 zip
// 사용: node build.mjs [win] [mac] [linux]   (아무것도 안 주면 win mac)
// Electron zip 은 ELECTRON_CACHE(기본: ./cache) 에 electron-v<버전>-<플랫폼>.zip 으로 두면 그걸 씀, 없으면 받음
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(HERE, "..");
const SRC = path.join(HERE, "src");
const OUT = path.join(HERE, "out");
const CACHE = process.env.ELECTRON_CACHE || path.join(HERE, "cache");
const ELECTRON = "45.6.1";
const VERSION = "2.1.0";
const NAME = "트릭스터디 펫", ID = "com.trickstudy.pet", FOLDER = "TrickstudyPet";
const targets = process.argv.slice(2).length ? process.argv.slice(2) : ["win", "mac"];
const sh = (cmd, opt = {}) => execSync(cmd, { stdio: "inherit", ...opt });
const rm = (p) => fs.rmSync(p, { recursive: true, force: true });
const mk = (p) => fs.mkdirSync(p, { recursive: true });

/* 1. 사이트 데이터 → src/data */
function data() {
  const D = path.join(SRC, "data"), L = path.join(SRC, "lib");
  mk(D); mk(L);
  const c = { window: {} }; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(SITE, "js/sado.js"), "utf8") + "\n" + fs.readFileSync(path.join(SITE, "js/spine-data.js"), "utf8") + ";this.A=SADO;this.D=SPINE_DATA;", c);
  const names = Object.fromEntries(c.A.map((s) => [s.id, s.name]));
  const pets = {};
  for (const [id, v] of Object.entries(c.D)) pets[id] = { n: names[id] || id, dir: v.dir, skins: v.skins };
  const app = fs.readFileSync(path.join(SITE, "js/app.js"), "utf8");
  const voices = app.match(/const VOICES = new Set\("([^"]+)"/)[1].split(" ");
  const vskins = vm.runInNewContext("(" + app.match(/const VOICE_SKINS = (\{[^;]+\});/)[1] + ")");
  fs.writeFileSync(path.join(D, "sado-data.js"), "/* 자동 생성 (build.mjs) — 사도 이름·Spine 폴더·스킨, 목소리 파일이 있는 사도 */\n" +
    `const PET_DATA = ${JSON.stringify(pets)};\nconst VOICES = ${JSON.stringify(voices)};\nconst VOICE_SKINS = ${JSON.stringify(vskins)};\n`);
  for (const f of ["sado-voice.js", "sado-touch.js", "voice-text.js"]) fs.copyFileSync(path.join(SITE, "js", f), path.join(D, f));
  for (const [dir, ext] of [["chibi", ".webp"], ["voice", ".mp3"]]) {
    const to = path.join(D, dir); rm(to); mk(to);
    for (const f of fs.readdirSync(path.join(SITE, "assets", dir))) if (f.endsWith(ext)) fs.copyFileSync(path.join(SITE, "assets", dir, f), path.join(to, f));
  }
  fs.copyFileSync(path.join(SITE, "js/vendor/spine-player.min.js"), path.join(L, "spine-player.min.js"));
  fs.copyFileSync(path.join(SITE, "js/vendor/SPINE-LICENSE.txt"), path.join(L, "SPINE-LICENSE.txt"));
  fs.copyFileSync(path.join(SITE, "css/spine-player.css"), path.join(L, "spine-player.css"));
  console.log("데이터:", Object.keys(pets).length, "사도,", voices.length, "목소리 사도");
}

/* 2. 아이콘 (에르핀 치비) */
function icons() {
  const I = path.join(SRC, "icons"); mk(I);
  const src = path.join(SITE, "assets/chibi/erpin.webp");
  const png = (s, out) => execFileSync("convert", [src, "-resize", `${s}x${s}`, "-background", "none", "-gravity", "center", "-extent", `${s}x${s}`, out]);
  png(512, path.join(I, "icon.png"));
  png(16, path.join(I, "tray.png")); png(32, path.join(I, "tray@2x.png"));
  png(22, path.join(I, "trayMac.png")); png(44, path.join(I, "trayMac@2x.png"));
  execFileSync("convert", [src, "-background", "none", "-gravity", "center", "-define", "icon:auto-resize=256,128,64,48,32,16", path.join(I, "icon.ico")]);
  // icns: PNG 조각을 이어 붙인 형식 (ic07 128 · ic08 256 · ic09 512 · ic10 1024)
  const parts = [];
  for (const [type, s] of [["ic07", 128], ["ic08", 256], ["ic09", 512], ["ic10", 1024]]) {
    const tmp = path.join(OUT, `icn${s}.png`); mk(OUT); png(s, tmp);
    const buf = fs.readFileSync(tmp), h = Buffer.alloc(8); h.write(type, 0, "ascii"); h.writeUInt32BE(buf.length + 8, 4); parts.push(h, buf); rm(tmp);
  }
  const body = Buffer.concat(parts), head = Buffer.alloc(8); head.write("icns", 0, "ascii"); head.writeUInt32BE(body.length + 8, 4);
  fs.writeFileSync(path.join(OUT, "icon.icns"), Buffer.concat([head, body]));
}

/* 3. 앱 폴더 (resources/app) */
function appDir(to) {
  rm(to); mk(to);
  fs.cpSync(SRC, to, { recursive: true });
  fs.writeFileSync(path.join(to, "package.json"), JSON.stringify({ name: "trickstudy-pet", productName: NAME, version: VERSION, main: "main.js", description: "트릭스터디 대표 사도가 바탕화면을 돌아다녀요", author: "trickstudy" }, null, 1));
}
function electronZip(plat) {
  mk(CACHE);
  const f = path.join(CACHE, `electron-v${ELECTRON}-${plat}.zip`);
  if (!fs.existsSync(f)) sh(`curl -sSLf -o "${f}" https://github.com/electron/electron/releases/download/v${ELECTRON}/electron-v${ELECTRON}-${plat}.zip`);
  return f;
}
const README = (os) => `﻿트릭스터디 펫 ${VERSION} — 사도가 바탕화면을 돌아다녀요
==================================================

[처음 켜기]
${os === "win" ? `1. 이 zip 을 마우스 오른쪽 클릭 → "압축 풀기"로 원하는 곳(예: 문서)에 풀어요.
   (zip 안에서 바로 실행하면 안 돼요!)
2. TrickstudyPet 폴더 안의 TrickstudyPet.exe 를 더블클릭해요.
3. "Windows의 PC 보호" 파란 창이 뜨면 → "추가 정보" → "실행"을 눌러요.
   (개인이 만든 프로그램이라 서명이 없어서 처음 한 번 뜨는 거예요)
4. 작업 표시줄 오른쪽 아래(^ 숨겨진 아이콘)에 에르핀 아이콘이 생기고, 사도가 나와요.
5. 설정에서 "컴퓨터 켤 때 같이 켜기"를 켜 두면 매번 켤 필요가 없어요.
   바탕화면 바로가기: TrickstudyPet.exe 오른쪽 클릭 → "추가 옵션 표시" → "보내기" → "바탕 화면에 바로 가기 만들기"` :
`1. zip 을 더블클릭해서 풀고, TrickstudyPet.app 을 "응용 프로그램" 폴더로 옮겨요.
2. 처음 한 번은 그냥 열면 "확인되지 않은 개발자" 경고가 떠요. 이렇게 열어요:
   - TrickstudyPet.app 을 Control 키 누른 채 클릭(오른쪽 클릭) → "열기" → 다시 "열기"
   - 그래도 안 되면: 시스템 설정 → 개인정보 보호 및 보안 → 맨 아래 "그래도 열기"
   - "손상되었기 때문에 열 수 없습니다"가 뜨면, 터미널에서 아래 한 줄을 실행한 뒤 다시 열어요:
       xattr -cr /Applications/TrickstudyPet.app
3. 위쪽 메뉴 막대에 에르핀 아이콘이 생기고, 사도가 나와요. (독에는 안 떠요)
4. 설정에서 "컴퓨터 켤 때 같이 켜기"를 켜 두면 편해요.`}

[사도랑 놀기]
- 볼 잡고 끌기: 볼이 쭉 늘어나요 (놓으면 띠용)
- 누르기: 몸 = 콕, 머리 = 꿀밤, 발 = 간지럼 (너무 자주 누르면 삐져요)
- 꾹 누르기: 쓰다듬기 (오래 누르면 잠들어요)
- 끌기: 들어서 옮기기 / 휙 던지면 날아가서 벽에 튕기고 떨어져요
- 두 번 누르기: 점프 · 마우스 휠: 간지럼
- 오른쪽 클릭: 메뉴 (쓰다듬기, 잡기 놀이, 재우기, 친구 부르기, 크기, 숨기기, 설정)
- ${os === "win" ? "Ctrl+Alt+P" : "⌘+⌥+P"}: 숨기기 / 다시 보이기

[알아서 하는 것]
- 작업 표시줄 위를 돌아다니고 마우스를 쳐다봐요
- 열린 창 위로 폴짝 올라가서 걸어 다녀요 (창을 옮기면 따라가고, 닫거나 최대화하면 떨어져요 · 설정에서 끌 수 있어요)
- 아침/점심/저녁/밤 인사, 정각 알림, 늦은 밤 잔소리
- 컴퓨터를 안 쓰면 잠들고, 돌아오면 반겨 줘요
- 노트북 배터리 20%/10%, 충전기 꽂으면 반응해요
- 친구 사도를 부르면(최대 3명) 서로 만나서 게임 속 대화를 나눠요
- 같이 놀수록 호감도가 올라서 더 친한 대사가 나와요

[참고]
- 사도 그림(Spine)은 처음 한 번 인터넷에서 받아 와요.
- 트릭스터디 사이트 설정의 "바탕화면 펫으로 보내기"로 대표 사도·스킨·호감도를 맞출 수 있어요.
- 끄기: 트레이 아이콘 또는 사도 오른쪽 클릭 → 종료
- 팬 제작 · 개인 용도 · 원저작권 에피드게임즈
`;

/* 4-1. 윈도우 */
async function win() {
  const W = path.join(OUT, "win"), dir = path.join(W, FOLDER); rm(W); mk(dir);
  sh(`unzip -q "${electronZip("win32-x64")}" -d "${dir}"`);
  rm(path.join(dir, "resources/default_app.asar"));
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".pdb")) rm(path.join(dir, f));
  for (const f of fs.readdirSync(path.join(dir, "locales"))) if (!["ko.pak", "en-US.pak"].includes(f)) rm(path.join(dir, "locales", f)); // 한국어·영어만
  appDir(path.join(dir, "resources/app"));
  const exe = path.join(dir, `${FOLDER}.exe`);
  fs.renameSync(path.join(dir, "electron.exe"), exe);
  // exe 아이콘·이름 바꾸기 (순수 JS, wine 없이)
  const ResEdit = await import("resedit"), PE = await import("pe-library");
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
  fs.writeFileSync(path.join(dir, "README.txt"), README("win").replace(/\n/g, "\r\n"));
  const zip = path.join(OUT, `TrickstudyPet-${VERSION}-windows.zip`); rm(zip);
  sh(`cd "${W}" && zip -qr -9 "${zip}" "${FOLDER}"`);
  console.log("윈도우:", zip, (fs.statSync(zip).size / 1e6).toFixed(1) + "MB");
}

/* 4-2. 맥 (Apple Silicon) — 애드혹 서명 (rcodesign) */
function plistSet(xml, key, valueXml) {
  const re = new RegExp(`(<key>${key}</key>\\s*)(<string>[^<]*</string>|<true/>|<false/>|<array>[\\s\\S]*?</array>)`);
  return re.test(xml) ? xml.replace(re, `$1${valueXml}`) : xml.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>${key}</key>\n\t${valueXml}\n</dict>\n</plist>\n`);
}
function mac() {
  const M = path.join(OUT, "mac"), app = path.join(M, `${FOLDER}.app`); rm(M); mk(M);
  sh(`unzip -q "${electronZip("darwin-arm64")}" -d "${M}"`);
  fs.renameSync(path.join(M, "Electron.app"), app);
  for (const f of fs.readdirSync(M)) if (f !== `${FOLDER}.app`) rm(path.join(M, f));
  rm(path.join(app, "Contents/Resources/default_app.asar"));
  appDir(path.join(app, "Contents/Resources/app"));
  fs.copyFileSync(path.join(OUT, "icon.icns"), path.join(app, "Contents/Resources/electron.icns"));
  const pl = path.join(app, "Contents/Info.plist");
  let x = fs.readFileSync(pl, "utf8");
  x = plistSet(x, "CFBundleName", `<string>${NAME}</string>`);
  x = plistSet(x, "CFBundleDisplayName", `<string>${NAME}</string>`);
  x = plistSet(x, "CFBundleIdentifier", `<string>${ID}</string>`);
  x = plistSet(x, "CFBundleShortVersionString", `<string>${VERSION}</string>`);
  x = plistSet(x, "CFBundleVersion", `<string>${VERSION}</string>`);
  x = plistSet(x, "LSUIElement", "<true/>");
  x = plistSet(x, "CFBundleURLTypes", `<array><dict><key>CFBundleURLName</key><string>${ID}</string><key>CFBundleURLSchemes</key><array><string>trickpet</string></array></dict></array>`);
  x = x.replace(/\s*<key>ElectronAsarIntegrity<\/key>\s*<dict>[\s\S]*?<\/dict>\s*<\/dict>/, ""); // 지운 default_app.asar 검사 항목
  fs.writeFileSync(pl, x);
  const rcs = process.env.RCODESIGN || "rcodesign";
  sh(`"${rcs}" sign "${app}"`, { stdio: ["ignore", "ignore", "inherit"] });
  fs.writeFileSync(path.join(M, "README.txt"), README("mac"));
  const zip = path.join(OUT, `TrickstudyPet-${VERSION}-mac.zip`); rm(zip);
  sh(`cd "${M}" && zip -qry -9 "${zip}" "${FOLDER}.app" README.txt`);
  console.log("맥:", zip, (fs.statSync(zip).size / 1e6).toFixed(1) + "MB");
}

/* 4-3. 리눅스 (테스트용) */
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
if (targets.includes("mac")) mac();
if (targets.includes("linux")) linux();
