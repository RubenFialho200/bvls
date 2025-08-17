// routes/reports.routes.js
import { Router } from "express";
import { db } from "../db.js";
import { verifyToken } from "../auth.js";
import puppeteer from "puppeteer";

export const reportsRouter = Router();

// Proteger todas as rotas de relatórios
reportsRouter.use(verifyToken);

// Helpers Promises para sqlite3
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

/* =======================
   LISTAR RELATÓRIOS
   GET /api/reports
======================= */
reportsRouter.get("/", async (req, res) => {
  try {
    const rows = await all(
      "SELECT id, incident_id, tipo, chefe_username, finalizado FROM reports ORDER BY id DESC"
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/* =====================================
   OBTÉM RELATÓRIO PELO ID DA OCORRÊNCIA
   GET /api/reports/incident/:incidentId
===================================== */
reportsRouter.get("/incident/:incidentId", async (req, res) => {
  try {
    const r = await get("SELECT * FROM reports WHERE incident_id = ?", [
      req.params.incidentId,
    ]);
    res.json(r || null);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/* =======================
   GUARDAR RASCUNHO
   POST /api/reports/:id/save
   body: { conteudo: { resumo, observacoes } }
======================= */
reportsRouter.post("/:id/save", async (req, res) => {
  try {
    const id = req.params.id;
    const { conteudo } = req.body || {};
    const r = await get("SELECT * FROM reports WHERE id = ?", [id]);
    if (!r) return res.status(404).json({ error: "Relatório não encontrado." });
    if (r.finalizado) return res.status(400).json({ error: "Relatório finalizado." });

    await run(
      "UPDATE reports SET conteudo = ?, updated_at = datetime('now') WHERE id = ?",
      [JSON.stringify(conteudo || {}), id]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/* =======================
   FINALIZAR RELATÓRIO
   POST /api/reports/:id/finalize
======================= */
reportsRouter.post("/:id/finalize", async (req, res) => {
  try {
    const id = req.params.id;
    const r = await get("SELECT * FROM reports WHERE id = ?", [id]);
    if (!r) return res.status(404).json({ error: "Relatório não encontrado." });
    if (r.finalizado) return res.status(400).json({ error: "Já finalizado." });

    await run(
      "UPDATE reports SET finalizado = 1, updated_at = datetime('now') WHERE id = ?",
      [id]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/* =======================
   EXPORTAR PDF
   GET /api/reports/:id/pdf
======================= */
reportsRouter.get("/:id/pdf", async (req, res) => {
  try {
    const id = req.params.id;

    const row = await new Promise((resolve, reject) => {
      db.get(
        `SELECT r.*, i.local, i.prioridade, i.cadu, i.csrepc, i.viaturas, i.tripulacao, i.created_at, i.closed_at
         FROM reports r
         LEFT JOIN incidents i ON i.id = r.incident_id
         WHERE r.id = ?`,
        [id],
        (err, r) => (err ? reject(err) : resolve(r))
      );
    });

    if (!row) return res.status(404).json({ error: "Relatório não encontrado." });

    const data = row.conteudo ? JSON.parse(row.conteudo) : { resumo: "", observacoes: "" };
    const titulo = `Relatório #${row.id} · ${row.tipo}`;
    const fraseTopo = `
      <div style="font-size:12px;color:#334;padding:8px 12px;border:1px solid #ccd;margin-bottom:8px;border-radius:6px;">
        <b>Relatório oficial emitido pelo Corpo de Bombeiros Voluntários de Los Santos. Divulgação apenas a entidades autorizadas. Proibida a reprodução parcial ou total sem autorização prévia.</b>
      </div>`;

    const html = `<!doctype html>
<html lang="pt"><head><meta charset="utf-8"><title>${titulo}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: Arial, Helvetica, sans-serif; color:#0b1220; }
  h1{ margin:0 0 4px 0; font-size:20px }
  h2{ margin:18px 0 6px 0; font-size:14px; color:#223 }
  .meta, .box { border:1px solid #ccd; border-radius:8px; padding:10px; margin:6px 0; }
  .grid{ display:grid; grid-template-columns:1fr 1fr; gap:8px }
  .mut{ color:#566; font-size:12px }
  .foot{ margin-top:10px; font-size:11px; color:#556; border-top:1px solid #ccd; padding-top:6px }
  .tag{ display:inline-block; padding:2px 8px; border:1px solid #ccd; border-radius:999px; font-size:11px; background:#f6f8fb }
  .row{ margin:6px 0 } .lbl{ font-size:11px; color:#667 } .val{ font-weight:600 }
</style></head><body>
  <div class="header">
    <div style="font-size:26px">🚒</div>
    <h1>${titulo}</h1>
    <div class="mut">Chefe: ${row.chefe_username || "—"} &nbsp;•&nbsp; Ocorrência #${row.incident_id}</div>
  </div>
  ${fraseTopo}
  <div class="meta">
    <div class="grid">
      <div class="row"><div class="lbl">Tipo</div><div class="val">${row.tipo}</div></div>
      <div class="row"><div class="lbl">Prioridade</div><div class="val">${row.prioridade || "—"}</div></div>
      <div class="row"><div class="lbl">Local</div><div class="val">${row.local || "—"}</div></div>
      <div class="row"><div class="lbl">CODU</div><div class="val">${row.cadu || "—"}</div></div>
      <div class="row"><div class="lbl">CSREPC</div><div class="val">${row.csrepc || "—"}</div></div>
      <div class="row"><div class="lbl">Aberta</div><div class="val">${(row.created_at||"").replace("T"," ").slice(0,16)}</div></div>
      <div class="row"><div class="lbl">Encerrada</div><div class="val">${(row.closed_at||"").replace("T"," ").slice(0,16) || "—"}</div></div>
    </div>
    <div class="row"><div class="lbl">Viaturas</div><div class="val">${row.viaturas || "—"}</div></div>
    <div class="row"><div class="lbl">Tripulação</div><div class="val">${row.tripulacao || "—"}</div></div>
    <div class="row"><span class="tag">${row.finalizado ? "Finalizado" : "Rascunho"}</span></div>
  </div>
  <h2>Resumo</h2>
  <div class="box">${(data.resumo||"—").replace(/\n/g,"<br>")}</div>
  <h2>Observações</h2>
  <div class="box">${(data.observacoes||"—").replace(/\n/g,"<br>")}</div>
  <div class="foot">© 2025 Desenvolvido por <b>Ruben Fialho</b> — BVLS</div>
</body></html>`;

    const browser = await puppeteer.launch({ headless: "new" });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "12mm", right: "12mm", bottom: "12mm", left: "12mm" },
    });
    await browser.close();

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="relatorio_${row.id}.pdf"`);
    return res.end(pdf);
  } catch (e) {
    console.error("PDF erro:", e);
    res.status(500).json({ error: e.message || "Erro a gerar PDF" });
  }
});
