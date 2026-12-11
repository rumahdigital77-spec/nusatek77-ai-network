const { getDb, ensureSchema, json } = require("./_lib/db");
module.exports = async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  const status = {
    application: "online",
    database: "not_configured",
    ownerLogin: process.env.NUSATEK_OWNER_TOKEN ? "configured" : "needs_configuration",
    aiDirector: process.env.GROQ_API_KEY || process.env.AI_GATEWAY_API_KEY ? "configured" : "needs_provider_key",
    agentRolesDefined: 12,
    agentWorkersActive: 0,
    agentRuntime: "not_implemented",
    checkedAt: new Date().toISOString()
  };
  try {
    const sql = getDb();
    await ensureSchema(sql);
    await sql`SELECT 1 AS healthy`;
    status.database = "connected";
    const rows = await sql`SELECT value FROM n77_system_state WHERE key = 'emergency_stop' LIMIT 1`;
    status.emergencyStop = rows[0]?.value?.stopped === true;
  } catch (error) {
    status.database = error.message === "NEON_DATABASE_URL_NOT_CONFIGURED" ? "not_configured" : "error";
    status.databaseError = status.database === "error" ? "Database health check failed" : undefined;
  }
  status.ready = status.database === "connected" && status.ownerLogin === "configured" && status.aiDirector === "configured";
  return json(res, status.ready ? 200 : 503, status);
};
