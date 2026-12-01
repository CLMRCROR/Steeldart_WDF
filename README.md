# Steel Darts – Foglio partita Campionato a Squadre

App per gestire il foglio partita del **Campionato Italiano a Squadre – Disciplina Steel Darts FIGeST**
da telefono o tablet. È una **PWA**: si installa dal browser ("Aggiungi a schermata Home") e funziona
**completamente offline**; i dati restano sul dispositivo (IndexedDB).

## Funzioni

- **Campionati**: nome, tipo (regionale, nazionale, altro), stagione, regione/fase, gironi e regole dei
  punti in classifica (punti per vittoria/sconfitta, default 2–0, oppure somma dei punti del foglio partita).
- **Squadre e giocatori**: ogni squadra è iscritta a un campionato e a un girone; anagrafica giocatori
  con nome e numero di tessera (facoltativo).
- **Utenti e ruoli** (sezione Profilo): organizzatori (di tutti i campionati o di uno solo) e capitani
  (legati alla squadra e, se vuoi, al giocatore della rosa), ognuno con la propria email.
  - organizzatore: gestisce campionati, squadre, utenti e partite; convalida e riapre i risultati;
  - capitano: gestisce la rosa della propria squadra, crea e compila le partite della propria squadra,
    conferma o contesta il risultato;
  - pubblico: sola lettura.
  Finché non c'è il server si sceglie in Profilo chi sta usando il dispositivo («Amministratore locale»
  ha tutti i permessi); con il server l'accesso sarà con codice via email (vedi `docs/autenticazione.md`).
- **Conferma del risultato** (scheda Foglio), al posto delle firme: conferma del capitano A e del
  capitano B, poi convalida dell'organizzatore. Dopo la prima conferma la partita è bloccata; chi ha
  confermato può ritirare la conferma, il capitano avversario può contestare (con motivazione),
  l'organizzatore può riaprire. Le conferme compaiono anche sul foglio stampato. Nel campionato si può
  scegliere di contare in classifica solo le partite convalidate.
- **Partita**: si crea dentro un campionato; si scelgono solo squadre iscritte (dello stesso girone);
  fase regionale e girone vengono compilati in automatico.
- **Classifiche** per campionato e girone:
  - squadre: punti, giocate, vinte, perse, punti partita fatti/subiti, legs, con spareggi per differenza
    punti partita, differenza legs, legs vinte (contano le partite concluse);
  - giocatori: ordinabile per incontri vinti, % vittorie, media, % di chiusura o differenza legs,
    filtrabile per blocco (singoli, doppi, team o solo individuali) e per numero minimo di incontri.
- **Formazioni** con verifica delle regole in tempo reale:
  - 3 singoli, 3 doppi, team A1–A3 / B1–B3, 2 riserve;
  - un giocatore può essere schierato in **massimo 2 blocchi** (singoli, doppi, team),
    quindi ogni squadra schiera **da 6 a 12 giocatori**;
  - un giocatore non può occupare due posizioni nello stesso blocco;
  - le riserve devono essere diverse dai titolari.
  Nei menu i giocatori non utilizzabili in una posizione sono disabilitati con il motivo.
- **Risultati** con inserimento rapido a un tocco (4-0 … 0-4 per i best of 7, 2-0 … 0-2 per i best of 3).
- **Sostituzioni**: le riserve possono entrare in qualsiasi partita; nel blocco team la sostituzione
  può valere anche per le partite successive della stessa posizione. Il limite dei 2 blocchi vale
  anche per le riserve entrate in campo.
- **Punteggi automatici**:
  - singoli e doppi: 1 punto per incontro vinto;
  - team (9 incontri): 9:0, 8:1, 7:2 → 3-0; 6:3, 5:4 → 2-1;
  - risultato finale su 9 punti e totale legs.
- **Segnapunti 501 double out** per ogni incontro (pulsante «Segnapunti 501» nella scheda Risultati):
  - tastierino con inserimento del punteggio della visita, punteggi rapidi (26, 41, 45, 60, 81, 85, 100, 140, 180),
    «Chiusura», «Sballato», «No score» e annulla visita (anche dopo una chiusura);
  - controllo dei punteggi impossibili (es. 179) e delle sballate (oltre il residuo, residuo 1, chiusure impossibili come 169);
  - suggerimento di chiusura (es. 170 → T20 T20 Bull) e richiesta delle freccette usate per chiudere;
  - richiesta delle **freccette tirate al doppio** solo quando il residuo lo permetteva
    (fino a 3 se si è già su un doppio, 2 se serve una freccia di preparazione, 1 se ne servono due);
  - alternanza automatica di chi inizia la leg, scelta di chi inizia e, nei doppi, dell'ordine di tiro;
  - il risultato in legs viene riportato automaticamente sul foglio partita;
  - schermo sempre acceso e, su tablet orizzontale, lavagna con lo storico delle visite.
- **Statistiche per giocatore**: media a 3 freccette, media first 9, **percentuale di chiusura**
  (chiusure riuscite ÷ freccette tirate al doppio), 180, 140+, 100+, chiusura più alta,
  leg migliore, legs e incontri vinti. Per partita (scheda «Medie»), per squadra e generali
  (sezione «Classifiche» → Giocatori). Nei doppi ogni visita è attribuita a chi ha tirato.
- **Foglio partita** stampabile / salvabile in PDF, con la stessa struttura del modulo cartaceo.
- **Backup**: esportazione/importazione JSON (condivisibile da telefono) per non perdere i dati o
  spostarli su un altro dispositivo.

## Sviluppo

```bash
npm install
npm run dev        # server di sviluppo (accessibile anche dal telefono sulla stessa rete)
npm test           # test delle regole (vitest)
npm run build      # build di produzione in dist/
npm run preview    # prova la build (service worker incluso)
```

Struttura:

- `src/domain/permissions.ts`, `src/domain/approval.ts` – ruoli, permessi e conferme (saranno usati
  identici anche dal server)
- `src/domain/` – modello dati, regole del foglio partita, logica 501 (`darts.ts`) e statistiche (`stats.ts`), tutto testato
- `src/db.ts` – database locale (Dexie / IndexedDB) e backup
- `src/pages/` – schermate

## Server su Cloudflare

- Database **D1** (SQLite): schema in `server/migrations`, conversione dati in `server/src/rows.ts`,
  documentazione in [`docs/database-d1.md`](docs/database-d1.md).
- Accesso con codice via email (Resend): [`docs/autenticazione.md`](docs/autenticazione.md).

### Piano

Il modello dati è già predisposto per la sincronizzazione: ID UUID generati sul dispositivo,
`updatedAt` su ogni record e cancellazioni logiche (`deleted`). L'idea è:

- **Cloudflare Pages** per pubblicare la PWA (`dist/`);
- **Cloudflare Workers** come API (`/api/sync`) con **D1** come database;
- sincronizzazione "last write wins" per record, riusando la stessa logica di fusione dell'importazione backup.
