// seed.js — aplica schema.sql e cria utilizadores seed com password "1234"
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import sqlite3 from "sqlite3";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "bvls.sqlite");
const SCHEMA = path.join(__dirname, "schema.sql");

if (!fs.existsSync(SCHEMA)) {
  console.error("❌ schema.sql não encontrado em:", SCHEMA);
  process.exit(1);
}

const db = new sqlite3.Database(DB_PATH);

function exec(sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (err) => (err ? reject(err) : resolve()));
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

(async () => {
  try {
    const schema = fs.readFileSync(SCHEMA, "utf-8");
    console.log("➡️  A aplicar schema.sql…");
    await exec(schema);
    console.log("✅ Tabelas criadas/validadas.");

    const passHash = bcrypt.hashSync("1234", 10);
    const users = [
      { username: "comando", nome: "Comando BVLS", cargo: "Comandante", funcao: "Comando" },
      { username: "operador", nome: "Operador Central", cargo: "Bombeiro 1.ª", funcao: "Operador" },
      { username: "bombeiro", nome: "Bombeiro Genérico", cargo: "Bombeiro 2.ª", funcao: "Bombeiro" }
    ];

    for (const u of users) {
      await run(
        `INSERT INTO users (username,nome,cargo,funcao,password_hash,foto_url,data_entrada,ativo)
         VALUES (?,?,?,?,?,?,?,1)
         ON CONFLICT(username) DO UPDATE SET
           cargo=excluded.cargo, funcao=excluded.funcao, password_hash=excluded.password_hash, ativo=1`,
        [u.username, u.nome, u.cargo, u.funcao, passHash, "", "2023-01-01"]
      );
    }

    console.log("✅ Seed concluído: comando/operador/bombeiro (senha: 1234).");
  } catch (e) {
    console.error("❌ Seed erro:", e);
  } finally {
    db.close();
  }
})();
