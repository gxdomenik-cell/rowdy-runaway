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
icons/             App-Symbole, dazu karte.webp (große Karte) und garage.webp (Fotos), beide aus dem Spiel gerendert
vendor/three.module.js
fonts/             Schriften (Bungee, Rubik), liegen im Repository
tests/probefahrt.mjs  automatische Probefahrt, vor jedem Push laufen lassen
tests/kartenbild.mjs  zeichnet icons/karte.webp neu, nach jeder Änderung an karte.js laufen lassen
tests/fotos.mjs       fotografiert Autos und Figuren für die Garage, nach Änderungen an den Modellen laufen lassen
src/main.js        Start, Spielschleife, Zustände (Menü, Fahrt, Pause, Ende), Punkte und Schaden
src/view.js        Kamera, Licht, Schatten, Umrisse hinter Häusern, Bildqualität
src/config.js      ALLE Zahlen zum Einstellen: Sterne, Tempo, Preise, Punkte
src/input.js       Touch und Tastatur
src/karte.js       Die feste Karte: Küste, Gegenden, Städte, Dörfer, Straßennetz, Bauplätze, besondere Orte, Stege
src/world.js       Baut die Karte stückweise rund um den Spieler auf und räumt sie wieder ab
src/biomes.js      Farben der Gegenden und was dort steht
src/haeuser.js     Häuser, Hochhäuser, Kirchen, Tankstellen und die 14 besonderen Orte
src/props.js       Bäume, Zäune, Schanzen und andere kleine Dinge
src/models.js      Klötzchen-Modelle für Fahrzeuge, Hubschrauber, Ufos und Figuren
src/physics.js     Fahrverhalten, Zusammenstöße, Sprünge
src/player.js      Auto, zu Fuß, Ein- und Aussteigen, Schwimmen
src/weg.js         Wege zu Fuß um Hindernisse herum und die gestrichelte Linie
src/fahrhirn.js    Vorausdenken beim Lenken: So fahren die Verfolger um Hindernisse
src/enemies.js     Verfolger und ihr Verhalten, Straßensperren
src/attacks.js     Rot markierte Einschläge
src/people.js      Polizisten und Passanten zu Fuß
src/pickups.js     Münzen und Power-ups
src/traffic.js     Normaler Verkehr, geparkte Autos und Boote
src/minimap.js     Kleine und große Karte
src/effects.js     Staub, Trümmer, Explosionen, Reifenspuren
src/audio.js       Motor, Sirenen, Crashs, Musik
src/ui.js          Anzeige und Menüs
src/garage.js      Garage, Figuren, Missionen
src/studio.js      Kleine Bühne für das drehende Auto in der Garage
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
- Zu Fuß läuft die Figur von allein entlang einer gestrichelten, fast durchsichtigen Linie zum nächsten Fahrzeug und steigt dort ein. Wer lenkt, übernimmt selbst. Beide Seiten bedeuten stehen bleiben.
- Unten rechts ein durchsichtiger Tür-Knopf (tippbar auf mindestens 64 px): im Auto aussteigen, zu Fuß einsteigen. Zu Fuß erscheint er, wenn ein Fahrzeug in Reichweite ist. Der Knopf darf nicht gleichzeitig lenken.
- Die kleine Karte antippen öffnet die große Karte und hält das Spiel an.
- Knöpfe reagieren schon beim Aufsetzen des Fingers. Hinter Menüseiten wird die Welt nicht gezeichnet, damit jede Seite sofort da ist.
- Tastatur: A/D oder Pfeile lenken, S bremst, E ist die Tür, P ist Pause, M ist die Karte.
- `touch-action: none`, kein Zoom, keine Textauswahl, `env(safe-area-inset-*)` beachten.
- Tippen im Startbild startet die Fahrt sofort. Nach dem Ende startet ein Tipp direkt neu.

## Aussehen

- Bunte 3D-Klötzchen, kräftige flache Farben, klare Schatten. Auch Staub, Wasserspritzer und Trümmer sind Würfel.
- Kamera fest von schräg oben, kleiner Blickwinkel, sodass es fast isometrisch wirkt. Sie folgt dem Spieler und schaut etwas in Fahrtrichtung voraus. Sie dreht sich nicht mit.
- Im Bild sind quer etwa 90 bis 100 Meter Welt zu sehen (ein Auto ist etwa 4 m lang).
- Abseits der Straße zieht jedes Auto eine lange Staubspur. Das ist wichtig für das Tempogefühl.
- Hinter Häusern sieht man vom Spieler einen weißen und von Verfolgern einen roten Umriss.
- Anzeige so sparsam wie möglich: oben links kleine Karte, Punkte, Geld und bis zu zwei Power-ups. Oben Mitte sechs Sterne, der nächste füllt sich langsam. Oben rechts Pause. Keine Anzeige für den Zustand des Autos, den sieht man am Qualm. Herzen nur zu Fuß.
- Menüs schlank: wenig Text, keine großen Kästen, ruhige Flächen.

## Welt

Eine feste, große Insel mit Meer und kleinen Inseln, für alle Runden gleich. Nur der Startplatz und die Münzen wechseln. Alles entsteht rechnerisch in `src/karte.js`, dort stehen auch Namen und Lage der Orte. Etwa 5 mal 3 Kilometer, rund 60 km geschwungene Straßen ohne Raster.

| Gegend | Inhalt | Besonderheit |
|---|---|---|
| Städte: Klotzburg, Möwenhafen, Staubstadt, Flockenheim | Hochhäuser, Plätze, Parks, Parkplätze, Brücken | viel Verkehr |
| Wüste im Osten | Felsen, Kakteen, Ölpumpen, Hütten | freie Fläche, viel Staub |
| Land in der Mitte und im Westen | 10 Dörfer auf der ganzen Insel, Höfe, Äcker, Wald, Seen | viele zerstörbare Zäune |
| Schnee im Norden | Tannen, Hütten, zugefrorene Seen | Eis ist sehr rutschig |
| Meer | Stege, Inseln, Felsen, Boote | nur mit Boot, Badewanne oder schwimmend |

- Übergänge zwischen den Gegenden sind weich, Ufer und Farbkanten laufen glatt.
- Häuser und große Felsen sind fest. Bäume, Zäune, Laternen, Kakteen zerbrechen, kosten Tempo und geben 1 Punkt.
- Autos versinken im Wasser. Der Spieler schwimmt dann zu Fuß weiter. Verfolger können ebenfalls hineinfallen.
- An Stegen und auf See gibt es Boote zum Umsteigen. Auf dem Wasser jagen Polizeiboote.
- Sprungschanzen am Straßenrand und auf Feldern.
- 14 besondere Orte abseits der Straßen. Ein gelber Stern auf der kleinen Karte zeigt zum nächsten noch nicht entdeckten. An fünf davon steht ein besonderes Fahrzeug, vier gehören einem danach für immer.
- Hochhäuser stehen nur dort, wo sie keine Straße verdecken (`sight` in karte.js).

## Spielablauf

**Punkte:** bis zu 9 pro Sekunde, aber nur auf Gelände, auf dem man in den letzten 100 Sekunden noch nicht war. Im Kreis fahren bringt nichts. Dazu Bonus für zerstörte Verfolger, Sprünge (20), Drifts (nach Dauer), Zerstörung und neu entdeckte Orte (100). Mehrere Verfolger kurz hintereinander geben einen Multiplikator.

**Fahndungssterne:** hängen an den Punkten. Ein neuer Stern springt einfach auf, ohne Text.

| Sterne | ab Punkte | Neu dabei |
|---|---|---|
| 1 | 0 | Streifenwagen, der erste sofort |
| 2 | 800 | mehr Streifen, Hubschrauber beobachtet, Straßensperren |
| 3 | 1500 | schwere Einsatzwagen, die einkesseln |
| 4 | 2400 | Militär-Geländewagen, bewaffneter Hubschrauber |
| 5 | 3600 | Panzer, schnellere Angriffe |
| 6 | 5200 | Ufos mit Fangstrahl, mehr von allem |

- Verfolger sind immer schneller als der Spieler, egal welches Auto er fährt, auch mit Turbo. Jeder spielt mehrere Lenkwege eine Sekunde voraus (`src/fahrhirn.js`), bremst vor Häusern und fährt um Autos herum. Sie teilen sich auf: von hinten rammen, von der Seite abdrängen, vorbeiziehen und ausbremsen. Mit jedem Stern kesseln sie öfter ein. Los wird man sie in engen Kurven, bei Gegenverkehr und im Wasser.
- Der Anfang ist gnädig: Bei einem Stern sind es höchstens drei Streifen, und Rammstöße tun weniger als halb so weh (`weh` in config.js).
- Sie fahren auf die vorausberechnete Position des Spielers, weichen Hindernissen meist aus und setzen zurück, wenn sie feststecken. Sie lenken etwas schlechter als der Spieler, damit enge Kurven sie abschütteln.
- Verfolger erscheinen außerhalb des Bildes, nie direkt vor dem Spieler.
- Angriffe aus der Luft und von Panzern werden mindestens 1,2 Sekunden vorher am Boden rot markiert.

**Ende der Runde:**

- **Geschnappt:** nur wenn einen Polizisten zu Fuß festhalten, bis der Balken voll ist. Schnelles Tippen links und rechts reißt einen los, jedes Mal braucht es einen Tipp mehr. Eine Streife, die nur daneben steht, beendet die Runde nie.
- **Rausgezogen (noch kein Ende):** Sobald das Auto langsam ist oder steht, steigen Polizisten aus, rennen zur Tür und ziehen. Ist der Balken voll, steht man auf der Straße, die Polizisten liegen kurz am Boden, und man kann weglaufen. Losfahren schüttelt sie ab.
- **Schrott:** Das Auto hat keinen Zustand mehr. Ab 35 % qualmt es, dann lohnt sich das Umsteigen.
- **Ausgeknockt:** zu Fuß keine Herzen mehr.

**Zu Fuß:** Aussteigen geht jederzeit. Einsteigen geht in jedes langsame oder stehende Fahrzeug, auch in Einsatzfahrzeuge, Boote und den normalen Verkehr. Die Fahrer rennen weg. Polizisten steigen ebenfalls aus. Im Wasser können sie nicht folgen, nach etwa 8 Sekunden kommen dort aber Angriffe.

**Gewalt:** comichaft und kinderfreundlich. Kein Blut. Menschen springen zur Seite oder sind kurz benommen.

**Power-ups:** Reparatur, Schild (6 s), Turbo (4 s), Störsender (stoppt Verfolger 4 s). Höchstens zwei gleichzeitig aktiv.

## Fahrzeuge

Jedes hat Tempo, Lenkung, Zustand und Gewicht und fährt sich spürbar anders. Namen und Aussehen sind eigene Erfindungen. Gesperrte Fahrzeuge erscheinen als schwarze Silhouette.

- **Normal:** Knubbel (Startauto), Familienkutsche, Pritsche, Gelbe Eile (Taxi), Paketblitz
- **Sport:** Donnerbolzen, Dünenfloh (Buggy), Flachmann, Zitronenpfeil (Rennwagen)
- **Brummer:** Linie 13 (Bus), Müllmops, Löschzug, Stampfer (Monstertruck), Eiswagen
- **Verrückt:** Badewanne (fährt auch auf Wasser), Toaster, Wurstmobil, Rennsofa, Goldesel, Schneeflitzer
- **Boote** (nur auf der Karte zu finden, nicht in der Garage): Flitzwelle, Krabbenkutter, Dicke Bertha (Frachter), Riesenente

Freischalten nur auf drei Wegen: gezielt mit Spielgeld kaufen (100 bis 900), durch Missionen (Badewanne, Toaster) oder an besonderen Orten (Wurstmobil am Grillplatz, Rennsofa im Wohnzimmer im Freien, Goldesel im Goldenen Tempel, Schneeflitzer am Eispalast).

- **Verbessern:** Motor, Lenkung, Panzerung, je 3 Stufen pro Auto.
- **Lackieren:** 8 Farben pro Auto, ohne Einfluss auf die Werte.
- **Figuren:** mindestens 8 eigene Figuren mit Lauftempo, Schwimmtempo und Herzen.
- **Missionen:** laufen über mehrere Runden, mit Fortschrittsbalken und Belohnung zum Abholen. Beispiele: 10 Verfolger zerstören, 10 km fahren, 15 Mal umsteigen, 3 Sterne holen, 5 km Boot fahren.

Richtwert: Eine normale Runde bringt 40 bis 80 Spielgeld.

## Ton

Motor (Tonhöhe nach Tempo), Sirenen (Lautstärke nach Abstand), Crashs, Explosionen, Geld und eine eigene, treibende Musikschleife. Musik und Geräusche getrennt abschaltbar. Ton erst nach der ersten Berührung starten, wegen iPhone.

## Bestenliste (Supabase)

- Gespeichert werden nur Spitzname (3 bis 14 Zeichen), Punkte, Sterne, Fahrzeug und Zeitpunkt. Keine E-Mail, keine Anmeldung, keine Gerätekennung.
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
2. **Jagd:** alle Sterne, Hubschrauber, Sperren, Panzer, Ufos, Geschnappt-Balken.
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
- Für Tests `?stufe=4` (Sterne), `?seed=123` und `?biom=wueste` unterstützen. Runden mit Testparametern kommen nie in die Bestenliste.
- Nach dem Push prüfen, dass die GitHub-Pages-Seite wirklich lädt.

## Stand

- [ ] Etappe 1: Fahrgefühl. Gebaut, die Rückmeldung der Nutzerin zum Fahren steht noch aus (sie wollte trotzdem alles fertig gebaut haben)
- [x] Etappe 2: Jagd
- [x] Etappe 3: Zu Fuß
- [x] Etappe 4: Welt
- [x] Etappe 5: Sammeln
- [x] Etappe 6: Ton und Feinschliff
- [x] Etappe 7: Veröffentlichen. Die Angaben im Impressum fehlen noch, nur die Nutzerin kann sie nennen
- [x] Umbau in Version 0.9.0 nach Rückmeldung der Nutzerin: feste große Karte, Boote, 6 Sterne, schlauere Polizei, lockere Lenkung, neue Figur, schlankes Menü. Rückmeldung vom Handy steht noch aus
- [x] Version 0.9.1 nach Rückmeldung der Nutzerin: leichterer Anfang, Polizei immer schneller und mit Vorausdenken, Polizisten ziehen einen aus dem Auto statt dass man sofort verliert
- [ ] Etappe 8: Bestenliste. Gebaut und mit nachgestelltem Server getestet, aber ausgeschaltet. Es fehlt die Zustimmung der Nutzerin zum Supabase-Projekt, danach weiter mit `supabase/README.md`
