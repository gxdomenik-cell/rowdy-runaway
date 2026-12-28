# Rowdy Runaway

3D-Verfolgungsjagd fürs Handy im Browser. Der Spieler flieht vor immer stärkeren Verfolgern, sammelt Geld und schaltet Fahrzeuge frei. Kurze, harte Runden, sofortiger Neustart.

Vorbild für das Spielgefühl ist Smashy Road: Wanted 1 und 2. Übernommen wird nur das Spielprinzip.

## Regeln für die Zusammenarbeit

- Antworte auf Deutsch, kurz und ohne unnötige Fachbegriffe. Die Nutzerin testet am Handy.
- Alle Texte im Spiel sind auf Deutsch, nur der Name bleibt englisch.
- Arbeite die Etappen unten der Reihe nach ab. Nach jeder Etappe: testen, committen, pushen, dann in 2 bis 3 Sätzen sagen, was neu ist und was sie am Handy ausprobieren soll.
- Entscheide Kleinigkeiten selbst. Frage nur, wenn etwas Geld kostet, Daten löscht oder das Spielprinzip ändert.
- Halte die Liste „Stand“ am Ende dieser Datei aktuell.

## Eigenständigkeit (wichtig, das Spiel ist öffentlich)

- Keine Namen, Logos, Figuren, Fahrzeuge, Karten, Texte, Bilder, Töne oder Musik aus Smashy Road oder anderen Spielen.
- Keine echten Automarken und keine echten Behördenlogos. Einsatzfahrzeuge haben eigene Farben und keinen Schriftzug wie „SWAT“ oder „FBI“.
- Alle Modelle entstehen im Code aus Quadern. Alle Töne und die Musik entstehen im Code mit WebAudio.
- Keine Werbung, keine Käufe mit echtem Geld, kein Tracking, keine Glücksspiel-Automaten.

## Technik

- Reines HTML, CSS und JavaScript als ES-Module, kein Build-Schritt. Muss direkt auf GitHub Pages laufen.
- three.js in einer festen Version, als Datei unter `vendor/` im Repository.
- Nur relative Pfade (`./src/main.js`), weil die Seite unter `/<repo-name>/` liegt.
- PWA: `manifest.webmanifest` mit `"orientation": "landscape"` und `"display": "fullscreen"`, Icons und Service Worker. Cache-Version bei jeder Veröffentlichung erhöhen, sonst sehen Spieler alte Stände.
- Spielstand in `localStorage` unter `rowdy-runaway-save`, mit Versionsnummer. Zugriffe in try/catch. Alte Spielstände beim Ändern umwandeln, nie löschen.

### Dateien

```
index.html
manifest.webmanifest
sw.js              Offline-Speicher. VERSION und Dateiliste bei jeder Änderung mitziehen
datenschutz.html, impressum.html, seiten.css
icons/             App-Symbole, aus den Modellen des Spiels gerendert
vendor/three.module.js
fonts/             Schriften (Bungee, Rubik), liegen im Repository
tests/probefahrt.mjs  automatische Probefahrt, vor jedem Push laufen lassen
src/main.js        Start, Spielschleife, Zustände (Menü, Fahrt, Pause, Ende), Punkte und Schaden
src/view.js        Kamera, Licht, Schatten, Bildqualität
src/config.js      ALLE Zahlen zum Einstellen: Stufen, Tempo, Preise, Punkte
src/input.js       Touch und Tastatur
src/world.js       Zufallswelt aus Kacheln: Straßen, Wasser, Laden und Entfernen
src/biomes.js      Die vier Gegenden: Farben und was dort steht
src/props.js       Klötzchen-Modelle für Häuser, Bäume, Zäune, Schanzen, Geheimorte
src/models.js      Klötzchen-Modelle für Fahrzeuge, Hubschrauber, Ufos und Figuren
src/physics.js     Fahrverhalten, Zusammenstöße, Sprünge
src/player.js      Auto, zu Fuß, Ein- und Aussteigen, Schwimmen
src/enemies.js     Verfolger und ihr Verhalten, Straßensperren
src/attacks.js     Rot markierte Einschläge
src/people.js      Polizisten und Passanten zu Fuß
src/pickups.js     Münzen und Power-ups
src/traffic.js     Normaler Verkehr und geparkte Autos
src/minimap.js     Minikarte
src/effects.js     Staub, Trümmer, Explosionen, Reifenspuren
src/audio.js       Motor, Sirenen, Crashs, Musik
src/ui.js          Anzeige und Menüs
src/garage.js      Garage, Figuren, Missionen
src/save.js        Spielstand, Kaufen, Missionen zählen
src/update.js      Neue Versionen holen, neu geladen wird nur im Startbild
src/leaderboard.js Bestenliste, ausgeschaltet solange ONLINE in config.js leer ist
supabase/          Datenbank und Edge Function, Anleitung zum Einschalten in supabase/README.md
```

### Leistung

- Ziel: 60 Bilder pro Sekunde auf einem mittleren Handy, nie unter 30.
- Pro Kachel ein zusammengefasstes Mesh mit Vertexfarben. Partikel, Geld und Reifenspuren als `InstancedMesh`.
- Pixelverhältnis auf höchstens 2 begrenzen. Schatten nur rund um den Spieler, in den Einstellungen abschaltbar und bei schwacher Leistung automatisch reduziert.
- Physik mit festem Zeitschritt (1/60 s), Darstellung getrennt.
- Weit entfernte Kacheln und Autos entfernen und Geometrien freigeben.
- Bei `visibilitychange` pausieren und den Ton stoppen.

## Bedienung

- **Querformat.** Wird das Handy hochkant gehalten, das Spielfeld per CSS um 90 Grad drehen und die Touch-Koordinaten mitdrehen, damit es auch mit Ausrichtungssperre geht.
- Linke Bildschirmhälfte lenkt links, rechte Hälfte lenkt rechts. Gas läuft automatisch. Beide Seiten gleichzeitig: bremsen und rückwärts.
- Zu Fuß gilt dieselbe Steuerung: Die Figur rennt von allein, beide Seiten bedeuten stehen bleiben.
- Unten rechts ein großer Tür-Knopf (mindestens 64 px): im Auto aussteigen, zu Fuß einsteigen. Zu Fuß leuchtet er, wenn ein Fahrzeug in Reichweite ist. Der Knopf darf nicht gleichzeitig lenken.
- Tastatur: A/D oder Pfeile lenken, S bremst, E ist die Tür, P ist Pause.
- `touch-action: none`, kein Zoom, keine Textauswahl, `env(safe-area-inset-*)` beachten.
- Tippen im Startbild startet die Fahrt sofort. Nach dem Ende startet ein Tipp direkt neu.

## Aussehen

- Bunte 3D-Klötzchen, kräftige flache Farben, klare Schatten. Auch Staub, Wasserspritzer und Trümmer sind Würfel.
- Kamera fest von schräg oben, kleiner Blickwinkel, sodass es fast isometrisch wirkt. Sie folgt dem Spieler und schaut etwas in Fahrtrichtung voraus. Sie dreht sich nicht mit.
- Im Bild sind quer etwa 90 bis 100 Meter Welt zu sehen (ein Auto ist etwa 4 m lang).
- Abseits der Straße zieht jedes Auto eine lange Staubspur. Das ist wichtig für das Tempogefühl.
- Ist der Spieler hinter einem Haus, zeigt ein Pfeil seine Position durch das Gebäude.
- Anzeige: oben links Minikarte, Punkte und zwei Power-up-Felder. Oben Mitte die Fahndungsstufe. Oben rechts Geld und Pause. Darunter Zustand des Autos oder fünf Herzen zu Fuß.

## Welt

Endlos und bei jeder Runde neu, aus Kacheln von 64 x 64 m mit Startwert. Straßen laufen immer durchgehend weiter. Biome wechseln etwa alle 5 Kacheln.

| Biom | Inhalt | Besonderheit |
|---|---|---|
| Stadt | Häuser, Kreuzungen, Kanäle mit Brücken, Parkplätze | viel Verkehr |
| Wüste | Felsen, Kakteen, alte Holzhäuser | freie Fläche, viel Staub |
| Land | Bauernhöfe, Felder, Wald, Teiche | viele zerstörbare Zäune |
| Schnee | Tannen, Hütten, zugefrorene Seen | Eis ist sehr rutschig |

- Häuser und große Felsen sind fest. Bäume, Zäune, Laternen, Kakteen zerbrechen, kosten Tempo und geben 1 Punkt.
- Autos versinken im Wasser. Der Spieler schwimmt dann zu Fuß weiter. Verfolger können ebenfalls hineinfallen.
- Sprungschanzen am Straßenrand und auf Feldern.
- Jedes Biom hat einen seltenen Geheimort, auf der Minikarte violett markiert. Dort steht ein besonderes Fahrzeug, das beim Einsteigen dauerhaft freigeschaltet wird.
- Gebäude höchstens etwa 11 m hoch, damit sie die Straße nicht verdecken.

## Spielablauf

**Punkte:** 4 pro Sekunde in Bewegung, dazu Bonus für zerstörte Verfolger (30), Sprünge (20), Drifts (nach Dauer) und Zerstörung. Mehrere Verfolger kurz hintereinander geben einen Multiplikator.

**Fahndungsstufen:** hängen an den Punkten.

| Stufe | ab Punkte | Neu dabei |
|---|---|---|
| 1 | 0 | Streifenwagen, der erste sofort |
| 2 | 100 | mehr Streifen, Hubschrauber beobachtet |
| 3 | 200 | schwere Einsatzwagen, die einkesseln |
| 4 | 320 | Straßensperren |
| 5 | 480 | Militär-Geländewagen |
| 6 | 680 | bewaffneter Hubschrauber |
| 7 | 920 | Panzer |
| 8 | 1200 | mehr von allem |
| 9 | 1550 | mehr von allem, schnellere Angriffe |
| 10 | 2000 | Ufos mit Fangstrahl |

- Verfolger fahren auf die vorausberechnete Position des Spielers, weichen Hindernissen meist aus und setzen zurück, wenn sie feststecken. Sie lenken etwas schlechter als der Spieler, damit enge Kurven sie abschütteln.
- Verfolger erscheinen außerhalb des Bildes, nie direkt vor dem Spieler.
- Angriffe aus der Luft und von Panzern werden mindestens 1,2 Sekunden vorher am Boden rot markiert.

**Ende der Runde:**

- **Geschnappt:** Das Auto steht oder ist eingekesselt und Polizisten sind nah, oder ein Polizist erreicht den Spieler zu Fuß. Ein Balken füllt sich, Losfahren leert ihn. Nie ohne Vorwarnung.
- **Schrott:** Das Auto hat keinen Zustand mehr. Ab 35 % qualmt es, dann lohnt sich das Umsteigen.
- **Ausgeknockt:** zu Fuß keine Herzen mehr.

**Zu Fuß:** Aussteigen geht jederzeit. Einsteigen geht in jedes langsame oder stehende Fahrzeug, auch in Einsatzfahrzeuge. Polizisten steigen ebenfalls aus. Im Wasser können sie nicht folgen, nach etwa 8 Sekunden kommen dort aber Angriffe. Der Spieler wird nie durch einen Fehler der Gegner aus dem Auto geworfen.

**Gewalt:** comichaft und kinderfreundlich. Kein Blut. Menschen springen zur Seite oder sind kurz benommen.

**Power-ups:** Reparatur, Schild (6 s), Turbo (4 s), Störsender (stoppt Verfolger 4 s). Höchstens zwei gleichzeitig aktiv.

## Fahrzeuge

Jedes hat Tempo, Lenkung, Zustand und Gewicht und fährt sich spürbar anders. Namen und Aussehen sind eigene Erfindungen. Gesperrte Fahrzeuge erscheinen als schwarze Silhouette.

- **Normal:** Knubbel (Startauto), Familienkutsche, Pritsche, Gelbe Eile (Taxi), Paketblitz
- **Sport:** Donnerbolzen, Dünenfloh (Buggy), Flachmann, Zitronenpfeil (Rennwagen)
- **Brummer:** Linie 13 (Bus), Müllmops, Löschzug, Stampfer (Monstertruck), Eiswagen
- **Verrückt:** Badewanne (fährt auch auf Wasser), Toaster, Wurstmobil, Rennsofa, Goldesel, Schneeflitzer

Freischalten nur auf drei Wegen: gezielt mit Spielgeld kaufen (100 bis 900), durch Missionen (Badewanne, Toaster) oder an Geheimorten (Wurstmobil Land, Rennsofa Stadt, Goldesel Wüste, Schneeflitzer Schnee).

- **Verbessern:** Motor, Lenkung, Panzerung, je 3 Stufen pro Auto.
- **Lackieren:** 8 Farben pro Auto, ohne Einfluss auf die Werte.
- **Figuren:** mindestens 8 eigene Figuren mit Lauftempo, Schwimmtempo und Herzen.
- **Missionen:** laufen über mehrere Runden, mit Fortschrittsbalken und Belohnung zum Abholen. Beispiele: 10 Verfolger zerstören, 10 km fahren, 15 Mal umsteigen, Stufe 7 erreichen.

Richtwert: Eine normale Runde bringt 40 bis 80 Spielgeld.

## Ton

Motor (Tonhöhe nach Tempo), Sirenen (Lautstärke nach Abstand), Crashs, Explosionen, Geld und eine eigene, treibende Musikschleife. Musik und Geräusche getrennt abschaltbar. Ton erst nach der ersten Berührung starten, wegen iPhone.

## Bestenliste (Supabase)

- Gespeichert werden nur Spitzname (3 bis 14 Zeichen), Punkte, Stufe, Fahrzeug und Zeitpunkt. Keine E-Mail, keine Anmeldung, keine Gerätekennung.
- Anzeige: Top 50 heute und Top 50 insgesamt.
- Row Level Security einschalten. Öffentlich ist nur Lesen erlaubt. Eintragen nur über eine Edge Function, die Länge, erlaubte Zeichen, Schimpfwörter, Häufigkeit und plausible Punkte pro Spielzeit prüft.
- In den Code darf nur der öffentliche Schlüssel (publishable/anon). Der `service_role`-Schlüssel darf niemals ins Repository.
- Spitznamen immer mit `textContent` ausgeben, nie mit `innerHTML`.
- Ohne Internet oder bei Fehlern läuft das Spiel normal weiter und zeigt den eigenen Rekord.
- Vor dem Anlegen eines Supabase-Projekts die Nutzerin fragen und mögliche Kosten nennen.
- Hinweis im Spiel: „Bitte keinen echten Namen verwenden.“

## Öffentliche Seite

- Kurze Datenschutzseite: GitHub Pages als Anbieter, Supabase für die Bestenliste, was gespeichert wird, wie man die Löschung verlangt.
- Platz für ein Impressum vorsehen. Angaben nie erfinden, sondern die Nutzerin danach fragen.

## Etappen

1. **Fahrgefühl:** Welt mit einem Biom, Startauto, Lenkung, Kamera, Staub, Zusammenstöße, Streifenwagen, Ende und Neustart. Erst weitermachen, wenn die Nutzerin das Fahren gut findet.
2. **Jagd:** alle Stufen, Hubschrauber, Sperren, Panzer, Ufos, Geschnappt-Balken.
3. **Zu Fuß:** Aussteigen, Umsteigen, Polizisten, Schwimmen, Verkehr.
4. **Welt:** alle vier Biome, Schanzen, Drift, Power-ups, Geheimorte, Minikarte.
5. **Sammeln:** Geld, Garage, alle Fahrzeuge, Verbessern, Lackieren, Figuren, Missionen.
6. **Ton und Feinschliff:** Geräusche, Musik, Einstellungen, Leistung, Schwierigkeit.
7. **Veröffentlichen:** PWA, GitHub Pages, Datenschutzseite.
8. **Bestenliste:** Supabase und Edge Function.

## Testen vor jedem Push

- Lokal starten mit `python3 -m http.server 8000`.
- Mit Playwright als Handy im Querformat (844 x 390) und im Hochformat (390 x 844) öffnen, Screenshots ansehen, Konsole muss fehlerfrei sein.
- Eine Runde automatisch fahren lassen: lenken, aussteigen, einsteigen, Ende, Neustart.
- Für Tests `?stufe=7` und `?seed=123` unterstützen. Runden mit Testparametern kommen nie in die Bestenliste.
- Nach dem Push prüfen, dass die GitHub-Pages-Seite wirklich lädt.

## Stand

- [ ] Etappe 1: Fahrgefühl. Gebaut, die Rückmeldung der Nutzerin zum Fahren steht noch aus (sie wollte trotzdem alles fertig gebaut haben)
- [x] Etappe 2: Jagd
- [x] Etappe 3: Zu Fuß
- [x] Etappe 4: Welt
- [x] Etappe 5: Sammeln
- [x] Etappe 6: Ton und Feinschliff
- [x] Etappe 7: Veröffentlichen. Die Angaben im Impressum fehlen noch, nur die Nutzerin kann sie nennen
- [ ] Etappe 8: Bestenliste. Gebaut und mit nachgestelltem Server getestet, aber ausgeschaltet. Es fehlt die Zustimmung der Nutzerin zum Supabase-Projekt, danach weiter mit `supabase/README.md`
