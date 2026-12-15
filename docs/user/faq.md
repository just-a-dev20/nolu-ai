# FAQ

## Is Nolu AI a harness?

No. A harness turns an LLM into an agent (tools, execution loop, and results)—like Claude Code's Agent SDK or Codex App Server. Nolu AI drives those harnesses through one fast interface; it does not work without at least one installed agent.

Bring your own: Claude Code, Codex, Grok Build, OpenCode, Google Antigravity, Kiro, Pi, Muse Code, fx, or any [ACP agent](./providers-acp.md). See [Provider setup](./install.md#providers). (Longer read: [What is a harness?](https://t3.gg/blog/post/what-is-a-harness))

## Why use Nolu AI instead of Claude Code or the Codex app?

- **Bring your own subscription**: Use Claude, Codex, and every other agent you already have installed in one place.
- **Remote-first**: Run the server on any box and drive it from your other devices.
- **Chats and Dots**: Keep personal conversations and scheduled assistants next to your coding projects, on your own server.
- **Open source (MIT)**: Change the code if you want something different.

## How is Nolu AI related to T3 Code?

Nolu AI is an unofficial fork of [T3 Code](https://github.com/pingdotgg/t3code). It is not affiliated with T3 Tools, Inc. It keeps the agent backends and adds Chats, Dots, and a self-hosted always-on Server. Parts of the app still show the name T3 Code.

## Can I use Nolu AI with my Claude Code subscription?

Yes.

## How much does Nolu AI cost?

Nothing. You pay your own model/agent providers. Connecting over your local network, Tailscale, or NetBird needs no Nolu AI account.

## Can I fork or redistribute Nolu AI?

Yes, for the source code. The [MIT License](https://github.com/NoluHQ/nolu-ai/blob/main/LICENSE) covers source code only. It does not cover the T3 Code name, wordmark, logos, or icons, which belong to T3 Tools, Inc. See [TRADEMARK.md](https://github.com/NoluHQ/nolu-ai/blob/main/TRADEMARK.md).

## Can I connect more than 3 machines with T3 Connect?

Yes. Link a paid T3 Chat account from your account menu → **T3 Chat → Link T3 Chat**: T3 Chat Pro raises the limit to 10 machines, and Premier raises it to 100. See [More machines with T3 Chat](./remote-access.md#more-machines-with-t3-chat).

## Why is my Claude 5-hour limit draining so fast?

Claude in Nolu AI drains your 5-hour limit at the same rate as Claude Code directly. If you see a difference, [update Nolu AI](./updating.md) on the machine running your agents.

## How do I use Nolu AI remotely?

Your agents run wherever the Nolu AI server runs (desktop, server, or VPS). Run `t3 serve --lan` on that machine, then `t3 pair`, and connect over your local network, Tailscale, or NetBird. See [Remote access](./remote-access.md).

## How do I use Nolu AI on my phone?

Open the web app in your phone's browser through a pairing link. The phone is a remote control—your host computer runs the agents and must stay on. Nolu AI does not publish a mobile app. See [Mobile app](./install.md#mobile-app) and [Remote access](./remote-access.md).

## Why does T3 Connect keep disconnecting?

Open **Settings → Environments**, select the machine, and choose **Details**—the first failed check identifies the cause. See [T3 Connect troubleshooting](./t3-connect-troubleshooting.md). Tailscale also works great as a direct fallback.

## Will I get banned for using my subscription?

Nolu AI drives the providers' official CLIs, SDKs, and ACP bindings with your own sign-in and does not switch accounts for you. Your provider's terms still decide what is allowed.

## Can I add a bunch of accounts for one provider?

Nolu AI intentionally does not include an automatic multi-account switcher to avoid risking provider TOS bans. Adding a separate work/personal account is supported ([Codex](./providers-codex.md#use-multiple-accounts), [Claude](./providers-claude.md#multiple-accounts-and-presets)). For larger pools managed externally (e.g. via [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI)), Nolu AI can display pooled limits under Usage ([Connect a hub](./usage.md#connect-a-cliproxyapi-hub)).

## Can I use an API key or OpenRouter instead of a subscription?

Yes. Add another provider instance in **Settings → Providers** with its own environment variables and endpoint (your subscription setup stays untouched). See [OpenRouter for Claude](./providers-claude.md#openrouter-and-local-routers) and [Providers](./install.md#providers).

## Does Nolu AI support local models?

No. Nolu AI focuses on frontier coding agents.

## Does my code go to Nolu AI or T3 servers?

No. Code and prompts go directly from your machine to your chosen provider. If your build includes T3 Connect and you use it, traffic travels over a Cloudflare tunnel (`cloudflared` on your machine); T3's relay coordinates the link without proxying your HTTP/WebSocket sessions.

Product usage events are off unless you turn them on. See [Product usage data](./telemetry.md).

## Worktrees are eating my disk. How do I clean them up?

Enable automatic cleanup or run **Delete now** in **Settings → Worktrees → Cleanup**. See [Storage cleanup](./project-settings.md#storage-cleanup).

## Is there voice input?

Yes—on-device speech on iOS, Android, and macOS 26+ desktop, or via a paired environment on web/desktop/mobile. See [Voice input](./voice-input.md).

## Does it work on Windows, Mac, and Linux?

You build Nolu AI from source, so it runs where its build runs. Windows users can also run agents inside WSL. See [Install](./install.md).

## Why is my provider not showing up?

Usually the provider CLI is not installed, not signed in, or not on the `PATH` of the **server machine** (especially with version managers). Authenticate on the server machine first (e.g. `codex login` or `claude auth login`) and set **Binary path** in **Settings → Providers** if needed.
