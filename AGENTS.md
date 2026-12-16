# Nolu AI

Independent fork of [T3 Code](https://github.com/pingdotgg/t3code): a Node WebSocket server wraps coding agents (Codex, Claude Code, Pi and others) and serves web, desktop and mobile clients. Nolu adds personal Chats, Assistants (they run on a schedule) and a self-hosted always-on server. [docs/STATUS.md](docs/STATUS.md) has the current scope, [README.md](README.md) how to run it. Keep the upstream agent backends.

Reply to the user in concise German. Prefer the smallest model that makes the correct behavior unsurprising, and do not widen the scope of a request.

The product is Nolu AI and the CLI is `nolu`. Keep internal `@t3tools` package names, protocol identifiers, and third-party attributions intact. Data belongs in `~/.nolu-ai` (`NOLU_HOME`).

## Do not break the running app

You are probably running inside the app you are editing, next to other dev servers.

- **Live data:** `~/.t3/userdata` and `~/.nolu-ai/userdata` are real databases in use. You may read or copy from them. Never start a server against them, open them read-write, or clean them up.
- **Processes:** never kill by name, path or pattern (`pkill -f`, `pgrep | kill`). Your own agent process has this path in its argv. Kill only a PID you captured at spawn, or the owner of your port from `ss -H -ltnp` once `/proc/<pid>/cwd` confirms it is your worktree.
- **Origins:** never set `VITE_HTTP_URL` or `VITE_WS_URL` in dev. Vite proxies everything on one origin; setting them bakes localhost into the bundle and silently breaks remote browsers.

## Gotchas

- `vp` may not be on `PATH`. Use `pnpm exec vp …`.
- `vp lint` and `vp check` fail with an unknown `effecttsgo` plugin. Only `vp run check` loads the right Oxlint build.
- In a new worktree, setup runs in the background. Wait while `.t3/setup-running` names a live PID instead of starting a second install. Run `vp i` yourself only if there is no `.t3/setup-*` marker.
- `effect` does not resolve from the repo root. Run `node -e` snippets from the package that owns the code.
- `.repos/` (read-only upstream sources, including Effect's `LLMS.md`) is gitignored. `vp run sync:repos` fetches it. Never edit it or import from it.
- The database is `statev2.sqlite`, not `state.sqlite`. Copy test data in, never symlink it. Take `secrets` or `settings.json` only if the flow needs them.
- `vp` does not forward SIGTERM to its child servers. Start dev servers from your own shell, never detached, and stop them with your harness's own stop.
- `vp run dev --share` prints a one-time `pairingUrl:`. Hand it to the user without opening it. `node apps/server/src/bin.ts pair` makes another. Do not configure `tailscale serve` by hand.
- `nolu service install`, `nolu up`, `nolu update` and desktop-managed SSH hosts depend on matching Nolu releases. For a source checkout, use the local build and a separate service as described in the user guide.
- Put extra worktrees next to the existing ones, not in `/tmp`, and remove them when done.

## Where a change has to land

The most common defect here is a change that works on the path you tested and is missing everywhere else. Before you call user-facing work done, check these and say which applied:

- **Entry points:** chat view, Settings, command palette, keybindings.
- **Clients:** web, desktop, and both mobile apps (`apps/mobile` is React Native, `apps/mobile-nitro` is Nitro UI). Shared client logic belongs in `packages/client-runtime`.
- **Providers:** every adapter needs a decision, even if it is "not supported here".
- **Agents:** what a user can trigger should be a service method that MCP tools and scheduled tasks can call too.
- **Connections:** local, remote or relay, tunnel, and several environments at once. Older servers and clients still connect, so wire changes go through `packages/contracts`.
- **Reverse:** every way in needs a way out and a way to see the state.
- **Languages:** web and mobile catalogs, plus `apps/marketing/src/i18n`.

## Conventions the code does not make obvious

- Complexity belongs in the adapters. Orchestration stays pure and the UI stays dumb.
- Server features are Effect services with thin transport handlers.
- Client mutations use `createEnvironmentRpcCommand`, list protected methods in `CLIENT_GUARDED_RPC_SCOPES`, and gate UI with `permissionAtom`. The server stays authoritative.
- `packages/shared` uses subpath exports and has no barrel. `packages/contracts` holds schemas, not runtime logic.
- Performance is a feature: watch WebSocket payload size and list rendering, and avoid animations that repaint continuously.

## Read before you change an area

The numbered files in [docs/internals](docs/internals) hold decisions and traps the source does not show. Read the one that matches your area; [docs/README.md](docs/README.md) is the index. The less obvious ones:

- Auth, MCP, guest links, assets: [04_environment-auth.md](docs/internals/04_environment-auth.md) and [SECURITY.md](SECURITY.md)
- Routes, Tailscale, NetBird, peer links, previews: [05_remote.md](docs/internals/05_remote.md)
- Connection and sync state shared by web and mobile: [09_connection-runtime.md](docs/internals/09_connection-runtime.md)
- Any UI copy: [14_i18n.md](docs/internals/14_i18n.md)
- Wire payloads, queries, rendering cost: [16_performance-regressions.md](docs/internals/16_performance-regressions.md)
- New provider: [03_providers.md](docs/internals/03_providers.md#choose-the-integration-shape)
- Text a model sees (agent instructions, MCP tool descriptions, generated titles): [evals/README.md](evals/README.md), and run the evals it names
- Dev servers, ports, seeding, dev auth: [00_development.md](docs/operations/00_development.md)

## Verifying

The main CI workflow cannot start in this fork because its runners are missing. A green PR therefore proves little, and your local run is the real check.

- While iterating: `vp test run <files>` and `vp run check <paths>` (format, lint, types and Effect rules together).
- Before you push: `vp run check:changed`. Run repo-wide tests only when asked.
- Prove every fix, but commit a test only when it clears the keep bar in [15_testing.md](docs/internals/15_testing.md). Zero new tests is a valid result.
- Walk user-visible changes once in a real client with the `test-t3-app` or `test-t3-mobile` skill, and fix what feels rough. Use the free `Replay (dev)` provider unless the change depends on a real one. Subagents do not launch dev servers.
- Say plainly what you could not verify.

## Releases

Start with `pnpm release --json` and the [release runbook](docs/operations/03_release.md). Report the version, commit and blockers. Use `--mode build` for a requested test build. Add `--mobile android`, `ios` or `both` only when the user wants the mobile app included. Only use `pnpm release X.Y.Z --mode publish` when the user requested publication. Never push a tag by hand. Check the workflow result and release assets before reporting success.

## Pull requests

- Open a PR only when the user asks. One request is one PR.
- Use conventional commit titles in plain language: `fix(web): new threads no longer spike CPU`.
- Body: the problem, then the fix, then a Verification section with your proof. End with the model and harness that did the work.
- UI changes need before and after images, uploaded to the PR and never committed.

## Documentation

Most code changes need no docs change, but fix any guidance your change makes wrong.

- `docs/internals/` is for decisions, constraints that span components, and traps. Leave out anything the code already answers, such as field lists, constants and control flow. Rewrite outdated text instead of appending to it.
- `docs/user/` explains how to get something done in the product, without implementation details. `docs/operations/` holds maintainer runbooks.
- Never commit plans, research notes or scratch files.
