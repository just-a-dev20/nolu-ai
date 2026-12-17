# Running Nolu AI in the background

Run Nolu AI as a user service so your host stays reachable without keeping a terminal open.

> For a source build, use your own service as described below. The built-in service installer and updater require published Nolu AI binaries.

## Set up a service on Linux

[Build Nolu AI](./install.md#command-line), then create `~/.config/systemd/user/nolu-source.service`. The name keeps it apart from `nolu-ai.service`, which the built-in installer manages. Use absolute paths, and make sure `PATH` contains your provider CLIs:

```ini
[Unit]
Description=Nolu AI

[Service]
ExecStart=/usr/bin/node /home/you/nolu-ai/apps/server/dist/bin.mjs serve --host 127.0.0.1
Environment=PATH=/home/you/.local/bin:/usr/local/bin:/usr/bin:/bin
EnvironmentFile=-/home/you/.nolu-ai/service.env
Restart=on-failure

[Install]
WantedBy=default.target
```

```sh
systemctl --user daemon-reload
systemctl --user enable --now nolu-source.service
sudo loginctl enable-linger "$(id -un)"
```

Lingering starts the service at boot and keeps it running after you log out. Never run Nolu AI as root.

| Task               | Command                                                                    |
| ------------------ | -------------------------------------------------------------------------- |
| Check status       | `systemctl --user status nolu-source.service`                              |
| Read the log       | `journalctl --user -u nolu-source.service`                                 |
| Connect a device   | `nolu pair`                                                                |
| Restart            | `systemctl --user restart nolu-source.service`                             |
| Update             | [Update from source](./updating.md#update-from-source), then restart       |
| Remove the service | `systemctl --user disable --now nolu-source.service`, then delete the file |

On macOS and Windows, start the same `serve` command from a LaunchAgent or Task Scheduler.

To make this machine the default for Chats, Assistants, and shared memory on your paired devices, [mark it as an always-on Server](./remote-access.md#tailscale--netbird-mesh-always-on-server).

## Local network access

The service above listens on this machine only. Replace `--host 127.0.0.1` with `--lan` to accept direct connections over your local network, Tailscale, and NetBird. Anyone on those networks can reach the port, but needs to pair before they can do anything.

## Configure the service environment

Add `KEY=VALUE` lines to `~/.nolu-ai/service.env`, which the unit above reads:

```dotenv
T3CODE_PORT=3773
```

Set `NOLU_HOME` in the unit if you use another data directory. Restart the service after editing, and run `chmod 600 ~/.nolu-ai/service.env` if the file holds secrets.

## Keep the server responsive under memory pressure (Linux)

On Linux, agents run at lower priority than the server, but heavy memory use can still trigger the OOM killer. `nolu service protect` does not cover your own unit.

When the host is in trouble, the sidebar (or a pill at the bottom of the thread
list on mobile) says so: **Low on memory** (this can happen before
memory runs out), **Almost out of disk space** (where Nolu AI keeps its data and
worktrees), **Machine overloaded** (work waiting for a CPU), or **Disk I/O waits**
(some tasks are waiting for disk reads or writes).
A machine that is merely busy shows nothing. With several machines in trouble,
one notice covers them all. On Linux the warning names the agents using the most
memory or CPU, and you can force stop one there to free the machine for the
rest. Their threads also show a warning icon in the thread list.

You can hide the notice until the problem clears, for an hour, or until tomorrow
(on mobile, swipe the pill away to hide it until the problem clears). Hiding
lasts only on that device, and a different problem always shows. A notice hidden
until the problem clears also shows again if the problem comes back later, or if
no device was connected to that machine for a while. The thread warning icons
stay. A machine running an older
version can't tell when a problem clears, so there only the timed choices are
offered and a swipe hides the pill for an hour.

## Troubleshooting

- **Stops when you log out**: Run `sudo loginctl enable-linger "$(id -un)"`, then check `loginctl show-user "$(id -un)" --property=Linger`.
- **Fails to start**: Read the log with `journalctl --user -u nolu-source.service`. Check the paths in `ExecStart` and that the checkout is built.
- **A provider is missing**: Add the folder of its CLI to `PATH` in the unit.

For Nolu Connect issues, see [Nolu Connect troubleshooting](./t3-connect-troubleshooting.md).

## Reclaim database space

Nolu AI automatically prunes old internal history while keeping conversations. Older databases that still hold freed space show a **Reclaim** button in **Settings → Maintenance** when at least 1 GiB is reclaimable (pauses the server/agents during repair).

On the command line, stop your service, server, or desktop app first, then run:

```sh
nolu doctor          # Interactive repair
nolu doctor --dry-run
nolu doctor --fix    # Non-interactive recommended repairs
```

- Needs free disk space of ~2× active data size (in `TMPDIR`/`/var/tmp` and beside the database). Large databases can take over an hour.
- `nolu doctor` optionally offers to remove the legacy pre-0.1.0 `state.sqlite` backup only when all active projects and threads exist in the current database (`--fix` never deletes it automatically).
