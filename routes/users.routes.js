// backend/routes/users.routes.js
import { Router } from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";

import { db } from "../db.js";
import { verifyToken } from "../auth.js";

export const usersRouter = Router();

// ===== Helpers sqlite (promises) =====
function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}
function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}
function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

// ===== Guardas de role =====
function requireComando(req, res, next) {
  if (req.user?.funcao !== "Comando") {
    return res.status(403).json({ error: "Acesso reservado ao Comando." });
  }
  next();
}
function allowSelfOrComando(req, res, next) {
  // se o id do path é igual ao do token, ok; senão precisa ser Comando
  const targetId = Number(req.params.id);
  if (req.user?.id === targetId || req.user?.funcao === "Comando") return next();
  return res.status(403).json({ error: "Sem permissão." });
}

// ===== Upload de avatar (perfil) =====
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const avatarsDir = path.join(__dirname, "..", "uploads", "avatars");
if (!fs.existsSync(avatarsDir)) fs.mkdirSync(avatarsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, avatarsDir),
  filename: (req, file, cb) =>
    cb(null, Date.now() + "_" + file.originalname.replace(/\s+/g, "_")),
});
const uploadAvatar = multer({ storage });

// ===================================================================
//                        ROTAS PÚBLICAS? (nenhuma)
// ===================================================================

// ===================================================================
//                        ROTAS PROTEGIDAS
// ===================================================================
usersRouter.use(verifyToken);

/* -------------------------------------------------------------------
   PERFIL (ME)
------------------------------------------------------------------- */

// GET /api/users/me  -> dados do próprio utilizador + promoções
usersRouter.get("/me", async (req, res) => {
  try {
    const u = await get(
      "SELECT id, username, nome, cargo, funcao, foto_url, data_entrada FROM users WHERE id=?",
      [req.user.id]
    );
    if (!u) return res.status(404).json({ error: "Utilizador não encontrado." });
    const promotions = await all(
      "SELECT cargo, data_efetiva, motivo FROM promotions WHERE user_id=? ORDER BY data_efetiva DESC",
      [req.user.id]
    );
    res.json({ user: u, promotions });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PATCH /api/users/me  -> atualizar nome
usersRouter.patch("/me", async (req, res) => {
  try {
    const { nome } = req.body || {};
    if (!nome || !nome.trim()) return res.status(400).json({ error: "Nome em falta." });
    await run("UPDATE users SET nome=? WHERE id=?", [nome.trim(), req.user.id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/users/me/avatar  -> upload de foto
usersRouter.post("/me/avatar", uploadAvatar.single("avatar"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Ficheiro em falta." });
    const rel = "/uploads/avatars/" + path.basename(req.file.path);
    await run("UPDATE users SET foto_url=? WHERE id=?", [rel, req.user.id]);
    res.json({ ok: true, foto_url: rel });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/* -------------------------------------------------------------------
   ADMIN (COMANDO)
------------------------------------------------------------------- */

// GET /api/users  -> listar todos (apenas Comando)
usersRouter.get("/", requireComando, async (_req, res) => {
  try {
    const rows = await all(
      "SELECT id, username, nome, funcao, cargo, ativo FROM users ORDER BY id DESC"
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/users  -> criar utilizador (Comando)
usersRouter.post("/", requireComando, async (req, res) => {
  try {
    const { username, nome, funcao, cargo, password, data_entrada } = req.body || {};
    if (!username || !nome || !funcao || !cargo || !password || !data_entrada) {
      return res.status(400).json({ error: "Campos obrigatórios em falta." });
    }
    const hash = bcrypt.hashSync(password, 10);
    const r = await run(
      `INSERT INTO users (username, nome, cargo, funcao, password_hash, foto_url, data_entrada, ativo)
       VALUES (?,?,?,?,?,?,?,1)`,
      [username.trim(), nome.trim(), cargo, funcao, hash, "", data_entrada]
    );
    res.json({ ok: true, id: r.lastID });
  } catch (e) {
    if (String(e.message).includes("UNIQUE constraint failed: users.username")) {
      return res.status(409).json({ error: "Username já existe." });
    }
    res.status(500).json({ error: e.message });
  }
});

// PATCH /api/users/:id/activate  -> ativar/desativar (Comando)
usersRouter.patch("/:id/activate", requireComando, async (req, res) => {
  try {
    const { ativo } = req.body || {};
    const id = Number(req.params.id);
    if (ativo !== 0 && ativo !== 1) return res.status(400).json({ error: "Valor de 'ativo' inválido." });
    await run("UPDATE users SET ativo=? WHERE id=?", [ativo, id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/users/:id/promotions  -> registar promoção (Comando)
usersRouter.post("/:id/promotions", requireComando, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { cargo, data_efetiva, motivo } = req.body || {};
    if (!cargo || !data_efetiva) return res.status(400).json({ error: "Campos obrigatórios em falta." });

    // atualiza o cargo atual no perfil e regista histórico
    await run("UPDATE users SET cargo=? WHERE id=?", [cargo, id]);
    await run(
      "INSERT INTO promotions (user_id, cargo, data_efetiva, motivo) VALUES (?,?,?,?)",
      [id, cargo, data_efetiva, motivo || null]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/users/:id/promotions  -> listar promoções (self ou Comando)
usersRouter.get("/:id/promotions", allowSelfOrComando, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await all(
      "SELECT cargo, data_efetiva, motivo FROM promotions WHERE user_id=? ORDER BY data_efetiva DESC",
      [id]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
