import { z } from "zod";
import { ptsipPolicyCheck } from "./logic.mjs";

export const ptsipPolicyCheckTool = {
  id: "ptsip-policy-check",
  register(server) {
    server.registerTool(
      "ptsip_policy_check",
      {
        description: "Read the existing policy-contract-guard result for the current public Kinirin/PTSIP main commit; never starts an Actions run.",
        inputSchema: z.object({}).strict(),
        annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
      },
      async () => {
        const result = await ptsipPolicyCheck();
        return { ...(result.status === "lookup_failed" ? { isError: true } : {}),
          content: [{ type: "text", text: JSON.stringify(result) }] };
      },
    );
  },
};
