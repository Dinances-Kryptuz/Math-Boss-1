import type { ReactNode } from 'react';
import './shell.css';

export interface NavItem<K extends string> { key: K; label: string }

/** Shared dashboard frame for the teacher and platform-owner experiences. Navigation is a labelled landmark with aria-current. */
export function DashShell<K extends string>({ items, current, onNavigate, label, children }: { items: NavItem<K>[]; current: K; onNavigate: (k: K) => void; label: string; children: ReactNode }) {
  return (
    <div className="dash">
      <nav className="dash-nav" aria-label={label}>
        {items.map((i) => (
          <button key={i.key} aria-current={i.key === current ? 'page' : undefined} onClick={() => onNavigate(i.key)}>{i.label}</button>
        ))}
      </nav>
      <div className="dash-main">{children}</div>
    </div>
  );
}

export function Kpi({ label, value }: { label: string; value: ReactNode }) {
  return <div className="kpi"><b>{value}</b><span>{label}</span></div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
