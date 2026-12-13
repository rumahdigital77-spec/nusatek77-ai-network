// Pipeline APK NUSATEK 77: status build, rilis terbaru, dan pemicu workflow GitHub Actions.
export const BUNDLED_APK = { version: "1.0.0", file: "/downloads/nusatek77.apk", sha256: "73500ca0d2f767bdf456a42bd4884be441cc73542d5fd55a550ef87ee81d7428", builtAt: "2026-12-13" };
const WORKFLOW = "build-apk.yml";
const repo = () => process.env.GITHUB_REPO || "rumahdigital77-spec/nusatek77-ai-network";
const headers = (extra = {}) => ({
  Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "nusatek77-apk",
  ...(process.env.GITHUB_TOKEN ? { Authorization: "Bearer " + process.env.GITHUB_TOKEN } : {}), ...extra
});
async function gh(path, init = {}) {
  const response = await fetch("https://api.github.com/repos/" + repo() + path, { ...init, headers: headers(init.headers), signal: AbortSignal.timeout(15000) });
  return response;
}
export async function latestApk() {
  const r = await gh("/releases?per_page=15");
  if (!r.ok) throw new Error("GitHub HTTP " + r.status + (process.env.GITHUB_TOKEN ? "" : " (GITHUB_TOKEN belum diisi; repository privat memerlukannya)"));
  const releases = await r.json();
  for (const rel of releases) {
    const asset = (rel.assets || []).find(a => /\.apk$/i.test(a.name));
    if (String(rel.tag_name).startsWith("apk-v") && asset) {
      const sha = (String(rel.body || "").match(/[a-f0-9]{64}/i) || [""])[0];
      return { tag: rel.tag_name, name: rel.name, publishedAt: rel.published_at, assetId: asset.id, size: asset.size, sha256: sha };
    }
  }
  return null;
}
export async function latestRun() {
  const r = await gh("/actions/workflows/" + WORKFLOW + "/runs?per_page=1");
  if (!r.ok) return null;
  const run = (await r.json()).workflow_runs?.[0];
  return run ? { status: run.status, conclusion: run.conclusion, url: run.html_url, createdAt: run.created_at } : null;
}
export async function triggerBuild() {
  if (!process.env.GITHUB_TOKEN) { const e = new Error("GITHUB_TOKEN belum diisi di Vercel (fine-grained token: Actions=write, Contents=read)."); e.statusCode = 503; throw e; }
  const r = await gh("/actions/workflows/" + WORKFLOW + "/dispatches", { method: "POST", body: JSON.stringify({ ref: process.env.GITHUB_BRANCH || "main" }), headers: { "Content-Type": "application/json" } });
  if (r.status !== 204) { const d = await r.json().catch(() => ({})); throw new Error("GitHub HTTP " + r.status + ": " + String(d.message || "gagal memicu build").slice(0, 160)); }
  return { triggered: true };
}
export async function openAsset(id) {
  const r = await gh("/releases/assets/" + encodeURIComponent(id), { headers: { Accept: "application/octet-stream" }, redirect: "follow" });
  if (!r.ok) throw new Error("GitHub HTTP " + r.status);
  return r;
}
// Teks fakta untuk agen. Hanya fakta yang benar-benar dibaca dari sistem.
export async function apkStatusText() {
  const lines = ["### STATUS PIPELINE APK (fakta dari sistem, bukan dokumen Owner)",
    "- Proyek Android ada di folder android/ (pembungkus WebView untuk https://nusatek77.vercel.app, package com.nusatek77.app). Build nyata dikerjakan GitHub Actions workflow build-apk.yml; agen tidak membangun APK sendiri.",
    "- Owner memicu build lewat tombol 'Bangun APK baru' di menu AI Agents dan mengunduh lewat /api/apk?download=1.",
    "- APK bawaan siap unduh: versi " + BUNDLED_APK.version + ", build " + BUNDLED_APK.builtAt + ", SHA-256 " + BUNDLED_APK.sha256 + " (ditandatangani, lolos verifikasi apksigner v1/v2/v3; BELUM diuji di emulator/perangkat nyata)."];
  try {
    const rel = await latestApk();
    lines.push(rel ? "- Rilis GitHub terbaru: " + rel.tag + ", " + rel.publishedAt + ", " + rel.size + " byte" + (rel.sha256 ? ", SHA-256 " + rel.sha256 : "") + "." : "- Belum ada rilis APK di GitHub.");
    const run = await latestRun();
    if (run) lines.push("- Build terakhir: " + run.status + (run.conclusion ? "/" + run.conclusion : "") + " pada " + run.createdAt + ".");
  } catch (e) { lines.push("- Status GitHub tidak dapat dibaca: " + String(e.message || e).slice(0, 120)); }
  lines.push("- Tugas agen: sebutkan status di atas apa adanya, rencanakan perubahan fitur/uji perangkat, dan jangan mengklaim hasil uji perangkat yang belum ada.");
  return lines.join("\n");
}
