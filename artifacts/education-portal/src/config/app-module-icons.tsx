import {
  BarChart3,
  Building2,
  CalendarDays,
  Camera,
  FileCheck,
  FolderOpen,
  LayoutDashboard,
  Settings,
  User,
  type LucideIcon,
} from 'lucide-react';

import type { AppModuleId } from './app-modules';

export const appModuleIcons: Record<AppModuleId, LucideIcon> = {
  dashboard: LayoutDashboard,
  establishments: Building2,
  activities: CalendarDays,
  requests: FileCheck,
  mediaPublications: Camera,
  documents: FolderOpen,
  statistics: BarChart3,
  administration: Settings,
  profile: User,
};

export function getModuleIcon(id: AppModuleId): LucideIcon {
  return appModuleIcons[id];
}

type ModuleNavIconProps = {
  id: AppModuleId;
  size?: number;
  className?: string;
};

export function ModuleNavIcon({ id, size = 18, className }: ModuleNavIconProps) {
  const Icon = appModuleIcons[id];
  if (!Icon) {
    return null;
  }
  return <Icon size={size} strokeWidth={1.85} aria-hidden="true" className={className} />;
}
