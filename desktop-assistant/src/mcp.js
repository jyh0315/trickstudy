/* Claude Code ↔ 비서 앱 다리 (MCP stdio 서버)
   claude 가 이 파일을 띄우고(앱 exe 를 node 로 실행), 도구 호출을 앱(127.0.0.1)으로 넘겨서 결과를 돌려줌 */
"use strict";
const http = require("http");
const PORT = +process.env.SEC_PORT, TOKEN = process.env.SEC_TOKEN;

function ask(pathname, body) {
  return new Promise((resolve) => {
    const data = Buffer.from(JSON.stringify(body));
    const req = http.request({ host: "127.0.0.1", port: PORT, path: pathname, method: "POST", headers: { "content-type": "application/json", "content-length": data.length, "x-token": TOKEN } }, (res) => {
      let s = ""; res.setEncoding("utf8"); res.on("data", (d) => (s += d));
      res.on("end", () => { try { resolve(JSON.parse(s)); } catch (e) { resolve({ text: "앱 응답을 못 읽었어요: " + s.slice(0, 200), isError: true }); } });
    });
    req.on("error", (e) => resolve({ text: "비서 앱과 연결이 끊겼어요: " + e.message, isError: true }));
    req.end(data);
  });
}

const send = (o) => process.stdout.write(JSON.stringify(o) + "\n");
let tools = null, buf = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => {
  buf += d; let i;
  while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) { try { handle(JSON.parse(l)); } catch (e) { /* 무시 */ } } }
});
process.stdin.on("end", () => process.exit(0));

async function handle(m) {
  const ok = (result) => send({ jsonrpc: "2.0", id: m.id, result });
  if (m.method === "initialize") return ok({ protocolVersion: (m.params && m.params.protocolVersion) || "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "sec", version: "1.0" } });
  if (m.method === "tools/list") { if (!tools) tools = (await ask("/tools", {})).tools || []; return ok({ tools }); }
  if (m.method === "tools/call") {
    const { name, arguments: args } = m.params || {};
    if (name === "approve") { // 권한 확인 (claude 가 부름) → 앱이 교주에게 물어봄
      const r = await ask("/approve", args || {});
      return ok({ content: [{ type: "text", text: JSON.stringify(r.allow ? { behavior: "allow", updatedInput: (args && args.input) || {} } : { behavior: "deny", message: r.message || "교주가 허락하지 않았어요." }) }] });
    }
    const r = await ask("/call", { name, args: args || {} });
    if (Array.isArray(r.content)) return ok({ content: r.content, isError: !!r.isError }); // 그림 포함
    return ok({ content: [{ type: "text", text: String(r.text == null ? "" : r.text) }], isError: !!r.isError });
  }
  if (m.method === "ping") return ok({});
  if (m.id !== undefined && m.id !== null) ok({});
}
