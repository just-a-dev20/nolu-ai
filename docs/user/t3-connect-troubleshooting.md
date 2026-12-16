# Nolu Connect troubleshooting

> These steps apply to builds [configured for Nolu Connect](https://github.com/just-a-dev20/nolu-ai/blob/main/docs/operations/02_connect-setup.md).

A Nolu Connect connection passes through four stages:

1. **This device** reaches Nolu Connect over the internet.
2. **Nolu Connect** verifies your sign-in and host link.
3. **The host's tunnel** (`cloudflared`) forwards the request to the host.
4. **Nolu AI on the host** answers.

When a connection fails, open **Settings → Environments**, select the environment, and choose **Details**—the first failed stage identifies the cause below. On the host itself, run `nolu connect status` or check **Settings → Sharing & access**.

## The host's tunnel is offline

Nolu Connect could not reach the host's tunnel (host is asleep/offline, Nolu AI isn't running, or outbound port 7844 is blocked).

1. Confirm the host is awake and running Nolu AI.
2. Run `nolu connect status` on the host.
3. If the host was offline for 7+ days on an older version, start and update Nolu AI on the host to recreate its tunnel.

## Port 7844 is blocked on the host

`cloudflared` connects outbound to Cloudflare on **TCP and UDP port 7844** (normal web traffic still works when 7844 is blocked).

- **Tailscale exit node**: Run `tailscale set --exit-node=` on the host or allow outbound 7844 on the exit node.
- **Work VPN / firewall**: Allow outbound TCP/UDP 7844, or bypass Nolu Connect by adding a direct Tailscale route ([Reach one machine several ways](./remote-access.md#reach-one-machine-several-ways)).

## The tunnel works, but Nolu AI does not answer

The tunnel is up, but Nolu AI didn't respond on `127.0.0.1` (crashed, starting up, port changed, or `T3CODE_HOST` bound only a non-loopback IP).

Restart Nolu AI on the host (see [Background service](./background-service.md) for a service) and run `nolu connect status`.

## The Nolu Connect address does not resolve or answer

The host's Nolu Connect address failed DNS, TLS, connection, or timed out.

1. Confirm the host is online and run `nolu connect status`.
2. If only the host fails, check DNS/VPN/proxy (stale DNS caches clear in ~30 minutes).
3. If the address no longer points to this host, re-link it: toggle **Nolu Connect** off and on in **Settings → Sharing & access**, or run `nolu connect link` and restart the server.

## This device can't reach Nolu Connect

The issue is on the client device's network:

1. Check for captive portals or dead Wi-Fi.
2. Temporarily disable VPNs, firewalls, ad blockers, or DNS filters (on iPhone, test turning off Wi-Fi **Connectivity Assist**).
3. Try another network or add a direct Tailscale route ([Reach one machine several ways](./remote-access.md#reach-one-machine-several-ways)).

## Sign-in, account, or link problems

- **Different account**: Sign in to the same Nolu Connect account on both sides (on host: `nolu connect logout && nolu connect`).
- **Nolu Connect disabled on host**: Turn on **Settings → Sharing & access → Nolu Connect** or run `nolu connect`.
- **Link not yet applied**: Restart Nolu AI on the host (service, server, or desktop app).
- **Expired session**: Sign out of Nolu Connect and sign back in.
- **Waiting for device approval**: Approve the displayed code from an existing device or run `nolu auth connect-device approve <code>` on the host ([Approve new devices](./remote-access.md#approve-new-devices)).
- **Machine limit reached**: Deregister an unused host, then restart the host.

## The clock is off

Nolu Connect uses short-lived signed proofs. Enable automatic date and time on both the host and client device, then retry.

## The host runs an older Nolu AI

Update Nolu AI on the host machine ([Updating Nolu AI](./updating.md)).

## Nolu Connect returned an error

| Error                                            | Fix                                                                                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `environment_link_limit_exceeded` / tunnel limit | Deregister an unused host, then restart the host.                                                                             |
| `auth_invalid` / `invalid_bearer`                | Run `nolu connect login` (or `nolu connect logout && nolu connect`), then restart the server.                                 |
| Expired or invalid link proof                    | Sync system clock, update Nolu AI, and restart.                                                                               |
| HTTP 403 (unrecognized)                          | If device approval is on, update the client and approve it; otherwise check proxies/firewalls and save any Cloudflare Ray ID. |
| HTTP 408, 429, or 5xx                            | Temporary—wait a few minutes for automatic retry.                                                                             |

After fixing a permanent error, restart the host (service or `nolu serve`). If Nolu AI stops when SSH disconnects, see [background-service troubleshooting](./background-service.md#troubleshooting).

## Report a problem

Open an issue on [GitHub](https://github.com/just-a-dev20/nolu-ai/issues) with:

- **Copy diagnostics** from the environment's **Details**
- Output of `nolu connect status` on the host
- Trace ID (if shown)
- `~/.nolu-ai/userdata/logs/relay-client.ndjson` (tunnel tokens are already stripped)
