import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Button } from '../ui';
import { MobileBottomNav } from './MobileBottomNav';
import { SantaMessageCard } from './SantaMessageCard';

export type StudentNavKey = 'home' | 'register' | 'dashboard' | 'reveal';

export interface SantaMessageInput {
  message: string;
  eyebrow?: string;
}

export interface StudentShellProps {
  children: ReactNode;
  santaMessage?: string | SantaMessageInput;
  activeNav?: StudentNavKey;
  className?: string;
}

interface StudentNavItem {
  key: StudentNavKey;
  label: string;
  to: string;
  end?: boolean;
}

const STUDENT_NAV_ITEMS: readonly StudentNavItem[] = [
  { key: 'home', label: 'Home', to: '/', end: true },
  { key: 'register', label: 'Register', to: '/register' },
  { key: 'dashboard', label: 'Dashboard', to: '/dashboard' },
  { key: 'reveal', label: 'Reveal', to: '/reveal' },
];

function BrandStarEmblem() {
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
      <path
        d="M10 2L11.75 7.25L17 9L11.75 10.75L10 16L8.25 10.75L3 9L8.25 7.25L10 2Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.35"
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

export function StudentShell({ children, santaMessage, activeNav, className }: StudentShellProps) {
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

  const shellClasses = ['cc-shell', 'cc-shell--student', className].filter(Boolean).join(' ');
  const navClasses = ['cc-nav', menuOpen ? 'cc-nav--open' : ''].filter(Boolean).join(' ');

  return (
    <div className={shellClasses}>
      <a className="cc-skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="cc-shell-header">
        <div className="cc-shell-header-inner">
          <div className="cc-shell-bar">
            <Link className="cc-brand-link" onClick={closeMenu} to="/">
              <BrandStarEmblem />
              <span className="cc-brand-wordmark">Christmas Child</span>
            </Link>

            <Button
              aria-controls={navId}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="cc-nav-toggle"
              onClick={toggleMenu}
              size="sm"
              type="button"
              variant="ghost"
            >
              <MenuToggleIcon open={menuOpen} />
              <span>{menuOpen ? 'Close' : 'Menu'}</span>
            </Button>
          </div>

          <nav aria-label="Primary" className={navClasses} id={navId}>
            <ul className="cc-nav-list">
              {STUDENT_NAV_ITEMS.map((item) => (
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
            variant="student"
          />
        </div>
      ) : null}

      <main className="cc-shell-main" id="main-content" tabIndex={-1}>
        {children}
      </main>

      <footer className="cc-shell-footer">
        <div className="cc-shell-footer-inner">
          <p className="cc-footer-text">Christmas Child — Private Student Gift Exchange</p>
        </div>
      </footer>

      <MobileBottomNav activeNav={activeNav} />
    </div>
  );
}
