import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { getPortalPath, useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import { isValidEmail, isValidIndianPhone } from '../utils/validation';
import type { User, UserRole } from '../types';

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup';
  const navigate = useNavigate();
  const { isDemoMode, login, signup, switchDemoRole } = useAuth();

  const [demoAccounts, setDemoAccounts] = useState<User[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('Indiranagar');
  const [password, setPassword] = useState(isDemoMode ? 'demo1234' : '');
  const [role, setRole] = useState<Exclude<UserRole, 'admin'>>('customer');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isDemoMode) {
      void authService.listDemoAccounts().then(setDemoAccounts);
    }
  }, [isDemoMode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (isSignup && name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (isSignup && phone.trim() && !isValidIndianPhone(phone, false)) {
      setError('Please enter a valid 10-digit Indian mobile number (e.g. +91 98450 22104).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        const result = await signup({
          name,
          email,
          phone: phone || '+91 98450 00000',
          neighbourhood,
          password,
          role,
        });
        if (result.needsEmailConfirmation) {
          setNotice('Account created. Check your inbox to confirm your email before signing in.');
          return;
        }
        if (result.user) {
          navigate(getPortalPath(result.user.role));
        }
      } else {
        const user = await login(email, password);
        navigate(getPortalPath(user.role));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (account: User) => {
    if (!isDemoMode) return;
    setError(null);
    setSubmitting(true);
    try {
      await switchDemoRole(account.role);
      navigate(getPortalPath(account.role));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className={isDemoMode ? 'grid gap-10 lg:grid-cols-12' : 'mx-auto max-w-xl'}>
          <div className={isDemoMode ? 'lg:col-span-7' : ''}>
            <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
              <p className="text-xs font-medium text-ink-muted">
                {isDemoMode
                  ? 'Preview mode · Add VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY to enable live auth'
                  : 'Protected by Supabase Auth'}
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {isSignup ? 'Create your ReShare account' : 'Sign in to ReShare'}
              </h1>
              <p className="mt-2 text-sm text-ink-secondary">
                {isSignup
                  ? 'Start borrowing or lending in your neighbourhood. Admin roles cannot be self-assigned.'
                  : isDemoMode
                    ? 'Enter a demo email or choose a quick-fill account on the right.'
                    : 'Sign in with your verified email and password.'}
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                {isSignup && (
                  <>
                    <div>
                      <label htmlFor="auth-name" className="block text-sm font-medium text-ink">
                        Full name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Karthik Rao"
                        className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
                        required
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="auth-phone" className="block text-sm font-medium text-ink">
                          Phone number
                        </label>
                        <input
                          id="auth-phone"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98450 00000"
                          className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
                        />
                      </div>
                      <div>
                        <label htmlFor="auth-area" className="block text-sm font-medium text-ink">
                          Neighbourhood
                        </label>
                        <input
                          id="auth-area"
                          type="text"
                          value={neighbourhood}
                          onChange={(e) => setNeighbourhood(e.target.value)}
                          placeholder="Indiranagar"
                          className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
                        />
                      </div>
                    </div>
                    <div>
                      <span className="block text-sm font-medium text-ink">Primary portal</span>
                      <div className="mt-1.5 grid grid-cols-3 gap-2">
                        {(['customer', 'owner', 'community'] as const).map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setRole(option)}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                              role === option
                                ? 'border-accent bg-accent-soft text-accent-ink'
                                : 'border-border bg-surface text-ink-secondary hover:bg-surface-muted'
                            }`}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-sm font-medium text-ink">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="arjun.nair@reshare.in"
                    className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-sm font-medium text-ink">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
                    required
                  />
                </div>

                {error && (
                  <p
                    className="rounded-lg border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                {notice && (
                  <p
                    className="rounded-lg border border-accent/20 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink"
                    role="status"
                  >
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
                >
                  {submitting
                    ? 'Please wait...'
                    : isSignup
                      ? isDemoMode
                        ? 'Create demo account'
                        : 'Create account'
                      : 'Sign in'}
                </button>
              </form>

              <p className="mt-5 text-sm text-ink-secondary">
                {isSignup ? 'Already have an account?' : 'New to ReShare?'}{' '}
                <Link
                  to={isSignup ? '/login' : '/signup'}
                  className="font-medium text-accent-ink underline underline-offset-4 hover:text-accent"
                >
                  {isSignup ? 'Sign in' : 'Create an account'}
                </Link>
              </p>
            </div>
          </div>

          {isDemoMode && (
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-border bg-surface p-6">
                <h2 className="text-lg font-semibold text-ink">Quick demo accounts</h2>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  Select any role below to preview its portal layout immediately without typing credentials.
                </p>

                <div className="mt-5 divide-y divide-border">
                  {demoAccounts.map((account) => (
                    <div key={account.id} className="flex items-center justify-between gap-3 py-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {account.name}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          <span className="capitalize">{account.role}</span>
                          <span aria-hidden="true"> · </span>
                          {account.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleQuickDemo(account)}
                        className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-muted whitespace-nowrap shrink-0"
                      >
                        Enter
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
