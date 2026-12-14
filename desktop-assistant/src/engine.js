/* AI 두뇌: 노트북에 설치된 Claude Code(claude) 를 구독 로그인 그대로 써서 대화
   claude -p 를 stream-json 으로 띄워 두고, 교주 말은 stdin 으로, 사도 대답은 stdout 으로 받음 */
"use strict";
const { spawn, execFile } = require("child_process");
const { EventEmitter } = require("events");
const fs = require("fs"), path = require("path"), os = require("os");

// claude 실행 파일 찾기 (공식 설치 → npm → PATH)
function findClaude() {
  const home = os.homedir(), win = process.platform === "win32";
  const cands = win
    ? [path.join(home, ".local", "bin", "claude.exe"), path.join(process.env.LOCALAPPDATA || "", "Programs", "claude", "claude.exe"),
       path.join(process.env.APPDATA || "", "npm", "claude.cmd")]
    : [path.join(home, ".local", "bin", "claude"), "/opt/homebrew/bin/claude", "/usr/local/bin/claude"];
  for (const c of cands) if (c && fs.existsSync(c)) return c;
  // PATH 에서
  const dirs = (process.env.PATH || "").split(path.delimiter);
  for (const d of dirs) for (const n of win ? ["claude.exe", "claude.cmd"] : ["claude"]) { const p = path.join(d, n); if (fs.existsSync(p)) return p; }
  return null;
}
const isCmd = (p) => /\.(cmd|bat)$/i.test(p);
// npm 으로 깐 claude.cmd 는 셸을 거치므로 공백 있는 경로·인자를 따옴표로 감싸기
const q = (a) => (/[\s&()^|<>"]/.test(a) ? `"${String(a).replace(/"/g, '""')}"` : a);
const fixArgs = (bin, args) => (isCmd(bin) ? [q(bin), args.map(q)] : [bin, args]);
function run(bin, args, timeout = 20000) {
  return new Promise((res) => {
    const [b2, a2] = fixArgs(bin, args);
    execFile(b2, a2, { timeout, windowsHide: true, shell: isCmd(bin), env: cleanEnv() }, (err, out, errOut) => res({ err, out: String(out || ""), errOut: String(errOut || "") }));
  });
}
// 구독 로그인을 쓰려면 API 키 환경변수가 있으면 안 됨 (있으면 그게 먼저 쓰임)
function cleanEnv() {
  const e = { ...process.env };
  delete e.ANTHROPIC_API_KEY; delete e.ELECTRON_RUN_AS_NODE;
  delete e.ENABLE_CLAUDEAI_MCP_SERVERS; // 커넥터 켜 두기
  if (process.platform === "win32") e.CLAUDE_CODE_USE_POWERSHELL_TOOL = "1";
  return e;
}
async function status() {
  const bin = findClaude();
  if (!bin) return { installed: false };
  const v = await run(bin, ["--version"]);
  const a = await run(bin, ["auth", "status"]);
  let auth = null; try { auth = JSON.parse(a.out); } catch (e) { /* 옛 버전 */ }
  return { installed: true, bin, version: v.out.trim(), loggedIn: !!(auth && auth.loggedIn), authMethod: auth && auth.authMethod };
}

class Engine extends EventEmitter {
  constructor(o) { super(); this.o = o; this.proc = null; this.buf = ""; this.busy = false; this.started = false; }
  start() {
    const o = this.o;
    const args = ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
      "--mcp-config", o.mcpConfig, // strict 안 씀 → claude.ai 커넥터(Gmail·캘린더)도 같이 켜짐
      "--tools", ["Read", "Glob", "Grep", "WebSearch", "WebFetch", "Write", "Edit", "MultiEdit", "ToolSearch", process.platform === "win32" ? "PowerShell" : "Bash"].join(","),
      "--permission-prompt-tool", "mcp__sec__approve",
      "--setting-sources", "user",
      "--disable-slash-commands",
      "--append-system-prompt-file", o.promptFile];
    if (o.model) args.push("--model", o.model);
    if (o.resume) args.push("--resume", o.sessionId); else args.push("--session-id", o.sessionId);
    const [b2, a2] = fixArgs(o.bin, args);
    this.proc = spawn(b2, a2, { cwd: o.cwd, env: cleanEnv(), windowsHide: true, shell: isCmd(o.bin) });
    this.started = true;
    this.proc.stdout.setEncoding("utf8");
    this.proc.stdout.on("data", (d) => this.onData(d));
    let errBuf = "";
    this.proc.stderr.on("data", (d) => { errBuf = (errBuf + d).slice(-4000); });
    this.proc.on("error", (e) => this.emit("fail", "실행 못 함: " + e.message));
    this.proc.on("exit", (code) => {
      const wasBusy = this.busy; this.proc = null; this.busy = false;
      if (wasBusy || (code && code !== 0)) this.emit("fail", errBuf.trim().split("\n").slice(-3).join("\n") || `종료 코드 ${code}`);
      this.emit("exit", code);
    });
  }
  onData(d) {
    this.buf += d; let i;
    while ((i = this.buf.indexOf("\n")) >= 0) {
      const line = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1);
      if (!line) continue;
      let m; try { m = JSON.parse(line); } catch (e) { continue; }
      this.handle(m);
    }
  }
  handle(m) {
    if (m.type === "system" && m.subtype === "init") {
      this.emit("init", { session: m.session_id, model: m.model, mcp: (m.mcp_servers || []).filter((s) => s.name === "sec"), servers: m.mcp_servers || [] });
      this.o.resume = true; // 다음에 다시 켤 때는 이어서
    } else if (m.type === "stream_event" && !m.parent_tool_use_id) {
      const e = m.event;
      if (e.type === "content_block_delta" && e.delta.type === "text_delta") this.emit("delta", e.delta.text);
      else if (e.type === "content_block_start" && e.content_block.type === "text") this.emit("blockStart");
      else if (e.type === "message_start") this.emit("thinking");
    } else if (m.type === "assistant" && !m.parent_tool_use_id) {
      for (const c of (m.message && m.message.content) || []) if (c.type === "tool_use") this.emit("tool", { name: c.name, input: c.input });
    } else if (m.type === "result") {
      this.busy = false;
      this.emit("done", { error: m.is_error ? (m.result || m.subtype) : null, cost: m.total_cost_usd, turns: m.num_turns });
    } else if (m.type === "rate_limit_event") {
      this.emit("limit", m.rate_limit_info);
    }
  }
  send(text) {
    if (!this.proc) this.start();
    this.busy = true;
    this.proc.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: text } }) + "\n");
  }
  interrupt() {
    if (!this.proc || !this.busy) return;
    this.proc.stdin.write(JSON.stringify({ type: "control_request", request_id: "int" + Date.now(), request: { subtype: "interrupt" } }) + "\n");
  }
  stop() { if (this.proc) { try { this.proc.stdin.end(); this.proc.kill(); } catch (e) { /* 무시 */ } this.proc = null; } this.busy = false; }
}

// 한 번만 묻고 끝 (일기 쓰기 등 — 대화 기록에 안 남게 따로)
function oneShot(o) {
  return new Promise((res) => {
    const args = ["-p", "--output-format", "text", "--tools", "", "--strict-mcp-config", "--setting-sources", "user", "--disable-slash-commands"];
    if (o.model) args.push("--model", o.model);
    const [b2, a2] = fixArgs(o.bin, args);
    let out = "", done = false; const fin = () => { if (!done) { done = true; res(out.trim()); } };
    try {
      const p = spawn(b2, a2, { cwd: o.cwd, env: cleanEnv(), windowsHide: true, shell: isCmd(o.bin) });
      p.stdout.setEncoding("utf8"); p.stdout.on("data", (d) => (out += d));
      p.on("close", fin); p.on("error", fin); p.stdin.end(o.prompt);
      setTimeout(() => { try { p.kill(); } catch (e) { /* 무시 */ } fin(); }, 150000);
    } catch (e) { fin(); }
  });
}
module.exports = { oneShot, Engine, status, findClaude, cleanEnv };
