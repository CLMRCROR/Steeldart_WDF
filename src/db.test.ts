import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { db, saveChampionship, saveTeam, saveUser } from './db';

describe('database locale', () => {
  it('salva tutti i campi del campionato, anche dopo modifiche parziali', async () => {
    const id = await saveChampionship({ name: 'Test', onlyValidated: true, gironi: ['A'] });
    await saveChampionship({ id, name: 'Test rinominato' });
    const c = await db.championships.get(id);
    expect(c).toMatchObject({ name: 'Test rinominato', onlyValidated: true, gironi: ['A'], kind: 'regionale' });
  });

  it('la squadra mantiene campionato e girone quando viene rinominata', async () => {
    const id = await saveTeam({ name: 'X', championshipId: 'c1', girone: 'B' });
    await saveTeam({ id, name: 'Y' });
    expect(await db.teams.get(id)).toMatchObject({ name: 'Y', championshipId: 'c1', girone: 'B' });
  });

  it('email utente unica (senza distinzione maiuscole)', async () => {
    await saveUser({ name: 'A', email: 'a@x.it', role: 'capitano', teamId: 't' });
    await expect(saveUser({ name: 'B', email: 'A@X.IT', role: 'capitano', teamId: 't' })).rejects.toThrow('già usata');
  });
});
