import { BookOpen, CalendarDays, Camera, ChartNoAxesCombined, FileText, MessageCircle, Newspaper, School } from 'lucide-react';
import '@/styles/public-rubric-mark.css';

const marks = {
  activities: CalendarDays,
  news: Newspaper,
  statistics: ChartNoAxesCombined,
  contact: MessageCircle,
  'school-life': BookOpen,
  directory: School,
  gallery: Camera,
  documents: FileText,
} as const;

/** A quiet, decorative visual landmark; the heading itself remains the accessible label. */
export function PublicRubricMark({kind,size='normal'}:{kind:keyof typeof marks;size?:'normal'|'small'}) {
  const Icon=marks[kind];
  return <span className={`public-rubric-mark public-rubric-mark--${size}`} aria-hidden="true"><Icon strokeWidth={1.65} size={size==='small'?19:26}/></span>;
}
