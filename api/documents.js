import { neon } from "@neondatabase/serverless";
import { authorized } from "../lib/owner-auth.js";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import * as XLSX from "xlsx";
import { createHash } from "node:crypto";

export const config = { api: { bodyParser: { sizeLimit: "4.5mb" } } };

const MAX_FILE_BYTES = 2_800_000;
const MAX_TEXT_CHARS = 80_000;
const MAX_TOTAL_BYTES = 50_000_000;
const MAX_DOCUMENTS = 100;
const ALLOWED = new Set(["pdf", "docx", "txt", "csv", "xlsx"]);

function bodyOf(req) {
  if (!req.body) return {};
  return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
}
function safeName(name) {
  return String(name || "dokumen").replace(/[\/\x00-\x1f]/g, "_").slice(0, 180);
}
function extension(name) {
  return String(name || "").split(".").pop().toLowerCase();
}
async function ensureSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS knowledge_documents (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    file_name text NOT NULL,
    file_ext text NOT NULL,
    mime_type text NOT NULL,
    size_bytes integer NOT NULL,
    sha256 text NOT NULL,
    extracted_text text NOT NULL DEFAULT '',
    file_data bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS knowledge_documents_created_idx ON knowledge_documents(created_at DESC)`;
}
async function extractText(buffer, ext) {
  if (ext === "pdf") {
    const parsed = await pdfParse(buffer);
    return String(parsed.text || "");
  }
  if (ext === "docx") {
    const parsed = await mammoth.extractRawText({ buffer });
    return String(parsed.value || "");
  }
  if (ext === "xlsx") {
    const book = XLSX.read(buffer, { type: "buffer", cellDates: true });
    return book.SheetNames.map(name => {
      const sheet = book.Sheets[name];
      return "LEMBAR: " + name + "\n" + XLSX.utils.sheet_to_csv(sheet);
    }).join("\n\n");
  }
  return buffer.toString("utf8");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!authorized(req)) return res.status(401).json({ error: "Owner authorization required" });
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: "Neon DATABASE_URL is not configured" });
  if (!["GET", "POST", "DELETE"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    await ensureSchema(sql);

    if (req.method === "GET") {
      const documents = await sql`SELECT id,file_name,file_ext,mime_type,size_bytes,sha256,
        char_length(extracted_text)::int AS extracted_chars,created_at
        FROM knowledge_documents ORDER BY created_at DESC LIMIT 100`;
      return res.status(200).json({ documents, maxFileBytes: MAX_FILE_BYTES, supported: [...ALLOWED] });
    }

    const body = bodyOf(req);
    if (req.method === "DELETE") {
      const id = String(body.id || "");
      if (!/^\d+$/.test(id)) return res.status(400).json({ error: "ID dokumen tidak valid." });
      const deleted = await sql`DELETE FROM knowledge_documents WHERE id=${id} RETURNING id,file_name`;
      if (!deleted.length) return res.status(404).json({ error: "Dokumen tidak ditemukan." });
      await sql`INSERT INTO agent_audit_events(actor,action,detail)
        VALUES ('owner','knowledge-document-deleted',${"Owner menghapus dokumen #" + id})`;
      return res.status(200).json({ deleted: deleted[0] });
    }

    if (body.action !== "upload") return res.status(400).json({ error: "Action harus upload." });
    const name = safeName(body.fileName);
    const ext = extension(name);
    if (!ALLOWED.has(ext)) return res.status(415).json({ error: "Format didukung: PDF, DOCX, TXT, CSV, XLSX." });
    if (typeof body.data !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(body.data)) {
      return res.status(400).json({ error: "Isi file tidak valid." });
    }
    const buffer = Buffer.from(body.data, "base64");
    if (!buffer.length || buffer.length > MAX_FILE_BYTES) {
      return res.status(413).json({ error: "Ukuran file maksimum 2,8 MB per file." });
    }
    const mime = ({
      pdf: "application/pdf",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      txt: "text/plain",
      csv: "text/csv",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    })[ext];

    let extracted;
    try {
      extracted = await extractText(buffer, ext);
    } catch (error) {
      console.error("Document extraction failed", error?.message || "unknown");
      return res.status(422).json({ error: "File diterima tetapi teks gagal dibaca. Pastikan file tidak rusak atau diproteksi password." });
    }
    extracted = String(extracted || "").replace(/\u0000/g, "").trim().slice(0, MAX_TEXT_CHARS);
    if (!extracted) {
      return res.status(422).json({ error: "Teks tidak ditemukan. PDF hasil scan/gambar memerlukan OCR dan belum didukung." });
    }
    const [usage] = await sql`SELECT COUNT(*)::int AS count, COALESCE(SUM(size_bytes),0)::bigint AS bytes FROM knowledge_documents`;
    if (Number(usage?.count || 0) >= MAX_DOCUMENTS || Number(usage?.bytes || 0) + buffer.length > MAX_TOTAL_BYTES) {
      return res.status(413).json({ error: "Batas penyimpanan Knowledge Center tercapai (maksimum 100 file atau total 50 MB). Hapus dokumen lama sebelum mengunggah lagi." });
    }
    const hash = createHash("sha256").update(buffer).digest("hex");
    const [saved] = await sql`INSERT INTO knowledge_documents
      (file_name,file_ext,mime_type,size_bytes,sha256,extracted_text,file_data)
      VALUES (${name},${ext},${mime},${buffer.length},${hash},${extracted},decode(${buffer.toString("base64")},'base64'))
      RETURNING id,file_name,file_ext,mime_type,size_bytes,sha256,char_length(extracted_text)::int AS extracted_chars,created_at`;
    await sql`INSERT INTO agent_audit_events(actor,action,detail)
      VALUES ('owner','knowledge-document-uploaded',${"Owner mengunggah " + name + " (" + buffer.length + " byte)"})`;
    return res.status(201).json({ document: saved, message: "File tersimpan di Neon dan teks berhasil diekstrak." });
  } catch (error) {
    console.error("NUSATEK documents error", error?.message || "unknown");
    return res.status(Number(error?.statusCode) || 500).json({ error: "Pengolahan dokumen gagal. Periksa konfigurasi Neon dan log server." });
  }
}
