import { Link, useLocation } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';

export function NotFoundPage() {
  const location = useLocation();

  return (
    <PublicLayout>
      <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
        <p className="font-mono text-sm font-medium text-ink-muted">404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">Page not found</h1>
        <p className="mt-3 text-base text-ink-secondary">
          We could not find a page at{' '}
          <span className="font-mono text-sm text-ink">{location.pathname}</span>. Choose one of the main sections below.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/"
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
          >
            Back to home
          </Link>
          <Link
            to="/customer"
            className="rounded-lg border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-muted whitespace-nowrap"
          >
            Browse items
          </Link>
          <Link
            to="/owner"
            className="text-sm font-medium text-ink-secondary underline underline-offset-4 hover:text-ink whitespace-nowrap"
          >
            Owner portal
          </Link>
          <Link
            to="/community"
            className="text-sm font-medium text-ink-secondary underline underline-offset-4 hover:text-ink whitespace-nowrap"
          >
            Community portal
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
