# Release Nolu AI

Use [Nolu Release](../../.github/workflows/nolu-release.yml) for stable GitHub releases in `just-a-dev20/nolu-ai`. It builds the self-hosted server with the web client, standalone CLI archives and desktop installers. Android and iOS are [optional](#android-and-ios). The inherited upstream workflow stays disabled here. Pushing a tag by hand bypasses the checks and reserves the version.

## From the repository root

Install the workspace with `pnpm install --frozen-lockfile`. Planning reads Git refs from `origin`. Starting a build also needs GitHub CLI access to run Actions in this repository.

```sh
pnpm release                  # inspect the next patch without writing anything
pnpm release minor --json     # machine-readable plan, also accepts major or X.Y.Z
pnpm release 0.1.0 --mode build
pnpm release 0.1.0 --mobile both --mode build   # also android or ios
```

Replace `0.1.0` with the reviewed version. Check the commit SHA and resolve any `blockers`. Only a clean `main` matching `origin/main` can dispatch from the CLI. Keep unrelated work out of the release. The highest stable remote tag is the version baseline. Before the first tag, `pnpm release` suggests the desktop manifest version (`0.1.0`); pass `patch`, `minor`, `major` or an exact version to choose a different starting point.

**Build** uploads the checked files as the Actions artifact `nolu-X.Y.Z` for seven days. It creates no tag or GitHub release. The command returns after dispatch. Follow the run in [Actions](https://github.com/just-a-dev20/nolu-ai/actions/workflows/nolu-release.yml).

**Publish** starts a fresh build and publishes on success. Use an exact version after reviewing the plan and confirming that the commit is still the one you intend to ship.

```sh
pnpm release 0.1.0 --mode publish
```

In the GitHub UI, choose **Actions → Nolu Release → Run workflow**, select `main`, and enter the version without `v`. Leave **Publish** unchecked for a build. Enter the full expected commit SHA to pin your selection. Both interfaces run the same workflow. The publish job uses the `production` environment and is the only job with repository write permission. Configure required reviewers there if your team wants an approval gate.

## Android and iOS

Mobile is off unless you pass `--mobile android`, `ios` or `both`, or choose it under **Mobile** in the GitHub UI. A selected platform that fails stops the whole release. The workflow ships the Expo app in `apps/mobile`. The Nitro app in `apps/mobile-nitro` is not part of releases.

| Mode    | Android                                                            | iOS                                                               |
| ------- | ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Build   | `nolu-X.Y.Z-android-preview.apk`, signed with the public debug key | `nolu-X.Y.Z-ios-simulator.zip`, for Apple Silicon simulators only |
| Publish | `nolu-X.Y.Z-android.apk`, signed and installable                   | `nolu-X.Y.Z-ios.ipa`, signed for App Store Connect                |

Builds need no credentials. They install as **Nolu AI Preview** (`ai.nolu.mobile.preview`) next to the production app. Use them for testing and never distribute the debug-signed APK as a release.

iPhones cannot install the published IPA directly. Upload it to App Store Connect with Transporter to use TestFlight or the App Store. The workflow submits nothing to Apple or Google. Over-the-air updates are off in these apps, so every change needs a new build.

### Set up signing once

1. Create an Expo project you control. In the GitHub repository settings, add the variables `NOLU_EXPO_OWNER` and `NOLU_EXPO_PROJECT_ID`, and the repository secret `EXPO_PRODUCTION_TOKEN` with access to that project.
2. Join the Apple Developer Program if you want iOS.
3. From `apps/mobile`, with both `NOLU_EXPO_*` values and `APP_VARIANT=production` in your environment, run `npx eas-cli@latest credentials` for each platform and choose the `github-release` profile. For iOS, set up App Store credentials for the app and its extensions. CI runs without prompts and cannot create missing credentials.
4. Back up the Android keystore outside Expo. Installed apps only accept updates signed with the same key.

Publishing with mobile selected stops before any build if one of the two variables or the token is missing. Expo increments the Android version code and the iOS build number. `X.Y.Z` comes from the release.

## What to verify

1. Confirm the run succeeded and the summary shows the intended SHA. Build jobs use the pinned Node version, align server, desktop, web and contracts in the runner checkout, run packaging tests and start each CLI archive on its target platform. The desktop launch checks on Linux x64 and Apple Silicon migrate the old database in `scripts/fixtures/desktop-launch`. Preserve that snapshot.
2. Check the [release](https://github.com/just-a-dev20/nolu-ai/releases) is marked latest with tag `vX.Y.Z`, autogenerated notes, five CLI archives, six desktop targets, updater manifests and `SHA256SUMS`, plus the APK or IPA if you selected mobile. The mobile jobs check app ID, version and signature, but do not launch the app. Install it on a device before announcing it. Intel Macs get the desktop app only. Git tags identify releases. The workflow never commits to `main`.
3. Download into a fresh directory and verify the checksums. On Linux, for example, use the following commands with the actual version.

```sh
gh release download v0.1.0 --repo just-a-dev20/nolu-ai --dir nolu-0.1.0
(cd nolu-0.1.0 && sha256sum --strict -c SHA256SUMS)
```

While the repository is private, downloads require GitHub access. Anonymous installers, automatic updates and managed SSH hosts cannot fetch private assets. The included `nolu-ai.tgz` is a launcher that still needs access to those downloads. The workflow leaves npm, app stores, hosted sites, relay deployment and nightly channels alone. Desktop builds use no Apple or Windows signing credentials. Operating systems may warn about or block them.

## Recovery

- Cancel an unwanted build from its Actions run. A new push to `main` blocks publication of an older run. Review the new commit and start again.
- If a job fails, inspect the logs and check for an existing tag, draft or release before retrying. Rerun failed jobs while their artifacts are available. For an interrupted upload, inspect the draft and discard it only after confirming it belongs to the failed attempt. Never publish a partial draft.
- If a published version is broken, mark the previous good release as latest in GitHub and ship a fix from a new commit with a higher version. Existing installations may already have migrated their data. Moving the latest marker does not downgrade them. Never move a published tag or replace its archives.

## Windows payload topology and update validation

Windows packages the bundled server and its unpacked native modules in `resources/server.asar` (+ `server.asar.unpacked`) and embeds the matching-architecture Linux CLI archive as `resources/wsl-runtime.tar.gz` + SHA-256 sidecar (passed via `--wsl-runtime`). Avoid whole-package smart unpacking (keeps unpacked file counts and NSIS differential blockmaps bounded). `scripts/build-desktop-artifact.ts` enforces all structural, native-load, and WSL archive checks at build time.

## Signing prerequisites for future distribution

The reusable [desktop packager](../../.github/workflows/release-desktop.yml) accepts the following credentials. Nolu Release does not pass them. Enabling signing also requires updating the caller and verifying the signed outputs.

### Apple signing and notarization (macOS)

- **Secrets:** `CSC_LINK` (base64 `.p12`), `CSC_KEY_PASSWORD`, `APPLE_API_KEY` (raw `.p8`), `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`, `MACOS_PROVISIONING_PROFILE` (base64 profile for `ai.nolu.desktop` with Associated Domains).
- **Variables:** `APPLE_TEAM_ID`, optional `CLERK_PASSKEY_RP_DOMAINS`.
- The packager only enables passkey entitlements (`keychain-access-groups`, `com.apple.developer.web-browser.public-key-credential`) present in the provisioning profile; regenerate and re-upload `MACOS_PROVISIONING_PROFILE` after Apple approves managed capabilities. Complete Clerk AASA setup per [Connect setup](./02_connect-setup.md#desktop-passkeys).

### Azure Trusted Signing (Windows)

Set secrets `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TRUSTED_SIGNING_ENDPOINT`, `AZURE_TRUSTED_SIGNING_ACCOUNT_NAME`, `AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE_NAME`, and `AZURE_TRUSTED_SIGNING_PUBLISHER_NAME` with an Entra service principal granted Trusted Signing permissions.

## Nolu Connect relay deployment

The [relay workflow](../../.github/workflows/deploy-relay.yml) is separate. See [the relay runbook](../../infra/relay/README.md#deployment-ci) for deployment prerequisites.

### Managed tunnel cleanup rollout

`RELAY_TUNNEL_CLEANUP_MODE` and `RELAY_LEGACY_TUNNEL_CLEANUP_MODE` accept `off` (default), `dry-run`, or `enabled` and take effect on the next relay deploy (without `force`). Monitor `relay.managed_endpoint_reaper.sweep` spans in Axiom. To stop cleanup during an incident, set the mode to `off` and redeploy the relay.
