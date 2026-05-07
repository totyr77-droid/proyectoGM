import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const PORT = process.env.PORT || 3000;
const ROOT = process.cwd();
const DATA_DIR = join(ROOT, "data");
const DB_PATH = join(DATA_DIR, "portal-gm.sqlite");

if (!existsSync(DATA_DIR)) {
  mkdirSync(DATA_DIR);
}

const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_online INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function hashPassword(password) {
  return createHash("sha256").update(password).digest("hex");
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

async function readBody(request) {
  let body = "";

  for await (const chunk of request) {
    body += chunk;
  }

  return body ? JSON.parse(body) : {};
}

function publicUser(row) {
  return {
    name: row.name,
    email: row.email,
    isOnline: Boolean(row.is_online)
  };
}

async function handleApi(request, response, pathname) {
  if (request.method === "POST" && pathname === "/api/register") {
    const { name, email, password } = await readBody(request);
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const cleanName = String(name || "").trim();

    if (!cleanName || !normalizedEmail || !password) {
      sendJson(response, 400, { error: "Faltan datos para crear la cuenta." });
      return;
    }

    const existingUser = db
      .prepare("SELECT email FROM users WHERE email = ?")
      .get(normalizedEmail);

    if (existingUser) {
      sendJson(response, 409, { error: "Ese correo ya tiene cuenta." });
      return;
    }

    db.prepare("INSERT INTO users (name, email, password_hash, is_online) VALUES (?, ?, ?, 1)")
      .run(cleanName, normalizedEmail, hashPassword(password));

    sendJson(response, 201, { user: { name: cleanName, email: normalizedEmail, isOnline: true } });
    return;
  }

  if (request.method === "POST" && pathname === "/api/login") {
    const { email, password } = await readBody(request);
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const user = db
      .prepare("SELECT name, email, password_hash, is_online FROM users WHERE email = ?")
      .get(normalizedEmail);

    if (!user) {
      sendJson(response, 404, { error: "Ese correo no esta registrado." });
      return;
    }

    if (user.password_hash !== hashPassword(password || "")) {
      sendJson(response, 401, { error: "Contrasena incorrecta." });
      return;
    }

    db.prepare("UPDATE users SET is_online = 1 WHERE email = ?").run(normalizedEmail);
    sendJson(response, 200, { user: { name: user.name, email: user.email, isOnline: true } });
    return;
  }

  if (request.method === "GET" && pathname === "/api/users") {
    const users = db
      .prepare("SELECT name, email, is_online FROM users ORDER BY name COLLATE NOCASE")
      .all()
      .map(publicUser);

    sendJson(response, 200, { users });
    return;
  }

  if (request.method === "PATCH" && pathname === "/api/status") {
    const { email, isOnline } = await readBody(request);
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const result = db
      .prepare("UPDATE users SET is_online = ? WHERE email = ?")
      .run(isOnline ? 1 : 0, normalizedEmail);

    if (result.changes === 0) {
      sendJson(response, 404, { error: "Usuario no encontrado." });
      return;
    }

    sendJson(response, 200, { ok: true });
    return;
  }

  sendJson(response, 404, { error: "Ruta no encontrada." });
}

async function serveStatic(response, pathname) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = resolve(ROOT, normalize(requestedPath).replace(/^[/\\]+/, ""));

  if (!filePath.startsWith(ROOT)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const fileStat = await stat(filePath);

    if (!fileStat.isFile()) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream"
    });
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
}

const server = createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url, `http://${request.headers.host}`);

    if (pathname.startsWith("/api/")) {
      await handleApi(request, response, pathname);
      return;
    }

    await serveStatic(response, pathname);
  } catch (error) {
    sendJson(response, 500, { error: "Error interno del servidor." });
  }
});

server.listen(PORT, () => {
  console.log(`Portal GM listo en el puerto ${PORT}`);
});
