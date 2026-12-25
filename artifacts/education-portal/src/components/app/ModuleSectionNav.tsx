import type { LucideIcon } from 'lucide-react';

type ModuleSection = {
  id: string;
  label: string;
  icon: LucideIcon;
};

type ModuleSectionNavProps = {
  label: string;
  items: ModuleSection[];
  value: string;
  onChange: (id: string) => void;
};

export function ModuleSectionNav({
  label,
  items,
  value,
  onChange,
}: ModuleSectionNavProps) {
  return (
    <nav className="mod-rail" aria-label={label}>
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            className={isActive ? 'is-active' : undefined}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onChange(item.id)}
          >
            <Icon size={16} aria-hidden="true" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
