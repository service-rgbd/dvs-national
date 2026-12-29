import { Link, useLocation } from 'wouter';
import { MobileModuleSelect } from '@/components/app/layout/MobileModuleSelect';

import { ADMIN_PAGE_SECTIONS, isAdminSectionActive } from '@/config/admin-sections';

export function AdminSectionTabs() {
  const [location, navigate] = useLocation();
  const active = ADMIN_PAGE_SECTIONS.find(section => isAdminSectionActive(location, section.href)) ?? ADMIN_PAGE_SECTIONS[0];

  return (<>
    <MobileModuleSelect label="Rubrique" value={active.href} options={ADMIN_PAGE_SECTIONS.map(section=>({value:section.href,label:section.label}))} onChange={navigate} />
    <nav className="adx-tabs adx-admin-nav" aria-label="Rubriques administration">
      {ADMIN_PAGE_SECTIONS.map((section) => {
        const isActive = isAdminSectionActive(location, section.href);
        return (
          <Link
            key={section.id}
            href={section.href}
            className={isActive ? 'is-active' : undefined}
            aria-current={isActive ? 'page' : undefined}
            title={section.description}
          >
            <section.icon size={17} strokeWidth={1.9} aria-hidden="true" />
            <span>{section.shortLabel}</span>
          </Link>
        );
      })}
    </nav>
  </>);
}
