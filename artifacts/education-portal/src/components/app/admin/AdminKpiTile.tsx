import {
  CheckCircle2,
  FileText,
  FolderOpen,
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
  const badge = display.length > 6 ? `${display.slice(0, 5)}…` : display;

  return (
    <article className="adx-kpi adx-kpi--tile" aria-label={`${label} : ${display}. ${hint}`}>
      <div className="adx-kpi-tile">
        <span
          className={`adx-kpi-icon-wrap adx-kpi-icon${artwork ? ' adx-kpi-icon--mark' : ' adx-kpi-icon--glyph'}`}
          aria-hidden="true"
        >
          {artwork ? <img src={artwork} alt="" width={44} height={44} /> : <Icon size={26} strokeWidth={2} />}
          <span className="adx-kpi-badge">{badge}</span>
        </span>
        <span className="adx-kpi-tile-label">{label}</span>
      </div>
      <span className="adx-kpi-sr-hint">{hint}</span>
    </article>
  );
}
