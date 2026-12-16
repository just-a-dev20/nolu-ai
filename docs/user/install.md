# Install Nolu AI

Nolu AI runs coding agents on your computer (or server) and lets you control them from the desktop app or a browser. Install it on the machine where your agents will run first.

> Build Nolu AI from source. Automatic updates, standalone installers, and managed SSH installations require a matching Nolu release.

## Requirements

- Node.js 26 and pnpm 12.26.0.
- On Linux, the desktop build also needs a C compiler, `pkg-config`, and the libsecret headers (`libsecret-1-dev` on Debian and Ubuntu).
- At least one installed, authenticated coding agent (provider) before you start a thread. You can open Nolu AI first and set up providers from the [Welcome page](./welcome-page.md) or **Settings → Providers**.

## Command line

Build once, then start the server:

```sh
git clone https://github.com/just-a-dev20/nolu-ai
cd nolu-ai
pnpm install --frozen-lockfile
pnpm run build:desktop
node apps/server/dist/bin.mjs serve --host 127.0.0.1
```

Open the one-time pairing link from the terminal and keep it private.

The packaged desktop app can install the `nolu` command from Settings. For a source build, replace the path below with your checkout and add this alias to your shell profile.

```sh
alias nolu='node /path/to/nolu-ai/apps/server/dist/bin.mjs'
```

| Task                          | Command                                                                   |
| ----------------------------- | ------------------------------------------------------------------------- |
| Start server and open web app | `nolu` (or `nolu ./my-project`)                                           |
| Start server without browser  | `nolu serve`                                                              |
| Allow other devices           | `nolu serve --lan` ([Remote access](./remote-access.md))                  |
| Pair another device           | `nolu pair`                                                               |
| Run in the background         | See [Background service](./background-service.md)                         |
| Update                        | See [Updating Nolu AI](./updating.md)                                     |
| Reclaim database space        | `nolu doctor` ([Details](./background-service.md#reclaim-database-space)) |

Data is stored in `~/.nolu-ai/userdata`. Set `NOLU_HOME` or pass `--base-dir` to use another folder. Each data directory can have one running server.

## Desktop app

After the build above, start the desktop app with `pnpm run start:desktop`. To build an installer for your own machine, see [Desktop artifacts](https://github.com/just-a-dev20/nolu-ai/blob/main/docs/operations/00_development.md#desktop-artifacts).

- **Open a folder in the running desktop app**: Run `nolu app` (or `nolu app ../my-project`) from a terminal, or drag folders from your file manager onto the desktop sidebar.

### Windows Subsystem for Linux

Select a WSL distro in **Settings → Sharing & access** to run agents and projects inside WSL (install provider CLIs inside that distro).

## Mobile app

Open the web app in your phone’s browser over [remote access](./remote-access.md), or build the [React Native app](https://github.com/just-a-dev20/nolu-ai/tree/main/apps/mobile) or [Nitro app](https://github.com/just-a-dev20/nolu-ai/tree/main/apps/mobile-nitro). Both use Nolu app IDs and require your own signing credentials. Pair a new installation with your server. Chats and Assistants are available in the browser and on desktop.

## Providers

Open **Settings → Providers** (web or desktop), select the environment, and enable the providers you use. Installation and sign-in always happen on the **environment's machine**.

| Provider         | Install and authenticate                                                                                                                | Guide                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **Codex**        | **Set up** on the Welcome page installs [Codex CLI](https://developers.openai.com/codex/cli) and signs in, or run `codex login`.        | [Codex](./providers-codex.md)             |
| **Claude**       | **Set up** on the Welcome page installs [Claude Code](https://claude.com/product/claude-code) and signs in, or run `claude auth login`. | [Claude](./providers-claude.md)           |
| **Grok Build**   | Enable Grok Build and sign in in Settings, or set `CURSOR_API_KEY`.                                                                     | [Grok Build](./providers-grok.md)         |
| **Antigravity**  | **Set up** on the Welcome page installs Google's CLI (or the managed runtime) and signs in with Google.                                 | [Antigravity](./providers-antigravity.md) |
| **OpenCode**     | Install [OpenCode](https://opencode.ai) and run `opencode auth login`.                                                                  | [OpenCode](./providers-opencode.md)       |
| **Kiro**         | Install [Kiro CLI](https://kiro.dev/docs/cli/) and run `kiro-cli login`.                                                                | [Kiro](./providers-kiro.md)               |
| **Pi**           | Install [Pi](./providers-pi.md) (Node.js 22.19+) and run `pi` → `/login`.                                                               | [Pi](./providers-pi.md)                   |
| **Muse Code**    | Install [Muse Code](https://dev.meta.ai/docs/muse-code) and run `muse login`.                                                           | [Muse Code](./providers-muse.md)          |
| **fx**           | Install [fx](https://fx.sh) and run `fx login`.                                                                                         | [fx](./providers-fx.md)                   |
| **ACP Registry** | Add GitHub Copilot and other agents in **Settings → Providers → Add provider → Show more**.                                             | [ACP](./providers-acp.md)                 |

- **Binary path**: If a CLI isn't on the server's `PATH` (common with version managers), set **Binary path** in the provider's settings.
- **Updates**: Click **Update now** on outdated provider cards (supports Homebrew, mise `latest`, npm/pnpm/Yarn/Bun/Volta/Vite+, or the CLI's own updater; update Nix, Chocolatey, or pinned mise installs manually).
- **Multiple instances**: Add extra provider instances for separate accounts, API keys, or custom endpoints (mark secret env vars as sensitive).

### Provider check timeouts

If a working CLI times out during Nolu AI's readiness check, increase its probe deadline (in milliseconds) in the server's environment (or systemd override / `service.env`) and restart:

```bash
T3CODE_CODEX_PROBE_TIMEOUT_MS=60000 T3CODE_CLAUDE_PROBE_TIMEOUT_MS=60000 nolu serve
```

| Provider     | Environment variable                   |
| ------------ | -------------------------------------- |
| Codex        | `T3CODE_CODEX_PROBE_TIMEOUT_MS`        |
| Claude       | `T3CODE_CLAUDE_PROBE_TIMEOUT_MS`       |
| Grok Build   | `T3CODE_CURSOR_PROBE_TIMEOUT_MS`       |
| Antigravity  | `T3CODE_ANTIGRAVITY_PROBE_TIMEOUT_MS`  |
| Kiro         | `T3CODE_KIRO_PROBE_TIMEOUT_MS`         |
| fx           | `T3CODE_FX_PROBE_TIMEOUT_MS`           |
| Pi           | `T3CODE_PI_PROBE_TIMEOUT_MS`           |
| Muse Code    | `T3CODE_MUSE_PROBE_TIMEOUT_MS`         |
| OpenCode     | `T3CODE_OPENCODE_PROBE_TIMEOUT_MS`     |
| ACP Registry | `T3CODE_ACP_REGISTRY_PROBE_TIMEOUT_MS` |

## Next steps

- [User guide index](./README.md): overview of how Nolu AI works.
- [Working with threads](./thread-sidebar.md): start tasks and organize parallel work.
- [Permission modes](./permission-modes.md): control when agents ask before acting.
- [Remote access](./remote-access.md): connect from another device.
- [Updating Nolu AI](./updating.md): keep apps, servers, and providers up to date.
