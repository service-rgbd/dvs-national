import type { ReactNode } from 'react';

export type StatItem = {
  id: string;
  value: string;
  label: string;
  detail?: string;
};

type StatsBandProps = {
  items: StatItem[];
  caption?: ReactNode;
};

export function StatsBand({ items, caption }: StatsBandProps) {
  if (items.length === 0) return null;

  return (
    <div className="ps-stats-band">
      <ul className="ps-stats">
        {items.map((item) => (
          <li key={item.id} className="ps-stat">
            <strong>{item.value}</strong>
            <span>{item.label}</span>
            {item.detail ? <small>{item.detail}</small> : null}
          </li>
        ))}
      </ul>
      {caption}
    </div>
  );
}
