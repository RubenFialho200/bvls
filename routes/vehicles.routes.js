import express from "express";
import { db } from "../db.js";
import { verifyToken } from "../auth.js";
import { requireRole } from "../middleware/requireRole.js";

export const vehiclesRouter = express.Router();
vehiclesRouter.use(verifyToken);

vehiclesRouter.get("/", (req,res)=>{
  db.all("SELECT * FROM vehicles ORDER BY id",[],(e,rows)=>{
    if(e) return res.status(500).json({error:e.message}); res.json(rows);
  });
});
vehiclesRouter.post("/", requireRole("Comando"), (req,res)=>{
  const { designacao, categoria, codigo, estado } = req.body;
  db.run("INSERT INTO vehicles (designacao,categoria,codigo,estado) VALUES (?,?,?,?)",
    [designacao,categoria,codigo||"",estado||"Operacional"], function(e){
      if(e) return res.status(400).json({error:e.message}); res.json({ id:this.lastID });
    });
});
vehiclesRouter.patch("/:id", requireRole("Comando"), (req,res)=>{
  const fields = ["designacao","categoria","codigo","estado"];
  const sets=[]; const vals=[];
  fields.forEach(f=>{ if(req.body[f]!==undefined){ sets.push(`${f}=?`); vals.push(req.body[f]); } });
  if(!sets.length) return res.json({ ok:true });
  vals.push(req.params.id);
  db.run(`UPDATE vehicles SET ${sets.join(",")} WHERE id=?`, vals, function(e){
    if(e) return res.status(400).json({error:e.message}); res.json({ ok:true });
  });
});
vehiclesRouter.delete("/:id", requireRole("Comando"), (req,res)=>{
  db.run("DELETE FROM vehicles WHERE id=?", [req.params.id], function(e){
    if(e) return res.status(500).json({error:e.message}); res.json({ ok:true });
  });
});
