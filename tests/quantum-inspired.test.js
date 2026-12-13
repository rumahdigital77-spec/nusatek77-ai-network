import test from "node:test";
import assert from "node:assert/strict";
import { optimizeAgentSequence, quantumInspiredOptimizerInfo } from "../lib/quantum-inspired.js";

const task = agentSlug => ({ agentSlug, instruction: "kerjakan " + agentSlug });

test("keeps every assignment exactly once", () => {
  const input = ["executive-analyst","android-app-builder","researcher","developer","finance"]
    .map(task);
  const output = optimizeAgentSequence(input);
  assert.equal(output.length, input.length);
  assert.deepEqual(output.slice().sort((a,b)=>a.agentSlug.localeCompare(b.agentSlug)).map(x=>x.agentSlug),
    input.slice().sort((a,b)=>a.agentSlug.localeCompare(b.agentSlug)).map(x=>x.agentSlug));
});

test("places evidence and analysis before delivery and executive synthesis", () => {
  const input = ["executive-analyst","android-app-builder","researcher","developer","finance"]
    .map(task);
  const output = optimizeAgentSequence(input);
  const phases = output.map(x => ({
    researcher:0, "data-analyst":0, "business-analyst":1, finance:1, legal:1, hr:1,
    operations:1, developer:2, marketing:2, sales:2, "customer-service":2,
    "android-app-builder":2, "executive-analyst":3
  }[x.agentSlug] ?? 1));
  assert.deepEqual(phases, phases.slice().sort((a,b)=>a-b));
});

test("is deterministic and does not mutate input", () => {
  const input = ["sales","researcher","executive-analyst","finance"].map(task);
  const snapshot = input.slice();
  assert.deepEqual(optimizeAgentSequence(input), optimizeAgentSequence(input));
  assert.deepEqual(input, snapshot);
});

test("handles empty and single-item lists", () => {
  assert.deepEqual(optimizeAgentSequence([]), []);
  const one = [task("finance")];
  assert.deepEqual(optimizeAgentSequence(one), one);
});

test("clearly identifies this as classical, not quantum hardware", () => {
  assert.equal(quantumInspiredOptimizerInfo.quantumHardwareRequired, false);
  assert.equal(quantumInspiredOptimizerInfo.taskMutation, false);
});
