import type { ReactNode } from 'react';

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

export function Page({ children }: { children: ReactNode }) {
  return <main className="page">{children}</main>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
