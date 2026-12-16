import type { APIRoute } from "astro";
import { absoluteUrl } from "../lib/seo";
import { GITHUB_REPOSITORY_URL } from "../lib/site";

export const GET: APIRoute = () =>
  new Response(
    `# Nolu AI

Nolu AI is an independent, self-hosted workspace for coding agents, personal chats and scheduled assistants.

- [Source](${GITHUB_REPOSITORY_URL})
- [Build from source](${absoluteUrl("/docs/install")})
- [Documentation](${absoluteUrl("/docs")})
- [Remote access](${absoluteUrl("/docs/remote-access")})
- [Security](${absoluteUrl("/security-policy")})
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
