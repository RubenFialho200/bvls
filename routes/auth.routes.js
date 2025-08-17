// backend/routes/auth.routes.js
import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../db.js";
import { verifyToken } from "../auth.js";

export const authRouter = Router();

// Helpers sqlite (promises)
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

// POST /api/auth/login  { username, password }
authRouter.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password)
      return res.status(400).json({ error: "Credenciais em falta." });

    const u = await get(
      "SELECT id, username, nome, cargo, funcao, password_hash, ativo FROM users WHERE username = ?",
      [username]
    );
    if (!u || !u.ativo) return res.status(401).json({ error: "Credenciais inválidas" });

    const ok = bcrypt.compareSync(password, u.password_hash);
    if (!ok) return res.status(401).json({ error: "Credenciais inválidas" });

    const payload = { id: u.id, username: u.username, funcao: u.funcao, cargo: u.cargo };
    const token = jwt.sign(payload, process.env.JWT_SECRET || "devsecret", { expiresIn: "12h" });

    // devolve dados públicos do utilizador
    const user = { id: u.id, username: u.username, nome: u.nome, funcao: u.funcao, cargo: u.cargo };
    res.json({ token, user });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/auth/change-password  { atual, nova }  (autenticado)
authRouter.post("/change-password", verifyToken, async (req, res) => {
  try {
    const { atual, nova } = req.body || {};
    if (!atual || !nova) return res.status(400).json({ error: "Campos em falta." });

    const u = await get("SELECT id, password_hash FROM users WHERE id=?", [req.user.id]);
    if (!u) return res.status(404).json({ error: "Utilizador não encontrado." });

    const ok = bcrypt.compareSync(atual, u.password_hash);
    if (!ok) return res.status(401).json({ error: "Palavra-passe atual incorreta." });

    const hash = bcrypt.hashSync(nova, 10);
    await run("UPDATE users SET password_hash=? WHERE id=?", [hash, req.user.id]);

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
