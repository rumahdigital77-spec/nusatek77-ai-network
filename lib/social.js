import { neon } from "@neondatabase/serverless";
import { authorized, sameOrigin } from "./owner-auth.js";

const PLATFORMS = new Set(["instagram","facebook","tiktok","youtube","whatsapp_business","linkedin","x"]);
const SCOPES = new Set(["personal","company","business_unit"]);
const CATEGORIES = new Set(["education","general","brand","engagement","promotion","official","sensitive","personal"]);
function bodyOf(req) { if (!req.body) return {}; return typeof req.body === "string" ? JSON.parse(req.body) : req.body; }
function clean(value, max=300) { return String(value ?? "").trim().slice(0,max); }
function validTime(value) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value)); }
async function schema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS social_settings (
    id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1), timezone text NOT NULL DEFAULT 'Asia/Makassar',
    schedule_mode text NOT NULL DEFAULT 'recommended' CHECK (schedule_mode IN ('recommended','fixed')),
    posts_per_day integer NOT NULL DEFAULT 2 CHECK (posts_per_day BETWEEN 1 AND 6),
    schedule_times text[] NOT NULL DEFAULT ARRAY['08:00','19:00']::text[],
    auto_adjust_by_performance boolean NOT NULL DEFAULT true, skip_if_not_ready boolean NOT NULL DEFAULT true,
    owner_reports boolean NOT NULL DEFAULT true, emergency_stop boolean NOT NULL DEFAULT false,
    approved_categories text[] NOT NULL DEFAULT ARRAY['education','general','brand','engagement']::text[],
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`INSERT INTO social_settings(id) VALUES (1) ON CONFLICT (id) DO NOTHING`;
  await sql`CREATE TABLE IF NOT EXISTS social_accounts (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    platform text NOT NULL CHECK (platform IN ('instagram','facebook','tiktok','youtube','whatsapp_business','linkedin','x')),
    account_label text NOT NULL CHECK (char_length(account_label) BETWEEN 1 AND 100),
    account_scope text NOT NULL DEFAULT 'company' CHECK (account_scope IN ('personal','company','business_unit')),
    business_unit text NOT NULL DEFAULT '', handle text NOT NULL DEFAULT '', external_account_id text,
    connection_status text NOT NULL DEFAULT 'not_connected' CHECK (connection_status IN ('not_connected','pending_oauth','connected','error','disabled')),
    active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  // Repair legacy tables: CREATE TABLE IF NOT EXISTS does not add columns to existing tables.
  await sql`ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS account_label text`;
  await sql`UPDATE social_accounts SET account_label = 'Akun #' || id::text WHERE account_label IS NULL OR btrim(account_label) = ''`;
  await sql`ALTER TABLE social_accounts ALTER COLUMN account_label SET NOT NULL`;
  await sql`ALTER TABLE social_accounts ALTER COLUMN account_label SET DEFAULT 'Akun'`;
  await sql`CREATE TABLE IF NOT EXISTS social_posts (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id bigint REFERENCES social_accounts(id) ON DELETE SET NULL,
    title text NOT NULL DEFAULT '', content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 10000),
    content_category text NOT NULL DEFAULT 'general' CHECK (content_category IN ('education','general','brand','engagement','promotion','official','sensitive','personal')),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','awaiting_approval','scheduled','publishing','published','failed','cancelled')),
    scheduled_at timestamptz, approved_by_owner boolean NOT NULL DEFAULT false, approved_at timestamptz,
    platform_post_id text, published_at timestamptz, last_error text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS social_posts_schedule_idx ON social_posts(status, scheduled_at)`;
  await sql`CREATE INDEX IF NOT EXISTS social_posts_account_idx ON social_posts(account_id, created_at DESC)`;
}
async function snapshot(sql) {
  const [settings] = await sql`SELECT * FROM social_settings WHERE id=1`;
  const accounts = await sql`SELECT id,platform,account_label,account_scope,business_unit,handle,connection_status,active,created_at FROM social_accounts ORDER BY created_at DESC LIMIT 100`;
  const posts = await sql`SELECT p.id,p.account_id,p.title,p.content,p.content_category,p.status,p.scheduled_at,p.approved_by_owner,p.last_error,p.created_at,a.platform,a.account_label FROM social_posts p LEFT JOIN social_accounts a ON a.id=p.account_id ORDER BY p.created_at DESC LIMIT 100`;
  return { settings, accounts, posts, publishingEnabled: false, publishingNotice: "Publikasi langsung belum diaktifkan. Hubungkan akun melalui OAuth resmi dan verifikasi izin platform terlebih dahulu." };
}
export default async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  if (!["GET","POST"].includes(req.method)) { res.setHeader("Allow","GET, POST"); return res.status(405).json({ok:false,error:"Method not allowed"}); }
  if (!authorized(req)) return res.status(401).json({ok:false,error:"Login Owner diperlukan."});
  if (req.method==="POST" && !sameOrigin(req)) return res.status(403).json({ok:false,error:"Permintaan lintas situs ditolak."});
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL;
  if (!url) return res.status(503).json({ok:false,error:"Neon DATABASE_URL belum dikonfigurasi."});
  try {
    const sql=neon(url); await schema(sql);
    if (req.method==="GET") return res.status(200).json({ok:true,...await snapshot(sql)});
    const b=bodyOf(req), action=clean(b.action,40);
    if (action==="save_settings") {
      const times=Array.isArray(b.scheduleTimes)?b.scheduleTimes.map(x=>clean(x,5)).filter(validTime):["08:00","19:00"];
      if (!times.length || times.length>6 || new Set(times).size!==times.length) return res.status(400).json({ok:false,error:"Pilih 1–6 waktu posting yang valid dan tidak boleh duplikat."});
      const posts=Number(b.postsPerDay);
      if (!Number.isInteger(posts)||posts<1||posts>6) return res.status(400).json({ok:false,error:"Frekuensi harus 1–6 kali per hari."});
      if (times.length!==posts) return res.status(400).json({ok:false,error:"Jumlah slot waktu harus sama dengan frekuensi posting harian."});
      const mode=b.scheduleMode==="fixed"?"fixed":"recommended";
      await sql`UPDATE social_settings SET timezone='Asia/Makassar',schedule_mode=${mode},posts_per_day=${posts},schedule_times=${times},auto_adjust_by_performance=${b.autoAdjustByPerformance!==false},skip_if_not_ready=${b.skipIfNotReady!==false},owner_reports=${b.ownerReports!==false},updated_at=now() WHERE id=1`;
      return res.status(200).json({ok:true,message:"Rancangan jadwal tersimpan di Neon.",...await snapshot(sql)});
    }
    if (action==="add_account") {
      const platform=clean(b.platform,40), scope=clean(b.accountScope,30), label=clean(b.accountLabel,100);
      if (!PLATFORMS.has(platform)||!SCOPES.has(scope)||!label) return res.status(400).json({ok:false,error:"Platform, nama akun, dan jenis akun wajib valid."});
      const [account]=await sql`INSERT INTO social_accounts(platform,account_label,account_scope,business_unit,handle) VALUES (${platform},${label},${scope},${clean(b.businessUnit,100)},${clean(b.handle,100)}) RETURNING id`;
      return res.status(201).json({ok:true,message:"Profil akun ditambahkan. Status tetap belum terhubung sampai OAuth resmi selesai.",accountId:account.id,...await snapshot(sql)});
    }
    if (action==="delete_account") {
      const id=Number(b.accountId); if (!Number.isSafeInteger(id)||id<1) return res.status(400).json({ok:false,error:"ID akun tidak valid."});
      await sql`UPDATE social_accounts SET active=false,connection_status='disabled',updated_at=now() WHERE id=${id}`;
      return res.status(200).json({ok:true,message:"Akun dinonaktifkan; riwayat posting tetap dipertahankan.",...await snapshot(sql)});
    }
    if (action==="create_draft" || action==="schedule_post") {
      const content=clean(b.content,10000), category=clean(b.category,30), accountId=b.accountId?Number(b.accountId):null;
      if (!content) return res.status(400).json({ok:false,error:"Isi konten wajib diisi."});
      if (!CATEGORIES.has(category)) return res.status(400).json({ok:false,error:"Kategori konten tidak valid."});
      if (accountId!==null && (!Number.isSafeInteger(accountId)||accountId<1)) return res.status(400).json({ok:false,error:"Akun tidak valid."});
      let status="draft", scheduledAt=null, approved=false;
      if (action==="schedule_post") {
        const date=new Date(b.scheduledAt);
        if (!b.scheduledAt || !Number.isFinite(date.getTime()) || date.getTime()<Date.now()-60000) return res.status(400).json({ok:false,error:"Waktu jadwal harus valid dan berada di masa depan."});
        scheduledAt=date.toISOString();
        const [settings]=await sql`SELECT approved_categories, emergency_stop FROM social_settings WHERE id=1`;
        if (settings?.emergency_stop) return res.status(409).json({ok:false,error:"Emergency Stop aktif. Penjadwalan publikasi diblokir sampai Owner menonaktifkannya."});
        const autoAllowed=Array.isArray(settings?.approved_categories)&&settings.approved_categories.includes(category);
        status=autoAllowed?"scheduled":"awaiting_approval"; approved=autoAllowed;
      }
      const [post]=await sql`INSERT INTO social_posts(account_id,title,content,content_category,status,scheduled_at,approved_by_owner,approved_at) VALUES (${accountId},${clean(b.title,160)},${content},${category},${status},${scheduledAt},${approved},CASE WHEN ${approved} THEN now() ELSE NULL END) RETURNING id`;
      return res.status(201).json({ok:true,message:status==="awaiting_approval"?"Konten masuk antrean persetujuan Owner.":"Konten tersimpan. Publikasi otomatis tetap menunggu koneksi API resmi.",postId:post.id,...await snapshot(sql)});
    }
    if (action==="approve_post") {
      const id=Number(b.postId); if (!Number.isSafeInteger(id)||id<1) return res.status(400).json({ok:false,error:"ID konten tidak valid."});
      const [post]=await sql`UPDATE social_posts SET approved_by_owner=true,approved_at=now(),status=CASE WHEN scheduled_at IS NOT NULL THEN 'scheduled' ELSE 'draft' END,updated_at=now() WHERE id=${id} AND status='awaiting_approval' RETURNING id`;
      if (!post) return res.status(404).json({ok:false,error:"Konten tidak ditemukan atau tidak menunggu persetujuan."});
      return res.status(200).json({ok:true,message:"Persetujuan Owner tercatat. Publikasi menunggu integrasi platform.",...await snapshot(sql)});
    }
    if (action==="cancel_post") {
      const id=Number(b.postId); if (!Number.isSafeInteger(id)||id<1) return res.status(400).json({ok:false,error:"ID konten tidak valid."});
      await sql`UPDATE social_posts SET status='cancelled',updated_at=now() WHERE id=${id} AND status IN ('draft','awaiting_approval','scheduled','failed')`;
      return res.status(200).json({ok:true,message:"Konten dibatalkan.",...await snapshot(sql)});
    }
    if (action==="emergency_stop") {
      const stopped=b.enabled!==false;
      await sql`UPDATE social_settings SET emergency_stop=${stopped},updated_at=now() WHERE id=1`;
      if(stopped) await sql`UPDATE social_posts SET status='cancelled',last_error='Dibatalkan oleh Emergency Stop Owner',updated_at=now() WHERE status='scheduled'`;
      return res.status(200).json({ok:true,message:stopped?"Emergency Stop aktif. Jadwal tertunda dibatalkan.":"Emergency Stop dinonaktifkan; tidak ada posting yang dijalankan otomatis.",...await snapshot(sql)});
    }
    return res.status(400).json({ok:false,error:"Aksi Social Manager tidak dikenal."});
  } catch(error) {
    console.error("[NUSATEK Social Manager]",String(error?.message||error).slice(0,300));
    return res.status(500).json({ok:false,error:"Social Manager gagal memproses permintaan. Periksa koneksi Neon dan migrasi."});
  }
}
