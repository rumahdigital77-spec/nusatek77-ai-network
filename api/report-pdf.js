import { neon } from "@neondatabase/serverless";
import PDFDocument from "pdfkit";
import { authorized } from "../lib/owner-auth.js";

function makePdf(run, steps, sourceDocs) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margins: { top: 54, bottom: 58, left: 52, right: 52 }, bufferPages: true, info: {
      Title: "Laporan AI Director NUSATEK 77 - Run #" + run.id,
      Author: "NUSATEK 77 AI Network",
      Subject: "Laporan hasil analisis AI Director"
    }});
    const chunks = [];
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));

    doc.font("Helvetica-Bold").fontSize(19).fillColor("#123b49")
      .text("NUSATEK 77 AI NETWORK", { align: "left" });
    doc.moveDown(0.25);
    doc.font("Helvetica-Bold").fontSize(15).fillColor("#111827")
      .text("Laporan AI Director");
    doc.moveDown(0.45);
    doc.font("Helvetica").fontSize(9).fillColor("#526174")
      .text("Run #" + run.id + "  |  " + new Date(run.created_at).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Makassar" }));
    doc.text("Model: " + run.model_id + "  |  Status: " + run.status);
    doc.moveDown(0.8);
    doc.font("Helvetica-Bold").fontSize(10).fillColor("#123b49").text("INSTRUKSI OWNER");
    doc.moveDown(0.2);
    doc.font("Helvetica").fontSize(9).fillColor("#111827").text(run.instruction, { width: 490 });
    doc.moveDown(0.8);
    doc.font("Helvetica-Bold").fontSize(10).fillColor("#123b49").text("AGEN YANG TERLIBAT");
    doc.moveDown(0.25);
    steps.forEach((step, index) => {
      doc.font("Helvetica-Bold").fontSize(9).fillColor("#111827").text((index + 1) + ". " + step.agent_name, { continued: true });
      doc.font("Helvetica").fontSize(9).fillColor("#526174").text("  —  " + step.status);
    });
    if (sourceDocs.length) {
      doc.moveDown(0.7);
      doc.font("Helvetica-Bold").fontSize(10).fillColor("#123b49").text("DOKUMEN SUMBER");
      doc.moveDown(0.2);
      sourceDocs.forEach((item, index) => {
        doc.font("Helvetica").fontSize(9).fillColor("#111827").text((index + 1) + ". " + item.file_name + " (" + item.file_ext.toUpperCase() + ")");
      });
    }
    doc.moveDown(0.8);
    doc.font("Helvetica-Bold").fontSize(10).fillColor("#123b49").text("HASIL ANALISIS");
    doc.moveDown(0.3);
    doc.font("Helvetica").fontSize(9.5).fillColor("#111827").text(run.report || "Laporan belum tersedia.", {
      width: 490, lineGap: 3, paragraphGap: 6, breakable: true
    });

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.save();
      doc.strokeColor("#d8e1e8").lineWidth(0.5)
        .moveTo(52, 780).lineTo(543, 780).stroke();
      doc.font("Helvetica").fontSize(8).fillColor("#64748b")
        .text("Dokumen internal NUSATEK 77 AI Network", 52, 788, { width: 330, lineBreak: false });
      doc.text("Halaman " + (i + 1) + " dari " + range.count, 390, 788, { width: 153, align: "right", lineBreak: false });
      doc.restore();
    }
    doc.end();
  });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: "Method not allowed" }); }
  if (!authorized(req)) return res.status(401).json({ error: "Owner authorization required" });
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: "Neon DATABASE_URL is not configured" });
  const id = String(req.query?.runId || "");
  if (!/^\d+$/.test(id)) return res.status(400).json({ error: "runId tidak valid." });

  try {
    const sql = neon(process.env.DATABASE_URL);
    const [run] = await sql`SELECT id,instruction,status,model_id,report,source_document_ids,created_at
      FROM director_runs WHERE id=${id}`;
    if (!run) return res.status(404).json({ error: "Laporan tidak ditemukan." });
    if (run.status !== "completed" || !run.report) {
      return res.status(409).json({ error: "PDF hanya tersedia setelah AI Director menyelesaikan laporan." });
    }
    const steps = await sql`SELECT a.name AS agent_name,s.status FROM director_run_steps s
      JOIN agent_registry a ON a.slug=s.agent_slug WHERE s.run_id=${id} ORDER BY s.id`;
    const sourceDocs = [];
    for (const docId of (Array.isArray(run.source_document_ids) ? run.source_document_ids : [])) {
      const [doc] = await sql`SELECT file_name,file_ext FROM knowledge_documents WHERE id=${String(docId)}`;
      if (doc) sourceDocs.push(doc);
    }
    const pdf = await makePdf(run, steps, sourceDocs);
    const filename = "NUSATEK77-Laporan-Run-" + id + ".pdf";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Length", String(pdf.length));
    res.setHeader("Content-Disposition", 'attachment; filename="' + filename + '"');
    return res.status(200).send(pdf);
  } catch (error) {
    console.error("NUSATEK PDF export error", error?.message || "unknown");
    return res.status(500).json({ error: "PDF gagal dibuat. Periksa log server." });
  }
}
