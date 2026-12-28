# Online-Bestenliste

Im Spiel ist die Bestenliste ausgeschaltet, solange `ONLINE` in `src/config.js` leer ist.

## Einschalten

Ein Projekt darf erst angelegt werden, wenn die Nutzerin zugestimmt hat (siehe `CLAUDE.md`).

1. Eigenes Supabase-Projekt anlegen, Region Frankfurt (`eu-central-1`). Nicht in ein vorhandenes Projekt mischen.
2. `migrations/20261228190000_bestenliste.sql` anwenden.
3. Funktion `eintragen` veröffentlichen, mit `verify_jwt = false` (steht in `config.toml`). Sie ist absichtlich öffentlich und prüft jeden Eintrag selbst.
4. Adresse und öffentlichen Schlüssel (`sb_publishable_…`) in `src/config.js` bei `ONLINE` eintragen. Der geheime Schlüssel (`sb_secret_…` oder `service_role`) gehört nie ins Repository.
5. In `datenschutz.html` den Abschnitt „Online-Bestenliste“ durch den Text unten ersetzen. Vorher muss im Impressum ein Kontakt stehen, sonst kann niemand eine Löschung verlangen.
6. Version in `src/config.js` und `sw.js` erhöhen, Probefahrt laufen lassen, veröffentlichen.
7. Prüfen: Supabase-Hinweise zur Sicherheit ansehen, einmal eintragen, den Testeintrag wieder löschen.

### Text für die Datenschutzseite

> Wenn du nach einer Runde auf „Eintragen“ tippst, werden dein Spitzname, deine Punkte, deine Sterne, das Fahrzeug und der Zeitpunkt gespeichert und sind für alle sichtbar. Bitte verwende keinen echten Namen. Die Spielzeit wird nur zur Prüfung übertragen und nicht gespeichert.
>
> Die Liste liegt bei Supabase auf einem Server in Frankfurt. Beim Eintragen und beim Ansehen der Liste überträgt dein Gerät seine IP-Adresse an Supabase. Gegen Massen-Einträge merkt sich der Server die IP-Adresse kurz im Arbeitsspeicher, sie wird nicht zusammen mit deinem Eintrag gespeichert.
>
> Du möchtest einen Eintrag löschen lassen? Schreib uns Spitzname und Punktzahl, der Kontakt steht im Impressum.

## Was geprüft wird

Länge, erlaubte Zeichen, Schimpfwörter, Häufigkeit und ob Punkte, Sterne und Spielzeit zusammenpassen. Die Spielzeit meldet das Handy selbst. Wer sich auskennt, kann also immer noch schummeln, nur nicht mehr mit beliebigen Zahlen.

Einen Eintrag löschen: im Supabase-Tabelleneditor in `bestenliste` die Zeile entfernen.
