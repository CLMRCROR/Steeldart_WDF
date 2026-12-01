# Database sul server: Cloudflare D1

D1 è il database SQL di Cloudflare, basato su **SQLite**. Lo schema è in
[`server/migrations/0001_schema_iniziale.sql`](../server/migrations/0001_schema_iniziale.sql)
e la conversione tra gli oggetti dell'app e le righe delle tabelle in
[`server/src/rows.ts`](../server/src/rows.ts).

## Dal database del telefono a D1

Sul dispositivo l'app usa IndexedDB (oggetti JSON). Lo schema D1 ricalca gli stessi oggetti:

| App (`src/domain/types.ts`) | Tabella D1 | Note |
| --- | --- | --- |
| `Championship` | `championships` | `gironi` in JSON, regole classifica in colonne |
| `Team` | `teams` | `championship_id` → `championships` |
| `Player` | `players` | `team_id` → `teams` |
| `AppUser` | `users` | email unica tra gli utenti attivi, capitano obbligatoriamente con squadra |
| `Match` | `matches` | intestazione in colonne, foglio completo nella colonna JSON `detail` |
| — | `auth_codes`, `sessions` | accesso con codice via email (vedi [autenticazione](autenticazione.md)) |

### Perché la partita ha una colonna JSON

Formazioni, 15 incontri, legs e visite del segnapunti formano un unico foglio che si modifica
e si conferma tutto insieme. Tenerlo in `detail` significa:

- la partita si sincronizza in un solo passaggio, senza rischio di salvarne metà;
- nessuna differenza tra il formato del telefono e quello del server;
- le colonne normali (`championship_id`, squadre, `data`, `status`, `approval_state`,
  punti e legs di riepilogo) bastano per elenchi, filtri e classifiche;
- per analisi particolari D1 interroga comunque il JSON (`json_extract`, `json_each`), ad es.
  tutte le visite di un incontro: `json_each(detail, '$.games[0].legs[0].visits')`.

Le colonne di riepilogo (`points_a/b`, `legs_a/b`, `winner`, `approval_state`) sono calcolate dal
server con **lo stesso codice dell'app** (`matchTotals`, `approvalState`), quindi i numeri coincidono.

## Sincronizzazione

Ogni tabella ha tre colonne di servizio:

- `updated_at` – ora della modifica sul dispositivo: in caso di conflitto **vince la più recente**
  (l'UPSERT ignora una modifica più vecchia di quella salvata);
- `deleted` – cancellazione logica, così anche le eliminazioni arrivano agli altri dispositivi;
- `rev` – numero progressivo assegnato dal server a ogni scrittura (tabella `sync_counter`).
  Il dispositivo ricorda l'ultimo `rev` ricevuto e chiede solo `WHERE rev > ?`.

Flusso previsto (fase successiva):

1. `POST /api/sync/push` – il dispositivo invia i record modificati; il server controlla i
   permessi (`src/domain/permissions.ts`), riscrive le firme delle conferme e salva con un nuovo `rev`;
2. `GET /api/sync/pull?since=<rev>` – il dispositivo riceve tutto ciò che è cambiato dopo `rev`.

Gli UUID sono generati dai dispositivi, quindi si possono creare dati anche offline senza conflitti di id.

## Comandi

Una volta sola, per creare il database su Cloudflare (serve un account Cloudflare):

```bash
cd server
npx wrangler login
npx wrangler d1 create steeldart
```

Copiare il `database_id` restituito in `server/wrangler.jsonc`, poi applicare lo schema:

```bash
npx wrangler d1 migrations apply steeldart --remote
```

Per provare in locale (database simulato in `server/.wrangler`):

```bash
npx wrangler d1 migrations apply steeldart --local
npx wrangler d1 execute steeldart --local --command "SELECT name FROM sqlite_master WHERE type='table'"
```

Le modifiche future allo schema vanno in nuovi file `server/migrations/0002_….sql`
(mai modificare una migrazione già applicata).

## Test

`server/src/rows.test.ts` applica lo schema a un vero database SQLite (lo stesso motore di D1),
salva campionati, squadre, giocatori, utenti e una partita con segnapunti, sostituzioni e conferme,
e verifica che rileggendoli tornino **identici**. Controlla anche vincoli (email unica, chiavi
esterne, valori ammessi), la regola «vince la modifica più recente» e lo scarico per `rev`.
Lo schema è stato verificato anche con `wrangler d1 migrations apply --local`.
