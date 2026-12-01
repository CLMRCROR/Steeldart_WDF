import type { ReactNode } from 'react';
import { useRoute } from '../router';

export function Header({ title, back, actions }: { title: string; back?: string; actions?: ReactNode }) {
  return (
    <header className="topbar">
      {back ? (
        <a className="back" href={`#${back}`} aria-label="Indietro">
          ‹
        </a>
      ) : (
        <img src="icon.svg" alt="" className="logo" />
      )}
      <h1>{title}</h1>
      <div className="actions">{actions}</div>
    </header>
  );
}

const NAV = [
  ['', 'Partite', '🎯'],
  ['classifiche', 'Classifiche', '🏆'],
  ['squadre', 'Squadre', '👥'],
  ['campionati', 'Campionati', '📋'],
  ['profilo', 'Profilo', '👤'],
] as const;

/** Barra di navigazione in basso, per le sezioni principali */
export function BottomNav() {
  const [section = ''] = useRoute();
  return (
    <nav className="bottomnav">
      {NAV.map(([key, label, icon]) => (
        <a key={key} href={`#/${key}`} className={section === key ? 'active' : ''}>
          <span aria-hidden>{icon}</span>
          {label}
        </a>
      ))}
    </nav>
  );
}

export function Page({ children, nav = false }: { children: ReactNode; nav?: boolean }) {
  return (
    <>
      <main className={`page ${nav ? 'with-nav' : ''}`}>{children}</main>
      {nav && <BottomNav />}
    </>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
