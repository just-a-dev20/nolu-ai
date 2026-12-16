# Product usage data and diagnostics

Nolu AI sends no product usage data unless you turn it on. Prompts, responses, file contents, and credentials are never part of it.

## Product usage events

To enable usage events, set `T3CODE_TELEMETRY_ENABLED=true`, `T3CODE_TELEMETRY_HOST` and `T3CODE_TELEMETRY_KEY` for your own receiver. The server sends a hashed install ID, an account hash when signed in, client device IDs, provider and model names, effort, permission mode, outcome, duration, release channel and token counts. Models outside the catalog are reported as custom.

## Keep telemetry off

- **Server / CLI / desktop app**: Leave `T3CODE_TELEMETRY_ENABLED` unset. `DO_NOT_TRACK=1` keeps telemetry off even if that variable is set to `true`.
- **Managed policy**: Administrators can set `"telemetry": false` in [managed policy](./managed-policy.md#other-capabilities) for servers and desktop apps.
- **Mobile app**: Toggle **Send crash reports** and **Send connection traces** separately in **Settings → About Nolu AI → Diagnostics**.

## Relay connection diagnostics

In builds that include Nolu Connect and its tracing settings, Nolu Connect sends connection timings, request paths, environment/thread IDs, and error types (no addresses, logs, or stack frames) to Axiom. Unlike usage events, these are on by default in such builds. Turn them off with `T3CODE_TELEMETRY_ENABLED=false`, `DO_NOT_TRACK=1`, or `T3CODE_OTEL_SDK_DISABLED` / `OTEL_SDK_DISABLED`.

## Agent feedback

Agents can report bugs or missing capabilities. Check your deployment’s reporting configuration before enabling **Settings → Labs → Agent feedback**.

- **Off** (default): Feedback tools and `nolu feedback` are disabled.
- **When I ask**: Agents submit a report only when you ask, shown as an interactive approval card before anything leaves your machine.
- **Automatic**: Also sends minimal automated reports (problem kind + tool/command name only—no text or conversation) when an agent hits a Nolu tool failure; enables `nolu feedback` CLI reporting (up to 10/hour).

Approval cards show exact payloads (expected/actual/workaround, turn outline with no text, and optional **Include the conversation** up to 16 KB). File paths, usernames, hostnames, git remotes, and secret-like strings are scrubbed before saving, and reports use one-off random IDs. Inspect local reports with `nolu feedback list [--json]`.

## Agent activity for mobile notifications

**Settings → Sharing & access → Publish agent activity** sends project/thread titles, model names, and turn status to the Nolu Connect relay for [mobile notifications and live activities](./mobile-notifications.md). This is independent of telemetry—turn it off directly on the host if you don't want it.

## Export diagnostics to your own OpenTelemetry receiver

Open **Settings → Maintenance → Diagnostics** (per environment) and enter OTLP HTTP endpoints (e.g. `http://localhost:4318/v1/traces`), save, and restart the server. Use **Test** to verify connectivity.

`T3CODE_OTLP_*_URL` and standard `OTEL_EXPORTER_OTLP_*` env vars override saved settings (use `T3CODE_OTLP_HEADERS` / `T3CODE_OTLP_PROTOCOL=http/protobuf` or the standard `OTEL_EXPORTER_OTLP_*` equivalents for auth and protobuf). Saved endpoints are sent without headers (neither `T3CODE_OTLP_HEADERS` nor `OTEL_EXPORTER_OTLP_*HEADERS`). For a collector that needs auth headers, set its endpoint with `T3CODE_OTLP_*_URL` plus `T3CODE_OTLP_HEADERS`, or with `OTEL_EXPORTER_OTLP_ENDPOINT` / `OTEL_EXPORTER_OTLP_<SIGNAL>_ENDPOINT` plus the matching `OTEL_EXPORTER_OTLP_[<SIGNAL>_]HEADERS`.
