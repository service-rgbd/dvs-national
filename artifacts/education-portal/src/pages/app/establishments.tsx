import { AppPage } from '@/components/app/AppPage';
import { EstablishmentDirectory } from '@/components/app/establishments/EstablishmentDirectory';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import '@/styles/establishments.css';

export default function AppEstablishmentsPage() {
  return (
    <AppPage
      hideHeading
      title="Établissements"
      description="Référentiel scolaire filtré sur votre périmètre."
      className="ref-page ref-page--establishments"
    >
      <AppProPageShell>
        <EstablishmentDirectory />
      </AppProPageShell>
    </AppPage>
  );
}
