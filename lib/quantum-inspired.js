/**
 * NUSATEK 77 Quantum-Inspired Optimizer
 *
 * A deterministic, bounded simulated-annealing heuristic for sequencing
 * existing agent assignments. This is classical software: it does not use
 * quantum hardware, quantum circuits, or claim quantum speedup.
 *
 * It never creates, removes, or reassigns tasks. It only proposes a safer
 * evidence -> analysis -> delivery -> executive synthesis order.
 */
const PHASE = Object.freeze({
  researcher: 0,
  "data-analyst": 0,
  "business-analyst": 1,
  finance: 1,
  legal: 1,
  hr: 1,
  operations: 1,
  developer: 2,
  marketing: 2,
  sales: 2,
  "customer-service": 2,
  "android-app-builder": 2,
  "executive-analyst": 3
});

function phaseOf(task) {
  return Object.prototype.hasOwnProperty.call(PHASE, task?.agentSlug)
    ? PHASE[task.agentSlug]
    : 1;
}

function hashSeed(tasks) {
  const source = tasks.map(task => String(task?.agentSlug || "")).join("|");
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function randomGenerator(seed) {
  let state = seed || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function energy(order, originalIndex) {
  let cost = 0;
  for (let i = 0; i < order.length; i++) {
    const phase = phaseOf(order[i]);
    if (i > 0) {
      const previous = phaseOf(order[i - 1]);
      cost += Math.abs(phase - previous) * 8;
      if (phase < previous) cost += 100;
    }
    // Preserve the Owner/model's original order among equal-phase tasks.
    cost += (originalIndex.get(order[i]) ?? i) * (i + 1) * 0.00001;
  }
  return cost;
}

function anneal(start, originalIndex, random, iterations) {
  let current = start.slice();
  let currentEnergy = energy(current, originalIndex);
  let best = current.slice();
  let bestEnergy = currentEnergy;

  for (let step = 0; step < iterations; step++) {
    if (current.length < 2) break;
    const a = Math.floor(random() * current.length);
    let b = Math.floor(random() * current.length);
    if (a === b) b = (b + 1) % current.length;
    const candidate = current.slice();
    [candidate[a], candidate[b]] = [candidate[b], candidate[a]];
    const candidateEnergy = energy(candidate, originalIndex);
    const temperature = Math.max(0.05, 12 * (1 - step / iterations));
    const delta = candidateEnergy - currentEnergy;
    if (delta <= 0 || random() < Math.exp(-delta / temperature)) {
      current = candidate;
      currentEnergy = candidateEnergy;
    }
    if (currentEnergy < bestEnergy) {
      best = current.slice();
      bestEnergy = currentEnergy;
    }
  }
  return { order: best, score: bestEnergy };
}

export function optimizeAgentSequence(tasks, options = {}) {
  if (!Array.isArray(tasks)) throw new TypeError("tasks harus berupa array");
  if (tasks.length < 2) return tasks.slice();

  const originalIndex = new Map(tasks.map((task, index) => [task, index]));
  const sortedSeed = tasks.slice().sort((a, b) =>
    phaseOf(a) - phaseOf(b) ||
    (originalIndex.get(a) ?? 0) - (originalIndex.get(b) ?? 0)
  );
  const random = randomGenerator(hashSeed(tasks));
  const iterations = Math.max(40, Math.min(Number(options.iterations) || 180, 500));
  const initial = anneal(tasks, originalIndex, random, iterations);
  const ordered = anneal(sortedSeed, originalIndex, random, iterations);
  const winner = ordered.score <= initial.score ? ordered : initial;
  return winner.order;
}

export const quantumInspiredOptimizerInfo = Object.freeze({
  name: "NUSATEK Quantum-Inspired Task Sequencer",
  version: "1.0.0",
  method: "deterministic simulated annealing",
  hardware: "classical CPU only",
  quantumHardwareRequired: false,
  taskMutation: false
});
