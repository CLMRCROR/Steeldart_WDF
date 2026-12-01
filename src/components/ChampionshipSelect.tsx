import { useEffect } from 'react';
import { useChampionships } from '../hooks';

const KEY = 'steeldart.championship';

/** Campionato selezionato, ricordato sul dispositivo */
export function rememberedChampionship(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function rememberChampionship(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* archiviazione non disponibile */
  }
}

export default function ChampionshipSelect({
  value,
  onChange,
  allowAll = false,
}: {
  value: string;
  onChange: (id: string) => void;
  allowAll?: boolean;
}) {
  const list = useChampionships();
  // se c'è un solo campionato (o quello ricordato non esiste più) lo seleziona
  useEffect(() => {
    if (!list) return;
    if (value && list.some((c) => c.id === value)) return;
    if (!allowAll && list.length) onChange(list[0].id);
    else if (value) onChange('');
  }, [list, value, allowAll, onChange]);

  return (
    <select
      value={value}
      onChange={(e) => {
        rememberChampionship(e.target.value);
        onChange(e.target.value);
      }}
    >
      {allowAll && <option value="">Tutti i campionati</option>}
      {list?.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name} · {c.season}
        </option>
      ))}
    </select>
  );
}
