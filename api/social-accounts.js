import { neon } from "@neondatabase/serverless";
import { authorized, sameOrigin } from "../lib/owner-auth.js";

const PLATFORMS = new Set(["instagram", "facebook", "tiktok", "youtube", "linkedin", "x"]);

function bodyOf(req) {
  if (!req.body) return {};
  return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
}

async function ensureSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS social_accounts (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    platform text NOT NULL CHECK (platform IN ('instagram','facebook','tiktok','youtube','linkedin','x')),
    account_name text NOT NULL CHECK (char_length(account_name) BETWEEN 1 AND 100),
    account_handle text NOT NULL CHECK (char_length(account_handle) BETWEEN 1 AND 150),
    connection_status text NOT NULL DEFAULT 'not_connected'
      CHECK (connection_status IN ('not_connected','pending_oauth','connected','error')),
    provider_account_id text,
    connected_at timestamptz,
    last_error text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (platform, account_handle)
  )`;
  await sql`CREATE INDEX IF NOT EXISTS social_accounts_platform_idx ON social_accounts(platform, created_at DESC)`;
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
  if (req.method !== "GET" && !sameOrigin(req)) {
    return res.status(403).json({ error: "Permintaan lintas situs ditolak." });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    await ensureSchema(sql);

    if (req.method === "GET") {
      const accounts = await sql`SELECT id, platform, account_name, account_handle,
        connection_status, connected_at, last_error, created_at, updated_at
        FROM social_accounts ORDER BY platform, created_at DESC`;
      return res.status(200).json({
        accounts,
        supportedPlatforms: [...PLATFORMS],
        connectionMode: "account_registry_only",
        message: "Daftar akun tersimpan di Neon. OAuth provider belum diaktifkan."
      });
    }

    const body = bodyOf(req);
    if (req.method === "DELETE") {
      const id = String(body.id || "");
      if (!/^\d+$/.test(id)) return res.status(400).json({ error: "ID akun tidak valid." });
      const deleted = await sql`DELETE FROM social_accounts WHERE id = ${id} RETURNING id, platform, account_name`;
      if (!deleted.length) return res.status(404).json({ error: "Akun tidak ditemukan." });
      return res.status(200).json({ deleted: deleted[0] });
    }

    if (body.action !== "add") return res.status(400).json({ error: "Action harus add." });
    const platform = String(body.platform || "").trim().toLowerCase();
    const accountName = String(body.accountName || "").trim().slice(0, 100);
    const accountHandle = String(body.accountHandle || "").trim().replace(/^@/, "").slice(0, 150);
    if (!PLATFORMS.has(platform)) return res.status(400).json({ error: "Platform belum didukung." });
    if (!accountName || !accountHandle) return res.status(400).json({ error: "Nama akun dan username/ID wajib diisi." });

    const [account] = await sql`INSERT INTO social_accounts(platform, account_name, account_handle)
      VALUES (${platform}, ${accountName}, ${accountHandle})
      ON CONFLICT (platform, account_handle) DO UPDATE SET
        account_name = EXCLUDED.account_name, updated_at = now()
      RETURNING id, platform, account_name, account_handle, connection_status, connected_at, created_at, updated_at`;
    return res.status(201).json({
      account,
      message: "Akun berhasil disimpan. Status tetap Belum terhubung sampai OAuth platform selesai."
    });
  } catch (error) {
    console.error("NUSATEK social accounts error", error?.message || "unknown");
    return res.status(500).json({ error: "Pengelolaan akun media sosial gagal. Periksa koneksi Neon dan log server." });
  }
}
