import { DvsLogo } from '@/components/brand/DvsLogo';

type PortalLoaderProps = {
  label?: string;
  inline?: boolean;
  screen?: boolean;
};

export function PortalLoader({
  label = 'Chargement…',
  inline = false,
  screen = false,
}: PortalLoaderProps) {
  const className = screen
    ? 'pnigvs-loader-screen'
    : inline
      ? 'pnigvs-loader pnigvs-loader--inline'
      : 'pnigvs-loader';

  return (
    <div className={className} role="status">
      <DvsLogo className="pnigvs-loader-logo" />
      <p className="pnigvs-loader-kicker">PNIGVS</p>
      <p className="pnigvs-loader-label">{label}</p>
    </div>
  );
}
