// Modello dati. Tutti gli ID sono UUID e ogni entità ha `updatedAt`,
// così in seguito la sincronizzazione con il server (Cloudflare) sarà semplice.

export type PlayerId = string;

export interface Player {
  id: PlayerId;
  teamId: string;
  name: string;
  /** Numero tessera FIGeST (facoltativo) */
  cardNo?: string;
  updatedAt: number;
  deleted?: boolean;
}

export type ChampionshipKind = 'regionale' | 'nazionale' | 'altro';

/** Come si assegnano i punti in classifica per ogni partita */
export interface StandingsRules {
  /** 'vittorie': punti per vittoria/sconfitta; 'punti_partita': somma dei punti del foglio (es. 6–3 → 6) */
  mode: 'vittorie' | 'punti_partita';
  win: number;
  loss: number;
}

export interface Championship {
  id: string;
  name: string;
  /** Stagione, es. "2027" */
  season: string;
  kind: ChampionshipKind;
  /** Regione o fase, es. "Lombardia" (finisce nel campo "Fase regionale" del foglio) */
  area: string;
  /** Gironi previsti, es. ["A", "B"] */
  gironi: string[];
  standings: StandingsRules;
  /** Se vero, le classifiche contano solo le partite convalidate dall'organizzatore */
  onlyValidated?: boolean;
  updatedAt: number;
  deleted?: boolean;
}

export interface Team {
  id: string;
  name: string;
  /** Campionato a cui è iscritta la squadra */
  championshipId?: string;
  girone?: string;
  updatedAt: number;
  deleted?: boolean;
}

// ---------------------------------------------------------------------------
// Utenti e ruoli (il login via email arriverà con il server)
// ---------------------------------------------------------------------------

export type Role = 'organizzatore' | 'capitano';

export interface AppUser {
  id: string;
  name: string;
  /** Email usata per l'accesso (codice inviato via email) */
  email: string;
  role: Role;
  /** Organizzatore: campionato gestito (vuoto = tutti). Capitano: campionato della squadra */
  championshipId?: string;
  /** Capitano: squadra */
  teamId?: string;
  /** Capitano: giocatore della rosa corrispondente (facoltativo) */
  playerId?: string;
  updatedAt: number;
  deleted?: boolean;
}

/** Firma digitale semplificata: chi e quando */
export interface Signature {
  userId?: string;
  name: string;
  at: number;
}

/** Conferme del risultato: sostituiscono le firme dei capitani sul foglio */
export interface MatchApproval {
  A?: Signature;
  B?: Signature;
  /** Convalida dell'organizzatore: il risultato diventa ufficiale */
  validated?: Signature;
  /** Contestazione di un capitano */
  contested?: Signature & { side?: SideKey; note: string };
}

export type Block = 'singoli' | 'doppi' | 'team';
export type SideKey = 'A' | 'B';

/** Formazione di una squadra sul foglio partita. `null` = slot vuoto. */
export interface Lineup {
  /** 3 singoli */
  singoli: (PlayerId | null)[];
  /** 3 doppi da 2 giocatori */
  doppi: (PlayerId | null)[][];
  /** A1, A2, A3 (o B1, B2, B3) */
  team: (PlayerId | null)[];
  /** 2 riserve, possono entrare in qualsiasi momento */
  riserve: (PlayerId | null)[];
}

export interface MatchSide {
  teamId: string | null;
  /** Copia del nome, per mostrare il foglio anche se la squadra viene rinominata/eliminata */
  teamName: string;
  lineup: Lineup;
  captain?: string;
}

/** Una visita (turno di 3 freccette) nel segnapunti */
export interface Visit {
  side: SideKey;
  /** Giocatore che ha tirato (nei doppi si alternano) */
  player: PlayerId | null;
  /** Punti realizzati (0 se sballato) */
  score: number;
  /** Freccette tirate: 3, oppure 1-3 sulla chiusura */
  darts: number;
  /** Freccette tirate a un doppio di chiusura in questa visita (per la % di chiusura) */
  dartsAtDouble?: number;
  bust?: boolean;
  checkout?: boolean;
}

/** Una leg giocata con il segnapunti (501 double out) */
export interface Leg {
  starter: SideKey;
  /** Nei doppi: inverte l'ordine di tiro dei due giocatori della squadra in questa leg */
  swapA?: boolean;
  swapB?: boolean;
  visits: Visit[];
  winner?: SideKey;
}

export interface Game {
  /** S1..S3, D1..D3, T1..T9 */
  id: string;
  block: Block;
  /** Indice nel blocco (0-based) */
  index: number;
  bestOf: 3 | 7;
  legsA: number | null;
  legsB: number | null;
  /** Sostituzioni: giocatori effettivi se diversi dalla formazione */
  overrideA?: PlayerId[];
  overrideB?: PlayerId[];
  /** Legs registrate con il segnapunti */
  legs?: Leg[];
}

export type MatchStatus = 'formazioni' | 'in_corso' | 'conclusa';

export interface Match {
  id: string;
  championshipId?: string;
  createdAt: number;
  updatedAt: number;
  faseRegionale: string;
  girone: string;
  data: string; // ISO yyyy-mm-dd
  giornata: string;
  A: MatchSide;
  B: MatchSide;
  games: Game[];
  status: MatchStatus;
  approval?: MatchApproval;
  /** Utente che ha creato la partita */
  createdBy?: string;
  deleted?: boolean;
}
