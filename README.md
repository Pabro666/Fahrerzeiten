# Fahrerzeiten

Zeiterfassung, Dienstplan, Statistik und Lohnübersicht für Fahrer. Läuft in Microsoft Edge oder Google Chrome, ohne Server und ohne Installation auf dem Server. Alle PCs arbeiten gleichzeitig über einen gemeinsamen Ordner auf dem Netzlaufwerk.

**Dieses Repository enthält nur das Programm.** Fahrer, Zeiten und Löhne liegen ausschließlich im gemeinsamen Ordner, nie im Internet. Bitte hier niemals echte Daten hochladen.

## Einrichten

1. Auf dem Netzlaufwerk einen leeren Ordner anlegen, z. B. `X:\Fahrerzeiten`.
2. Programm öffnen – einer der beiden Wege, an allen PCs derselbe:
   - **GitHub Pages (empfohlen, Updates kommen von selbst):** in den Repository-Einstellungen unter *Pages* den Branch `main`, Ordner `/ (root)` wählen. Danach die angezeigte Adresse in Edge öffnen und über ··· → *Apps* installieren.
   - **Ohne Internet:** `index.html` in den Ordner auf dem Netzlaufwerk kopieren und mit Edge öffnen. Updates dann von Hand kopieren.
3. „Ordner auswählen“ → den Ordner aus Schritt 1 wählen → Zugriff erlauben.
4. Am ersten PC die Chef-PIN festlegen. Vergessen? Bei der Anmeldung „PIN vergessen?“ anklicken und eine neue festlegen.
5. An jedem weiteren PC nur Schritt 2 und 3.

Zum Ausprobieren ohne Ordner: Adresse mit `?demo` am Ende öffnen (Chef-PIN 1234).

## Was der Chef sieht und was Mitarbeiter sehen

| | Mitarbeiter | Chef (PIN) |
|---|---|---|
| Fahrten eintragen, ändern, löschen (mit Kürzel) | ✓ | ✓ |
| Ersatzfahrer anlegen, Dienstplan ansehen, Ausfall/Vertretung | ✓ | ✓ |
| Reguläre Fahrtage festlegen | – | ✓ |
| Statistik | nur wenn freigegeben | ✓ |
| Stundenlöhne, Gehälter, Vorschüsse, Monatsgehälter auswerten, Protokoll | – | ✓ |

## Aufbau

Drei Reiter: **Fahrt eintragen**, **Gehaltsabrechnung** (nur mit PIN: Monatsgehälter auswerten, aktuelles Gehalt, letzte Gehälter, Mail, Kopieren, Auflisten) und **Einstellungen** (Fahrer, Dienstplan, Statistik und alles Übrige).

## Test

`node tests/test.js` (benötigt Playwright mit Chromium)
