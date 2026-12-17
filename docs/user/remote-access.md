# Remote access

Drive Nolu AI from your phone's browser, another computer, or another desktop app while your agents run on a host computer or server. The host must stay awake and running while you work.

Connect directly [over your local network](#pair-over-a-lan-or-private-network), [over Tailscale or NetBird](#tailscale--netbird-mesh-always-on-server), or [through Nolu's built-in Cloudflare Tunnel](#built-in-cloudflare-tunnel). None of these require a Nolu AI account or a self-hosted relay server.

## Pair over a LAN or private network

- **Desktop host**: Enable **Settings → Sharing & access → Network access** (restarts desktop) and create a one-time pairing link.
- **CLI host**: Run `nolu serve --lan` (or use `--lan` in your [background service](./background-service.md#local-network-access)), then run `nolu pair` to generate a QR code / pairing URL (`t3code://pair` opens directly in the desktop app).
- **Browser**: Open the pairing URL directly. Your own server serves the web app.
- **Session lifetime**: Paired devices stay signed in while active; sessions unused for 30 days must re-pair.

### Reach one machine several ways

A host can have multiple routes (LAN, Tailscale, VPN, public URL, SSH, Nolu Connect). Nolu AI automatically learns LAN and Tailscale routes when network access is enabled, connects over the fastest working route, and switches back to higher-priority routes when you return home. On Android, connections follow the saved order. For example, placing LAN and Tailscale above Nolu Connect gives both direct routes time to respond before the app tries the relay. Reorder or add routes in **Settings → Environments** (**Add route**).

Routes Nolu AI finds for a machine you added through Nolu Connect still sign in through Nolu Connect, so they stop working if Nolu Connect is unreachable. To make one independent, choose **Pair directly** on that route while you are connected through Nolu Connect. The button appears only when the machine runs a Nolu AI version that supports it; update the machine if you don't see it. The host then lists this device under **Sharing & access** like any paired device, and you can revoke it there. Signing out of Nolu Connect, or switching accounts, removes these routes from the device.

### Tailscale & NetBird mesh (always-on Server)

Run your own always-on Nolu server over your Tailscale or NetBird mesh without a hosted cloud relay:

- **Mark a machine as Server**: On any always-on host (desktop or headless background service), turn on **Settings → Sharing & access → Always-on server**, choose **Mark as Server** from its menu in **Settings → Environments**, or run `nolu environment server on` (`nolu environment server off` unmarks it). Marking a machine immediately advertises it as always on, makes Chats and Assistants default to it on paired devices, and hosts shared cross-device memory on that server.
- **Discover and pair mesh peers**: Open **Settings → Environments → Tailscale & NetBird mesh** and click **Scan mesh**. Nolu inspects local `tailscale status --json` and `netbird status --json` read-only, probes online peers for Nolu servers, highlights machines marked as **Server**, and prefills the pairing dialog with their mesh address.
- **Direct WireGuard routes**: When network access is enabled on the host, Nolu advertises both Tailscale (`tailscale*` / MagicDNS) and NetBird (`wt0` / `NetBird` / `100.64.0.0/10`) routes so paired clients learn them automatically. A device paired over HTTPS uses a NetBird route only after you pair it once over that NetBird address, because its token never travels over plain HTTP otherwise.

### Built-in Cloudflare Tunnel

Expose your Nolu AI server over HTTPS directly from inside the app—without running a separate tunnel process, hosting a relay server, or occupying your device's system VPN slot (so another VPN can run at the same time on desktop and mobile):

- **Quick Tunnel (free, no account)**: Open **Settings → Sharing & access → Built-in tunnel** (or **Settings → Environments → &lt;host&gt; → Built-in tunnel** on mobile) and choose **Quick Tunnel**, or start the server with `nolu serve --tunnel` / configure it via `nolu tunnel start`. Nolu automatically downloads and verifies `cloudflared`, starts a `https://<random>.trycloudflare.com` tunnel, adds the HTTPS URL to pairing links and QR codes, and pushes it as a learned route to already-connected devices. Quick Tunnel URLs change on restart.
- **Named Tunnel (permanent domain)**: Choose **Named Tunnel (Cloudflare token)** (or run `nolu tunnel start --mode token --token <token> [--url https://nolu.example.com]`) to use a free Cloudflare Zero Trust Tunnel with your own stable hostname. The token is stored in the server's secret store and never returned to clients.
- **Disable**: Switch **Built-in tunnel** to **Off** (or run `nolu tunnel stop [--clear-token]`).

### Tailscale HTTPS

Join both devices to a tailnet with [MagicDNS and HTTPS certificates](https://tailscale.com/docs/how-to/set-up-https-certificates) enabled (on Linux, grant [operator permission](https://tailscale.com/docs/reference/troubleshooting/linux/linux-operator-permission)).

- **Desktop**: Enable **Settings → Sharing & access → Tailscale HTTPS**. In WSL-only mode, sign in to Tailscale on Windows and keep WSL localhost forwarding enabled.
- **CLI**: Run `nolu serve --tailscale-serve` or `nolu pair --tailscale` (use `--tailscale-serve-port` if 443 is taken; remove with `tailscale serve --https=443 --set-path=/ off`).

### Balance new threads across machines

On web and desktop with 2+ connected machines, enable **Settings → Environments → Load balancing** (per client) to auto-select a host for new threads in shared projects. Set each machine to **Prefer**, **Normal**, **Less often**, or **Manual only**.

### Machines that are often offline

Nolu AI learns which machines stay online. A machine that is online less than 22 hours on most days, such as a laptop, counts as often offline after two days of use. While another machine is connected or connecting, mobile loads without waiting for it and does not report it as failing to connect. Load balancing picks it only when no other machine can take the thread, also while it is online. There is no setting.

### Name your environments

Environments use their machine's name. To rename one on every device, choose **Rename…** from its menu in **Settings → Environments**, run `nolu environment name "Big Box"` on the host, or set `"environmentName"` in its `userdata/settings.json`. Connected devices show the new name right away.

## Nolu Connect

> Nolu Connect is optional. It requires [a configured relay and sign-in service](https://github.com/just-a-dev20/nolu-ai/blob/main/docs/operations/02_connect-setup.md). For a local build, use pairing over LAN, Tailscale, or NetBird.

Nolu Connect links your host to your other devices without router port-forwarding.

- **Desktop host**: Open **Settings → Sharing & access**, sign in, and turn on **Nolu Connect** (note: closing the desktop app's last window stops its local server—use the [background service](./background-service.md) for unattended access).
- **CLI / headless host**: Run `nolu connect` and complete the printed sign-in link on any device. Check status with `nolu status [--json]`.
- **Other devices**: Sign in to the same Nolu Connect account. Every environment on the account is added and connects by itself. To leave one out on a device, switch it off or remove it in **Settings → Environments**. A removed environment stays removed on that device until you add it again or sign out.

### Add a machine without signing in on it

On the machine you want to add, run this command with a verified email address on your Nolu account. Check the address carefully. Whoever owns it can approve the request and control this machine.

```sh
nolu connect --for you@example.com
```

Save the code the command prints. You can close the terminal. Within 7 days, open your account menu → **Nolu Connect** on a signed-in device. Check that the code matches before you approve the machine. The background service connects it automatically.

Run `nolu connect request status` to check progress or `nolu connect request cancel` to withdraw the request. If setup fails after the machine uses your approval, run the command again and approve the new code.

### Approve new devices

By default, any device signed into your Nolu Connect account can connect. Turn on **Require approval for new devices** in **Settings → Sharing & access** on the host so new devices must present a short code (valid 10 minutes) that you approve from an existing device or via `nolu auth connect-device approve <code>`. Revoke devices anytime in **Settings → Sharing & access** or `nolu auth connect-device revoke <code>`.

### Host limits

Your relay deployment sets the host limit. Direct pairing over LAN or a private network works independently of the relay.

## Desktop-managed SSH

In the desktop app, open **Settings → Environments → Add environment → SSH** and enter a host or SSH alias (e.g. `user@example.com`). The app starts or reuses a server there and manages port forwarding automatically.

> Managed SSH uses a matching `nolu` executable or downloads the matching Nolu AI release into `~/.nolu-ai/runtime`. Without a published release, start the source build on the host and pair it directly.

- Provider CLIs must be on a non-interactive login shell's `PATH` (check with `ssh user@example.com 'sh -lc "command -v claude codex"'`).
- For 2FA/Duo hosts on macOS/Linux, enable SSH `ControlMaster` in `~/.ssh/config` and open a terminal SSH session first.
- Revoke unused SSH sessions in **Settings → Sharing & access** or `nolu auth session revoke <id>`.

## Browser on a remote environment

Browser tabs belong to the host environment so you and your agents share them from any device.

- **Streaming & local loading**: Web and mobile stream tabs from the host. In the desktop app, tabs you open for a remote environment load locally while routing `localhost` requests to the host over the **preview tunnel** (so element picker and annotations work locally).
- **Port forwarding (desktop)**: Forward any remote host port to your local `localhost` via the thread's **Servers** list or **Forwarded ports** in the command palette (`Cmd/Ctrl-click` forwards and opens in your browser).
- **Open on this device (mobile)**: Tap **Open on this device** on a streamed `localhost` tab or long-press a `localhost` link in chat for native touch scrolling.
- **Disable preview tunnel**: Turn off **Settings → Sharing & access → Preview tunnel** on the host (or via [managed policy](./managed-policy.md#other-capabilities)) to disable port forwarding and **Open on this device** (streamed tabs continue working).
- **Take control**: Click **Take control** before typing into an agent's tab, and release control when done.
- **Local servers**: Nolu AI lists listening ports from your terminals and agents as `http://localhost:<port>` (set a script's **Preview URL** for HTTPS or subpaths). Disable discovery with `T3CODE_PORT_DISCOVERY=0`.

### Browser host setup

The first server browser tab downloads ~120 MB headless Chromium (shared with [HTML renders](./html-renders.md)). On Ubuntu 23.10+ or minimal Linux containers, run the one-time setup command on the host:

```sh
sudo node /path/to/nolu-ai/apps/server/dist/bin.mjs browser setup
```

This installs an AppArmor profile for Chrome's sandbox plus missing libraries and fonts. Never run the Nolu server as root (Chrome's sandbox rejects root); if sandboxing is impossible on your host, set `T3CODE_SERVER_BROWSER_SANDBOX=0` in the server environment and restart.

## Link another environment

Link two Nolu AI machines so agents on one can launch, message, delegate to, and manage threads on the other.

1. On the source machine, open **Settings → Environments → Linked environments → Link** (or drag from one machine's `+` to another on the Environments map, or run `nolu environment link <address> --pairing-code <code> --access <mode>`). Use **Link several…** or `--from <file>` for batch linking. Update both machines first: older versions refuse links unless **Settings → Labs → Linked environments** is on (or `"linkedEnvironmentsEnabled": true` in `userdata/settings.json`).
2. Links are one-way (tick **Also link … back** for two-way) and do not chain. Links expire after 30 days of inactivity and can be revoked in **Settings → Sharing & access** or **Forget**.

- **Access boundary**: Agents never get more permissions on the target than the link's access level or their own thread mode. Below Full access, linked agents can only modify threads they started and skip project setup scripts.
- **Delegation**: Agents can target a linked machine with `delegate_task`, or ask you to link an unlinked machine via an in-thread approval card.

### Read a linked machine's threads

Open a delegated task or thread link on a linked machine to follow it live (read-only) in the right panel without pairing your client directly. Click **Connect to interact** to pair and take action (one-click if the link has Full access and you can manage access). Files, images, and HTML renders stay on the remote machine until you connect directly.

### Continue a thread on another machine

A thread can move to a linked machine with its conversation and its code: commits you have not pushed, uncommitted edits and new files. Choose **Continue on another machine** from the thread's menu or the command palette (the thread's long-press menu on mobile), then pick the machine. The thread has to be idle.

You can also tell the agent to move it, for example "I need to wrap up, move this to my VPS". The agent can only ask: a card in the thread lets you pick the machine and confirm, or decline. Once you accept, the agent finishes its reply, then the thread moves and picks up where it said it would. Sending a message before then cancels the move.

If you choose a machine this app is connected to and it still needs a link, you can set up that link from the move card. If the project is missing, choose **Add project and move** to clone it on the destination as part of the move.

The thread continues there in a new worktree of the project with the same repository, and the copy here becomes read-only with a way to open it there. If the thread's branch is already checked out on the other machine, that checkout is left alone and the new worktree starts without a branch, on the thread's commit. Scheduled tasks that send to the thread stay on this machine and turn off the next time they run, so create them again on the other machine. Ignored files such as `.env` stay behind, and a move larger than 50 MB asks you to push the branch first. A long conversation arrives with its most recent messages. Submodules are checked out on the other machine from their remotes according to its worktree submodule setting (a move with uncommitted submodule or parent gitlink changes is refused if that setting is **Skip**—commit the parent gitlink change or choose another submodule setting on the other machine), so commit and push any changes inside a submodule first; run `git submodule init -- <path>` there if you later run Git submodule commands in the moved worktree.

If the other machine's branch is not checked out there and has commits this one lacks, the move is refused and nothing changes on either side. A thread whose folder is not a Git repository with at least one commit cannot move.

Update Nolu AI on both machines before moving a thread with Git LFS files or subagent branches. Stage any renames, copies or deletions of LFS files before moving. Commit and push new or changed LFS content first. LFS files inside a submodule cannot move.

Git LFS files arrive as pointers. To download their contents, the other machine needs Git LFS installed and a trusted LFS endpoint. If the agent cannot verify the endpoint, it will ask you to confirm it before downloading.

Let subagents finish or stop them before moving. Their threads stay on the original machine. The conversation brings their tasks and last reports, with shorter summaries for older tasks when space is limited.

If a subagent’s separate checkout has only pushed commits that the thread’s branch lacks, the report gives the remote commit. Unpushed work travels as a branch named `t3code/moved/…`. Its last commit includes any uncommitted changes. If the staged version differed, the preceding commit preserves it. These branches travel with the thread on later moves. The report lists work left behind, for example when a checkout contains unpushed LFS files or the bundle would exceed 50 MB.

If the other machine has one of these subagent branches checked out at a different commit, the move is refused. Switch that worktree to another branch before you try again.

Over a link with less than full access, the thread arrives limited the way that link's delegated work is: it runs at most in the link's mode, and its agent cannot change your other threads there or use that machine's links. Moving it from an app that is also connected to the other machine lifts this. Otherwise open the thread there and choose **Make it a normal thread**.

## Manage or revoke access

Manage pairing links and active client sessions in **Settings → Sharing & access** or via `nolu auth --help`.

- **Scoped tokens**: Pass `--scope <scope>` (repeatable) to `nolu pair`, `nolu auth pairing create`, or `nolu auth session issue` to restrict permissions (e.g. `orchestration:read`, `source-control:write`, `filesystem:read`, `filesystem:write`, `terminal:operate`, `relay:configure`). Re-pair with a fresh link to change an existing client's scopes.
- **Deregister from Nolu Connect**: Open your account menu → **Nolu Connect → Deregister** (or `nolu connect unlink` / `nolu connect logout` on CLI hosts). Idle tunnels are automatically cleaned up after 5–10 minutes offline and recreated on reconnect (hosts on older versions offline for 7+ days need an update first).
- Treat pairing URLs and codes as passwords—never paste them into logs or screenshots.

## Desktop app as a remote only

Switch off **Settings → Environments → Local environment** in the desktop app to run with no local server, WSL backend, or incoming connections while continuing to drive remote hosts (if a local background service uses the same Nolu home, **Open in** still works locally).

## Troubleshooting

See [Nolu Connect troubleshooting](./t3-connect-troubleshooting.md) for step-by-step connection diagnostics, and [Outside agents](./outside-agents.md) for MCP connections.
