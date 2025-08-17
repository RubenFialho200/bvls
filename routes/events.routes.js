import express from "express";
import { db } from "../db.js";
import { verifyToken } from "../auth.js";
import { requireRole } from "../middleware/requireRole.js";

export const eventsRouter = express.Router();
eventsRouter.use(verifyToken);

eventsRouter.get("/", (req,res)=>{
  db.all("SELECT * FROM events ORDER BY date(data) ASC, time(hora) ASC",[],(e,rows)=>{
    if(e) return res.status(500).json({error:e.message}); res.json(rows);
  });
});
eventsRouter.post("/", (req,res)=>{
  const { tipo, titulo, data, hora, notas } = req.body;
  db.run("INSERT INTO events (tipo,titulo,data,hora,notas,estado) VALUES (?,?,?,?,?,?)",
    [tipo,titulo,data,hora,notas||"", 'pendente'], function(e){
      if(e) return res.status(400).json({error:e.message}); res.json({ id:this.lastID });
    });
});
eventsRouter.post("/:id/approve", requireRole("Comando"), (req,res)=>{
  db.run("UPDATE events SET estado='aprovado' WHERE id=?", [req.params.id], function(e){
    if(e) return res.status(500).json({error:e.message}); res.json({ ok:true });
  });
});
eventsRouter.post("/:id/reject", requireRole("Comando"), (req,res)=>{
  db.run("UPDATE events SET estado='rejeitado' WHERE id=?", [req.params.id], function(e){
    if(e) return res.status(500).json({error:e.message}); res.json({ ok:true });
  });
});
