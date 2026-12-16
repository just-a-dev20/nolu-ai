// Source strings. Every other locale must provide the same shape (see `Messages`).
// `{name}` placeholders are filled at render time and must survive translation.
export const en = {
  layout: {
    defaultTitle: "Nolu AI",
    defaultDescription: "Nolu AI. The open-source control plane for coding agents.",
    socialImageAlt:
      "Nolu AI: the open-source control plane for coding agents, with Claude Code, Codex, OpenCode, Grok Build, Muse Code and Antigravity.",
    homeLabel: "Nolu AI home",
    docs: "Docs",
    webApp: "Web app",
    download: "Install",
    language: "Language",
    mitLicensed: "MIT licensed",
    unofficial: "Unofficial fork of T3 Code. Not affiliated with T3 Tools, Inc.",
    iosApp: "iOS app",
    androidApp: "Android app",
    terms: "Terms",
    privacy: "Privacy",
    security: "Security",
  },
  home: {
    title: "Nolu AI | The open-source control plane for coding agents",
    description: "Nolu AI. The open-source control plane for coding agents.",
    heroTitle: ["Your agents,", "chats and assistants.", "One workspace."],
    heroSub:
      "Orchestrate Claude Code, Codex, Antigravity, OpenCode, Grok Build, and Muse Code from one surface. Bring your own subscription. Fork the whole thing.",
    sourceLink: "View the source",
    alsoOnPhone: "Also on your phone:",
    screenshotAlt: "Nolu AI",
    harnessTitle: "Bring your own sub",
    harnessBody:
      "Nolu AI doesn't resell tokens. Plug in Claude Code, Codex, Antigravity, OpenCode, Grok Build, or Muse Code with the credentials you already have. We orchestrate them, you keep your plan.",
    googleSignIn: "Google sign-in",
    harnessPoints: [
      "No keys resold. No quota caps.",
      "Switch models mid-thread.",
      "Add more agents in Settings.",
    ],
    gitVisualLabel:
      "Illustration of the Nolu AI Git workflow: review a diff, commit and push changes, and open a pull request.",
    prReady: "Ready",
    prCommits: "3 commits",
    viewDiff: "View diff",
    openPullRequest: "Open pull request",
    commitPush: "Commit & push",
    gitTitle: "One button to commit, push, and make a PR.",
    gitBody:
      "Every agent thread writes to its own branch. When it's good, one button opens the PR on GitHub with a generated title, body and changelog. No terminal dance required.",
    gitPoints: [
      "Auto-generated PR titles & bodies",
      "Inline diff review before you push",
      "Draft PRs, stack PRs, amend PRs",
      "Works with your existing GitHub auth",
    ],
    openTitle: "Change anything you want.",
    openPoints: [
      { lead: "Change the UI.", rest: "Restyle every surface to match your taste." },
      { lead: "Add an agent.", rest: "Wire in your own tools, models, and flows." },
      { lead: "Ship your own build.", rest: "Self-host it or distribute it as your own." },
    ],
    forkOnGithub: "Fork on GitHub",
    browseSource: "Browse source",
    ctaTitle: "Your agents deserve better than a terminal.",
    ctaSub:
      "Nolu AI is free, open source and fast. Install it, plug in the harness you already pay for, and let your agents get to work.",
  },
  download: {
    title: "Install | Nolu AI",
    description: "Build Nolu AI from source",
    breadcrumb: "Install",
    heading: "Build Nolu AI from source",
    channelLabel: "Release channel",
    stable: "Stable",
    nightly: "Nightly",
    intelNote: "On an Intel Mac? {link}.",
    intelLink: "Download the x64 build",
    linuxNote:
      "For in-app updates, install the .deb or run the AppImage directly. Extracted copies cannot update themselves.",
    mobile: "Mobile",
    terminal: "Terminal",
    allBuilds: "All builds are on the {link}",
    releasesPage: "GitHub releases page",
    builtAgo: "Built {age}",
    releasesFallback: "Releases",
  },
};

type Widen<T> = T extends string
  ? string
  : T extends ReadonlyArray<infer Item>
    ? ReadonlyArray<Widen<Item>>
    : { readonly [Key in keyof T]: Widen<T[Key]> };

export type Messages = Widen<typeof en>;
