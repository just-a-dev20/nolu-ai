# CLI reference (`nolu`)

The `nolu` command runs and manages Nolu AI servers, background services, remote access, threads, workflows, and diagnostics. Run `nolu --help` or `nolu <command> --help` for full flags.

See [Install Nolu AI](./install.md#command-line) for a source build and shell alias. Commands marked † manage packaged releases. For a source checkout, follow [Background service](./background-service.md) and [Updating](./updating.md).

## Running and connecting

| Command                      | Description                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `nolu [path]` / `nolu start` | Start a foreground server and open the web app (optionally in a project directory).                                                         |
| `nolu serve`                 | Start the server without opening a browser (`--lan`, `--tailscale-serve`, `--host`, `--port`, `--base-dir`).                                |
| `nolu app [path]`            | Open a directory as a project/thread in the running desktop app.                                                                            |
| `nolu up` †                  | Interactive setup for remote access (Nolu Connect and/or LAN) plus background service (`--connect`, `--lan`, `--no-lan`, `--yes`).          |
| `nolu connect`               | Manage Nolu Connect, in builds that include it (`nolu connect`, `--for <email>`, `request`, `status`, `login`, `logout`, `link`, `unlink`). |
| `nolu status`                | Show how other devices can reach this host (`--json`).                                                                                      |
| `nolu pair`                  | Generate a one-time pairing URL / QR code (`--tailscale`, `--scope <scope>`).                                                               |

## Background service and updates

| Command            | Description                                                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nolu service` †   | Manage the background service (`install`, `status`, `restart`, `uninstall`, `protect [--undo]`). See [Background service](./background-service.md). |
| `nolu update` †    | Update `nolu` and the service (`--channel nightly`, `--allow-downgrade`, `--yes`).                                                                  |
| `nolu install` †   | Install this version as the `nolu` command. To install the background service, run `nolu service install`.                                          |
| `nolu uninstall` † | Remove the launcher, background service, and downloaded versions (keeps `~/.nolu-ai/userdata` and `service.env`).                                   |

## Threads, projects, and workflows

| Command         | Description                                                                                                                                                                                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nolu thread`   | Script threads, chats, and assistants on the host (`start`, `chat`, `assistant`, `send`, `show`, `configure`, `list`; supports `--wait`, `--json`, `--worktree`, `--provider`, `--model`, `--option`). See [Host scripts](./outside-agents.md#host-scripts-t3-thread). |
| `nolu project`  | Manage projects on the host (e.g. `nolu project add <path> --track <folder>`).                                                                                                                                                                                         |
| `nolu workflow` | Start and steer durable workflows (`start`, `list`, `show`, `resume`, `cancel`, `questions`, `signal`, `withdraw`, `hooks`, `store`). See [Workflows](./workflows.md).                                                                                                 |

## Environments, auth, themes, and policy

| Command            | Description                                                                                                                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nolu environment` | Name this environment on every device (`nolu environment name "Big Box"`, `--reset`), mark it as an always-on Server (`nolu environment server on`, `off`), or link peer environments (`link <addr> --pairing-code <code> --access <mode>`, `--from <file>`). |
| `nolu auth`        | Manage pairing codes, sessions, and Nolu Connect device approvals (`pairing create`, `session list/revoke/issue`, `connect-device list/approve/revoke`).                                                                                                      |
| `nolu theme`       | Manage server-published themes (`set <id>`, `clear`, `show`). See [Appearance](./appearance.md#environment-themes).                                                                                                                                           |
| `nolu policy`      | Validate, inspect, and generate MDM/GPO templates for [managed policies](./managed-policy.md) (`check`, `show`, `settings`, `templates`).                                                                                                                     |

## Diagnostics and maintenance

| Command              | Description                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `nolu doctor`        | Inspect database size and reclaim disk space (`--dry-run`, `--fix`); names a settings file it cannot read. |
| `nolu browser setup` | One-time Linux host setup (AppArmor sandbox profile, libraries, fonts) for the headless preview browser.   |
| `nolu browser open`  | Open a URL in the thread's built-in browser or the default browser; Linux terminals use it as `BROWSER`.   |
| `nolu trace summary` | Summarize local server trace latency and errors (`--since 30m`, `--limit 50`).                             |
| `nolu triage`        | Launch Claude Code, Codex, or Antigravity in your terminal with the Nolu triage playbook.                  |
| `nolu feedback`      | Send or inspect agent feedback reports (`list [--json]`, `--kind`, `--subject`, `--expected`, `--actual`). |
