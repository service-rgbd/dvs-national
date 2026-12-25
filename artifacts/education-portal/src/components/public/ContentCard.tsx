import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'wouter';

type ContentCardProps = {
  title: string;
  text?: ReactNode;
  icon?: ReactNode;
  badge?: string;
  href?: string;
  action?: ReactNode;
  image?: {
    src: string;
    alt: string;
    loading?: 'eager' | 'lazy';
    fetchPriority?: 'high' | 'low' | 'auto';
    width?: number;
    height?: number;
  };
  testId?: string;
  variant?: 'default' | 'service' | 'experience';
  children?: ReactNode;
};

export function ContentCard({
  title,
  text,
  icon,
  badge,
  href,
  action,
  image,
  testId,
  variant = 'default',
  children,
}: ContentCardProps) {
  if (variant === 'service' && href) {
    return (
      <Link className="service-card portal-hover" href={href} data-testid={testId}>
        {icon}
        <strong>{title}</strong>
        <ArrowRight size={19} aria-hidden="true" />
      </Link>
    );
  }

  if (variant === 'experience') {
    return (
      <article
        className={`experience-card${image ? ' experience-card--media' : ''}`}
        data-testid={testId}
      >
        {image ? (
          <img className="experience-card-cover" src={image.src} alt={image.alt} loading="lazy" />
        ) : (
          icon
        )}
        <h3>{title}</h3>
        {text ? <p>{text}</p> : null}
        {action}
      </article>
    );
  }

  const content = (
    <>
      {icon ? <span className="ps-card-icon">{icon}</span> : null}
      {badge ? <span className="ps-badge">{badge}</span> : null}
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {children}
      {action}
    </>
  );

  const body = image ? (
    <>
      <img
        src={image.src}
        alt={image.alt}
        width={image.width ?? 640}
        height={image.height ?? 400}
        loading={image.loading ?? 'lazy'}
        decoding="async"
        fetchPriority={image.fetchPriority}
      />
      <div className="ps-card-body">{content}</div>
    </>
  ) : (
    content
  );

  const className = image ? 'ps-card ps-card--media' : 'ps-card';

  if (href) {
    return (
      <Link className={`${className} portal-hover`} href={href} data-testid={testId}>
        {body}
      </Link>
    );
  }

  return (
    <article className={className} data-testid={testId}>
      {body}
    </article>
  );
}
