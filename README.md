<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/nolu-logo-dunkel.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/nolu-logo-farbe.svg" />
    <img src="assets/brand/nolu-logo-farbe.svg" alt="Nolu AI" height="52" />
  </picture>
</p>

<p align="center">
  <strong>Self-hosted control plane for coding agents, personal chats, and scheduled assistants.</strong>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="docs/user/README.md">User Guide</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="docs/STATUS.md">Fork Status</a> ·
  <a href="docs/operations/03_release.md">Releases</a>
</p>

> [!NOTE]
> Nolu AI is an unofficial, independent fork of [T3 Code](https://github.com/pingdotgg/t3code). It is not affiliated with, endorsed by, or maintained by T3 Tools, Inc. See [TRADEMARK.md](TRADEMARK.md).

---

Nolu AI runs a Node.js WebSocket server on your machine or VPS to drive the coding agents you already use—with your own subscriptions and API keys—from one web, desktop, or mobile interface. On top of T3 Code's coding workspace, Nolu adds **personal Chats**, **scheduled Assistants**, and an **always-on self-hosted Server** with shared memory across your devices.

<p align="center">
  <img src="docs/user/images/how-it-works.svg" alt="How Nolu AI connects desktop, web, and mobile clients to a self-hosted Nolu AI server driving local coding agents" width="720" />
</p>

## Features

- **Code** — Orchestrate multiple coding agents across projects and isolated Git worktrees with inline diffs, PR workflows, integrated terminals, built-in browser preview, subagent delegation, and per-thread permission modes.
- **Chats** — Start conversations without a Git repository, customize per-chat instructions and notes, or import a single conversation locally from an unpacked ChatGPT export (`conversations.json` is parsed in the browser; only the selected thread is sent to your server).
- **Assistants** — Give an assistant a name, brief, and recurring schedule. Your server runs each job in the same persistent conversation using the configured timezone (including over remote access), with controls to pause, edit, or delete schedules.
- **Always-on Server & Shared Memory** — Mark any always-on host as a **Server** in Settings or with `nolu environment server on`. Paired devices connect over your own [Tailscale or NetBird mesh](docs/user/remote-access.md#tailscale--netbird-mesh-always-on-server) and use it by default for Chats, Assistants, and shared server memory.

> [!IMPORTANT]
> Chats and Assistants start in **Supervised** mode with their own working folder, and your chosen agent's permissions still apply. Instructions and notes are sent to the model on regular requests—do not put credentials or secrets there. If you enable note updates in a chat or assistant profile, agents with access to the MCP memory tool can append new facts to that conversation (and optionally to shared server memory).

## Supported Agents

Bring your own CLI and credentials on the host running the Nolu AI server. Switch providers or models mid-thread, or delegate tasks across agents:

| Provider                                          | Provider                                   |
| ------------------------------------------------- | ------------------------------------------ |
| [Claude Code](docs/user/providers-claude.md)      | [Kiro](docs/user/providers-kiro.md)        |
| [Codex](docs/user/providers-codex.md)             | [Pi](docs/user/providers-pi.md)            |
| [Antigravity](docs/user/providers-antigravity.md) | [Muse Code](docs/user/providers-muse.md)   |
| [OpenCode](docs/user/providers-opencode.md)       | [fx](docs/user/providers-fx.md)            |
| [Grok Build](docs/user/providers-grok.md)         | [ACP Registry](docs/user/providers-acp.md) |

## Clients

| Client                     | Package                                  | Notes                                                                                                   |
| -------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Web**                    | [`apps/web`](apps/web)                   | Served by the Nolu AI server; full feature set including Code, Chats, and Assistants                    |
| **Desktop**                | [`apps/desktop`](apps/desktop)           | Electron app for macOS, Windows, and Linux; full feature set                                            |
| **Mobile (iOS & Android)** | [`apps/mobile`](apps/mobile)             | React Native / Expo app, buildable from source; Chats and Assistants are currently web and desktop only |
| **Mobile (Nitro trial)**   | [`apps/mobile-nitro`](apps/mobile-nitro) | Experimental Nitro UI port, buildable from source                                                       |

## Quick Start

### Prerequisites

- **Node.js 26** (`26.14.0`) and **pnpm 12.26.0** (or [Vite+](https://viteplus.dev/guide/) `vp`, which manages the pinned Node version)
- **Linux desktop builds:** a C/C++ compiler, `pkg-config`, and libsecret development headers (`libsecret-1-dev` on Debian/Ubuntu)
- At least one installed and authenticated coding agent on the host (see [Install Nolu AI](docs/user/install.md#providers))

### Build and run locally

```sh
git clone https://github.com/just-a-dev20/nolu-ai
cd nolu-ai
pnpm install --frozen-lockfile
pnpm run build:desktop
node apps/server/dist/bin.mjs serve --host 127.0.0.1
```

Open the one-time pairing link printed in the terminal (keep it private) to authenticate your browser.

- **Desktop app:** run `pnpm run start:desktop` after building.
- **Development mode (server + web with hot reload):** run `pnpm run dev` (or `vp run dev`). See the [development runbook](docs/operations/00_development.md) for dev flags, worktree seeding, and checks.
- **Always-on host:** configure a [background service](docs/user/background-service.md). Built-in service installation, auto-updates, and desktop-managed SSH hosts require matching Nolu releases.

### Data directories

| Context                   | Default location                         |
| ------------------------- | ---------------------------------------- |
| Local / production server | `~/.nolu-ai/userdata`                    |
| Development mode          | `~/.nolu-ai/dev`                         |
| Linked Git worktree       | `<worktree>/.nolu-ai`                    |
| Custom override           | `NOLU_HOME` env var or `--base-dir` flag |

Existing T3 Code and older Nolu databases are not migrated automatically.

## Repository Layout

| Path                           | Description                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `apps/server`                  | Node.js WebSocket & HTTP server and `nolu` CLI                                                                            |
| `apps/web`                     | React web client                                                                                                          |
| `apps/desktop`                 | Electron desktop shell                                                                                                    |
| `apps/mobile`                  | React Native (Expo) mobile client                                                                                         |
| `apps/mobile-nitro`            | Experimental Nitro UI mobile client                                                                                       |
| `apps/marketing` / `apps/docs` | Marketing site and documentation site                                                                                     |
| `packages/*`                   | Shared runtime (`client-runtime`), wire schemas (`contracts`), provider adapters, source control, and secret integrations |
| `native/*`                     | Native helpers (`resource-monitor`, `browser-secret`, window snapshot tools, Ghostty VT, Apple speech)                    |
| `docs/`                        | User guides, architecture internals, and maintainer runbooks                                                              |

## Releases

Humans and AI agents use the same release CLI backed by [GitHub Actions](.github/workflows/nolu-release.yml):

```sh
pnpm release                              # inspect next version and blockers (read-only)
pnpm release --json                       # machine-readable plan
pnpm release 0.1.0 --mode build           # test build without publishing
pnpm release 0.1.0 --mode publish         # build and publish a GitHub Release
```

Add `--mobile android`, `--mobile ios`, or `--mobile both` to include mobile builds. See the [release runbook](docs/operations/03_release.md) for signing setup and verification steps.

## Documentation & Policies

- [User Guide](docs/user/README.md) · [Install Guide](docs/user/install.md) · [Documentation Index](docs/README.md)
- [Fork Status & Scope](docs/STATUS.md) · [Development Runbook](docs/operations/00_development.md) · [Agent Instructions](AGENTS.md)
- [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [MIT License](LICENSE) · [Trademark Policy](TRADEMARK.md)
