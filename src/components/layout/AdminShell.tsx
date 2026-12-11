import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Button } from '../ui';
import { SantaMessageCard } from './SantaMessageCard';
import type { SantaMessageInput } from './StudentShell';

export type AdminNavKey =
  'overview' | 'students' | 'assignments' | 'reveal' | 'notifications' | 'audit';

export interface AdminShellProps {
  children: ReactNode;
  santaMessage?: string | SantaMessageInput;
  activeNav?: AdminNavKey;
  className?: string;
}

interface AdminNavItem {
  key: AdminNavKey;
  label: string;
  to: string;
  end?: boolean;
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { key: 'overview', label: 'Overview', to: '/admin', end: true },
  { key: 'students', label: 'Students', to: '/admin/students' },
  { key: 'assignments', label: 'Assignments', to: '/admin/assignments' },
  { key: 'reveal', label: 'Reveal', to: '/admin/reveal' },
  { key: 'notifications', label: 'Notifications', to: '/admin/notifications' },
  { key: 'audit', label: 'Audit', to: '/admin/audit' },
];

function AdminSealEmblem() {
  return (
    <svg
      aria-hidden="true"
      className="cc-brand-emblem"
      fill="none"
      focusable="false"
      height="20"
      viewBox="0 0 20 20"
      width="20"
    >
      <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.25" />
      <path
        d="M10 5.25L11.15 8.85L14.75 10L11.15 11.15L10 14.75L8.85 11.15L5.25 10L8.85 8.85L10 5.25Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function MenuToggleIcon({ open }: { open: boolean }) {
  return open ? (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="18"
      viewBox="0 0 18 18"
      width="18"
    >
      <path
        d="M4.5 4.5L13.5 13.5M13.5 4.5L4.5 13.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
    </svg>
  ) : (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="18"
      viewBox="0 0 18 18"
      width="18"
    >
      <path
        d="M3 5H15M3 9H15M3 13H15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function resolveSantaMessage(input?: string | SantaMessageInput): SantaMessageInput | null {
  if (!input) {
    return null;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    return trimmed.length > 0 ? { message: trimmed } : null;
  }

  const trimmed = input.message.trim();
  return trimmed.length > 0 ? { message: trimmed, eyebrow: input.eyebrow } : null;
}

export function AdminShell({ children, santaMessage, activeNav, className }: AdminShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navId = useId();
  const resolvedSanta = resolveSantaMessage(santaMessage);

  const closeMenu = () => {
    setMenuOpen(false);
  };

  const toggleMenu = () => {
    setMenuOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const shellClasses = ['cc-shell', 'cc-shell--admin', className].filter(Boolean).join(' ');
  const navClasses = ['cc-nav', 'cc-nav--admin', menuOpen ? 'cc-nav--open' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={shellClasses}>
      <a className="cc-skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="cc-shell-header cc-shell-header--admin">
        <div className="cc-shell-header-inner cc-shell-header-inner--admin">
          <div className="cc-shell-bar">
            <Link className="cc-brand-link" onClick={closeMenu} to="/admin">
              <AdminSealEmblem />
              <span className="cc-brand-wordmark">Christmas Child · Admin</span>
            </Link>

            <Button
              aria-controls={navId}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close admin navigation menu' : 'Open admin navigation menu'}
              className="cc-nav-toggle cc-nav-toggle--admin"
              onClick={toggleMenu}
              size="sm"
              type="button"
              variant="ghost"
            >
              <MenuToggleIcon open={menuOpen} />
              <span>{menuOpen ? 'Close' : 'Menu'}</span>
            </Button>
          </div>

          <nav aria-label="Admin navigation" className={navClasses} id={navId}>
            <ul className="cc-nav-list">
              {ADMIN_NAV_ITEMS.map((item) => (
                <li className="cc-nav-item" key={item.key}>
                  {activeNav !== undefined ? (
                    <Link
                      aria-current={activeNav === item.key ? 'page' : undefined}
                      className={
                        activeNav === item.key ? 'cc-nav-link cc-nav-link--active' : 'cc-nav-link'
                      }
                      onClick={closeMenu}
                      to={item.to}
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <NavLink
                      className={({ isActive }) =>
                        isActive ? 'cc-nav-link cc-nav-link--active' : 'cc-nav-link'
                      }
                      end={item.end}
                      onClick={closeMenu}
                      to={item.to}
                    >
                      {item.label}
                    </NavLink>
                  )}
                </li>
              ))}
              <li className="cc-nav-item cc-nav-item--utility">
                <Link className="cc-nav-link cc-nav-link--utility" onClick={closeMenu} to="/">
                  Student View
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      {resolvedSanta ? (
        <div className="cc-shell-santa-slot">
          <SantaMessageCard
            eyebrow={resolvedSanta.eyebrow}
            key={resolvedSanta.message}
            message={resolvedSanta.message}
            variant="admin"
          />
        </div>
      ) : null}

      <main className="cc-shell-main" id="main-content" tabIndex={-1}>
        {children}
      </main>

      <footer className="cc-shell-footer">
        <div className="cc-shell-footer-inner">
          <p className="cc-footer-text">Christmas Child · Event Operations</p>
        </div>
      </footer>
    </div>
  );
}
