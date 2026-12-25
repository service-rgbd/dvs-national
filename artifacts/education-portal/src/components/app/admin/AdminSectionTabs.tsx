import { Link, useLocation } from 'wouter';

import { ADMIN_SECTIONS, isAdminSectionActive } from '@/config/admin-sections';

export function AdminSectionTabs() {
  const [location] = useLocation();

  return (
    <nav className="adx-tabs" aria-label="Administration">
      {ADMIN_SECTIONS.map((section) => {
        const isActive = isAdminSectionActive(location, section.href);
        return (
          <Link
            key={section.id}
            href={section.href}
            className={isActive ? 'is-active' : undefined}
            aria-current={isActive ? 'page' : undefined}
            title={section.description}
          >
            <section.icon size={15} aria-hidden="true" />
            {section.shortLabel}
          </Link>
        );
      })}
    </nav>
  );
}
