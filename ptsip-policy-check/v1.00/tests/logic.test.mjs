import { test } from "node:test";
import assert from "node:assert/strict";
import { ptsipPolicyCheck } from "../src/logic.mjs";
const ptsipSha = "a".repeat(40);
const sampleRun = { id: 123, head_branch: "main", event: "push", head_sha: ptsipSha, status: "completed", conclusion: "success" };
const ptsipFixture = (runs, observed = []) => async (url, init) => {
  observed.push(url);
  assert.equal(init.method, "GET");
  assert.equal(init.redirect, "manual");
  assert.equal(new Headers(init.headers).has("Authorization"), false);
  if (observed.length === 1) {
    assert.equal(url, "https://api.github.com/repos/Kinirin/PTSIP/branches/main");
    return Response.json({ name: "main", commit: { sha: ptsipSha } });
  }
  assert.equal(observed.length, 2);
  assert.equal(url, "https://api.github.com/repos/Kinirin/PTSIP/actions/workflows/policy-contract-guard.yml/runs?branch=main&event=push&head_sha=" + ptsipSha + "&per_page=1");
  return Response.json({ workflow_runs: runs });
};
test("PTSIP check uses two uncredentialed reads and returns current matching result only", async () => {
  const observed = [];
  const result = await ptsipPolicyCheck(ptsipFixture([sampleRun], observed));
  assert.equal(observed.length, 2);
  assert.equal(result.status, "passed");
  assert.equal(result.sha, ptsipSha);
  assert.equal(result.run_url, "https://github.com/Kinirin/PTSIP/actions/runs/123");
});
test("PTSIP check does not promote a previous SHA, branch, or manual run to current evidence", async () => {
  for (const bad of [{ head_sha: "b".repeat(40) }, { head_branch: "other" }, { event: "workflow_dispatch" }]) {
    const result = await ptsipPolicyCheck(ptsipFixture([{ ...sampleRun, ...bad }]));
    assert.equal(result.status, "not_run");
    assert.equal(result.sha, ptsipSha);
    assert.equal(result.run_url, undefined);
  }
  assert.equal((await ptsipPolicyCheck(ptsipFixture([]))).status, "not_run");
});
test("PTSIP check distinguishes pending, unsuccessful, and unavailable results", async () => {
  assert.equal((await ptsipPolicyCheck(ptsipFixture([{ ...sampleRun, status: "queued", conclusion: null }]))).status, "in_progress");
  const cancelled = await ptsipPolicyCheck(ptsipFixture([{ ...sampleRun, conclusion: "cancelled" }]));
  assert.equal(cancelled.status, "failed");
  assert.equal(cancelled.conclusion, "cancelled");
  assert.equal((await ptsipPolicyCheck(ptsipFixture([{ ...sampleRun, conclusion: null }]))).status, "lookup_failed");
  assert.equal((await ptsipPolicyCheck(async () => new Response(null, { status: 429 }))).status, "lookup_failed");
  assert.equal((await ptsipPolicyCheck(async () => { throw new Error("offline"); })).status, "lookup_failed");
});
test("PTSIP check does not follow redirects or reflect upstream errors", async () => {
  let calls = 0;
  const result = await ptsipPolicyCheck(async () => {
    calls++;
    return new Response("not a result", {status:302, headers:{Location:"https://example.invalid/"}});
  });
  assert.equal(calls,1);
  assert.equal(result.status,"lookup_failed");
  assert.equal(result.run_url,undefined);
});
