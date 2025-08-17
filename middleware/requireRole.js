export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Não autenticado" });
    if (!roles.includes(req.user.funcao)) return res.status(403).json({ error: "Sem permissão" });
    next();
  };
}
