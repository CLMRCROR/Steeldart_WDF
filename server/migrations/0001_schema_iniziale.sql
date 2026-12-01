-- Schema iniziale del database D1 (SQLite) di Steel Darts.
--
-- Convenzioni (uguali al database locale dell'app):
--   * id        TEXT    UUID generato dal dispositivo che crea il record
--   * updated_at INTEGER millisecondi (ora del dispositivo): vince la modifica più recente
--   * deleted   INTEGER 0/1, cancellazione logica (serve alla sincronizzazione)
--   * rev       INTEGER numero progressivo assegnato dal SERVER a ogni scrittura:
--               i dispositivi scaricano "tutto ciò che ha rev > ultimo rev visto"
--   * colonne JSON in TEXT (D1 supporta json_extract & co.)

-- ---------------------------------------------------------------------------
-- Contatore delle revisioni (una sola riga)
-- ---------------------------------------------------------------------------
CREATE TABLE sync_counter (
  id  INTEGER PRIMARY KEY CHECK (id = 1),
  rev INTEGER NOT NULL
);
INSERT INTO sync_counter (id, rev) VALUES (1, 0);

-- ---------------------------------------------------------------------------
-- Campionati
-- ---------------------------------------------------------------------------
CREATE TABLE championships (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  season          TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('regionale', 'nazionale', 'altro')),
  area            TEXT NOT NULL DEFAULT '',
  gironi          TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(gironi)),     -- es. ["A","B"]
  standings_mode  TEXT NOT NULL DEFAULT 'vittorie' CHECK (standings_mode IN ('vittorie', 'punti_partita')),
  standings_win   INTEGER NOT NULL DEFAULT 2,
  standings_loss  INTEGER NOT NULL DEFAULT 0,
  only_validated  INTEGER NOT NULL DEFAULT 0 CHECK (only_validated IN (0, 1)),
  updated_at      INTEGER NOT NULL,
  deleted         INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  rev             INTEGER NOT NULL
);
CREATE INDEX championships_rev ON championships (rev);

-- ---------------------------------------------------------------------------
-- Squadre e giocatori
-- ---------------------------------------------------------------------------
CREATE TABLE teams (
  id              TEXT PRIMARY KEY,
  championship_id TEXT REFERENCES championships (id),
  name            TEXT NOT NULL,
  girone          TEXT,
  updated_at      INTEGER NOT NULL,
  deleted         INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  rev             INTEGER NOT NULL
);
CREATE INDEX teams_championship ON teams (championship_id);
CREATE INDEX teams_rev ON teams (rev);

CREATE TABLE players (
  id          TEXT PRIMARY KEY,
  team_id     TEXT NOT NULL REFERENCES teams (id),
  name        TEXT NOT NULL,
  card_no     TEXT,                       -- tessera FIGeST
  updated_at  INTEGER NOT NULL,
  deleted     INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  rev         INTEGER NOT NULL
);
CREATE INDEX players_team ON players (team_id);
CREATE INDEX players_rev ON players (rev);

-- ---------------------------------------------------------------------------
-- Utenti (organizzatori e capitani): l'email è la chiave di accesso
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL,          -- salvata in minuscolo
  role            TEXT NOT NULL CHECK (role IN ('organizzatore', 'capitano')),
  championship_id TEXT REFERENCES championships (id),   -- organizzatore: NULL = tutti
  team_id         TEXT REFERENCES teams (id),           -- solo capitani
  player_id       TEXT REFERENCES players (id),
  updated_at      INTEGER NOT NULL,
  deleted         INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  rev             INTEGER NOT NULL,
  CHECK (role <> 'capitano' OR team_id IS NOT NULL)
);
-- email unica tra gli utenti attivi
CREATE UNIQUE INDEX users_email ON users (email) WHERE deleted = 0;
CREATE INDEX users_team ON users (team_id);
CREATE INDEX users_rev ON users (rev);

-- ---------------------------------------------------------------------------
-- Partite
--   Le colonne servono a filtrare/elencare; il foglio completo (formazioni,
--   incontri, legs e visite del segnapunti) è nella colonna JSON `detail`,
--   così una partita si sincronizza sempre tutta insieme.
-- ---------------------------------------------------------------------------
CREATE TABLE matches (
  id              TEXT PRIMARY KEY,
  championship_id TEXT REFERENCES championships (id),
  data            TEXT NOT NULL,          -- yyyy-mm-dd
  giornata        TEXT NOT NULL DEFAULT '',
  girone          TEXT NOT NULL DEFAULT '',
  fase_regionale  TEXT NOT NULL DEFAULT '',
  team_a_id       TEXT REFERENCES teams (id),
  team_a_name     TEXT NOT NULL DEFAULT '',
  team_b_id       TEXT REFERENCES teams (id),
  team_b_name     TEXT NOT NULL DEFAULT '',
  captain_a       TEXT,
  captain_b       TEXT,
  status          TEXT NOT NULL CHECK (status IN ('formazioni', 'in_corso', 'conclusa')),
  -- riepilogo calcolato dal server (stesso codice dell'app) per elenchi e classifiche
  points_a        INTEGER NOT NULL DEFAULT 0,
  points_b        INTEGER NOT NULL DEFAULT 0,
  legs_a          INTEGER NOT NULL DEFAULT 0,
  legs_b          INTEGER NOT NULL DEFAULT 0,
  winner          TEXT CHECK (winner IN ('A', 'B')),
  -- conferme: stato per i filtri, firme in JSON (scritte dal server)
  approval_state  TEXT NOT NULL DEFAULT 'in_corso'
                  CHECK (approval_state IN ('in_corso', 'da_confermare', 'attesa_A', 'attesa_B',
                                            'confermata', 'convalidata', 'contestata')),
  approval        TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(approval)),
  detail          TEXT NOT NULL CHECK (json_valid(detail)),   -- { A: {lineup}, B: {lineup}, games: [...] }
  created_by      TEXT REFERENCES users (id),
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  deleted         INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
  rev             INTEGER NOT NULL
);
CREATE INDEX matches_championship_data ON matches (championship_id, data);
CREATE INDEX matches_team_a ON matches (team_a_id);
CREATE INDEX matches_team_b ON matches (team_b_id);
CREATE INDEX matches_rev ON matches (rev);

-- ---------------------------------------------------------------------------
-- Accesso con codice via email (Resend) – vedi docs/autenticazione.md
-- ---------------------------------------------------------------------------
CREATE TABLE auth_codes (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL,
  code_hash   TEXT NOT NULL,              -- SHA-256 del codice a 6 cifre
  token_hash  TEXT NOT NULL,              -- SHA-256 del token del link diretto
  attempts    INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  used_at     INTEGER
);
CREATE INDEX auth_codes_email ON auth_codes (email, created_at);
CREATE UNIQUE INDEX auth_codes_token ON auth_codes (token_hash);

CREATE TABLE sessions (
  token_hash    TEXT PRIMARY KEY,         -- SHA-256 del token di sessione
  user_id       TEXT NOT NULL REFERENCES users (id),
  created_at    INTEGER NOT NULL,
  expires_at    INTEGER NOT NULL,
  last_seen_at  INTEGER,
  revoked_at    INTEGER,
  user_agent    TEXT
);
CREATE INDEX sessions_user ON sessions (user_id);
