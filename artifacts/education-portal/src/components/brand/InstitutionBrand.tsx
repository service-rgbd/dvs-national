import type { ReactNode } from 'react';
import { Link } from 'wouter';

import { DvsLogo } from '@/components/brand/DvsLogo';
import { institution } from '@/config/institution';

type InstitutionBrandProps = {
  variant?: 'public' | 'app-sidebar' | 'app-top';
  href?: string;
  className?: string;
  title?: string;
  testId?: string;
};

export function InstitutionBrand({
  variant = 'public',
  href,
  className,
  title,
  testId,
}: InstitutionBrandProps) {
  const label =
    title ??
    `${institution.ministry.fullName} — ${institution.direction.fullName} — ${institution.platform.fullName}`;

  const content: ReactNode =
    variant === 'app-top' ? (
      <>
        <DvsLogo className="brand-mark" />
        <span className="institution-brand-text">
          <small>{institution.platform.name}</small>
        </span>
      </>
    ) : variant === 'app-sidebar' ? (
      <>
        <DvsLogo className="brand-mark" />
        <span className="institution-brand-text">
          {institution.platform.name}
          <small>{institution.direction.shortName}</small>
        </span>
      </>
    ) : (
      <>
        <DvsLogo className="brand-mark" />
        <span className="institution-brand-text">
          {institution.ministry.brandLines.map((line, index) => (
            <span key={line}>
              {line}
              {index < institution.ministry.brandLines.length - 1 ? <br /> : null}
            </span>
          ))}
          {variant === 'public' ? (
            <small>{institution.motto}</small>
          ) : null}
        </span>
      </>
    );

  const rootClass =
    variant === 'app-sidebar'
      ? `app-pro-brand-link institution-brand institution-brand--sidebar${className ? ` ${className}` : ''}`
      : variant === 'app-top'
        ? `dash-brand institution-brand institution-brand--top${className ? ` ${className}` : ''}`
        : `brand institution-brand institution-brand--public${className ? ` ${className}` : ''}`;

  if (href) {
    return (
      <Link
        href={href}
        className={rootClass}
        aria-label={label}
        title={label}
        data-testid={testId}
      >
        {content}
      </Link>
    );
  }

  return (
    <div className={rootClass} aria-label={label} title={label}>
      {content}
    </div>
  );
}
