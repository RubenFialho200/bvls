import express from "express";
import { db } from "../db.js";
import { verifyToken } from "../auth.js";
import { requireRole } from "../middleware/requireRole.js";

export const incidentsRouter = express.Router();
incidentsRouter.use(verifyToken);

incidentsRouter.get("/", (req,res)=>{
  db.all("SELECT * FROM incidents ORDER BY id DESC",[],(e,rows)=>{
    if(e) return res.status(500).json({error:e.message}); res.json(rows);
  });
});

incidentsRouter.post("/", requireRole("Operador","Comando"), (req,res)=>{
  const { tipo, prioridade, local, cadu, csrepc, chefe_username, viaturas, tripulacao, notas } = req.body;
  db.run("INSERT INTO incidents (tipo,prioridade,local,cadu,csrepc,chefe_username,viaturas,tripulacao,notas) VALUES (?,?,?,?,?,?,?,?,?)",
    [tipo,prioridade,local,cadu||null,csrepc||null,chefe_username||"",viaturas||"",tripulacao||"",notas||""],
    function(e){ if(e) return res.status(400).json({error:e.message}); res.json({ id:this.lastID }); }
  );
});

incidentsRouter.patch("/:id", requireRole("Operador","Comando"), (req,res)=>{
  const fields = ["tipo","prioridade","local","cadu","csrepc","chefe_username","viaturas","tripulacao","notas","estado"];
  const sets = []; const vals=[];
  for(const f of fields){ if(req.body[f]!==undefined){ sets.push(`${f}=?`); vals.push(req.body[f]); } }
  if(!sets.length) return res.json({ ok:true });
  vals.push(req.params.id);
  db.run(`UPDATE incidents SET ${sets.join(",")} WHERE id=?`, vals, function(e){
    if(e) return res.status(400).json({error:e.message}); res.json({ ok:true });
  });
});

incidentsRouter.post("/:id/confirm", requireRole("Operador","Comando"), (req,res)=>{
  db.run("UPDATE incidents SET estado='confirmada' WHERE id=?", [req.params.id], function(e){
    if(e) return res.status(500).json({error:e.message}); res.json({ ok:true });
  });
});

incidentsRouter.post("/:id/close", requireRole("Operador","Comando"), (req,res)=>{
  db.run("UPDATE incidents SET estado='encerrada', closed_at=datetime('now') WHERE id=?", [req.params.id], function(e){
    if(e) return res.status(500).json({error:e.message});
    db.get("SELECT * FROM reports WHERE incident_id=?", [req.params.id], (e2,r)=>{
      if(e2) return res.status(500).json({error:e2.message});
      if(r) return res.json({ ok:true });
      db.get("SELECT * FROM incidents WHERE id=?", [req.params.id], (e3,inc)=>{
        if(e3) return res.status(500).json({error:e3.message});
        const conteudo = JSON.stringify({ resumo:"", observacoes:"", fotos:[] });
        db.run("INSERT INTO reports (incident_id,tipo,conteudo,finalizado,chefe_username) VALUES (?,?,?,?,?)",
          [inc.id, inc.tipo, conteudo, 0, inc.chefe_username||""], function(e4){
            if(e4) return res.status(500).json({error:e4.message});
            res.json({ ok:true });
          });
      });
    });
  });
});
