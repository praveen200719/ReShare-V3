import { useNavigate } from 'react-router-dom';
import { getPortalPath, useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';

const ROLES: { role: UserRole; label: string }[] = [
  { role: 'customer', label: 'Customer' },
  { role: 'owner', label: 'Owner' },
  { role: 'community', label: 'Community' },
  { role: 'admin', label: 'Admin' },
];

export function RoleSwitcher({ compact = false }: { compact?: boolean }) {
  const { user, isDemoMode, switchDemoRole } = useAuth();
  const navigate = useNavigate();

  // Strictly removed when Supabase Auth is active
  if (!isDemoMode) return null;

  const handleSwitch = async (role: UserRole) => {
    await switchDemoRole(role);
    navigate(getPortalPath(role));
  };

  return (
    <div
      className={`rounded-xl border border-border bg-surface ${
        compact ? 'p-3' : 'p-4'
      }`}
      aria-label="Demo role switcher"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-muted">
          Preview role switcher
        </span>
        {!compact && (
          <span className="text-xs text-ink-muted">
            Hidden automatically when Supabase Auth keys are set
          </span>
        )}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
        {ROLES.map((item) => {
          const isActive = user?.role === item.role;
          return (
            <button
              key={item.role}
              type="button"
              onClick={() => handleSwitch(item.role)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-accent text-white'
                  : 'bg-surface-muted text-ink-secondary hover:bg-border hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
