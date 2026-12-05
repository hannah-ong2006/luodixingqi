"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server/server.mjs
var server_exports = {};
__export(server_exports, {
  useEmbeddedFiles: () => useEmbeddedFiles
});
function loadJSON(file, fallback) {
  try {
    return JSON.parse(import_node_fs.default.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}
function saveJSON(file, obj) {
  const tmp = `${file}.tmp`;
  import_node_fs.default.writeFileSync(tmp, JSON.stringify(obj, null, 1));
  import_node_fs.default.renameSync(tmp, file);
}
function hashPassword(pass) {
  const salt = import_node_crypto.default.randomBytes(16).toString("hex");
  const hash = import_node_crypto.default.scryptSync(pass, salt, 32).toString("hex");
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(pass, stored) {
  const [kind, salt, hash] = String(stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const got = import_node_crypto.default.scryptSync(pass, salt, 32);
  const want = Buffer.from(hash, "hex");
  return got.length === want.length && import_node_crypto.default.timingSafeEqual(got, want);
}
function send(res, code, body, headers = {}) {
  const data = typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(code, {
    "Content-Type": typeof body === "string" ? "text/plain; charset=utf-8" : "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers
  });
  res.end(data);
}
function readBody(req, limit = 1 << 20) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("bad json"));
      }
    });
    req.on("error", reject);
  });
}
function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function setCookie(res, value, maxAge) {
  const secure = /^https$/i.test(req0Protocol) ? "; Secure" : "";
  const c = `ljsq_sid=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
  const prev = res.getHeader("Set-Cookie");
  const list = prev ? Array.isArray(prev) ? prev : [prev] : [];
  res.setHeader("Set-Cookie", [...list, c]);
}
function userOf(req) {
  const token = cookies(req).ljsq_sid;
  if (!token) return null;
  const s = sessions.get(token);
  if (!s || s.exp < Date.now()) return null;
  const u = db.users.find((x) => x.id === s.uid);
  if (!u || u.disabled) return null;
  return u;
}
function tooMany(req, key, max = 15, windowMs = 5 * 60 * 1e3) {
  const ip = req.socket.remoteAddress || "?";
  const k = `${key}:${ip}`;
  const now = Date.now();
  const rec = hits.get(k);
  if (!rec || rec.reset < now) {
    hits.set(k, { n: 1, reset: now + windowMs });
    return false;
  }
  rec.n += 1;
  return rec.n > max;
}
async function handleApi(req, res, url) {
  const p = url.pathname;
  const m = req.method;
  req0Protocol = String(req.headers["x-forwarded-proto"] || "");
  if (m !== "GET" && req.headers.origin) {
    const allow = String(req.headers.host || "").toLowerCase();
    const got = String(req.headers.origin).replace(/^https?:\/\//, "").toLowerCase();
    if (got !== allow) return send(res, 403, { error: "\u6765\u6E90\u4E0D\u5BF9" });
  }
  if (p === "/api/health" && m === "GET") {
    return send(res, 200, {
      ok: true,
      app: "\u73DE\u5730\u661F\u542F",
      users: db.users.length,
      hasAdmin: db.users.some((u) => u.role === "admin"),
      desktop: DESKTOP
    });
  }
  if (p === "/api/register" && m === "POST") {
    if (tooMany(req, "register")) return send(res, 429, { error: "\u8BD5\u592A\u591A\u6B21\u4E86\uFF0C\u8FC7\u51E0\u5206\u949F\u518D\u6765" });
    const body = await readBody(req).catch(() => null);
    if (!body) return send(res, 400, { error: "\u8BF7\u6C42\u683C\u5F0F\u4E0D\u5BF9" });
    const name = cleanName(body.name);
    const pass = String(body.pass ?? "");
    if (!name) return send(res, 400, { error: "\u8D26\u53F7\u59D3\u540D\u4E0D\u80FD\u4E3A\u7A7A" });
    if (name.length > NAME_MAX) return send(res, 400, { error: "\u8D26\u53F7\u59D3\u540D\u6700\u591A 12 \u4E2A\u5B57" });
    if (pass.length < 4) return send(res, 400, { error: "\u5BC6\u7801\u81F3\u5C11 4 \u4F4D" });
    if (db.users.some((u) => u.name === name)) return send(res, 409, { error: "\u8FD9\u4E2A\u540D\u5B57\u5DF2\u7ECF\u6709\u4EBA\u7528\u4E86" });
    const now = Date.now();
    const user = {
      id: newId(),
      name,
      // 注册永远只产出普通账号。管理员只能由服务器主人在启动时用 --init-admin 建，
      // 所以谁先在页面上注册、或者抢注这个名字，都当不成管理员。
      role: "user",
      hash: hashPassword(pass),
      disabled: false,
      createdAt: now,
      updatedAt: now,
      progress: null,
      progressAt: 0
    };
    db.users.push(user);
    saveDb();
    const token = import_node_crypto.default.randomBytes(24).toString("hex");
    sessions.set(token, { uid: user.id, exp: now + SESSION_DAYS * 864e5 });
    saveSessions();
    setCookie(res, token, SESSION_DAYS * 86400);
    return send(res, 200, { user: publicUser(user) });
  }
  if (p === "/api/login" && m === "POST") {
    if (tooMany(req, "login")) return send(res, 429, { error: "\u8BD5\u592A\u591A\u6B21\u4E86\uFF0C\u8FC7\u51E0\u5206\u949F\u518D\u6765" });
    const body = await readBody(req).catch(() => null);
    if (!body) return send(res, 400, { error: "\u8BF7\u6C42\u683C\u5F0F\u4E0D\u5BF9" });
    const name = cleanName(body.name);
    const pass = String(body.pass ?? "");
    const user = db.users.find((u) => u.name === name);
    if (!user || !verifyPassword(pass, user.hash)) return send(res, 401, { error: "\u8D26\u53F7\u6216\u5BC6\u7801\u4E0D\u5BF9" });
    if (user.disabled) return send(res, 403, { error: "\u8FD9\u4E2A\u8D26\u53F7\u5DF2\u505C\u7528\uFF0C\u627E\u7BA1\u7406\u5458" });
    const token = import_node_crypto.default.randomBytes(24).toString("hex");
    sessions.set(token, { uid: user.id, exp: Date.now() + SESSION_DAYS * 864e5 });
    saveSessions();
    setCookie(res, token, SESSION_DAYS * 86400);
    return send(res, 200, { user: publicUser(user) });
  }
  if (p === "/api/logout" && m === "POST") {
    const token = cookies(req).ljsq_sid;
    if (token) {
      sessions.delete(token);
      saveSessions();
    }
    setCookie(res, "", 0);
    return send(res, 200, { ok: true });
  }
  if (p === "/api/me" && m === "GET") {
    const u = userOf(req);
    if (!u) return send(res, 401, { error: "\u6CA1\u767B\u5F55" });
    return send(res, 200, { user: publicUser(u) });
  }
  const me = userOf(req);
  if (!me) return send(res, 401, { error: "\u6CA1\u767B\u5F55" });
  if (p === "/api/password" && m === "POST") {
    const body = await readBody(req).catch(() => null);
    if (!body) return send(res, 400, { error: "\u8BF7\u6C42\u683C\u5F0F\u4E0D\u5BF9" });
    if (!verifyPassword(String(body.old ?? ""), me.hash))
      return send(res, 403, { error: "\u539F\u5BC6\u7801\u4E0D\u5BF9" });
    const next = String(body.new ?? "");
    if (next.length < 4) return send(res, 400, { error: "\u65B0\u5BC6\u7801\u81F3\u5C11 4 \u4F4D" });
    me.hash = hashPassword(next);
    me.updatedAt = Date.now();
    saveDb();
    return send(res, 200, { ok: true });
  }
  if (p === "/api/progress" && m === "GET") {
    return send(res, 200, { progress: me.progress, updatedAt: me.progressAt || 0 });
  }
  if (p === "/api/progress" && m === "PUT") {
    const body = await readBody(req, 2 << 20).catch(() => null);
    if (!body || typeof body.progress !== "object")
      return send(res, 400, { error: "\u8BF7\u6C42\u683C\u5F0F\u4E0D\u5BF9" });
    me.progress = body.progress;
    me.progressAt = Date.now();
    me.updatedAt = me.progressAt;
    saveDb();
    return send(res, 200, { ok: true, updatedAt: me.progressAt });
  }
  if (p === "/api/records/photo" && m === "POST") {
    const body = await readBody(req, 12 << 20).catch(() => null);
    if (!body) return send(res, 413, { error: "\u622A\u56FE\u592A\u5927\u4E86\uFF0C\u538B\u5C0F\u4E00\u70B9\u518D\u4F20" });
    const id = String(body.id ?? "");
    if (!/^[a-zA-Z0-9_-]{6,64}$/.test(id)) return send(res, 400, { error: "\u56FE\u7247\u7F16\u53F7\u4E0D\u5BF9" });
    const data = String(body.data ?? "");
    const m2 = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(data);
    if (!m2) return send(res, 400, { error: "\u53EA\u6536 JPG / PNG / WebP \u56FE\u7247" });
    const buf = Buffer.from(m2[2], "base64");
    if (buf.length > 8 << 20) return send(res, 413, { error: "\u622A\u56FE\u592A\u5927\u4E86\uFF0C\u538B\u5C0F\u4E00\u70B9\u518D\u4F20" });
    import_node_fs.default.mkdirSync(PHOTO_DIR, { recursive: true });
    import_node_fs.default.writeFileSync(photoPath(me.id, id), buf);
    return send(res, 200, { ok: true, id });
  }
  if (p.startsWith("/api/records/photo/")) {
    const id = decodeURIComponent(p.slice("/api/records/photo/".length));
    if (!/^[a-zA-Z0-9_-]{6,64}$/.test(id)) return send(res, 400, { error: "\u56FE\u7247\u7F16\u53F7\u4E0D\u5BF9" });
    const file = photoPath(me.id, id);
    if (m === "GET") {
      if (!import_node_fs.default.existsSync(file)) return send(res, 404, { error: "\u6CA1\u6709\u8FD9\u5F20\u56FE" });
      res.writeHead(200, {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, max-age=604800",
        "Accept-Ranges": "none"
      });
      return import_node_fs.default.createReadStream(file).pipe(res);
    }
    if (m === "DELETE") {
      try {
        import_node_fs.default.unlinkSync(file);
      } catch {
      }
      return send(res, 200, { ok: true });
    }
  }
  if (p === "/api/notes" && m === "POST") {
    const body = await readBody(req).catch(() => null);
    if (!body) return send(res, 400, { error: "\u8BF7\u6C42\u683C\u5F0F\u4E0D\u5BF9" });
    const text = String(body.text ?? "").trim();
    if (!text) return send(res, 400, { error: "\u7559\u8A00\u4E0D\u80FD\u4E3A\u7A7A" });
    const note = {
      id: `n-${Date.now().toString(36)}-${import_node_crypto.default.randomBytes(3).toString("hex")}`,
      kind: String(body.kind ?? ""),
      text,
      contact: String(body.contact ?? ""),
      fromId: me.id,
      from: me.name,
      createdAt: Date.now()
    };
    db.notes.unshift(note);
    db.notes = db.notes.slice(0, 2e3);
    saveDb();
    return send(res, 200, { note });
  }
  if (p === "/api/notes" && m === "GET") {
    if (me.role !== "admin") return send(res, 403, { error: "\u53EA\u6709\u7BA1\u7406\u5458\u80FD\u770B" });
    return send(res, 200, { notes: db.notes });
  }
  if (p === "/api/notes/mine" && m === "GET") {
    return send(res, 200, { notes: db.notes.filter((n) => n.fromId === me.id) });
  }
  if (p.startsWith("/api/notes/") && m === "DELETE") {
    const id = p.slice("/api/notes/".length);
    const i = db.notes.findIndex((n) => n.id === id);
    if (i < 0) return send(res, 200, { ok: true });
    if (me.role !== "admin" && db.notes[i].fromId !== me.id)
      return send(res, 403, { error: "\u53EA\u80FD\u5220\u81EA\u5DF1\u5199\u7684" });
    db.notes.splice(i, 1);
    saveDb();
    return send(res, 200, { ok: true });
  }
  if (p.startsWith("/api/admin/")) {
    if (me.role !== "admin") return send(res, 403, { error: "\u53EA\u6709\u7BA1\u7406\u5458\u80FD\u7BA1\u8D26\u53F7" });
    if (p === "/api/admin/users" && m === "GET") {
      return send(res, 200, {
        users: db.users.map((u) => ({
          ...publicUser(u),
          progressAt: u.progressAt || 0,
          done: Array.isArray(u.progress?.doneSteps) ? u.progress.doneSteps.length : 0,
          hasIdentity: !!u.progress?.identity
        }))
      });
    }
    const m2 = p.match(/^\/api\/admin\/users\/([^/]+)(?:\/(password|role|disabled))?$/);
    if (m2) {
      const u = db.users.find((x) => x.id === m2[1]);
      if (!u) return send(res, 404, { error: "\u6CA1\u6709\u8FD9\u4E2A\u8D26\u53F7" });
      const action = m2[2];
      if (!action && m === "DELETE") {
        if (u.id === me.id) return send(res, 400, { error: "\u4E0D\u80FD\u5220\u81EA\u5DF1" });
        if (u.role === "admin" && db.users.filter((x) => x.role === "admin").length <= 1)
          return send(res, 400, { error: "\u81F3\u5C11\u8981\u7559\u4E00\u4E2A\u7BA1\u7406\u5458" });
        db.users = db.users.filter((x) => x.id !== u.id);
        saveDb();
        return send(res, 200, { ok: true });
      }
      if (action === "password" && m === "POST") {
        const body = await readBody(req).catch(() => null);
        const next = String(body?.pass ?? "");
        if (next.length < 4) return send(res, 400, { error: "\u5BC6\u7801\u81F3\u5C11 4 \u4F4D" });
        u.hash = hashPassword(next);
        u.updatedAt = Date.now();
        saveDb();
        return send(res, 200, { ok: true });
      }
      if (action === "role" && m === "POST") {
        const body = await readBody(req).catch(() => null);
        const role = body?.role === "admin" ? "admin" : "user";
        if (role === "admin" && u.role !== "admin" && db.users.some((x) => x.role === "admin"))
          return send(res, 400, { error: "\u7BA1\u7406\u5458\u53EA\u80FD\u6709\u4E00\u4E2A" });
        if (role === "user" && u.role === "admin" && db.users.filter((x) => x.role === "admin").length <= 1)
          return send(res, 400, { error: "\u81F3\u5C11\u8981\u7559\u4E00\u4E2A\u7BA1\u7406\u5458" });
        u.role = role;
        u.updatedAt = Date.now();
        saveDb();
        return send(res, 200, { ok: true });
      }
      if (action === "disabled" && m === "POST") {
        const body = await readBody(req).catch(() => null);
        if (u.id === me.id) return send(res, 400, { error: "\u4E0D\u80FD\u505C\u7528\u81EA\u5DF1" });
        u.disabled = !!body?.disabled;
        u.updatedAt = Date.now();
        saveDb();
        return send(res, 200, { ok: true });
      }
    }
    return send(res, 404, { error: "\u6CA1\u6709\u8FD9\u4E2A\u63A5\u53E3" });
  }
  return send(res, 404, { error: "\u6CA1\u6709\u8FD9\u4E2A\u63A5\u53E3" });
}
function useEmbeddedFiles(map) {
  EMBEDDED_FILES = map;
}
function serveEmbedded(req, res, url, M) {
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, "");
  if (rel === "" || rel.endsWith("/")) rel += "index.html";
  const hit = M.get(rel);
  if (hit) return sendBuffer(hit, res, rel);
  if (import_node_path.default.extname(rel)) return send(res, 404, "not found");
  const index = M.get("index.html");
  if (!index) return send(res, 404, "\u8FD8\u6CA1\u6709\u6253\u5305\uFF1A\u5148\u5728 app \u91CC\u8DD1 npm run build");
  return sendBuffer(index, res, "index.html");
}
function sendBuffer(buf, res, rel) {
  const ext = import_node_path.default.extname(rel).toLowerCase();
  const isAsset = rel.startsWith("assets/");
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": isAsset ? "public, max-age=31536000, immutable" : "no-cache",
    "Content-Length": buf.length,
    "Accept-Ranges": "none"
  });
  res.end(buf);
}
function serveStatic(req, res, url) {
  const M = embeddedFiles();
  if (M) return serveEmbedded(req, res, url, M);
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const file = import_node_path.default.resolve(STATIC_DIR, "." + rel);
  if (!file.startsWith(STATIC_DIR)) return send(res, 403, "forbidden");
  import_node_fs.default.stat(file, (err, st) => {
    if (!err && st.isFile()) return sendFile(file, res);
    if (err && import_node_path.default.extname(file)) return send(res, 404, "not found");
    const index = import_node_path.default.join(STATIC_DIR, "index.html");
    import_node_fs.default.stat(index, (e2) => {
      if (e2) return send(res, 404, "\u8FD8\u6CA1\u6709\u6253\u5305\uFF1A\u5148\u5728 app \u91CC\u8DD1 npm run build");
      sendFile(index, res);
    });
  });
}
function sendFile(file, res) {
  const ext = import_node_path.default.extname(file).toLowerCase();
  const isAsset = file.includes(`${import_node_path.default.sep}assets${import_node_path.default.sep}`);
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": isAsset ? "public, max-age=31536000, immutable" : "no-cache",
    "Accept-Ranges": "none"
  });
  import_node_fs.default.createReadStream(file).pipe(res);
}
function promptLine(text, hide) {
  return new Promise((resolve) => {
    const rl = import_node_readline.default.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hide) rl._writeToOutput = () => {
    };
    rl.question(text, (ans) => {
      rl.close();
      if (hide) process.stdout.write("\n");
      resolve(ans);
    });
  });
}
async function ensureAdmin(name) {
  let pass = ADMIN_PASS;
  if (!pass) {
    if (!process.stdin.isTTY) {
      console.error("\u6CA1\u7ED9\u5BC6\u7801\uFF1A\u52A0 --admin-pass \u4F60\u7684\u5BC6\u7801\uFF0C\u6216\u8005\u76F4\u63A5\u5728\u547D\u4EE4\u884C\u91CC\u8FD0\u884C\u4EE5\u4FBF\u624B\u52A8\u8F93\u5165");
      process.exit(1);
    }
    process.stdout.write(`\u7ED9\u7BA1\u7406\u5458\u300C${name}\u300D\u8BBE\u7F6E\u5BC6\u7801\uFF1A`);
    pass = await promptLine("", true);
    process.stdout.write("\u518D\u8F93\u4E00\u6B21\uFF1A");
    const again = await promptLine("", true);
    if (pass !== again) {
      console.error("\u4E24\u6B21\u8F93\u5165\u4E0D\u4E00\u6837\uFF0C\u7BA1\u7406\u5458\u6CA1\u6709\u6539\u52A8");
      process.exit(1);
    }
  }
  if (pass.length < 4) {
    console.error("\u5BC6\u7801\u81F3\u5C11 4 \u4F4D");
    process.exit(1);
  }
  const now = Date.now();
  let u = db.users.find((x) => x.name === name);
  if (u) {
    u.hash = hashPassword(pass);
    u.role = "admin";
    u.disabled = false;
    u.updatedAt = now;
  } else {
    u = {
      id: newId(),
      name,
      role: "admin",
      hash: hashPassword(pass),
      disabled: false,
      createdAt: now,
      updatedAt: now,
      progress: null,
      progressAt: 0
    };
    db.users.push(u);
  }
  saveDb();
  console.log(`\u7BA1\u7406\u5458\u8D26\u53F7\u5DF2\u5C31\u4F4D\uFF1A\u300C${name}\u300D\u3002\u5168\u7CFB\u7EDF\u53EA\u6709\u8FD9\u4E00\u4E2A\u7BA1\u7406\u5458\uFF0C\u6CE8\u518C\u53EA\u80FD\u5F97\u5230\u666E\u901A\u8D26\u53F7\u3002`);
}
function lanAddresses() {
  const real = [];
  const virtual = [];
  const isVirtual = /VMware|VirtualBox|vEthernet|Hyper-V|TAP|Tailscale|ZeroTier|Loopback/i;
  for (const [name, list] of Object.entries(import_node_os.default.networkInterfaces())) {
    for (const n of list || []) {
      if (n.family !== "IPv4" || n.internal) continue;
      const hit = { name, address: n.address };
      if (isVirtual.test(name)) virtual.push(hit);
      else real.push(hit);
    }
  }
  return real.length > 0 ? real : virtual;
}
function onReady() {
  console.log(`\u73DE\u5730\u661F\u542F\u670D\u52A1\u5668\u5DF2\u542F\u52A8\uFF1Ahttp://127.0.0.1:${listenPort}`);
  if (HOST === "0.0.0.0") {
    for (const { name, address } of lanAddresses()) {
      console.log(`  \u624B\u673A\u8FDE\u540C\u4E00\u4E2A Wi-Fi\uFF0C\u6253\u5F00\uFF1Ahttp://${address}:${listenPort}\uFF08${name}\uFF09`);
    }
  }
  console.log(embeddedFiles() ? "  \u7F51\u9875\u76EE\u5F55\uFF1A\u5DF2\u6253\u5305\u5728\u672C\u7A0B\u5E8F\u91CC" : `  \u7F51\u9875\u76EE\u5F55\uFF1A${STATIC_DIR}`);
  console.log(`  \u6570\u636E\u76EE\u5F55\uFF1A${DATA_DIR}`);
  const admins = db.users.filter((u) => u.role === "admin").map((u) => u.name);
  if (admins.length) {
    console.log(`  \u5DF2\u6709\u8D26\u53F7 ${db.users.length} \u4E2A\uFF0C\u7BA1\u7406\u5458\uFF1A${admins.join("\u3001")}`);
  } else {
    console.log(`  \u5DF2\u6709\u8D26\u53F7 ${db.users.length} \u4E2A\uFF1B\u8FD8\u6CA1\u6709\u7BA1\u7406\u5458\u8D26\u53F7`);
    console.log(
      DESKTOP ? "  \u672C\u673A\u7248\u4E0D\u7528\u7BA1\u7406\u5458\uFF1A\u8D26\u53F7\u4E0E\u8FDB\u5EA6\u90FD\u5728\u8FD9\u4E00\u53F0\u7535\u8111\u4E0A" : "  \u8981\u8BBE\u7BA1\u7406\u5458\uFF1A\u5148\u505C\u6389\u670D\u52A1\u5668\uFF0C\u518D\u8FD0\u884C node server/server.mjs --init-admin \u4F60\u7684\u540D\u5B57"
    );
  }
  if (AUTO_OPEN) {
    const url = `http://127.0.0.1:${listenPort}`;
    const cmd = process.platform === "win32" ? "cmd" : process.platform === "darwin" ? "open" : "xdg-open";
    const argv = process.platform === "win32" ? ["/c", "start", "", url] : [url];
    (0, import_node_child_process.spawn)(cmd, argv, { detached: true, stdio: "ignore" }).unref();
  }
}
function startListening() {
  server.once("error", (e) => {
    if (FIND_PORT && e.code === "EADDRINUSE" && listenPort < PORT + 30) {
      listenPort++;
      startListening();
      return;
    }
    console.error(`[\u542F\u52A8\u5931\u8D25] ${e.message}`);
    process.exit(1);
  });
  server.listen(listenPort, HOST, onReady);
}
var import_node_http, import_node_fs, import_node_path, import_node_crypto, import_node_os, import_node_readline, import_node_child_process, import_node_url, import_meta, HERE, args, argOf, PORT, HOST, DATA_DIR, FIND_PORT, AUTO_OPEN, STATIC_DIR, USERS_FILE, PHOTO_DIR, SESSION_FILE, SESSION_DAYS, DESKTOP, INIT_ADMIN, ADMIN_PASS, db, saveDb, sessions, saveSessions, newId, photoPath, publicUser, req0Protocol, hits, NAME_MAX, cleanName, MIME, EMBEDDED_FILES, embeddedFiles, server, boot, listenPort;
var init_server = __esm({
  "server/server.mjs"() {
    "use strict";
    import_node_http = __toESM(require("node:http"), 1);
    import_node_fs = __toESM(require("node:fs"), 1);
    import_node_path = __toESM(require("node:path"), 1);
    import_node_crypto = __toESM(require("node:crypto"), 1);
    import_node_os = __toESM(require("node:os"), 1);
    import_node_readline = __toESM(require("node:readline"), 1);
    import_node_child_process = require("node:child_process");
    import_node_url = require("node:url");
    import_meta = {};
    HERE = (() => {
      try {
        return import_node_path.default.dirname((0, import_node_url.fileURLToPath)(import_meta.url));
      } catch {
        return process.cwd();
      }
    })();
    args = process.argv.slice(2);
    argOf = (k, d) => {
      const i = args.indexOf(k);
      return i >= 0 && args[i + 1] ? args[i + 1] : d;
    };
    PORT = Number(process.env.PORT || argOf("--port", "3000"));
    HOST = process.env.HOST || argOf("--host", "0.0.0.0");
    DATA_DIR = import_node_path.default.resolve(argOf("--data", process.env.LJSQ_DATA || import_node_path.default.join(HERE, "data")));
    FIND_PORT = process.env.LJSQ_FIND_PORT === "1";
    AUTO_OPEN = args.includes("--open") || process.env.LJSQ_OPEN === "1";
    STATIC_DIR = import_node_path.default.resolve(argOf("--static", import_node_path.default.join(HERE, "..", "dist")));
    USERS_FILE = import_node_path.default.join(DATA_DIR, "users.json");
    PHOTO_DIR = import_node_path.default.join(DATA_DIR, "photos");
    SESSION_FILE = import_node_path.default.join(DATA_DIR, "sessions.json");
    SESSION_DAYS = 30;
    DESKTOP = process.env.LJSQ_DESKTOP === "1";
    INIT_ADMIN = String(
      argOf("--init-admin", argOf("--first-admin", process.env.LJSQ_ADMIN || ""))
    ).trim();
    ADMIN_PASS = String(argOf("--admin-pass", process.env.LJSQ_ADMIN_PASS || ""));
    import_node_fs.default.mkdirSync(DATA_DIR, { recursive: true });
    db = loadJSON(USERS_FILE, { v: 1, users: [], notes: [] });
    if (!Array.isArray(db.users)) db.users = [];
    if (!Array.isArray(db.notes)) db.notes = [];
    saveDb = () => saveJSON(USERS_FILE, db);
    sessions = new Map(Object.entries(loadJSON(SESSION_FILE, {})));
    saveSessions = () => {
      const now = Date.now();
      const out = {};
      for (const [k, v] of sessions) if (v.exp > now) out[k] = v;
      saveJSON(SESSION_FILE, out);
    };
    newId = () => `u-${Date.now().toString(36)}-${import_node_crypto.default.randomBytes(3).toString("hex")}`;
    photoPath = (uid, photoId) => import_node_path.default.join(PHOTO_DIR, `${uid}__${photoId}.jpg`);
    publicUser = (u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      disabled: !!u.disabled,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt
    });
    req0Protocol = "";
    hits = /* @__PURE__ */ new Map();
    NAME_MAX = 12;
    cleanName = (s) => String(s ?? "").trim().replace(/\s+/g, " ");
    MIME = {
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".webp": "image/webp",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".svg": "image/svg+xml",
      ".ico": "image/x-icon",
      ".woff2": "font/woff2",
      ".wasm": "application/wasm",
      ".gz": "application/gzip",
      ".zip": "application/zip",
      ".pdf": "application/pdf",
      ".txt": "text/plain; charset=utf-8"
    };
    EMBEDDED_FILES = null;
    embeddedFiles = () => EMBEDDED_FILES || globalThis.__LJSQ_FILES || null;
    server = import_node_http.default.createServer(async (req, res) => {
      req0Protocol = String(req.headers["x-forwarded-proto"] || "");
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      try {
        if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
        if (req.method !== "GET" && req.method !== "HEAD")
          return send(res, 405, "method not allowed");
        return serveStatic(req, res, url);
      } catch (e) {
        console.error("[error]", e);
        if (!res.headersSent) send(res, 500, { error: "\u670D\u52A1\u5668\u51FA\u9519\u4E86" });
      }
    });
    boot = () => {
      if (!INIT_ADMIN) return startListening();
      ensureAdmin(INIT_ADMIN).then(startListening).catch((e) => {
        console.error("[\u7BA1\u7406\u5458\u8BBE\u7F6E\u5931\u8D25]", e?.message || e);
        process.exit(1);
      });
    };
    listenPort = PORT;
    boot();
  }
});

// desktop/main.cjs
var fs2 = require("node:fs");
var os2 = require("node:os");
var path2 = require("node:path");
var zlib = require("node:zlib");
var ASSET = "dist.tar.gz";
function readAsset() {
  let sea = null;
  try {
    sea = require("node:sea");
  } catch (e) {
    console.error("[sea] \u62FF\u4E0D\u5230 node:sea\uFF1A", e.message);
  }
  if (sea && sea.isSea()) {
    try {
      return Buffer.from(sea.getAsset(ASSET));
    } catch (e) {
      console.error("\u7F51\u9875\u5305\u53D6\u4E0D\u51FA\u6765\uFF1A", e.message);
    }
  }
  const dev = path2.join(__dirname, ASSET);
  if (fs2.existsSync(dev)) return fs2.readFileSync(dev);
  return null;
}
function untar(buf) {
  const files2 = /* @__PURE__ */ new Map();
  const str = (b, from, to) => b.toString("utf8", from, to).replace(/\0[\s\S]*$/, "").trim();
  let off = 0;
  while (off + 512 <= buf.length) {
    const header = buf.subarray(off, off + 512);
    if (header.every((x) => x === 0)) break;
    const name = str(header, 0, 100);
    const size = parseInt(str(header, 124, 136) || "0", 8) || 0;
    const type = String.fromCharCode(header[156] || 48);
    const prefix = str(header, 345, 500);
    const full = (prefix ? `${prefix}/${name}` : name).replace(/^\.\//, "").replace(/\/$/, "");
    off += 512;
    if ((type === "0" || type === "\0" || type === "7") && full) {
      files2.set(full, buf.subarray(off, off + size));
    }
    off += Math.ceil(size / 512) * 512;
  }
  return files2;
}
var packed = readAsset();
if (!packed) {
  console.error("\u627E\u4E0D\u5230\u6253\u5305\u597D\u7684\u7F51\u9875\uFF08dist.tar.gz\uFF09\uFF0C\u8FD9\u4E2A\u7A0B\u5E8F\u4E0D\u5B8C\u6574\u3002");
  process.exit(1);
}
var files;
try {
  files = untar(zlib.gunzipSync(packed));
} catch (e) {
  console.error("\u7F51\u9875\u5305\u89E3\u4E0D\u5F00\uFF1A", e.message);
  process.exit(1);
}
var appDir = path2.join(
  process.env.APPDATA || path2.join(os2.homedir(), "AppData", "Roaming"),
  "\u73DE\u5730\u661F\u542F"
);
fs2.mkdirSync(appDir, { recursive: true });
process.env.LJSQ_DATA = process.env.LJSQ_DATA || path2.join(appDir, "data");
process.env.LJSQ_DESKTOP = "1";
process.env.LJSQ_FIND_PORT = "1";
if (process.env.LJSQ_OPEN === void 0) process.env.LJSQ_OPEN = "1";
process.env.PORT = process.env.PORT || "3000";
process.env.HOST = process.env.HOST || "0.0.0.0";
globalThis.__LJSQ_FILES = files;
process.title = "\u73DE\u5730\u661F\u542F";
console.log("");
console.log("  \u73DE\u5730\u661F\u542F \xB7 \u5730\u7403\u4E0E\u7A7A\u95F4\u79D1\u5B66\u6280\u672F\u5B66\u9662");
console.log(`  \u5DF2\u8F7D\u5165\u7F51\u9875 ${files.size} \u4E2A\u6587\u4EF6\uFF0C\u6B63\u5728\u542F\u52A8\u2026\u2026`);
console.log("  \u6D4F\u89C8\u5668\u4F1A\u81EA\u52A8\u6253\u5F00\uFF1B\u7528\u5B8C\u5173\u6389\u8FD9\u4E2A\u9ED1\u8272\u7A97\u53E3\u5C31\u662F\u9000\u51FA\u3002");
console.log("");
init_server();
