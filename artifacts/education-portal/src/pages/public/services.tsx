import {
  BarChart3,
  Bell,
  CalendarDays,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Users,
} from 'lucide-react';

import { PublicPage } from '@/components/portal/PublicPage';
import { ActionButton } from '@/components/public/ActionButton';
import { ContentCard } from '@/components/public/ContentCard';
import { PageHero } from '@/components/public/PageHero';
import { SectionHeader } from '@/components/public/SectionHeader';
import { exposesAgentsAccess } from '@/config/agents-portal';
import { staffSection } from '@/content/homepage';
import { pnigvsModules, publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';

const discoverModuleHrefs = [
  publicRoutes.activites,
  publicRoutes.statistiques,
  publicRoutes.activites,
  publicRoutes.vieScolaire,
  publicRoutes.contact,
  publicRoutes.contact,
  publicRoutes.statistiques,
  publicRoutes.statistiques,
] as const;

const moduleIcons = [
  Lock,
  LayoutDashboard,
  CalendarDays,
  ClipboardCheck,
  Bell,
  MessageSquare,
  FileText,
  BarChart3,
] as const;

const [establishmentNote, dvsNote] = staffSection.notes;

export default function ServicesPage() {
  const content = publicPageContent.services;

  const features = pnigvsModules.map((module, index) => ({
    title: module.title,
    description: module.description,
    icon: moduleIcons[index] ?? CalendarDays,
    href: exposesAgentsAccess()
      ? publicRoutes.espaceAgents
      : discoverModuleHrefs[index] ?? publicRoutes.vieScolaire,
  }));

  return (
    <PublicPage
      title={content.title}
      description={content.description}
      seoDescription={content.seoDescription}
      variant="editorial"
      breadcrumbs={[
        { label: 'Accueil', href: publicRoutes.home },
        { label: content.title },
      ]}
    >
      <div className="ps-page">
        <PageHero
          titleId="services-hero-title"
          eyebrow="Plateforme PNIGVS"
          title="Services numériques de la vie scolaire"
          description="Modules fonctionnels pour la DVS, les DRENA, les établissements et les partenaires institutionnels — de l'authentification au pilotage statistique."
          image={{
            src: '/login/vie-scolaire-classe.png',
            alt: 'Élèves en classe',
            caption: content.description,
          }}
          actions={
            <>
              {exposesAgentsAccess() ? (
                <ActionButton href={publicRoutes.espaceAgents}>
                  <Users size={16} aria-hidden="true" /> Se connecter
                </ActionButton>
              ) : null}
              <ActionButton href={publicRoutes.vieScolaire} variant="secondary">
                Vie scolaire
              </ActionButton>
            </>
          }
        />

        <section className="ps-section" aria-labelledby="services-modules-heading">
          <SectionHeader
            eyebrow="Catalogue"
            title="Catalogue des modules"
            titleId="services-modules-heading"
            description="Chaque service est activé selon le rôle et le périmètre de l'agent connecté."
          />
          <ul className="ps-grid ps-grid--2">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.title}>
                  <ContentCard
                    title={feature.title}
                    text={feature.description}
                    icon={<Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
                    action={
                      <ActionButton href={feature.href} variant="secondary">
                        Accéder
                      </ActionButton>
                    }
                  />
                </li>
              );
            })}
          </ul>
        </section>

        <section className="ps-section ps-section--cream" aria-labelledby="services-flow-heading">
          <SectionHeader
            eyebrow="Parcours"
            title="Comment ça marche"
            titleId="services-flow-heading"
            description={staffSection.description}
          />
          <ul className="ps-grid ps-grid--3">
            <li>
              <ContentCard title={dvsNote.title} text={dvsNote.text} />
            </li>
            <li>
              <ContentCard title={establishmentNote.title} text={establishmentNote.text} />
            </li>
            <li>
              <ContentCard title="Photos avant et après" text={staffSection.feature.text} />
            </li>
          </ul>
          {exposesAgentsAccess() ? (
            <div className="ps-actions">
              <ActionButton href={publicRoutes.espaceAgents}>Se connecter</ActionButton>
              <ActionButton href={publicRoutes.documents} variant="secondary">
                Documents publics
              </ActionButton>
            </div>
          ) : null}
        </section>

        <section className="ps-section" aria-label="Liens utiles">
          <div className="ps-actions">
            <ActionButton href={publicRoutes.etablissements} variant="secondary">
              Annuaire des établissements
            </ActionButton>
            <ActionButton href={publicRoutes.statistiques} variant="secondary">
              Statistiques publiques
            </ActionButton>
            <ActionButton href={publicRoutes.contact} variant="secondary">
              Contacter la DVS
            </ActionButton>
          </div>
        </section>
      </div>
    </PublicPage>
  );
}
