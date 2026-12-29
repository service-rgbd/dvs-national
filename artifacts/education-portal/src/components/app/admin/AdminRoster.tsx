import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  MoreHorizontal,
  Plus,
  Search,
  type LucideIcon,
} from 'lucide-react';

import { pageCountOf, pageSlice } from '@/components/app/ListPager';
import { MobileModuleSelect } from '@/components/app/layout/MobileModuleSelect';

export const ROSTER_PAGE_SIZE = 10;

export type RosterAnchor = { top: number; left: number; width: number };

export type RosterMenu = { id: string; anchor: RosterAnchor };

export type RosterCounter = {
  id: string;
  label: string;
  count: number;
  icon: LucideIcon;
};

export function formatTodayLabel(date = new Date()): string {
  const label = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
  return `Aujourd’hui : ${label}`;
}

export function rosterSummary(count: number, noun: string, page: number): string {
  return `${count.toLocaleString('fr-FR')} ${noun} dans la liste · page ${page}`;
}

export function rosterPages(current: number, count: number): number[] {
  const width = Math.min(3, count);
  let start = Math.max(1, current - 1);
  const end = Math.min(count, start + width - 1);
  start = Math.max(1, end - width + 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export function placeRosterMenu(button: HTMLElement, width: number, estimatedHeight: number): RosterAnchor {
  const rect = button.getBoundingClientRect();
  const bottomGap = document.querySelector('.is-compact-nav') ? 96 : 8;
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
  let top = rect.bottom + 6;
  if (top + estimatedHeight > window.innerHeight - bottomGap) {
    top = Math.max(8, rect.top - estimatedHeight - 6);
  }
  return { top, left, width };
}

export function useRosterMenu() {
  const [menu, setMenu] = useState<RosterMenu | null>(null);

  useEffect(() => {
    if (!menu) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) {
        setMenu(null);
        return;
      }
      if (target.closest('[data-adb-menu], [data-adb-menu-trigger]')) return;
      setMenu(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenu(null);
    }
    function close() {
      setMenu(null);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [menu]);

  function toggle(id: string, button: HTMLElement, width: number, height: number) {
    setMenu((current) =>
      current?.id === id ? null : { id, anchor: placeRosterMenu(button, width, height) },
    );
  }

  return { menu, toggle, close: () => setMenu(null) };
}

export function RosterBoard({ children }: { children: ReactNode }) {
  return <div className="adb-board">{children}</div>;
}

export function RosterHead({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
}) {
  return (
    <header className="adb-head">
      <div className="adb-title">
        <span className="adb-mark" aria-hidden="true">
          <Icon size={22} strokeWidth={1.75} />
        </span>
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
      </div>
      <p className="adb-today">
        <CalendarDays size={16} aria-hidden="true" />
        {formatTodayLabel()}
      </p>
    </header>
  );
}

export function RosterCounters({
  items,
  active,
  onChange,
  label,
}: {
  items: RosterCounter[];
  active: string;
  onChange: (id: string) => void;
  label: string;
}) {
  return (<>
    <MobileModuleSelect label={label} value={active} options={items.map(item=>({value:item.id,label: item.label}))} onChange={onChange} />
    <div
      className="adb-counters"
      role="tablist"
      aria-label={`${label} — éléments chargés`}
      style={{ '--adb-cols': items.length } as CSSProperties}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const selected = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            className={selected ? 'adb-counter is-active' : 'adb-counter'}
            onClick={() => onChange(item.id)}
          >
            <span className="adb-counter-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.75} /></span>
            <span className="adb-counter-copy"><strong className="adb-counter-value">{item.count.toLocaleString('fr-FR')}</strong><span className="adb-counter-label">{item.label}</span></span>
          </button>
        );
      })}
    </div>
  </>);
}

export function RosterToolbar({
  query,
  onQuery,
  placeholder,
  children,
}: {
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <div className="adb-toolbar">
      <label className="adb-search">
        <Search size={16} aria-hidden="true" />
        <span className="sr-only">Rechercher</span>
        <input
          type="search"
          value={query}
          placeholder={placeholder}
          onChange={(event) => onQuery(event.target.value)}
        />
      </label>
      {children}
    </div>
  );
}

export function RosterFilterButton({
  expanded,
  onClick,
}: {
  expanded: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      className="adb-filter"
      aria-haspopup="menu"
      aria-expanded={expanded}
      data-adb-menu-trigger
      onClick={onClick}
    >
      <Filter size={15} aria-hidden="true" />
      Filtres
      <ChevronDown size={15} aria-hidden="true" />
    </button>
  );
}

export function RosterPrimary({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="adb-primary" onClick={onClick}>
      <Plus size={16} aria-hidden="true" />
      {children}
    </button>
  );
}

export function RosterMore({
  label,
  expanded,
  onClick,
}: {
  label: string;
  expanded: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      className="adb-more"
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={expanded}
      data-adb-menu-trigger
      onClick={(event) => {
        event.stopPropagation();
        onClick(event);
      }}
    >
      <MoreHorizontal size={16} aria-hidden="true" />
    </button>
  );
}

export function RosterStatus({
  tone,
  children,
}: {
  tone: 'on' | 'wait' | 'off';
  children: ReactNode;
}) {
  const suffix = tone === 'on' ? '' : tone === 'wait' ? ' is-wait' : ' is-off';
  return (
    <span className={`adb-status${suffix}`}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

export function RosterFoot({
  summary,
  page,
  pageCount,
  onPage,
  label,
}: {
  summary: string;
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  label: string;
}) {
  const pages = rosterPages(page, pageCount);
  return (
    <footer className="adb-foot">
      <p>{summary}</p>
      <nav className="adb-pager" aria-label={label}>
        <button
          type="button"
          aria-label="Page précédente"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        {pages.map((item) => (
          <button
            key={item}
            type="button"
            className={item === page ? 'is-active' : undefined}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onPage(item)}
          >
            {item}
          </button>
        ))}
        <button
          type="button"
          aria-label="Page suivante"
          disabled={page >= pageCount}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </nav>
    </footer>
  );
}

export function RosterPop({
  menu,
  label,
  children,
}: {
  menu: RosterMenu;
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      className="adb-pop"
      role="menu"
      aria-label={label}
      data-adb-menu
      style={{ top: menu.anchor.top, left: menu.anchor.left, width: menu.anchor.width }}
    >
      {children}
    </div>
  );
}

export function sliceRoster<T>(items: T[], page: number) {
  const pageCount = pageCountOf(items.length, ROSTER_PAGE_SIZE);
  const safePage = Math.min(page, pageCount);
  return {
    pageCount,
    safePage,
    rows: pageSlice(items, safePage, ROSTER_PAGE_SIZE),
  };
}
