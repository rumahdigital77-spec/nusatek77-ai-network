# Quantum-Inspired Intelligence — Level 2

## Scope
This first implementation adds a classical, deterministic simulated-annealing
sequencer inside the existing AI Director function. It does not use quantum
hardware, quantum APIs, paid services, new database tables, or a new serverless
endpoint.

## What it does
- Reorders already-selected agent assignments into a soft workflow:
  evidence/data → analysis/governance → delivery → executive synthesis.
- Preserves every assignment exactly once and never changes its agent or prompt.
- Uses bounded iterations and a deterministic seed so the same plan is repeatable.
- Records optimizer identity and version in the existing `director_runs.plan`
  JSON document for auditability.

## What it does not do
- It does not make the underlying AI model more intelligent or guarantee a
  better business decision.
- It does not access bank, CRM, or operational data.
- It does not execute payments, publish content, send messages, or change
  production settings.
- It is not a quantum computer and makes no quantum speedup claim.

## Integration and safety
The optimizer is imported by the existing `api/director.js` route. No new
`api/*` route is added, which avoids increasing the Vercel Serverless Function
count. Existing Owner authorization, Emergency Stop, Neon persistence, model
failover, and applied-skill memory remain in place.

## Verification
Run: `node --test tests/quantum-inspired.test.js`

Production deployment requires separate Owner approval. Preview build and
end-to-end checks must pass before considering release.
