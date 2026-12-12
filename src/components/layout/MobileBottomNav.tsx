import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/authContext';
import { fetchPublicEventStatus, type PublicEventStatus } from '../../lib/registrationApi';
import type { StudentNavKey } from './StudentShell';

export interface MobileBottomNavProps {
  activeNav?: StudentNavKey;
}

interface MobileNavItem {
  key: StudentNavKey | 'status';
  label: string;
  to: string;
  icon: 'home' | 'register' | 'dashboard' | 'reveal' | 'status';
}

function MobileNavIcon({ kind }: { kind: MobileNavItem['icon'] }) {
  if (kind === 'home') {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="16"
        viewBox="0 0 18 18"
        width="16"
      >
        <path
          d="M2.5 8.2L9 3l6.5 5.2v6.3a1 1 0 0 1-1 1h-3.5v-4.2H7v4.2H3.5a1 1 0 0 1-1-1V8.2z"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.35"
        />
      </svg>
    );
  }
  if (kind === 'register') {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="16"
        viewBox="0 0 18 18"
        width="16"
      >
        <rect
          height="11"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.35"
          width="14"
          x="2"
          y="3.5"
        />
        <path
          d="M2.5 4.8L9 9.6l6.5-4.8"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.35"
        />
      </svg>
    );
  }
  if (kind === 'status') {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="16"
        viewBox="0 0 18 18"
        width="16"
      >
        <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.35" />
        <path
          d="M6.3 9.2l1.8 1.8 3.7-3.8"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.35"
        />
      </svg>
    );
  }
  if (kind === 'reveal') {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="16"
        viewBox="0 0 18 18"
        width="16"
      >
        <rect height="8" rx="1" stroke="currentColor" strokeWidth="1.35" width="12" x="3" y="7" />
        <path
          d="M2.5 5h13v2h-13V5zM9 5v10"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.35"
        />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="16"
      viewBox="0 0 18 18"
      width="16"
    >
      <rect height="12" rx="1.5" stroke="currentColor" strokeWidth="1.35" width="12" x="3" y="3" />
      <path d="M6 7h6M6 10.5h4" stroke="currentColor" strokeLinecap="round" strokeWidth="1.35" />
    </svg>
  );
}

function MoreEllipsisIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="16"
      viewBox="0 0 18 18"
      width="16"
    >
      <circle cx="4.5" cy="9" fill="currentColor" r="1.3" />
      <circle cx="9" cy="9" fill="currentColor" r="1.3" />
      <circle cx="13.5" cy="9" fill="currentColor" r="1.3" />
    </svg>
  );
}

function hasPendingSessionRegistration(): boolean {
  try {
    return Boolean(window.sessionStorage.getItem('cc_registration_status_v1'));
  } catch {
    return false;
  }
}

export function MobileBottomNav({ activeNav }: MobileBottomNavProps) {
  const location = useLocation();
  const { status: authStatus, profile } = useAuth();
  const [eventStatus, setEventStatus] = useState<PublicEventStatus | null>(null);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreMenuId = useId();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    void fetchPublicEventStatus()
      .then((res) => {
        if (active) {
          setEventStatus(res);
        }
      })
      .catch(() => {
        // Ignore network/unconfigured errors
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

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
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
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

  useEffect(() => {
    const isTextInput = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) &&
      (el as HTMLInputElement).type !== 'checkbox' &&
      (el as HTMLInputElement).type !== 'radio';

    const handleFocusIn = (event: FocusEvent) => {
      if (isTextInput(event.target)) {
        setKeyboardFocused(true);
      }
    };

    const handleFocusOut = (event: FocusEvent) => {
      if (isTextInput(event.target)) {
        window.setTimeout(() => {
          const active = document.activeElement;
          setKeyboardFocused(isTextInput(active));
        }, 50);
      }
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  if (location.pathname.startsWith('/admin') || keyboardFocused) {
    return null;
  }

  let items: MobileNavItem[];
  let overflowItems: MobileNavItem[] = [];

  if (authStatus === 'loading') {
    items = [
      { key: 'home', label: 'Home', to: '/', icon: 'home' },
      { key: 'dashboard', label: 'Dashboard', to: '/dashboard', icon: 'dashboard' },
    ];
  } else if (authStatus === 'authenticated' || profile?.emailVerified) {
    items = [
      { key: 'home', label: 'Home', to: '/', icon: 'home' },
      { key: 'dashboard', label: 'My Child', to: '/dashboard', icon: 'dashboard' },
      { key: 'reveal', label: 'Reveal', to: '/reveal', icon: 'reveal' },
    ];
    overflowItems = [
      { key: 'status', label: 'Registration Status', to: '/register/status', icon: 'status' },
    ];
  } else if (authStatus === 'unverified' || hasPendingSessionRegistration()) {
    items = [
      { key: 'home', label: 'Home', to: '/', icon: 'home' },
      { key: 'status', label: 'Status', to: '/register/status', icon: 'status' },
      { key: 'dashboard', label: 'Dashboard', to: '/dashboard', icon: 'dashboard' },
    ];
    overflowItems = [{ key: 'reveal', label: 'Reveal', to: '/reveal', icon: 'reveal' }];
  } else if (eventStatus && (!eventStatus.registrationOpen || eventStatus.participantsFrozen)) {
    items = [
      { key: 'home', label: 'Home', to: '/', icon: 'home' },
      { key: 'dashboard', label: 'Dashboard', to: '/dashboard', icon: 'dashboard' },
      { key: 'reveal', label: 'Reveal', to: '/reveal', icon: 'reveal' },
    ];
    overflowItems = [
      { key: 'status', label: 'Registration Status', to: '/register/status', icon: 'status' },
    ];
  } else {
    items = [
      { key: 'home', label: 'Home', to: '/', icon: 'home' },
      { key: 'register', label: 'Register', to: '/register', icon: 'register' },
      { key: 'dashboard', label: 'Dashboard', to: '/dashboard', icon: 'dashboard' },
    ];
    overflowItems = [
      { key: 'status', label: 'Registration Status', to: '/register/status', icon: 'status' },
      { key: 'reveal', label: 'Reveal', to: '/reveal', icon: 'reveal' },
    ];
  }

  const isItemActive = (item: MobileNavItem): boolean => {
    if (activeNav) {
      if (activeNav === 'register' && item.key === 'status') {
        return true;
      }
      return activeNav === item.key;
    }
    if (item.to === '/') {
      return location.pathname === '/';
    }
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  return (
    <nav aria-label="Primary mobile navigation" className="cc-mobile-nav" ref={navRef}>
      {moreOpen && overflowItems.length > 0 ? (
        <div className="cc-more-popover cc-more-popover--up" id={moreMenuId}>
          <ul className="cc-more-popover-list">
            {overflowItems.map((extra) => (
              <li key={extra.to}>
                <Link
                  aria-current={isItemActive(extra) ? 'page' : undefined}
                  className="cc-more-popover-link"
                  onClick={() => {
                    setMoreOpen(false);
                  }}
                  to={extra.to}
                >
                  <MobileNavIcon kind={extra.icon} />
                  <span>{extra.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ul className="cc-mobile-nav-list">
        {items.map((item) => {
          const active = isItemActive(item);
          return (
            <li className="cc-mobile-nav-item" key={item.to}>
              <Link
                aria-current={active ? 'page' : undefined}
                className={
                  active ? 'cc-mobile-nav-link cc-mobile-nav-link--active' : 'cc-mobile-nav-link'
                }
                to={item.to}
              >
                <MobileNavIcon kind={item.icon} />
                <span className="cc-mobile-nav-label">{item.label}</span>
              </Link>
            </li>
          );
        })}

        {overflowItems.length > 0 ? (
          <li className="cc-mobile-nav-item">
            <button
              aria-controls={moreMenuId}
              aria-expanded={moreOpen}
              aria-label="More destinations"
              className={
                moreOpen
                  ? 'cc-mobile-nav-link cc-mobile-nav-btn cc-mobile-nav-link--active'
                  : 'cc-mobile-nav-link cc-mobile-nav-btn'
              }
              onClick={() => {
                setMoreOpen((prev) => !prev);
              }}
              type="button"
            >
              <MoreEllipsisIcon />
              <span className="cc-mobile-nav-label">More</span>
            </button>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
