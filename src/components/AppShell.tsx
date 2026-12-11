import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="app-header">
        <div className="app-header-inner">
          <NavLink className="brand-link" to="/">
            <span aria-hidden="true" className="brand-mark" />
            <span>Christmas Child</span>
          </NavLink>

          <nav aria-label="Primary">
            <NavLink className="nav-link" end to="/">
              Home
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="app-main" id="main-content" tabIndex={-1}>
        {children}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">Christmas Child — Private Student Gift Exchange</div>
      </footer>
    </div>
  );
}
