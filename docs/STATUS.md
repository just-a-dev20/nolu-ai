# Nolu AI – Stand des Forks

Die Codebasis stammt aus [pingdotgg/t3code, Stand a036caa3ed](https://github.com/pingdotgg/t3code/commit/a036caa3edd82a040c625e855a6c210fd249a0b9). Der frühere Nolu-Stand bleibt in der Git-Historie. Die frühere Bindung an Pi und CLIProxyAPI ist entfallen. Pi bleibt einer der unterstützten T3-Anbieter.

## Verfügbar in Web und Desktop

- T3-Arbeitsabläufe für Codex und weitere Anbieter, darunter mehrere Projekte, Git-Worktrees, Terminal, Diffs, Freigaben, Unteragenten und geplante Aufgaben. Die Agenten unterscheiden sich bei Werkzeugen, Anmeldung und unterstützten Eingabeformaten.
- Chats und Dots über Seitenleiste und Befehlspalette, mit Filter, Umgebungswahl und eigenem Arbeitsordner pro Unterhaltung. Vorhandene Threads lassen sich über die üblichen Thread-Aktionen anheften, archivieren oder löschen.
- ChatGPT-Import eines einzelnen sichtbaren Textverlaufs aus dem aktiven Zweig. Die Datei darf höchstens 64 MiB groß sein. Pro Chat gelten 200 Nachrichten und 120.000 Zeichen. Verzweigungen, Anhänge, Werkzeugaufrufe und verborgene Einträge bleiben außen vor. Erst eine neue Nachricht startet einen Agenten. Wie viel Verlauf das Modell erhält, hängt vom Kontextfenster ab.
- Bearbeitbare Anweisungen und Notizen je Gespräch sowie ein gemeinsames Server-Gedächtnis für alle Chats und Dots eines markierten Servers, synchronisiert über alle gekoppelten Geräte. Mit ausdrücklicher Freigabe im Profil kann ein Agent über das MCP-Werkzeug `t3_thread_update` und die Aktion `remember` eine Notiz ergänzen (optional auch ins gemeinsame Server-Gedächtnis). Das Ausschalten verhindert weitere Ergänzungen. Bestehende Notizen können im Profil oder im gemeinsamen Gedächtnis bearbeitet oder entfernt werden. Frühere Nachrichten und bereits übertragene Modellkontexte bleiben erhalten.
- Dots mit wiederkehrenden Aufträgen, täglich oder montags bis freitags, und Verwaltung über die vorhandenen Automationen. Für die Ausführung müssen der Server laufen und der Anbieter verfügbar sein. Genehmigungspflichtige Aktionen können auf eine Antwort warten.
- Eigenbetrieb über Tailscale- und NetBird-Mesh ohne Nolu-Cloud: Jedes Gerät (Desktop oder Headless-Host) lässt sich unter **Einstellungen → Freigabe & Zugriff**, in **Einstellungen → Umgebungen** oder per CLI (`t3 environment server on|off`) als dauerhafter **Server** markieren und wieder abwählen. Gekoppelte Geräte erkennen Tailscale- und NetBird-Routen (inkl. automatischer Peer-Erkennung über `tailscale status --json` und `netbird status --json`) und richten Chats, Dots und das gemeinsame Gedächtnis standardmäßig am markierten Server aus.

## Noch offen

- Keine vollständige Funktionsgleichheit mit Codex, ChatGPT oder OpenAI Dots. Anbieterabhängige Werkzeuge und einzelne Dienste setzen eigene Zugänge voraus.
- Keine laufende Synchronisation mit dem ChatGPT-Konto und keine Übernahme persönlicher GPTs. Bildgenerierung, Recherche und Dateiverarbeitung hängen von den eingerichteten Werkzeugen ab.
- Kein von Nolu gehosteter Cloud-Relay, persönlicher Cloud-Rechner, iMessage-Anschluss oder Sprach- und Telefoniedienst (Dauerbetrieb erfolgt selbst gehostet auf einem markierten Server über Tailscale oder NetBird).
- Die neuen Ansichten gibt es im Browser und im Electron-Client. Den separaten nativen Mobil-Apps fehlen die persönlichen Chat-/Dots-Ansichten. Deutsch und Englisch sind gepflegt, weitere Sprachen nutzen für neue Texte teilweise Englisch.
- Keine eigenen Releases. `t3 service install`, `t3 up`, `t3 update` und vom Desktop verwaltete SSH-Server laden deshalb das originale T3 Code. Für den Dauerbetrieb braucht es vorerst einen [eigenen Dienst](user/background-service.md).
- Für eine öffentliche Distribution stehen eigene Releases, Signierung, Aktualisierungsquellen und die übrige Umbenennung der übernommenen Oberflächen und Dienste aus.
