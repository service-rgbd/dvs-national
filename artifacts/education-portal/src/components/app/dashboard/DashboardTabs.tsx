import type { ReactNode } from 'react';
import { CalendarDays, FileBarChart, FolderOpen, LayoutDashboard } from 'lucide-react';

type DashboardTab = {
  id: string;
  label: string;
};

type DashboardTabsProps = {
  tabs: DashboardTab[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
};

const TAB_ICONS: Record<string, ReactNode> = {
  overview: <LayoutDashboard size={15} strokeWidth={1.85} />,
  queue: <FolderOpen size={15} strokeWidth={1.85} />,
  activities: <CalendarDays size={15} strokeWidth={1.85} />,
  reports: <FileBarChart size={15} strokeWidth={1.85} />,
};

export function DashboardTabs({
  tabs,
  activeId,
  onChange,
  ariaLabel = 'Vues du tableau de bord',
}: DashboardTabsProps) {
  return (
    <div className="dash-tabs" role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`dash-tab-${tab.id}`}
          aria-selected={activeId === tab.id}
          aria-controls={`dash-panel-${tab.id}`}
          className={activeId === tab.id ? 'dash-tab is-active' : 'dash-tab'}
          onClick={() => onChange(tab.id)}
        >
          <span aria-hidden="true">{TAB_ICONS[tab.id]}</span>
          {tab.label}
        </button>
      ))}
    </div>
  );
}
