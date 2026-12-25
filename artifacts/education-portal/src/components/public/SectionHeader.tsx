import type { ReactNode } from 'react';

import { EditorialSectionTitle } from '@/components/portal/EditorialSectionTitle';

type SectionHeaderProps = {
  title: string;
  titleId?: string;
  titleTestId?: string;
  eyebrow?: string;
  description?: ReactNode;
  action?: ReactNode;
  variant?: 'plain' | 'editorial';
  descriptionPlace?: 'below' | 'aside';
};

export function SectionHeader({
  title,
  titleId,
  titleTestId,
  eyebrow,
  description,
  action,
  variant = 'plain',
  descriptionPlace = 'below',
}: SectionHeaderProps) {
  const descriptionNode =
    description == null ? null : typeof description === 'string' ? (
      <p className={variant === 'editorial' ? 'establishments-home-desc' : undefined}>{description}</p>
    ) : (
      description
    );

  const titleNode =
    variant === 'editorial' ? (
      <EditorialSectionTitle title={title} id={titleId} />
    ) : (
      <h2 id={titleId} data-testid={titleTestId}>
        {title}
      </h2>
    );

  if (descriptionPlace === 'aside') {
    return (
      <div className="section-heading">
        <div>
          {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
          {titleNode}
        </div>
        {descriptionNode}
        {action}
      </div>
    );
  }

  return (
    <div className={`section-heading${variant === 'editorial' ? ' editorial-section-heading' : ''}`}>
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        {titleNode}
        {descriptionNode}
      </div>
      {action}
    </div>
  );
}
