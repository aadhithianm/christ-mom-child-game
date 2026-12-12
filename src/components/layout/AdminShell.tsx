import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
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

const MOBILE_PRIMARY_ADMIN_KEYS: ReadonlySet<AdminNavKey> = new Set([
  'overview',
  'students',
  'assignments',
]);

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

function MoreDotsIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="16"
      viewBox="0 0 16 16"
      width="16"
    >
      <circle cx="3.5" cy="8" fill="currentColor" r="1.25" />
      <circle cx="8" cy="8" fill="currentColor" r="1.25" />
      <circle cx="12.5" cy="8" fill="currentColor" r="1.25" />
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
  const [moreOpen, setMoreOpen] = useState(false);
  const moreMenuId = useId();
  const moreContainerRef = useRef<HTMLLIElement>(null);
  const resolvedSanta = resolveSantaMessage(santaMessage);

  const closeMore = () => {
    setMoreOpen(false);
  };

  useEffect(() => {
    if (!moreOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
      }
    };
    const handleOutsideClick = (event: MouseEvent) => {
      if (moreContainerRef.current && !moreContainerRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [moreOpen]);

  const shellClasses = ['cc-shell', 'cc-shell--admin', className].filter(Boolean).join(' ');

  return (
    <div className={shellClasses}>
      <a className="cc-skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="cc-shell-header cc-shell-header--admin">
        <div className="cc-shell-header-inner cc-shell-header-inner--admin">
          <div className="cc-shell-bar">
            <Link className="cc-brand-link" onClick={closeMore} to="/admin">
              <AdminSealEmblem />
              <span className="cc-brand-wordmark">Christmas Child · Admin</span>
            </Link>
          </div>

          <nav aria-label="Admin navigation" className="cc-nav cc-nav--admin">
            <ul className="cc-nav-list cc-nav-list--admin-bar">
              {ADMIN_NAV_ITEMS.map((item) => {
                const isMobilePrimary = MOBILE_PRIMARY_ADMIN_KEYS.has(item.key);
                return (
                  <li
                    className={
                      isMobilePrimary ? 'cc-nav-item' : 'cc-nav-item cc-nav-item--desktop-only'
                    }
                    key={item.key}
                  >
                    {activeNav !== undefined ? (
                      <Link
                        aria-current={activeNav === item.key ? 'page' : undefined}
                        className={
                          activeNav === item.key ? 'cc-nav-link cc-nav-link--active' : 'cc-nav-link'
                        }
                        onClick={closeMore}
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
                        onClick={closeMore}
                        to={item.to}
                      >
                        {item.label}
                      </NavLink>
                    )}
                  </li>
                );
              })}

              <li className="cc-nav-item cc-nav-item--utility cc-nav-item--desktop-only">
                <Link className="cc-nav-link cc-nav-link--utility" onClick={closeMore} to="/">
                  Student View
                </Link>
              </li>

              {/* Compact More overflow trigger shown only below desktop admin breakpoint */}
              <li className="cc-nav-item cc-nav-item--mobile-more" ref={moreContainerRef}>
                <button
                  aria-controls={moreMenuId}
                  aria-expanded={moreOpen}
                  aria-label="More admin options"
                  className="cc-nav-link cc-nav-more-btn"
                  onClick={() => {
                    setMoreOpen((prev) => !prev);
                  }}
                  type="button"
                >
                  <MoreDotsIcon />
                  <span>More</span>
                </button>

                {moreOpen ? (
                  <div className="cc-more-popover cc-more-popover--down" id={moreMenuId}>
                    <ul className="cc-more-popover-list">
                      {ADMIN_NAV_ITEMS.filter(
                        (item) => !MOBILE_PRIMARY_ADMIN_KEYS.has(item.key),
                      ).map((item) => (
                        <li key={item.key}>
                          <Link className="cc-more-popover-link" onClick={closeMore} to={item.to}>
                            {item.label}
                          </Link>
                        </li>
                      ))}
                      <li>
                        <Link
                          className="cc-more-popover-link cc-nav-link--utility"
                          onClick={closeMore}
                          to="/"
                        >
                          Student View
                        </Link>
                      </li>
                    </ul>
                  </div>
                ) : null}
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
