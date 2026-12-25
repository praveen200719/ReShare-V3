import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { authService } from '../services/api';
import { supabaseAuthService } from '../services/supabaseServices';
import type { User, UserRole } from '../types';

const SESSION_KEY = 'reshare_demo_session_v1';

interface SignupInput {
  name: string;
  email: string;
  phone: string;
  neighbourhood: string;
  password?: string;
  role: Exclude<UserRole, 'admin'>;
}

interface SignupResult {
  user: User | null;
  needsEmailConfirmation: boolean;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isDemoMode: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (input: SignupInput) => Promise<SignupResult>;
  logout: () => Promise<void>;
  switchDemoRole: (role: UserRole) => Promise<User>;
  updateProfile: (updates: Pick<User, 'name' | 'phone' | 'neighbourhood' | 'city'>) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getPortalPath(role: UserRole): string {
  switch (role) {
    case 'customer':
      return '/customer';
    case 'owner':
      return '/owner';
    case 'community':
      return '/community';
    case 'admin':
      return '/admin';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const isDemoMode = !isSupabaseConfigured;

  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      let active = true;
      void (async () => {
        try {
          const { data } = await supabase.auth.getSession();
          const authUser = data.session?.user;
          if (authUser && active) {
            const profile = await supabaseAuthService.fetchProfile(authUser.id);
            if (active) setUser(profile);
          }
        } catch {
          if (active) setUser(null);
        } finally {
          if (active) setIsLoading(false);
        }
      })();

      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        const authUser = session?.user;
        if (!authUser) {
          setUser(null);
          return;
        }
        void supabaseAuthService
          .fetchProfile(authUser.id)
          .then((profile) => {
            if (active) setUser(profile);
          })
          .catch(() => {
            if (active) setUser(null);
          });
      });

      return () => {
        active = false;
        listener.subscription.unsubscribe();
      };
    }

    // Preview fallback when browser-side VITE_SUPABASE_* secrets are not yet configured
    try {
      const saved = window.localStorage.getItem(SESSION_KEY);
      if (saved) {
        setUser(JSON.parse(saved) as User);
      }
    } catch {
      // Ignore malformed session
    } finally {
      setIsLoading(false);
    }
  }, []);

  const persistDemoUser = (nextUser: User | null) => {
    setUser(nextUser);
    if (!isDemoMode) return;
    try {
      if (nextUser) {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(nextUser));
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore storage error
    }
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isDemoMode,
      async login(email, password) {
        if (!isDemoMode) {
          const profile = await supabaseAuthService.login(email, password);
          setUser(profile);
          return profile;
        }
        const loggedIn = await authService.login(email, password);
        persistDemoUser(loggedIn);
        return loggedIn;
      },
      async signup(input) {
        if (!isDemoMode) {
          const result = await supabaseAuthService.signup({
            ...input,
            password: input.password ?? '',
          });
          if (result.user) {
            setUser(result.user);
          }
          return result;
        }
        const created = await authService.signup(input);
        persistDemoUser(created);
        return { user: created, needsEmailConfirmation: false };
      },
      async logout() {
        if (!isDemoMode) {
          await supabaseAuthService.logout();
          setUser(null);
          return;
        }
        persistDemoUser(null);
      },
      async switchDemoRole(role) {
        if (!isDemoMode) {
          throw new Error('Role switching is disabled when Supabase Auth is active.');
        }
        const demoUser = await authService.getUserByRole(role);
        persistDemoUser(demoUser);
        return demoUser;
      },
      async updateProfile(updates) {
        if (!isDemoMode) {
          if (!user) throw new Error('Please sign in to update your profile.');
          const updated = await supabaseAuthService.updateProfile(user.id, updates);
          setUser(updated);
          return updated;
        }
        const currentId = user?.id ?? 'usr-customer-1';
        const updated = await authService.updateProfile(currentId, updates);
        persistDemoUser(updated);
        return updated;
      },
    }),
    [user, isLoading, isDemoMode]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
