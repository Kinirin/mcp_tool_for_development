import { z } from "zod";
import { proofPing } from "./logic.mjs";

// The SDK definition is the only authority for the public tool name and schema.
export const proofPingTool = {
  id: "proof-ping",
  register(server) {
    server.registerTool(
      "proof_ping",
      {
        description: "Return a constant response for authenticated MCP connectivity verification.",
        inputSchema: z.object({}).strict(),
        annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      },
      async () => ({ content: [{ type: "text", text: proofPing() }] }),
    );
  },
};
