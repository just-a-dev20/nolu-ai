# Nolu AI – Stand des Forks

Die Codebasis stammt aus [pingdotgg/t3code, Stand cde9d54ffd](https://github.com/pingdotgg/t3code/commit/cde9d54ffd2fe7911a3188dfa38524e25f4a678c). Pi ist einer der unterstützten Anbieter.

## Verfügbar in Web und Desktop

- Arbeitsabläufe für Codex und weitere Anbieter, darunter mehrere Projekte, Git-Worktrees, Terminal, Diffs, Freigaben, Unteragenten und geplante Aufgaben. Die Agenten unterscheiden sich bei Werkzeugen, Anmeldung und unterstützten Eingabeformaten.
- Chats und Assistenten über Seitenleiste und Befehlspalette, mit Filter, Umgebungswahl und eigenem Arbeitsordner pro Unterhaltung. Vorhandene Threads lassen sich über die üblichen Thread-Aktionen anheften, archivieren oder löschen.
- ChatGPT-Import eines einzelnen sichtbaren Textverlaufs aus dem aktiven Zweig. Die Datei darf höchstens 64 MiB groß sein. Pro Chat gelten 200 Nachrichten und 120.000 Zeichen. Verzweigungen, Anhänge, Werkzeugaufrufe und verborgene Einträge bleiben außen vor. Erst eine neue Nachricht startet einen Agenten. Wie viel Verlauf das Modell erhält, hängt vom Kontextfenster ab.
- Bearbeitbare Anweisungen und Notizen je Gespräch sowie ein gemeinsames Server-Gedächtnis für alle Chats und Assistenten eines markierten Servers, synchronisiert über alle gekoppelten Geräte. Mit ausdrücklicher Freigabe im Profil kann ein Agent über das MCP-Werkzeug `t3_thread_update` und die Aktion `remember` eine Notiz ergänzen (optional auch ins gemeinsame Server-Gedächtnis). Das Ausschalten verhindert weitere Ergänzungen. Bestehende Notizen können im Profil oder im gemeinsamen Gedächtnis bearbeitet oder entfernt werden. Frühere Nachrichten und bereits übertragene Modellkontexte bleiben erhalten.
- Assistenten mit wiederkehrenden Aufträgen, täglich oder montags bis freitags, und Verwaltung über die vorhandenen Automationen. Für die Ausführung müssen der Server laufen und der Anbieter verfügbar sein. Genehmigungspflichtige Aktionen können auf eine Antwort warten.
- Eingebauter Cloudflare-Tunnel direkt in Nolu (Web, Desktop, `apps/mobile`, `apps/mobile-nitro` und CLI `nolu tunnel` / `nolu serve --tunnel`): Quick Tunnel (kostenlos ohne Konto) oder eigener Cloudflare-Tunnel-Token mit stabiler Domain – kein separater Tunnel-Prozess, kein eigener Relay-Server und kein Konflikt mit anderen System-VPNs. Gekoppelte Geräte lernen die HTTPS-Tunnel-Route automatisch.
- Eigenbetrieb über Tailscale- und NetBird-Mesh ohne Nolu-Cloud: Jedes Gerät (Desktop oder Headless-Host) lässt sich unter **Einstellungen → Freigabe & Zugriff**, in **Einstellungen → Umgebungen** oder per CLI (`nolu environment server on|off`) als dauerhafter **Server** markieren und wieder abwählen. Gekoppelte Geräte erkennen Tailscale- und NetBird-Routen (inkl. automatischer Peer-Erkennung über `tailscale status --json` und `netbird status --json`) und richten Chats, Assistenten und das gemeinsame Gedächtnis standardmäßig am markierten Server aus.

## In den nativen Mobil-Apps

Beide Apps unterstützen persönliche Chats und Assistenten. Auf dem Handy führen die Schnellzugriffe in der Threadliste zur Startseite, zum Chatverlauf und zu den Assistenten. Unter „Mehr“ findest du unter anderem Projekte, geplante Aufgaben und Darstellung.

## Noch offen

- Keine vollständige Funktionsgleichheit mit Codex oder ChatGPT. Anbieterabhängige Werkzeuge und einzelne Dienste setzen eigene Zugänge voraus.
- Keine laufende Synchronisation mit dem ChatGPT-Konto und keine Übernahme persönlicher GPTs. Bildgenerierung, Recherche und Dateiverarbeitung hängen von den eingerichteten Werkzeugen ab.
- Kein von Nolu gehosteter Cloud-Relay, persönlicher Cloud-Rechner, iMessage-Anschluss oder Sprach- und Telefoniedienst (Dauerbetrieb erfolgt selbst gehostet auf einem markierten Server über Tailscale oder NetBird).
- Deutsch und Englisch sind gepflegt. Weitere Sprachen nutzen für neue Texte teilweise Englisch.
- Die eingebaute Installation von Diensten, automatische Updates und vom Desktop verwaltete SSH-Server benötigen passende Nolu-Releases. Bis dahin nutzt du einen [eigenen Dienst](user/background-service.md).
- Für die öffentliche Distribution fehlen signierte Releases und eigene Store-Einträge.
