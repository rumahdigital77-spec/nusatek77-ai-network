import { neon } from "@neondatabase/serverless";
import socialHandler from "../lib/social.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.query?.mode === "social") return socialHandler(req, res);
  if (req.query?.mode === "version") {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(200).json({
      version: "0.10.0",
      quantumEngine: "3.0.0",
      release: "quantum-intelligence-engine-v3-ai-director-integration",
      commit: String(process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
      environment: process.env.VERCEL_ENV || "deployment"
    });
  }
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const providers = {
    groq: Boolean(process.env.GROQ_API_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY)
  };
  const hasProvider = Object.values(providers).some(Boolean);
  const status = {
    application: "online",
    database: "not_configured",
    ownerLogin: process.env.NUSATEK_OWNER_TOKEN ? "configured" : "needs_configuration",
    aiDirector: hasProvider ? "configured" : "needs_provider_key",
    aiProviders: providers,
    agentRolesDefined: 14,
    specialistAgentsDefined: 13,
    agentRegistry: "not_checked",
    agentWorkersActive: 0,
    agentRuntime: "sequential_on_demand",
    independentWorkers: false,
    checkedAt: new Date().toISOString()
  };

  const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL;
  if (databaseUrl) {
    try {
      const sql = neon(databaseUrl);
      await sql`SELECT 1 AS healthy`;
      status.database = "connected";
      try {
        const [registry] = await sql`SELECT COUNT(*)::int AS count FROM agent_registry WHERE enabled = true`;
        status.agentRegistry = "connected";
        status.agentRolesRegistered = registry?.count ?? 0;
      } catch {
        status.agentRegistry = "not_initialized";
        status.agentRolesRegistered = 0;
      }
      try {
        const [control] = await sql`SELECT emergency_stop FROM system_control WHERE id = 1`;
        status.emergencyStop = Boolean(control?.emergency_stop);
      } catch {
        status.emergencyStop = null;
      }
    } catch {
      status.database = "error";
      status.databaseError = "Neon health check failed";
    }
  }

  status.ready = status.database === "connected" &&
    status.ownerLogin === "configured" &&
    status.aiDirector === "configured" &&
    status.agentRegistry === "connected" &&
    status.agentRolesRegistered === 14;

  return res.status(status.ready ? 200 : 503).json(status);
}
