import { FormEvent, useMemo, useState } from 'react';
import { CheckCircle2, FileText, FolderOpen, Loader2, Megaphone } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

import {
  RosterBoard,
  RosterCounters,
  RosterFoot,
  RosterHead,
  RosterMore,
  RosterPop,
  RosterPrimary,
  RosterStatus,
  RosterToolbar,
  rosterSummary,
  sliceRoster,
  useRosterMenu,
} from '@/components/app/admin/AdminRoster';
import { userInitials } from '@/components/app/admin/admin-utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { readFileAsBase64 } from '@/lib/media-utils';
import {
  getListPartnerPromotionsQueryKey,
  useCreatePartnerPromotion,
  useListPartnerPromotions,
  useTransitionPartnerPromotion,
  type PartnerPromotionSummary,
} from '@workspace/api-client-react';

const PLACEMENTS = [
  { id: 'home_mid' as const, label: 'Accueil public (milieu)' },
  { id: 'galerie_top' as const, label: 'Galerie des sorties (haut)' },
];

const STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  published: 'Publié',
  archived: 'Archivé',
};

const STATUS_TONE: Record<string, 'on' | 'wait' | 'off'> = {
  draft: 'wait',
  published: 'on',
  archived: 'off',
};

type CampaignFilter = 'all' | 'published' | 'draft' | 'archived';

function formatWhen(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminPartnersManager() {
  const queryClient = useQueryClient();
  const [composeOpen, setComposeOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [partnerName, setPartnerName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ctaLabel, setCtaLabel] = useState('En savoir plus');
  const [ctaUrl, setCtaUrl] = useState('');
  const [placement, setPlacement] = useState<'home_mid' | 'galerie_top'>('home_mid');
  const [imageAlt, setImageAlt] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<CampaignFilter>('all');
  const [query, setQuery] = useState('');
  const { menu, toggle, close } = useRosterMenu();

  const { data, isLoading } = useListPartnerPromotions({ page: 1, pageSize: 50 });
  const campaigns = data?.data ?? [];
  const partnerKpis = useMemo(
    () => ({
      total: campaigns.length,
      published: campaigns.filter((item) => item.status === 'published').length,
      draft: campaigns.filter((item) => item.status === 'draft').length,
      archived: campaigns.filter((item) => item.status === 'archived').length,
    }),
    [campaigns],
  );
  const visibleCampaigns = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return campaigns.filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false;
      if (!needle) return true;
      const place = PLACEMENTS.find((option) => option.id === item.placement)?.label ?? item.placement;
      return `${item.partnerName} ${item.title} ${place}`.toLowerCase().includes(needle);
    });
  }, [campaigns, filter, query]);
  const { pageCount, safePage, rows } = sliceRoster(visibleCampaigns, page);

  const createPromotion = useCreatePartnerPromotion({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: getListPartnerPromotionsQueryKey() });
        resetForm();
        setComposeOpen(false);
      },
      onError: () => setFormError('Création impossible. Vérifiez l’image, l’URL https et les champs.'),
    },
  });

  const transition = useTransitionPartnerPromotion({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: getListPartnerPromotionsQueryKey() });
      },
    },
  });

  function resetForm() {
    setPartnerName('');
    setTitle('');
    setDescription('');
    setCtaLabel('En savoir plus');
    setCtaUrl('');
    setPlacement('home_mid');
    setImageAlt('');
    setImageFile(null);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!imageFile) {
      setFormError('Ajoutez une image (JPG, PNG, WebP ou GIF).');
      return;
    }
    const imageContentBase64 = await readFileAsBase64(imageFile);
    createPromotion.mutate({
      data: {
        partnerName,
        title,
        description: description.trim() || undefined,
        ctaLabel,
        ctaUrl,
        placement,
        imageAlt,
        fileName: imageFile.name,
        mimeType: imageFile.type || 'image/jpeg',
        imageContentBase64,
      },
    });
  }

  function runTransition(item: PartnerPromotionSummary, action: 'publish' | 'archive') {
    transition.mutate({ id: item.id, data: { action } });
    close();
  }

  const menuItem = rows.find((item) => item.id === menu?.id);

  return (
    <>
      <RosterBoard>
        <RosterHead
          icon={Megaphone}
          title="Partenaires"
          subtitle="Campagnes sponsorisées affichées sur le site public."
        />
        <RosterCounters
          label="Filtrer les campagnes"
          active={filter}
          onChange={(id) => {
            setFilter(id as CampaignFilter);
            setPage(1);
            close();
          }}
          items={[
            { id: 'all', label: 'Toutes', count: partnerKpis.total, icon: Megaphone },
            { id: 'published', label: 'Publiées', count: partnerKpis.published, icon: CheckCircle2 },
            { id: 'draft', label: 'Brouillons', count: partnerKpis.draft, icon: FileText },
            { id: 'archived', label: 'Archivées', count: partnerKpis.archived, icon: FolderOpen },
          ]}
        />
        <section className="adb-card" aria-labelledby="adb-partners-title">
          <h2 id="adb-partners-title" className="sr-only">
            Campagnes partenaires
          </h2>
          <RosterToolbar
            query={query}
            placeholder="Partenaire, titre ou emplacement…"
            onQuery={(value) => {
              setQuery(value);
              setPage(1);
            }}
          >
            <RosterPrimary onClick={() => setComposeOpen(true)}>Nouvelle campagne</RosterPrimary>
          </RosterToolbar>
          {isLoading ? <p className="adb-note">Chargement…</p> : null}
          {!isLoading && rows.length === 0 ? (
            <p className="adb-note">
              {campaigns.length === 0
                ? 'Aucune campagne. Créez un brouillon puis publiez-le.'
                : 'Aucune campagne pour ce filtre.'}
            </p>
          ) : null}
          {!isLoading && rows.length > 0 ? (
            <div className="adb-table-wrap">
              <table className="adb-table">
                <caption className="sr-only">Campagnes sponsorisées</caption>
                <thead>
                  <tr>
                    <th scope="col">Partenaire</th>
                    <th scope="col">Emplacement</th>
                    <th scope="col">Période</th>
                    <th scope="col">Statut</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => {
                    const actionable = item.status !== 'archived';
                    return (
                      <tr
                        key={item.id}
                        className={actionable ? 'adb-row is-action' : 'adb-row'}
                        tabIndex={actionable ? 0 : undefined}
                        onClick={
                          actionable
                            ? (event) => {
                                const button = event.currentTarget.querySelector('button.adb-more');
                                if (button instanceof HTMLButtonElement) {
                                  toggle(item.id, button, 180, item.status === 'draft' ? 104 : 60);
                                }
                              }
                            : undefined
                        }
                        onKeyDown={
                          actionable
                            ? (event) => {
                                if (event.target !== event.currentTarget) return;
                                if (event.key !== 'Enter' && event.key !== ' ') return;
                                event.preventDefault();
                                const button = event.currentTarget.querySelector('button.adb-more');
                                if (button instanceof HTMLButtonElement) {
                                  toggle(item.id, button, 180, item.status === 'draft' ? 104 : 60);
                                }
                              }
                            : undefined
                        }
                      >
                        <td data-label="Partenaire">
                          <span className="adb-who">
                            <span className="adb-avatar" aria-hidden="true">
                              {userInitials(item.partnerName)}
                            </span>
                            <span>
                              <strong>{item.partnerName}</strong>
                              <em>{item.title}</em>
                            </span>
                          </span>
                        </td>
                        <td data-label="Emplacement">
                          {PLACEMENTS.find((option) => option.id === item.placement)?.label ?? item.placement}
                        </td>
                        <td data-label="Période">
                          Début {formatWhen(item.startsAt)} · Fin {formatWhen(item.endsAt)}
                        </td>
                        <td data-label="Statut">
                          <RosterStatus tone={STATUS_TONE[item.status] ?? 'off'}>
                            {STATUS_LABELS[item.status] ?? item.status}
                          </RosterStatus>
                        </td>
                        <td data-label="Actions">
                          {actionable ? (
                            <RosterMore
                              label={`Actions pour ${item.partnerName}`}
                              expanded={menu?.id === item.id}
                              onClick={(event) =>
                                toggle(item.id, event.currentTarget, 180, item.status === 'draft' ? 104 : 60)
                              }
                            />
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
          <RosterFoot
            summary={rosterSummary(
              visibleCampaigns.length,
              visibleCampaigns.length > 1 ? 'campagnes' : 'campagne',
              safePage,
            )}
            page={safePage}
            pageCount={pageCount}
            onPage={setPage}
            label="Pagination des campagnes"
          />
        </section>
      </RosterBoard>

      {menu && menuItem ? (
        <RosterPop menu={menu} label={`Actions pour ${menuItem.partnerName}`}>
          {menuItem.status === 'draft' ? (
            <button
              type="button"
              role="menuitem"
              disabled={transition.isPending}
              onClick={() => runTransition(menuItem, 'publish')}
            >
              Publier
            </button>
          ) : null}
          {menuItem.status !== 'archived' ? (
            <button
              type="button"
              role="menuitem"
              disabled={transition.isPending}
              onClick={() => runTransition(menuItem, 'archive')}
            >
              Archiver
            </button>
          ) : null}
        </RosterPop>
      ) : null}

      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="adx-partner-dialog">
          <DialogHeader className="adx-partner-head">
            <DialogTitle>Nouvelle campagne</DialogTitle>
            <DialogDescription>Brouillon. La publication se fait ensuite dans la liste.</DialogDescription>
          </DialogHeader>
          <form className="adx-partner-form" onSubmit={handleSubmit}>
            <label>
              Partenaire
              <input value={partnerName} onChange={(e) => setPartnerName(e.target.value)} required />
            </label>
            <label>
              Titre
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            <label className="adx-partner-wide">
              Emplacement
              <select value={placement} onChange={(e) => setPlacement(e.target.value as typeof placement)}>
                {PLACEMENTS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Bouton
              <input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} required />
            </label>
            <label>
              Lien
              <input
                type="url"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://"
                required
              />
            </label>
            <label className="adx-partner-wide">
              Image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                required
              />
            </label>
            <label className="adx-partner-wide">
              Texte de l’image
              <input value={imageAlt} onChange={(e) => setImageAlt(e.target.value)} required />
            </label>
            <label className="adx-partner-wide">
              Description
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
            </label>
            {formError ? <p className="adx-error">{formError}</p> : null}
            <footer className="adx-partner-foot">
              <button type="button" className="adx-ghost" onClick={() => setComposeOpen(false)}>
                Annuler
              </button>
              <button type="submit" className="adx-submit" disabled={createPromotion.isPending}>
                {createPromotion.isPending ? (
                  <>
                    <Loader2 className="animate-spin" size={16} aria-hidden="true" /> Enregistrement…
                  </>
                ) : (
                  'Enregistrer'
                )}
              </button>
            </footer>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
