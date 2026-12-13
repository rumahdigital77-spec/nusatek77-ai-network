# Quantum-Inspired Intelligence — Level 2

This adds a deterministic, bounded simulated-annealing sequencer inside the
existing AI Director. It runs on ordinary CPU; it does not use quantum hardware,
quantum APIs, paid services, new database tables, or a new serverless endpoint.

It orders already-selected tasks as evidence/data → analysis/governance →
delivery → executive synthesis. It preserves every assignment and its prompt.
It does not make models inherently smarter or guarantee better decisions.

The existing `api/director.js` integration imports this module, applies it
before task rows are inserted, and stores optimizer name/version in the
existing `director_runs.plan` JSON. Owner authorization, Emergency Stop, Neon,
model failover, and applied-skill memory remain in place.

Test with: `node --test tests/quantum-inspired.test.js`

Do not promote to production until Preview build and end-to-end checks pass.
