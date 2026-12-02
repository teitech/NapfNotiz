# CLAUDE.md

NapfNotiz: selbst gehostete PWA (Deutsch) für Futter-Vorlieben von Tieren und Vorsorge-Erinnerungen. Next.js 16 (App Router, vor Next-Code `node_modules/next/dist/docs/` lesen), Postgres 17 mit Drizzle, Better Auth, next-intl. Öffentliches AGPL-Repo: keine privaten Daten oder Geheimnisse committen.

## Befehle
- `npm run typecheck`, `npm run build`, `npm test`
- Integrationstests: `TEST_DATABASE_URL=postgres://… npm test` (Datenbank wird geleert). Ohne die Variable werden sie übersprungen.
- Schema: `src/db/schema.ts` ändern, `npm run db:generate`, Migration in `drizzle/` mit committen. Sie läuft beim Start.

## Regeln
- **Rechte:** Jede Seite, Server Action und API-Route prüft selbst (`src/lib/guard.ts`: `requireUser`, `requireEditor`, `requireAdmin`, `currentUser`). Das Layout reicht nicht.
- **2FA ist Pflicht:** `disabledPaths` in `src/lib/auth.ts` hält Better-Auth-Wege zu, mit denen man sie umgehen könnte. Bei Updates von Better Auth neue Endpunkte prüfen.
- `getAuth()` und `db` verbinden erst bei Benutzung, damit `next build` ohne `.env` läuft.
- **Texte** nur in `messages/de.json`. Mails nutzen `mailT()`, weil der Erinnerungslauf keine Anfrage hat.
- `food_ratings` nur anhängen, die neueste Bewertung gilt. Barcodes immer durch `normalizeBarcode`.
- **Vorsorge:** keine Intervalle oder medizinischen Empfehlungen vorgeben.
- **Offline:** `public/sw.js` speichert nur `/offline` und Programmdateien. `/api/offline` bleibt schmal (keine Notizen, Fotos, Vorsorge). Beim Ändern der Cache-Logik `CACHE` hochzählen.
- **Neue Datenfelder** auch in `src/lib/transfer.ts` (Export, Import-Schema, ggf. `VERSION`) aufnehmen.
- `public/zxing/zxing_reader.wasm` muss zur Version von `zxing-wasm` passen (bei Updates neu kopieren, ein Test prüft es).
- Container ist schreibgeschützt und läuft als Nutzer 10001.
