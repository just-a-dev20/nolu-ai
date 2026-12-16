# Nolu AI

Nolu AI ist ein inoffizieller, unabhängiger Fork von [T3 Code](https://github.com/pingdotgg/t3code). Das Projekt ist nicht mit T3 Tools, Inc. verbunden und wird von T3 Tools weder unterstützt noch betreut.

Web-App und Electron-Desktop verbinden Coding-Projekte, persönliche Chats und geplante Assistenten auf einem eigenen Server.

## Lokal starten

Du brauchst Node.js 26 und pnpm 12.26.0. Unter Linux erfordert der Desktop-Build zusätzlich einen C-Compiler, `pkg-config` und die Entwicklungsdateien von libsecret (auf Debian und Ubuntu `libsecret-1-dev`).

```sh
pnpm install --frozen-lockfile
pnpm run build:desktop
node apps/server/dist/bin.mjs serve --host 127.0.0.1
```

Öffne den einmaligen Kopplungslink aus dem Terminal. Halte ihn privat. Für den Desktop kannst du nach dem Build stattdessen `pnpm run start:desktop` verwenden. Die Web-Entwicklungsumgebung startet über `pnpm run dev`.

Der lokale Server legt seinen Zustand standardmäßig in `~/.nolu-ai/userdata` ab. Der Entwicklungsmodus nutzt `~/.nolu-ai/dev`, ein verknüpfter Git-Worktree sein eigenes `.nolu-ai`. Mit `NOLU_HOME` oder `--base-dir` wählst du ein separates Basisverzeichnis. Bestehende T3- und frühere Nolu-Datenbanken werden nicht automatisch übernommen.

Für den Dauerbetrieb richtest du einen [eigenen Dienst](docs/user/background-service.md) ein. Die integrierte Installation und das automatische Update setzen passende Nolu-Releases voraus.

## Loslegen

- **Code** – Richte unter Einstellungen einen [Anbieter](docs/user/providers-codex.md) ein und öffne ein Projekt. Der Fork nutzt die Agentenanbindungen von T3 Code, einschließlich Codex. Für Antworten und geplante Aufgaben muss ein passender Anbieter eingerichtet sein.
- **Chats** – Starte ohne Git-Projekt oder wähle im entpackten ChatGPT-Export die Datei `conversations.json`. Der Browser liest die Datei lokal und überträgt nur das ausgewählte Gespräch an deinen Nolu-Server. Du kannst im Chat die Anweisungen und Notizen ändern.
- **Assistenten** – Vergib einen Namen und beschreibe den Auftrag. Wähle anschließend im Bereich „Assistenten“ einen Zeitplan. Der Server führt den Auftrag in derselben Unterhaltung aus. Die angezeigte Zeitzone gilt auch bei Fernzugriff. In der Aufgabenliste kannst du den Zeitplan pausieren, bearbeiten und löschen.

Chats und Assistenten starten im beaufsichtigten Modus mit einem eigenen Arbeitsordner. Die Berechtigungen des gewählten Agenten gelten weiterhin. Notizen und Anweisungen gehen bei regulären Anfragen an das verwendete Modell. Lass Zugangsdaten und andere Geheimnisse weg. Wenn du das Ergänzen von Notizen einschaltest, können Agenten mit Zugriff auf das passende MCP-Werkzeug neue Fakten im aktuellen Gespräch speichern.

**Server** – Markiere ein Gerät, das immer läuft, als Server. Gekoppelte Geräte verbinden sich über dein eigenes [Tailscale- oder NetBird-Netz](docs/user/remote-access.md#tailscale--netbird-mesh-always-on-server) und nutzen ihn als Standard für Chats, Assistenten und das gemeinsame Gedächtnis.

## Releases

Mit `pnpm release` prüfst du die nächste Version und den Git-Stand. Für Agents gibt es `pnpm release --json`. Beides ist schreibgeschützt. [Die Release-Anleitung](docs/operations/03_release.md) erklärt den Testbuild und die Veröffentlichung über GitHub Actions.

## Projektstand

[Funktionsumfang und Grenzen](docs/STATUS.md) · [Anleitungen und technische Dokumentation](docs/README.md) (englisch) · [MIT-Lizenz](LICENSE) · [Markenhinweise des Ausgangsprojekts](TRADEMARK.md)

Für iOS und Android enthält dieses Repository [die React-Native-App](apps/mobile) und [die Nitro-App](apps/mobile-nitro). Beide lassen sich aus dem Quellcode bauen. Die Ansichten für Chats und Assistenten stehen derzeit im Browser und auf dem Desktop zur Verfügung.
