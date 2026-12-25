import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { getPortalPath, useAuth } from '../../context/AuthContext';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="font-display text-xl font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            ReShare
          </Link>

          <nav
            className="hidden items-center gap-7 text-sm font-medium text-ink-secondary md:flex"
            aria-label="Primary"
          >
            <a href="/#how-it-works" className="transition-colors hover:text-ink whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="/#categories" className="transition-colors hover:text-ink whitespace-nowrap shrink-0">
              Categories
            </a>
            <a href="/#benefits" className="transition-colors hover:text-ink whitespace-nowrap shrink-0">
              Benefits
            </a>
            <a href="/#portals" className="transition-colors hover:text-ink whitespace-nowrap shrink-0">
              Portals
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={user ? getPortalPath(user.role) : '/login'}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              {user ? 'Open portal' : 'Sign in'}
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">{children}</main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-start">
            <div className="max-w-xs">
              <Link to="/" className="font-display text-lg font-bold tracking-tight text-ink">
                ReShare
              </Link>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Neighbourhood item sharing for Bengaluru residents. Rent tools, projectors, cameras, and home gear close to home.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
              <div>
                <h3 className="font-sans text-xs font-semibold text-ink">Platform</h3>
                <ul className="mt-3 space-y-2 text-ink-secondary">
                  <li><a href="/#how-it-works" className="hover:text-ink">How it works</a></li>
                  <li><a href="/#categories" className="hover:text-ink">Categories</a></li>
                  <li><a href="/#benefits" className="hover:text-ink">Benefits</a></li>
                </ul>
              </div>
              <div>
                <h3 className="font-sans text-xs font-semibold text-ink">Portals</h3>
                <ul className="mt-3 space-y-2 text-ink-secondary">
                  <li><Link to="/customer" className="hover:text-ink">Customer</Link></li>
                  <li><Link to="/owner" className="hover:text-ink">Owner</Link></li>
                  <li><Link to="/community" className="hover:text-ink">Community</Link></li>
                  <li><Link to="/admin" className="hover:text-ink">Admin</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="font-sans text-xs font-semibold text-ink">Account</h3>
                <ul className="mt-3 space-y-2 text-ink-secondary">
                  <li><Link to="/login" className="hover:text-ink">Sign in</Link></li>
                  <li><Link to="/signup" className="hover:text-ink">Create account</Link></li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col justify-between gap-2 border-t border-border pt-6 text-xs text-ink-muted sm:flex-row">
            <span>© 2026 ReShare Neighbourhood Rentals. Demo payments only.</span>
            <span>Built for Bengaluru communities · Currency in INR (₹)</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
