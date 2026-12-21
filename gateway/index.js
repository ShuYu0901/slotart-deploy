/**
 * SlotArt 合併入口：一台主機同時跑 Candy 與 Call of the Void
 *
 *   /candy/...  → Candy 後端（前端 + REST API）
 *   /void/...   → Call of the Void 後端（前端 + Socket.io，含 WebSocket）
 *   /health     → 兩個後端都正常才回 200（給保持喚醒的排程打）
 *
 * 兩個後端各自是獨立的 Node 行程，程式碼互不干擾；掛掉會自動重啟。
 */
const http = require("http");
const path = require("path");
const { spawn } = require("child_process");
const httpProxy = require("http-proxy");

const PORT = Number(process.env.PORT) || 3000;

const games = {
  candy: {
    dir: path.join(__dirname, "..", "candy"),
    port: Number(process.env.CANDY_INTERNAL_PORT) || 4201,
    mongo: process.env.CANDY_MONGODB_URI,
  },
  void: {
    dir: path.join(__dirname, "..", "void"),
    port: Number(process.env.VOID_INTERNAL_PORT) || 4202,
    mongo: process.env.VOID_MONGODB_URI,
  },
};

//* 啟動子行程（掛掉 2 秒後重啟）
let shuttingDown = false;
function start(name) {
  const g = games[name];
  const env = { ...process.env, PORT: String(g.port) };
  delete env.MONGODB_URI;
  if (g.mongo) env.MONGODB_URI = g.mongo;
  const child = spawn(process.execPath, ["server.js"], { cwd: g.dir, env, stdio: ["ignore", "pipe", "pipe"] });
  const tag = (line) => `[${name}] ${line}`;
  child.stdout.on("data", (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => console.log(tag(l))));
  child.stderr.on("data", (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => console.error(tag(l))));
  child.on("exit", (code) => {
    g.child = null;
    if (shuttingDown) return;
    console.error(tag(`結束 (code ${code})，2 秒後重啟`));
    setTimeout(() => start(name), 2000);
  });
  g.child = child;
}
Object.keys(games).forEach(start);

//* 反向代理
const proxy = httpProxy.createProxyServer({ ws: true });
proxy.on("error", (err, req, res) => {
  console.error("proxy error:", req && req.url, err.message);
  if (res && res.writeHead && !res.headersSent) {
    res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("遊戲伺服器啟動中，請稍候幾秒再重新整理");
  } else if (res && res.destroy) {
    res.destroy();
  }
});

// 依路徑找出要轉給哪個遊戲，並把前綴拿掉
function route(req) {
  const m = /^\/(candy|void)(\/.*)?$/.exec(req.url.split("?")[0]);
  if (!m) return null;
  const rest = req.url.slice(m[1].length + 1) || "/";
  return { name: m[1], rest };
}

async function healthy(name) {
  try {
    const r = await fetch(`http://127.0.0.1:${games[name].port}/health`, { signal: AbortSignal.timeout(3000) });
    return r.ok;
  } catch {
    return false;
  }
}

const server = http.createServer(async (req, res) => {
  const pathname = req.url.split("?")[0];

  if (pathname === "/health") {
    const [c, v] = await Promise.all([healthy("candy"), healthy("void")]);
    res.writeHead(c && v ? 200 : 503, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ candy: c, void: v }));
  }

  // /candy → /candy/（遊戲裡的資源都是相對路徑，結尾一定要有斜線）
  if (pathname === "/candy" || pathname === "/void") {
    res.writeHead(301, { Location: pathname + "/" + (req.url.slice(pathname.length) || "") });
    return res.end();
  }

  const r = route(req);
  if (!r) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end('<!doctype html><meta charset="utf-8"><title>SlotArt Games</title><ul><li><a href="/candy/">Candy</a></li><li><a href="/void/">Call of the Void</a></li></ul>');
  }
  req.url = r.rest;
  proxy.web(req, res, { target: `http://127.0.0.1:${games[r.name].port}` });
});

// WebSocket（Call of the Void 的 Socket.io）
server.on("upgrade", (req, socket, head) => {
  const r = route(req);
  if (!r) return socket.destroy();
  req.url = r.rest;
  proxy.ws(req, socket, head, { target: `http://127.0.0.1:${games[r.name].port}` });
});

server.listen(PORT, "0.0.0.0", () => console.log(`[gateway] 監聽 Port ${PORT}：/candy/、/void/、/health`));

function shutdown() {
  shuttingDown = true;
  Object.values(games).forEach((g) => g.child && g.child.kill());
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
