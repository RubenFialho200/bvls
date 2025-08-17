import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";
import fs from "fs";

import { initDb, db } from "./db.js";
import { authRouter } from "./routes/auth.routes.js";
import { usersRouter } from "./routes/users.routes.js";
import { incidentsRouter } from "./routes/incidents.routes.js";
import { vehiclesRouter } from "./routes/vehicles.routes.js";
import { eventsRouter } from "./routes/events.routes.js";
import { reportsRouter } from "./routes/reports.routes.js";
import { attendanceRouter } from "./routes/attendance.routes.js";
import { verifyToken } from "./auth.js";

dotenv.config();
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("BVLS a ouvir na porta " + PORT));

console.log("➡️  BVLS: a iniciar servidor…");
console.log("   Pasta backend:", __dirname);

app.use(helmet({
  crossOriginResourcePolicy: false,
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],   // permite <script> inline
      styleSrc: ["'self'", "'unsafe-inline'"],    // permite <style> inline
      imgSrc: ["'self'", "data:"],                // permite imagens embutidas
      connectSrc: ["'self'"],
    },
  },
}));
app.use(cors());
app.use(express.json({ limit:"10mb" }));
app.use(express.urlencoded({ extended:true }));
app.use(rateLimit({ windowMs: 60*1000, limit: 200 }));

try {
  if (!fs.existsSync(path.join(__dirname, "schema.sql"))) {
    console.error("❌ Não encontrei schema.sql em", path.join(__dirname,"schema.sql"));
  }
  initDb();
  console.log("✅ Base de dados inicializada.");
} catch (e) {
  console.error("❌ Erro a inicializar a BD:", e);
  process.exit(1);
}

const upBase = path.join(__dirname, "uploads");
try {
  if (!fs.existsSync(upBase)) fs.mkdirSync(upBase);
  if (!fs.existsSync(path.join(upBase,"sounds"))) fs.mkdirSync(path.join(upBase,"sounds"), { recursive:true });
  console.log("✅ Diretórios de uploads OK:", upBase);
} catch (e) {
  console.error("❌ Erro a criar diretórios de upload:", e);
}

const storage = multer.diskStorage({
  destination: (req,file,cb)=> cb(null, path.join(upBase,"sounds")),
  filename: (req,file,cb)=> cb(null, Date.now()+"_"+file.originalname.replace(/\s+/g,"_"))
});
const upload = multer({ storage });

app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/incidents", incidentsRouter);
app.use("/api/vehicles", vehiclesRouter);
app.use("/api/events", eventsRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/attendance", attendanceRouter);

app.post("/api/sounds/:tipo", verifyToken, upload.single("som"), (req,res)=>{
  const tipo = req.params.tipo;
  if (!req.file) return res.status(400).json({ error:"Ficheiro em falta" });
  const file_path = `/uploads/sounds/${path.basename(req.file.path)}`;
  db.run(
    "INSERT INTO sounds (tipo,file_path) VALUES (?,?) ON CONFLICT(tipo) DO UPDATE SET file_path=excluded.file_path",
    [tipo, file_path],
    function(e){
      if(e) return res.status(500).json({error:e.message});
      res.json({ ok:true, path:file_path });
    }
  );
});
app.get("/api/sounds/:tipo", (req,res)=>{
  db.get("SELECT * FROM sounds WHERE tipo=?", [req.params.tipo], (e,row)=>{
    if(e) return res.status(500).json({error:e.message});
    res.json(row || null);
  });
});

app.use("/uploads", express.static(path.join(__dirname,"uploads")));
const FRONT = path.join(__dirname,"../frontend");
app.use("/", express.static(FRONT));
app.use((req,res,next)=>{
  if (req.method==="GET" && !req.path.startsWith("/api/")) {
    return res.sendFile(path.join(FRONT,"index.html"));
  }
  next();
});

app.listen(PORT, ()=>{
  console.log(`✅ BVLS a correr em http://localhost:${PORT}`);
});
