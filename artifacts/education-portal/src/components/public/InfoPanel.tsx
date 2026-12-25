import type { ReactNode } from 'react';

type InfoPanelProps = {
  title: string;
  titleId?: string;
  eyebrow?: string;
  text?: ReactNode;
  children?: ReactNode;
  variant?: 'plain' | 'category';
};

export function InfoPanel({
  title,
  titleId,
  eyebrow,
  text,
  children,
  variant = 'plain',
}: InfoPanelProps) {
  if (variant === 'category') {
    return (
      <div className="people-category">
        <div className="people-category-head">
          <h3 id={titleId}>{title}</h3>
        </div>
        {typeof text === 'string' ? <p>{text}</p> : text}
        {children}
      </div>
    );
  }

  return (
    <article className="ps-panel">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h3 id={titleId}>{title}</h3>
      {typeof text === 'string' ? <p>{text}</p> : text}
      {children}
    </article>
  );
}
