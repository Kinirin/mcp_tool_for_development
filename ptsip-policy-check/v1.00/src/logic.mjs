const repo = "Kinirin/PTSIP";
const api = "https://api.github.com/repos/" + repo;
const workflow = "policy-contract-guard.yml";
const pending = new Set(["queued", "in_progress", "waiting", "requested", "pending"]);
const conclusions = new Set(["success", "failure", "cancelled", "timed_out", "action_required", "stale", "neutral", "skipped", "startup_failure"]);

export async function ptsipPolicyCheck(fetcher = (...args) => globalThis.fetch(...args)) {
  const context = { repository: repo, branch: "main", workflow };
  let sha;
  try {
    const signal = AbortSignal.timeout(15000);
    const get = async url => {
      const response = await fetcher(url, {
        method: "GET", redirect: "manual", signal,
        headers: { Accept: "application/vnd.github+json", "User-Agent": "mcp-irin-ptsip-policy-check" },
      });
      if (!response.ok) throw new Error("GitHub request failed");
      return response.json();
    };

    const branch = await get(api + "/branches/main");
    if (branch?.name !== "main" || typeof branch.commit?.sha !== "string" || !/^[0-9a-f]{40}$/.test(branch.commit.sha)) {
      throw new Error("Invalid GitHub branch response");
    }
    sha = branch.commit.sha;
    const params = new URLSearchParams({ branch: "main", event: "push", head_sha: sha, per_page: "1" });
    const result = await get(api + "/actions/workflows/" + workflow + "/runs?" + params);
    if (!Array.isArray(result?.workflow_runs)) throw new Error("Invalid GitHub Actions response");
    const run = result.workflow_runs.find(run => run?.head_sha === sha && run.head_branch === "main" && run.event === "push");
    if (!run) return { ...context, sha, status: "not_run" };
    if (!Number.isSafeInteger(run.id) || run.id <= 0) throw new Error("Invalid GitHub run ID");
    const run_url = "https://github.com/" + repo + "/actions/runs/" + run.id;
    if (pending.has(run.status)) return { ...context, sha, status: "in_progress", run_url };
    if (run.status !== "completed" || !conclusions.has(run.conclusion)) throw new Error("Invalid GitHub run state");
    return { ...context, sha, status: run.conclusion === "success" ? "passed" : "failed", conclusion: run.conclusion, run_url };
  } catch {
    return { ...context, ...(sha ? { sha } : {}), status: "lookup_failed" };
  }
}
