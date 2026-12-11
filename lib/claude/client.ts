// Creates the Anthropic client for MPD 442 Assignment 5. Copied unchanged from the course starter
// (Northwestern-MPD/mpd-442, assignments/personal-agent-5-starter/claude-client.ts).
//
// There is no API key. Vercel gives your app a short-lived token that proves which Vercel account it belongs to.
// The Anthropic SDK trades that token for a short-lived Claude token, scoped to your own course workspace.
// It works the same way on Vercel and on your laptop (after `vercel env pull`).
//
// It needs three settings in your Vercel project (none of them are secret):
// ANTHROPIC_FEDERATION_RULE_ID your rule ID, from the course staff
// ANTHROPIC_ORGANIZATION_ID the course organization ID, from the setup guide
// ANTHROPIC_WORKSPACE_ID your workspace ID, from the course staff
import Anthropic from "@anthropic-ai/sdk";
import { oidcFederationProvider } from "@anthropic-ai/sdk/lib/credentials/oidc-federation";
import { getVercelOidcToken } from "@vercel/oidc";

const SETTINGS = ["ANTHROPIC_FEDERATION_RULE_ID", "ANTHROPIC_ORGANIZATION_ID", "ANTHROPIC_WORKSPACE_ID"] as const;

export function createClaudeClient(): Anthropic {
  const missing = SETTINGS.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing setting(s): ${missing.join(", ")}. Add them in Vercel, then run \`vercel env pull\`.`);
  }
  return new Anthropic({
    credentials: oidcFederationProvider({
      identityTokenProvider: () => getVercelOidcToken(),
      federationRuleId: process.env.ANTHROPIC_FEDERATION_RULE_ID!,
      organizationId: process.env.ANTHROPIC_ORGANIZATION_ID!,
      workspaceId: process.env.ANTHROPIC_WORKSPACE_ID,
      baseURL: "https://api.anthropic.com",
      fetch: globalThis.fetch,
    }),
  });
}
