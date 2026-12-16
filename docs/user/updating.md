# Updating Nolu AI

Nolu AI clients and servers can run on different machines and must share a compatible orchestration protocol. Keep all of them on the same commit.

> Update source builds from the checkout. The built-in updater uses the [Nolu AI release feed](https://github.com/just-a-dev20/nolu-ai/releases) and requires a published build for your platform.

## Update from source

Stop the server or desktop app, then run in your checkout:

```sh
git pull
pnpm install --frozen-lockfile
pnpm run build:desktop
```

Start Nolu AI again the way you normally do. Back up `~/.nolu-ai/userdata` first if the conversations matter to you: a newer version can change the database so that an older one no longer opens it.

A desktop app you build yourself has no update feed and does not update on its own.

## Continue threads after restarts

**Settings → Maintenance → Continue threads after restarts** is enabled by default. After an update, crash, or reboot (once Nolu AI starts again), supported active threads automatically resume—and threads waiting on subagents or monitors are woken and notified that background work stopped.

- Threads waiting for your approval/answer/secret—or archived, snoozed, or settled—are not auto-resumed.
- After 3 consecutive crash recoveries of an unfinished turn, the thread waits for your next message.
- Updating from V1? Read [Threads from older versions](./thread-migration.md).

## Update providers

Open **Settings → Providers** and click **Update now** on individual providers or **Update all** across connected environments. Running chats keep using their current CLI until they end; new sessions and model catalogs refresh automatically. (Provider update checks in **Settings → Maintenance** must be enabled to fetch model catalog updates.)

## Troubleshooting

- **Version mismatch**: Update whichever side (app or server) the connection notice names.
- **Still the old version**: Confirm you rebuilt on the host machine (not just the client) and that only one server uses the data directory.
- **Desktop won't start?** If the recovery window reports an incompatible migration history, use the build that last wrote to the database or a newer one. Select **Copy details** for a bug report.
