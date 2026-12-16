import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../data/AuthContext';
import { ThemeToggle } from './ThemeToggle';

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'text-accent2' : 'text-text-dim hover:text-text');

export function Nav() {
  const { user, organizer, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer automatically whenever the route changes --
  // covers both clicking a link inside it and any other navigation.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const links = (
    <>
      <NavLink to="/" end className={linkClass}>Events</NavLink>
      <NavLink to="/verify" className={linkClass}>Verify</NavLink>
      {organizer?.isAdmin && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
      {user ? (
        <>
          <NavLink to="/dashboard" className={linkClass}>Dashboard</NavLink>
          <NavLink to="/support" className={linkClass}>Support</NavLink>
          <button onClick={() => signOut()} className="text-left text-text-dim hover:text-text">Sign out</button>
        </>
      ) : (
        <>
          <NavLink to="/login" className={linkClass}>Sign in</NavLink>
          <Link
            to="/signup"
            className="inline-block rounded-lg px-3.5 py-1.5 text-center font-semibold text-white shadow-md shadow-accent/30 transition hover:brightness-110 hover:shadow-lg hover:shadow-hot/30"
            style={{ backgroundImage: 'var(--gradient-brand)' }}
          >
            Create Event
          </Link>
        </>
      )}
    </>
  );

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-divider bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="gradient-brand-text text-xl font-extrabold tracking-tight">
            THH Events
          </Link>

          <nav className="hidden items-center gap-5 text-sm font-medium sm:flex">
            {links}
            <ThemeToggle />
          </nav>

          <div className="flex items-center gap-2 sm:hidden">
            <ThemeToggle />
            <button
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-divider text-text"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-30 sm:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <nav className="absolute right-0 top-0 flex h-full w-64 flex-col gap-5 bg-surface p-5 text-sm font-medium shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wide text-text-dim">Menu</span>
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="text-text-dim hover:text-text">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            {links}
          </nav>
        </div>
      )}
    </>
  );
}
