import type { ReactNode } from 'react';
import { Link } from 'wouter';

type ActionButtonProps = {
  children: ReactNode;
  href?: string;
  variant?: 'primary' | 'secondary';
  testId?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
};

function isNativeAnchor(href: string) {
  return (
    href.startsWith('#') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:') ||
    href.startsWith('http://') ||
    href.startsWith('https://')
  );
}

export function ActionButton({
  children,
  href,
  variant = 'primary',
  testId,
  onClick,
  type = 'button',
  disabled,
}: ActionButtonProps) {
  const className = variant === 'primary' ? 'ps-btn portal-hover' : 'outline-btn portal-hover';

  if (href && isNativeAnchor(href)) {
    const external = href.startsWith('http://') || href.startsWith('https://');
    return (
      <a
        className={className}
        href={href}
        data-testid={testId}
        onClick={onClick}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    );
  }

  if (href) {
    return (
      <Link className={className} href={href} data-testid={testId} onClick={onClick}>
        {children}
      </Link>
    );
  }

  return (
    <button className={className} type={type} data-testid={testId} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
