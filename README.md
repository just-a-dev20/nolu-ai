# Nolu AI

Nolu AI ist ein unabhängiger Fork von [T3 Code](https://github.com/pingdotgg/t3code). Web-App und Electron-Desktop verbinden Coding-Projekte, persönliche Chats und Dots auf einem eigenen Server.

## Lokal starten

Du brauchst Node.js 26 und pnpm 12.26.0. Unter Linux erfordert der Desktop-Build zusätzlich einen C-Compiler, `pkg-config` und die Entwicklungsdateien von libsecret (auf Debian und Ubuntu `libsecret-1-dev`).

```sh
pnpm install --frozen-lockfile
pnpm run build:desktop
node apps/server/dist/bin.mjs serve --host 127.0.0.1
```

Öffne den einmaligen Kopplungslink aus dem Terminal. Halte ihn privat. Für den Desktop kannst du nach dem Build stattdessen `pnpm run start:desktop` verwenden. Die Web-Entwicklungsumgebung startet über `pnpm run dev`.

Der lokale Server legt seinen Zustand standardmäßig in `~/.nolu-ai/userdata` ab. Der Entwicklungsmodus nutzt `~/.nolu-ai/dev`, ein verknüpfter Git-Worktree sein eigenes `.nolu-ai`. Mit `NOLU_HOME` oder `--base-dir` wählst du ein separates Basisverzeichnis. Bestehende T3- und frühere Nolu-Datenbanken werden nicht automatisch übernommen.

Einen dauerhaften Betrieb richtest du mit einem eigenen Dienst ein, siehe [Hintergrundbetrieb](docs/user/background-service.md). `t3 service install`, `t3 up` und `t3 update` laden das originale T3 Code und sind für diesen Fork nicht geeignet.

## Loslegen

- **Code** – Richte unter Einstellungen einen [Anbieter](docs/user/providers-codex.md) ein und öffne ein Projekt. Der Fork nutzt die Agentenanbindungen von T3 Code, einschließlich Codex. Für Antworten und geplante Aufgaben muss ein passender Anbieter eingerichtet sein.
- **Chats** – Starte ohne Git-Projekt oder wähle im entpackten ChatGPT-Export die Datei `conversations.json`. Der Browser liest die Datei lokal und überträgt nur das ausgewählte Gespräch an deinen Nolu-Server. Du kannst im Chat die Anweisungen und Notizen ändern.
- **Dots** – Vergib einen Namen und beschreibe den Auftrag. Wähle anschließend im Bereich Dots einen Zeitplan. Der Server führt den Auftrag in derselben Unterhaltung aus. Die angezeigte Zeitzone gilt auch bei Fernzugriff. In der Aufgabenliste kannst du den Zeitplan pausieren, bearbeiten und löschen.

Chats und Dots starten im beaufsichtigten Modus mit einem eigenen Arbeitsordner. Die Berechtigungen des gewählten Agenten gelten weiterhin. Notizen und Anweisungen gehen bei regulären Anfragen an das verwendete Modell. Lass Zugangsdaten und andere Geheimnisse weg. Wenn du das Ergänzen von Notizen einschaltest, können Agenten mit Zugriff auf das passende MCP-Werkzeug neue Fakten im aktuellen Gespräch speichern.

**Server** – Markiere ein Gerät, das immer läuft, als Server. Gekoppelte Geräte verbinden sich über dein eigenes [Tailscale- oder NetBird-Netz](docs/user/remote-access.md#tailscale--netbird-mesh-always-on-server) und nutzen ihn als Standard für Chats, Dots und das gemeinsame Gedächtnis.

## Projektstand

[Funktionsumfang und Grenzen](docs/STATUS.md) · [Anleitungen und technische Dokumentation](docs/README.md) (englisch) · [MIT-Lizenz](LICENSE) · [Markenhinweise des Ausgangsprojekts](TRADEMARK.md)

Die mitgelieferten Installationsskripte, Store-Links und Teile der Oberfläche beziehen sich weiterhin auf das Ausgangsprojekt. Verwende für diesen Fork die lokalen Startbefehle oben.
