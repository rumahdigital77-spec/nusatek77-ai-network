export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(200).json({
    version: "0.4.2",
    commit: String(process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
    environment: process.env.VERCEL_ENV || "deployment"
  });
}
