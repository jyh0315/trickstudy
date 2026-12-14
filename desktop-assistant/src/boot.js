/* 시작 파일: 비서가 앱을 고치다 망가뜨려도 되살릴 수 있게 main.js 를 감싸서 켬 (비서가 고치지 못함) */
"use strict";
const { app, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const sm = require("./selfmod");

app.setPath("userData", path.join(app.getPath("appData"), "TrickstudySecretary"));
if (!app.requestSingleInstanceLock()) { app.quit(); return; }
sm.init(app.getPath("userData"), app.getVersion());

function recover(why) { // 마지막으로 잘 켜졌던 상태로 (바뀐 게 있을 때만)
  if (!sm.differsFromGood()) return false;
  const from = sm.lastGood();
  if (from && sm.restore(from)) {
    try { fs.writeFileSync(path.join(app.getPath("userData"), "recovered.json"), JSON.stringify({ t: Date.now(), why: String(why).slice(0, 500) })); } catch (e) { /* 무시 */ }
    return true;
  }
  return false;
}

// 지난번에 화면까지 못 켜졌으면 → 되돌림
if (sm.bootStart()) recover("지난번 실행 때 앱이 화면까지 켜지지 않았어요");
try {
  require("./main.js");
} catch (e) {
  if (recover(e.stack || e.message)) { app.relaunch(); app.exit(0); }
  else { app.whenReady().then(() => { dialog.showErrorBox("트릭컬 비서", "앱을 켜지 못했어요:\n" + (e.stack || e.message)); app.exit(1); }); }
}
