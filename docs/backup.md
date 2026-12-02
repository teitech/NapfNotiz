# Sicherung und Rücksicherung

Wichtig sind zwei Dinge: die **Datenbank** (mit Fotos) und die **`.env`** (mit `SECRET_KEY`). Bewahre sie getrennt auf.

## Ganze VM oder Container sichern (z. B. Proxmox)

Ein Snapshot des ganzen Systems ist für Postgres wie ein Stromausfall: Es stellt sich beim Start selbst wieder her. Das gilt nur, wenn das gesamte Datenbank-Volume **zum selben Zeitpunkt** gesichert wird. Einzelne Dateien aus dem laufenden Volume zu kopieren, reicht nicht.

## Mit pg_dump

```bash
docker compose exec -T db pg_dump -U napfnotiz -Fc napfnotiz > napfnotiz-$(date +%F).dump
```

## Rücksicherung

**Ersetzt alle vorhandenen Daten.** Für den Umzug vorher auf dem neuen Server dieselbe `.env` anlegen und `docker compose up -d db` ausführen.

```bash
docker compose stop napfnotiz
docker compose exec -T db dropdb -U napfnotiz --if-exists napfnotiz
docker compose exec -T db createdb -U napfnotiz napfnotiz
docker compose exec -T db pg_restore -U napfnotiz -d napfnotiz --exit-on-error < napfnotiz-2026-12-02.dump
docker compose up -d
```

## Export in der App

Der ZIP-Export unter „Verwaltung“ enthält keine Konten. Er eignet sich für Umzug und Einsicht, ersetzt aber keine Sicherung.
