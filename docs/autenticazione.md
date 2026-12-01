# Accesso con codice via email (fase 2 – Cloudflare + Resend)

Questo documento descrive come funzionerà il login quando l'app comunicherà con il server.
La parte locale è già pronta: utenti con email e ruolo (`AppUser`), permessi in
`src/domain/permissions.ts` e conferme delle partite in `src/domain/approval.ts`.

## Componenti

| Pezzo | Servizio |
| --- | --- |
| App (PWA) | Cloudflare Pages |
| API (`/api/*`) | Cloudflare Worker |
| Dati (campionati, squadre, utenti, partite, sessioni) | Cloudflare D1 |
| Invio email con il codice | Resend (API HTTP) |

Segreti del Worker: `RESEND_API_KEY` (impostato con `wrangler secret put`, mai nel codice).
Su Resend va verificato il dominio mittente (record DNS SPF/DKIM), ad es. `noreply@tuodominio.it`.

## Flusso

1. **Richiesta codice** – `POST /api/auth/request { email }`
   - il Worker cerca l'utente in D1 per email (minuscole); se non esiste risponde comunque `200`
     (non rivela quali email sono registrate);
   - genera un codice di 6 cifre e un token per il link diretto; ne salva **solo l'hash**
     (SHA-256) con scadenza 10 minuti e contatore tentativi;
   - invia l'email via Resend (`POST https://api.resend.com/emails`) con il codice e il link
     `https://app/#/accesso?token=…`.
2. **Verifica** – `POST /api/auth/verify { email, code }` oppure `{ token }`
   - massimo 5 tentativi per codice, poi va richiesto di nuovo;
   - se corretto: crea una **sessione** (token casuale di 32 byte, in D1 solo l'hash, scadenza
     90 giorni) e la restituisce insieme all'utente (ruolo, squadra, campionato).
3. **Uso** – l'app salva il token sul dispositivo e lo invia in `Authorization: Bearer …`.
   `POST /api/auth/logout` revoca la sessione; l'organizzatore può revocare le sessioni di un utente.

Limiti anti-abuso: massimo ~5 richieste di codice per email ogni ora e per IP
(Cloudflare Rate Limiting o contatore in D1).

## Permessi lato server

Il Worker importa **lo stesso** `src/domain/permissions.ts` usato dall'app: ogni modifica
ricevuta viene ricontrollata (`canEditMatch`, `canConfirm`, `canValidate`, `canEditRoster`…)
con l'utente della sessione. L'app nasconde i pulsanti, ma è il server a decidere.

- Le firme (`approval.A/B/validated`) vengono riscritte dal server con utente e ora del server:
  il dispositivo non può firmare a nome di altri.
- Una partita confermata o convalidata viene rifiutata se arriva modificata (`isLocked`).

## Offline

Il login richiede rete una sola volta. Poi il capitano può compilare la partita senza
connessione: le modifiche restano sul dispositivo e vengono inviate alla prima connessione.
Se nel frattempo la sessione è scaduta, l'app chiede un nuovo codice prima di inviare.

## Cosa cambia nell'app

- La scelta «Chi sta usando l'app» in Profilo viene sostituita da **Accedi** (email → codice).
- L'«Amministratore locale» sparisce: il primo organizzatore viene creato sul server
  (ad es. con uno script `wrangler d1 execute`).
- Senza accesso l'app resta consultabile in sola lettura (classifiche e risultati).
