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
      {inline && !screen ? null : (
        <>
          <DvsLogo className="pnigvs-loader-logo" />
          <div className="pnigvs-loader-identity">
            <p className="pnigvs-loader-kicker">PNIGVS</p>
            {screen && <p className="pnigvs-loader-institution">Direction de la Vie Scolaire</p>}
          </div>
        </>
      )}
      <span className="pnigvs-loader-signal" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <p className="pnigvs-loader-label">{label}</p>
    </div>
  );
}
