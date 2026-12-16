import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { defineConfig } from "blume";

const DOCS_ROOT = NodePath.resolve(import.meta.dirname, "../../docs/user");

// The sidebar follows the "Documentation index" section of README.md.
function sidebarFromReadme() {
  const readme = NodeFS.readFileSync(NodePath.join(DOCS_ROOT, "README.md"), "utf8");
  const groups: { label: string; items: string[] }[] = [];
  let inIndex = false;
  for (const rawLine of readme.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (/^##\s+Documentation index$/i.test(line)) {
      inIndex = true;
      continue;
    }
    if (!inIndex) continue;
    if (/^##\s/.test(line)) break;
    const heading = /^###\s+(.+)$/.exec(line);
    if (heading?.[1]) {
      groups.push({ label: heading[1], items: [] });
      continue;
    }
    const slug = /^-\s+\[[^\]]+\]\(\.\/([^)#]+)\.md/.exec(line)?.[1];
    if (slug) groups.at(-1)?.items.push(`/${slug}`);
  }
  return ["/", ...groups];
}

export default defineConfig({
  title: "Nolu AI Docs",
  description:
    "How to install, use, and run Nolu AI, the open-source control plane for coding agents.",
  logo: { image: "/logo.svg", text: "Nolu AI", href: "/" },
  github: { owner: "just-a-dev20", repo: "nolu-ai", dir: "docs/user" },
  theme: {
    mode: "dark",
    toggle: false,
    fonts: { display: { name: "Manrope", weights: [800] }, body: "inter", mono: "jetbrains-mono" },
  },
  content: { root: DOCS_ROOT },
  navigation: {
    sidebar: sidebarFromReadme(),
    actions: [{ href: "/install", label: "Install" }],
    repo: false,
  },
  footer: {
    copyright: "Nolu AI · MIT licensed",
    links: [
      { label: "GitHub", href: "https://github.com/just-a-dev20/nolu-ai" },
      { label: "Install", href: "/install" },
      { label: "Mobile", href: "https://github.com/just-a-dev20/nolu-ai/tree/main/apps/mobile" },
      { label: "License", href: "https://github.com/just-a-dev20/nolu-ai/blob/main/LICENSE" },
      { label: "Privacy", href: "/telemetry" },
      {
        label: "Security",
        href: "https://github.com/just-a-dev20/nolu-ai/blob/main/.github/SECURITY.md",
      },
    ],
  },
  ai: { openInChat: false },
  feedback: false,
  seo: { robots: false },
  deployment: { site: process.env.NOLU_SITE_URL || "http://localhost:4173", base: "/docs" },
});
