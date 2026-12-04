<p align="center"><img src="public/icons/icon-192.png" alt="NapfNotiz" width="120"></p>

# NapfNotiz

> ⚠️ **Privates Projekt, Nutzung auf eigene Gefahr.** NapfNotiz entsteht als privates Projekt mit KI-gestützter Entwicklung (Vibe-Coding). Es gibt keine Garantie und keinen Support. Vor dem produktiven Einsatz bitte Sicherheit und Datensicherung selbst prüfen.

NapfNotiz merkt sich, welches Tier welches Futter mag: Barcode scannen und sofort nachsehen, auch ohne Netz im Laden. Dazu erinnert es per E-Mail an Impfungen und Vorsorge. Gedacht für Homelabs und Familien, läuft mit Docker Compose.

## Screenshots

<p align="center">
  <img src="docs/screenshots/start.png" alt="Startseite mit anstehender Vorsorge" width="200">
  <img src="docs/screenshots/scan.png" alt="Ergebnis nach dem Scannen: Bewertung je Tier" width="200">
  <img src="docs/screenshots/futter-dunkel.png" alt="Futterliste im Dunkelmodus" width="200">
  <img src="docs/screenshots/tier-dunkel.png" alt="Tier mit Vorsorge im Dunkelmodus" width="200">
</p>
<p align="center"><sub>Start · Scan-Ergebnis · Futterliste · Tier mit Vorsorge (mit erfundenen Demo-Daten)</sub></p>

## Funktionen

- Barcode-Scan mit der Handykamera (EAN, UPC), Auswertung auf dem Gerät
- Bewertung je Tier: lecker, essbar, eklig, mit Notiz und Verlauf
- Mehrere Barcodes pro Sorte (Einzeldose, 6er-Pack)
- Unbekannte Barcodes auf Wunsch bei [Open Pet Food Facts](https://world.openpetfoodfacts.org) nachschlagen (abschaltbar)
- Hund, Katze, Kleintiere, Vögel und andere Tierarten
- Impfungen und Vorsorge mit Fälligkeiten und Erinnerungsmails (Standard: 30, 7 und 1 Tag vorher, einmal bei Überfälligkeit)
- Nachsehen ohne Verbindung, installierbar auf dem Home-Bildschirm (PWA)
- Ein Haushalt pro Instanz, Konten per Einladung, Rollen Admin, Mitglied und Nur Lesen
- Pflicht-Zwei-Faktor (TOTP) mit Wiederherstellungscodes, Passkeys, vertraute Geräte für 30 Tage
- Import und Export als ZIP mit JSON, CSV und Fotos
- Keine Tracker. Deutsch, vorbereitet für weitere Sprachen. Dark Mode

NapfNotiz gibt keine medizinischen Empfehlungen. Welche Abstände richtig sind, weiß deine Tierarztpraxis.

## Installation

Du brauchst Docker mit Compose und einen Reverse Proxy mit **HTTPS**. Ohne HTTPS funktionieren Kamera, Passkeys und Offline-Modus nicht.

```bash
git clone https://github.com/teitech/NapfNotiz.git
cd NapfNotiz
cp .env.example .env
```

In der `.env` mindestens `SECRET_KEY`, `POSTGRES_PASSWORD` und `BASE_URL` eintragen, dann:

```bash
docker compose up -d
```

Um das Image selbst zu bauen, in `docker-compose.yml` das `#` vor `build: .` entfernen und `docker compose up -d --build` verwenden.

Die App lauscht auf `127.0.0.1:3000`. Beispiele für den Proxy: [docs/reverse-proxy.md](docs/reverse-proxy.md). Beim ersten Aufruf entsteht das Admin-Konto. Ist die Instanz schon vorher öffentlich erreichbar, setze `SETUP_TOKEN`.

**Aktualisieren:** vorher sichern, dann `docker compose pull && docker compose up -d`. Die Datenbank wird beim Start angepasst.

## Sicherung

Alles, auch die Fotos, liegt in der Postgres-Datenbank. Dazu gehört der `SECRET_KEY` aus der `.env`. Anleitung mit Rücksicherung: [docs/backup.md](docs/backup.md).

## Ausgesperrt?

- **Passwort vergessen:** „Passwort vergessen?“ (mit SMTP), oder ein Admin erzeugt in der Verwaltung einen Link.
- **Handy verloren:** Wiederherstellungscode verwenden, oder ein Admin setzt die 2FA zurück.
- **Einziger Admin ohne Codes:** 2FA am Server zurücksetzen (Adresse anpassen):

```bash
docker compose exec db psql -U napfnotiz -d napfnotiz -c "with u as (update \"user\" set two_factor_enabled = false where email = 'ich@example.de' returning id), p as (delete from passkey where user_id in (select id from u)), s as (delete from session where user_id in (select id from u)) delete from two_factor where user_id in (select id from u)"
```

## Datenschutz

- Beim Nachschlagen überträgt der Server nur den Barcode an Open Pet Food Facts. Abschalten: Verwaltung, Einstellungen.
- Auf dem Gerät liegen für den Offline-Modus nur Tiernamen, Tierart, Futter, Barcodes und aktuelle Bewertungen. Beim Abmelden werden sie gelöscht. Wird ein Konto gesperrt, geschieht das erst, wenn das Gerät wieder online ist.
- Aus Fotos werden Aufnahmedaten wie der Standort entfernt.

## Entwicklung

```bash
npm ci
npm test
```

Die Integrationstests brauchen ein leeres Postgres (**wird geleert**): `TEST_DATABASE_URL=postgres://… npm test`. Schema ändern: `src/db/schema.ts` bearbeiten, dann `npm run db:generate`.

## Lizenz

[AGPL-3.0](LICENSE). Produktdaten von Open Pet Food Facts stehen unter der [ODbL](https://opendatacommons.org/licenses/odbl/1.0/). Wer exportierte Daten mit solchen Einträgen veröffentlicht, muss diese Lizenz beachten. Betroffene Futter sind im Export mit `"source": "opff"` markiert.
