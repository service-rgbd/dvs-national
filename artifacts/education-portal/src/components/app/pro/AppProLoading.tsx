import { PortalLoader } from '@/components/app/pro/PortalLoader';

type AppProLoadingProps = {
  label?: string;
  inline?: boolean;
};

export function AppProLoading({
  label = 'Chargement…',
  inline = false,
}: AppProLoadingProps) {
  return <PortalLoader label={label} inline={inline} />;
}
