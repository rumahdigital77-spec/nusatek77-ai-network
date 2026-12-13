import { authorized, sameOrigin } from "../lib/owner-auth.js";
import { BUNDLED_APK, latestApk, latestRun, triggerBuild, openAsset } from "../lib/apk.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!authorized(req)) return res.status(401).json({ error: "Owner authorization required" });
  try {
    if (req.method === "POST") {
      if (!sameOrigin(req)) return res.status(403).json({ error: "Permintaan lintas situs ditolak." });
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      if (body.action !== "build") return res.status(400).json({ error: "Action harus build." });
      await triggerBuild();
      return res.status(202).json({ ok: true, message: "Build APK dimulai di GitHub Actions. Biasanya selesai dalam 2–4 menit; tekan Periksa status." });
    }
    if (req.method !== "GET") { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "Method not allowed" }); }
    if (req.query?.download === "1") {
      let release = null;
      try { release = await latestApk(); } catch { release = null; }
      if (!release) { res.setHeader("Location", BUNDLED_APK.file); return res.status(302).end(); }
      const upstream = await openAsset(release.assetId);
      const bytes = Buffer.from(await upstream.arrayBuffer());
      res.setHeader("Content-Type", "application/vnd.android.package-archive");
      res.setHeader("Content-Disposition", 'attachment; filename="nusatek77-' + release.tag + '.apk"');
      res.setHeader("Content-Length", String(bytes.length));
      return res.status(200).send(bytes);
    }
    let release = null, run = null, githubError = null;
    try { [release, run] = await Promise.all([latestApk(), latestRun()]); } catch (e) { githubError = String(e.message || e).slice(0, 200); }
    return res.status(200).json({
      githubConfigured: !!process.env.GITHUB_TOKEN, githubError, release, run,
      bundled: { version: BUNDLED_APK.version, builtAt: BUNDLED_APK.builtAt, sha256: BUNDLED_APK.sha256, url: BUNDLED_APK.file }
    });
  } catch (e) {
    const status = Number(e?.statusCode) || 500;
    return res.status(status).json({ error: status === 503 ? e.message : "Pipeline APK gagal: " + String(e?.message || "error").slice(0, 160) });
  }
}
