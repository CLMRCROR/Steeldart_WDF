# Steel Darts – Foglio partita Campionato a Squadre

App per gestire il foglio partita del **Campionato Italiano a Squadre – Disciplina Steel Darts FIGeST**
da telefono o tablet. È una **PWA**: si installa dal browser ("Aggiungi a schermata Home") e funziona
**completamente offline**; i dati restano sul dispositivo (IndexedDB).

## Funzioni

- **Squadre e giocatori**: anagrafica con nome e numero di tessera (facoltativo).
- **Partita**: fase regionale, girone, data, giornata, squadre, capitani.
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

- `src/domain/` – modello dati e regole del foglio partita (indipendenti dall'interfaccia, testati)
- `src/db.ts` – database locale (Dexie / IndexedDB) e backup
- `src/pages/` – schermate

## Prossimo passo: server su Cloudflare

Il modello dati è già predisposto per la sincronizzazione: ID UUID generati sul dispositivo,
`updatedAt` su ogni record e cancellazioni logiche (`deleted`). L'idea è:

- **Cloudflare Pages** per pubblicare la PWA (`dist/`);
- **Cloudflare Workers** come API (`/api/sync`) con **D1** come database;
- sincronizzazione "last write wins" per record, riusando la stessa logica di fusione dell'importazione backup.
