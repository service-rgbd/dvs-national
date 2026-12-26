import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { Bell, ChevronDown, CircleHelp, LogOut, Settings, User } from 'lucide-react';

import { appRoutes } from '@/content/routes';

type ProfileMenuProps = {
  fullName: string;
  roleLabel?: string;
  email?: string;
  initials: string;
  onLogout: () => void;
  logoutPending: boolean;
};

export function ProfileMenu({
  fullName,
  roleLabel,
  email,
  initials,
  onLogout,
  logoutPending,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div className="dash-profile-menu" ref={rootRef}>
      <button
        type="button"
        className={`dash-account${open ? ' is-open' : ''}`}
        aria-label={`Compte : ${fullName}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="dash-avatar" aria-hidden="true">
          {initials}
        </span>
        <span className="dash-account-copy">
          <strong>{fullName}</strong>
          {roleLabel ? <em>{roleLabel}</em> : null}
        </span>
        <ChevronDown className="pnigvs-account-chevron" size={15} aria-hidden="true" />
      </button>

      {open ? (
        <div className="dash-profile-dropdown" role="menu" aria-label="Compte">
          <div className="dash-profile-dropdown-head">
            <p className="dash-profile-dropdown-name">{fullName}</p>
            {roleLabel ? <p className="dash-profile-dropdown-role">{roleLabel}</p> : null}
            {email ? <p className="dash-profile-dropdown-mail">{email}</p> : null}
          </div>

          <div className="dash-profile-dropdown-group">
            <p className="dash-profile-dropdown-label">Compte</p>
            <Link
              href={appRoutes.profile}
              className="dash-profile-dropdown-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <User size={15} aria-hidden="true" />
              Mon profil
            </Link>
            <Link
              href={`${appRoutes.profile}?tab=settings&section=account`}
              className="dash-profile-dropdown-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <Settings size={15} aria-hidden="true" />
              Paramètres
            </Link>
            <Link
              href={appRoutes.notifications}
              className="dash-profile-dropdown-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <Bell size={15} aria-hidden="true" />
              Notifications
            </Link>
            <Link href={appRoutes.help} className="dash-profile-dropdown-item" role="menuitem" onClick={() => setOpen(false)}>
              <CircleHelp size={15} aria-hidden="true" />
              Aide
            </Link>
          </div>

          <button
            type="button"
            className="dash-profile-dropdown-item dash-profile-dropdown-item--exit"
            role="menuitem"
            onClick={onLogout}
            disabled={logoutPending}
          >
            <LogOut size={15} aria-hidden="true" />
            Déconnexion
          </button>
        </div>
      ) : null}
    </div>
  );
}
