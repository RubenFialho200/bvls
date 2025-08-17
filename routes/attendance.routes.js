import express from "express";
import { db } from "../db.js";
import { verifyToken } from "../auth.js";

export const attendanceRouter = express.Router();
attendanceRouter.use(verifyToken);

attendanceRouter.post("/start",(req,res)=>{
  db.run("INSERT INTO attendance (username,started_at) VALUES (?, datetime('now'))",[req.user.username], function(e){
    if(e) return res.status(500).json({error:e.message}); res.json({ id:this.lastID });
  });
});
attendanceRouter.post("/end",(req,res)=>{
  db.get("SELECT * FROM attendance WHERE username=? AND ended_at IS NULL ORDER BY id DESC LIMIT 1",[req.user.username],(e,row)=>{
    if(e) return res.status(500).json({error:e.message});
    if(!row) return res.status(400).json({error:"Nenhum turno ativo"});
    db.run("UPDATE attendance SET ended_at=datetime('now') WHERE id=?", [row.id], function(e2){
      if(e2) return res.status(500).json({error:e2.message}); res.json({ ok:true });
    });
  });
});
attendanceRouter.get("/me",(req,res)=>{
  db.all("SELECT * FROM attendance WHERE username=? ORDER BY id DESC", [req.user.username], (e,rows)=>{
    if(e) return res.status(500).json({error:e.message}); res.json(rows);
  });
});

