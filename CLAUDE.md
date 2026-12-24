# Hinweise zur Weiterentwicklung

Der Nutzer ist kein Programmierer. Einfach erklären, auf Deutsch. Bei jeder Änderung die Hilfe im Programm (`vHelp`) mitpflegen.

## Regeln
- **Keine echten Daten ins Repository**: keine Namen, Zeiten, Löhne, Servernamen. Tests nur mit erfundenen Namen.
- Nichts auf dem Server installieren. Das Programm braucht nur einen gemeinsamen Ordner.
- Eine Datei (`index.html`), keine Bibliotheken, keine Verbindung ins Internet (CSP erlaubt nur die eigene Adresse).
- Farbe dieses Programms: helles Blau wie im Icon (Kopf `#a9dcff`–`#7cc4f5`, Knöpfe `#1a76b8`, Auswerten gelb `#ffcf4a`). Kein Dunkelblau als Fläche (ausdrücklicher Wunsch).
- Läuft über GitHub Pages neben anderen Programmen des Nutzers auf derselben Adresse: localStorage-Schlüssel immer mit `fz-`, IndexedDB `fahrerzeiten`, Cache `fahrerzeiten-app`.
- **App-Kennung:** `id` in `manifest.json` ist `/Fahrerzeiten/app` und darf nur geändert werden, wenn sich das Icon ändert (bis 1.5 war es `/Fahrerzeiten/`). Grund: Bei gleicher Kennung legt Edge die App auch nach einer Neuinstallation im selben Ordner ab, und Windows zeigt weiter das alte, zwischengespeicherte Bild. Nach einer Änderung muss jeder PC die App einmal neu installieren. Edge rechnet die `id` ab der Hauptadresse, nicht ab dem Ordner: `./` wäre dieselbe Kennung wie beim Kalender, und Edge hielte beide für ein Programm.
- **Übersichtlichkeit (ausdrücklicher Wunsch):** Es gibt genau drei Reiter: „Fahrt eintragen“, „Gehaltsabrechnung“, „Einstellungen“. Neues kommt als Kachel ins Menü der Einstellungen (`SECS`, `SEC`), nie als neuer Reiter und nicht als Seitenleiste. Die Gehaltsabrechnung beginnt immer mit „Monatsgehälter auswerten“, dann aktuelles Gehalt, dann letzte Gehälter.
- **Icon:** weißer Lieferwagen auf Hellblau (`auto-192.png`, `auto-512.png`, `LOGO`). Bei Änderungen neue Dateinamen vergeben, sonst übernehmen installierte Apps das Bild nicht.
- **Mail:** nur über `mailto:` (kein Server). Lange Listen gehen über die Zwischenablage (Grenze rund 1900 Zeichen).

## Update-Ablauf
1. `index.html` ändern, Version in `APP_VERSION` **und** `version.json` gleich hochzählen.
2. `node tests/test.js` muss „ALLES OK“ melden.
3. Push auf `main`. Die PCs prüfen beim Start, beim Hineinklicken und alle 5 Minuten, zeigen einen gelben Balken „Neue Version“ und laden von selbst neu, wenn gerade niemand arbeitet.
4. Datenformat rückwärtskompatibel halten: Felder nur ergänzen.

## Datenmodell
- Ordner: `Daten/pc-<kennung>.json` und `Sicherungen/`.
- **Jeder PC schreibt nur seine eigene Datei** und liest alle (`refresh`, `save`). Je Datensatz (`id`) gewinnt die höchste Version `v` (Zeit, mindestens größte gesehene + 1), bei Gleichstand `pc`. Gelöscht heißt `del: true`.
- `save(fn)`: liest zuerst frisch, `fn` prüft gegen den neuesten Stand und darf `UserErr` werfen, erst dann wird geschrieben. Beschädigte Dateien werden nie überschrieben.
- Offen: `driver`, `entry`, `slot` (reguläre Fahrtage), `exc` (Ausfall `aus` / Zusatz `extra`), `set`, `cut` (Liste der Fahrt-IDs). `h` ist der Verlauf.
- Verschlüsselt (AES-GCM, `t:'x'`, Feld `e`): `wage`, `adj` (Vorschuss `vor`, Zulage `plus`, Auslagen `ausl`), `pay` (Zahlstatus), `cset`; beim `cut` zusätzlich `e` mit der eingefrorenen Abrechnung. Schlüssel im Datensatz `vault`, verpackt mit der PIN (PBKDF2, 600 000 Runden) und zusätzlich offen im Feld `open`. **Das ist gewollt:** Der Nutzer möchte eine einfache PIN, die jeder ohne Code neu setzen kann; nicht wieder verschärfen. `rec` (Wiederherstellungscode) gibt es nur noch in alten Beständen. Neue Lohndaten **immer** verschlüsselt ablegen (`mkx`) und Notizen mit Beträgen nie in offene Felder schreiben.

## Import
`importData`: Format `fahrerzeiten-import` mit `drivers`, `entries`, `slots`, `wages`, `kz`, `cuts` (früher `cut`). Feste IDs, mehrfaches Einlesen legt nichts doppelt an. Echte Import-Dateien gehören nie ins Repository.

## Monatsgehälter auswerten (im Code `cut`)
**Das Wort „Cut“ darf in der Oberfläche nicht vorkommen (ausdrücklicher Wunsch, der Test prüft es).** Sichtbar heißt es „Monatsgehälter auswerten“ / „Auswertung“. Der Datentyp heißt weiter `cut`, damit alte Daten lesbar bleiben.

Eine Fahrt gehört zu einem Monat, weil ihre ID im `cut` steht, nicht wegen ihres Datums. Alles ohne Auswertung ist offen. Spät eingetragene Fahrten landen so automatisch im nächsten Monat („Nachtrag“). Die Abrechnung ist eine Momentaufnahme; spätere Lohnänderungen ändern sie nicht. Jede Auswertung lässt sich rückgängig machen, auch ältere; `undone()` bietet den alten Stichtag wieder an. Sortiert wird nach `upTo`, nicht nach Zeitpunkt.

## Datum beim Eintragen
Zeiten werden am Folgetag eingetragen. Voreingestellt ist deshalb immer `workdayBefore(today())`: letzter Tag von Montag bis Freitag, der kein Feiertag in NRW ist. Nach dem Speichern und beim Tageswechsel springt das Datum dorthin zurück.

## Statistik
Jede Fahrt wird durch den Richtwert ihres Wochentags geteilt (`rule(wd)` = [kurz, Richtwert, lang] in Minuten, eigene Werte in `set.week`). Bewertet wird der Median. Kein Vergleich Fahrer gegen Fahrer, weil sie meist an verschiedenen Tagen fahren. Mittwoch und Freitag sind ohne eigene Regel niedriger.

## Lohnabzug
`cset.dedName` und `cset.dedText` sind frei änderbar. Die 3,6 % sind der Eigenanteil zur Rentenversicherung im Minijob, nicht zur Krankenkasse.

## Fahrer löschen
`wipeDriver(id, all)` legt erst eine Sicherung an und schreibt dann leere Datensätze mit `del` und `wipe`. Andere PCs entfernen ihre alten Kopien beim nächsten Speichern. `importData` legt gelöschte Fahrer nicht wieder an.

## Rechnung
Minuten und Cent als ganze Zahlen. Je Stundenlohn: Minuten × Cent / 60, gerundet. Brutto = Summe + Zulagen. Netto = Brutto × (1 − Abzug). Auszahlung = Netto + Auslagen − Vorschuss.
