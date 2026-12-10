# Fil Bleu Tours

Nächste Straßenbahn- und Busabfahrten in Tours (Fil Bleu)

Verfolgen Sie in Gladys die Haltestellen des Netzes **Fil Bleu** (Tours, Frankreich): Minuten bis zur nächsten Straßenbahn oder zum nächsten Bus, auf einem Dashboard, in Ihren Szenen oder per Sprachausgabe. Die Daten sind die öffentlichen Open Data des Syndicat des mobilités de Touraine (GTFS-Fahrplan und Echtzeitdaten): kein Konto und kein API-Schlüssel. Die Integration arbeitet über das Internet (Cloud) und nur für das Netz Fil Bleu.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Fil Bleu Tours** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** der Integration:

- **Haltestellen**: die Namen der zu verfolgenden Haltestellen, durch Kommas getrennt (zum Beispiel `Jean Jaurès, Gare de Tours`). Akzente und Groß-/Kleinschreibung sind egal; ein exakter Name wird bevorzugt, sonst die Haltestelle, deren Name den Text enthält. Pro Haltestelle wird ein Gerät mit allen Steigen und Richtungen erstellt.
- **Linien** (optional): nur bestimmte Linien behalten, zum Beispiel `A, 5`. Leer bedeutet alle Linien.
- **Warnschwelle**: Anzahl der Minuten vor der Ankunft, ab der der Auslöser _Abfahrt steht bevor_ ausgelöst wird (standardmäßig 5).

Speichern Sie und nutzen Sie dann **Verbindung testen**: Sie listet die gefundenen Haltestellen und die ohne Treffer auf. Der Fahrplan (etwa 9 MB) wird beim ersten Start geladen und einen Tag lang in den Daten der Integration aufbewahrt.

## Verwendung

Jede Haltestelle ist ein Gerät mit drei Werten, die jede Minute aktualisiert werden:

- **Nächste Abfahrt in** und **Folgende Abfahrt in**: Minuten (Verlauf wird gespeichert). Ohne kommende Abfahrt behalten sie ihren letzten Wert.
- **Nächste Abfahrt**: Text wie `A → Vaucanson (3 min)` oder `No departure`.

## Szenen und Dashboards

- **Auslöser „Abfahrt steht bevor“**: wird einmal pro Fahrzeug ausgelöst, wenn es höchstens _Warnschwelle_ Minuten von einer verfolgten Haltestelle entfernt ist. Filter: Haltestelle und Linie. Variablen: `station`, `line`, `destination`, `minutes`.
- **Aktion „Nächste Abfahrten abrufen“**: liest die Abfahrten einer Haltestelle (optional auf einige Linien beschränkt) und liefert `found`, `next_minutes`, `next_line`, `next_destination`, `following_minutes` (`-1`, wenn keine) und `summary` für die folgenden Aktionen der Szene, zum Beispiel eine Sprachnachricht.
- **Widget „Nächste Abfahrten“**: eine Dashboard-Karte mit den nächsten Fahrzeugen Ihrer Haltestellen und einem Minuten-Badge (rot bei höchstens 2 Min., orange bis 5) sowie einer Aktualisieren-Schaltfläche.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-fil-bleu-tours/issues).
