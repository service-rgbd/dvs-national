import {
  CheckCircle2,
  FileText,
  FolderOpen,
  GraduationCap,
  Link2,
  Mail,
  Megaphone,
  School,
  Shield,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';

export type AdminKpiGlyph =
  | 'school'
  | 'graduation'
  | 'folder'
  | 'check'
  | 'users'
  | 'user'
  | 'shield'
  | 'file'
  | 'megaphone'
  | 'mail'
  | 'link';

const GLYPHS: Record<AdminKpiGlyph, LucideIcon> = {
  school: School,
  graduation: GraduationCap,
  folder: FolderOpen,
  check: CheckCircle2,
  users: Users,
  user: UserRound,
  shield: Shield,
  file: FileText,
  megaphone: Megaphone,
  mail: Mail,
  link: Link2,
};

export function AdminKpiTile({
  label,
  value,
  hint,
  artwork,
  glyph = 'school',
}: {
  label: string;
  value: string | number;
  hint: string;
  artwork?: string;
  glyph?: AdminKpiGlyph;
}) {
  const Icon = GLYPHS[glyph];
  const display = typeof value === 'number' ? value.toLocaleString('fr-FR') : value;

  return (
    <article className="adx-kpi-v2" aria-label={`${label} : ${display}. ${hint}`}>
      <div className="adx-kpi-v2-copy"><span>{label}</span><strong>{display}</strong><small>{hint}</small></div>
      <span className="adx-kpi-v2-mark" aria-hidden="true">
        {artwork ? <img src={artwork} alt="" width={48} height={48} /> : <Icon size={28} strokeWidth={1.8} />}
      </span>
    </article>
  );
}
