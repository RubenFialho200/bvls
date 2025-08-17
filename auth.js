import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
dotenv.config();
const JWT_SECRET = process.env.JWT_SECRET || "devsecret";

export function sign(user) {
  return jwt.sign(
    { id: user.id, username: user.username, funcao: user.funcao, cargo: user.cargo },
    JWT_SECRET,
    { expiresIn: "2d" }
  );
}
export function verifyToken(req, res, next) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Token em falta" });
  jwt.verify(token, JWT_SECRET, (err, payload) => {
    if (err) return res.status(401).json({ error: "Token inválido" });
    req.user = payload;
    next();
  });
}
export const hashPassword = (pw) => bcrypt.hashSync(pw, 10);
export const comparePassword = (pw, hash) => bcrypt.compareSync(pw, hash);
