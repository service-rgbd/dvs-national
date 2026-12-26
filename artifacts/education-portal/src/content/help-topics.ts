import { appRoutes } from '@/content/routes';
import { getAccessibleModules, getPrimaryRoleCode, type AppModuleId } from '@/config/app-modules';

export type HelpIcon = 'calendar' | 'photos' | 'documents' | 'school' | 'decisions' | 'charts' | 'accounts' | 'bell' | 'shield';
export type HelpTopic = {
  id: string;
  icon: HelpIcon;
  title: string;
  summary: string;
  steps: string[];
  module?: AppModuleId;
  href: string;
  action: string;
};

const activityCreation: HelpTopic = {
  id: 'activity-create', icon: 'calendar', title: 'Enregistrer une activité',
  summary: 'Planifier une sortie pédagogique dans votre périmètre.',
  steps: ['Ouvrez Activités, puis Nouvelle activité.', 'Choisissez la ou les rubriques, renseignez l’intitulé, la date et le lieu si connu.', 'Vérifiez le récapitulatif, puis enregistrez. L’enregistrement seul ne constitue pas une validation administrative.'],
  module: 'activities', href: appRoutes.activities, action: 'Ouvrir les activités',
};
const activitySubmit: HelpTopic = {
  id: 'activity-submit', icon: 'decisions', title: 'Soumettre une sortie à la DVS',
  summary: 'Consulter la fiche et suivre son état réel.',
  steps: ['Ouvrez la fiche de l’activité concernée.', 'Utilisez « Soumettre à la DVS » si cette action est disponible.', 'Consultez le suivi administratif. Une sortie soumise n’est pas forcément validée ou publiée.'],
  module: 'activities', href: appRoutes.activities, action: 'Mes activités',
};
const mediaDeposit: HelpTopic = {
  id: 'media-deposit', icon: 'photos', title: 'Déposer des photos avant ou après une sortie',
  summary: 'Associer les médias à la bonne activité.',
  steps: ['Dans Fichiers, choisissez Photos avant ou Photos après.', 'Sélectionnez l’activité et ajoutez les médias autorisés. Le dépôt exige les droits correspondants.', 'Suivez le statut du dossier dans la Galerie. Ne déposez que les contenus dont la diffusion est autorisée.'],
  module: 'documents', href: appRoutes.documents, action: 'Ouvrir les fichiers',
};
const activityConsult: HelpTopic = {
  id: 'activity-consult', icon: 'calendar', title: 'Consulter les activités scolaires',
  summary: 'Retrouver les sorties de votre périmètre.',
  steps: ['Ouvrez Activités et utilisez la recherche ou les filtres affichés.', 'Sélectionnez une activité pour voir la date, l’établissement et les informations disponibles.', 'Vérifiez l’état de la sortie dans la fiche. N’effectuez que les actions mises à votre disposition.'],
  module: 'activities', href: appRoutes.activities, action: 'Consulter les activités',
};
const schoolDirectory: HelpTopic = {
  id: 'school-directory', icon: 'school', title: 'Retrouver un établissement',
  summary: 'Consulter l’annuaire de votre périmètre.',
  steps: ['Ouvrez Établissements.', 'Recherchez par nom ou utilisez les filtres disponibles.', 'Ouvrez une fiche pour consulter les informations accessibles à votre profil.'],
  module: 'establishments', href: appRoutes.establishments, action: 'Consulter l’annuaire',
};
const mediaReview: HelpTopic = {
  id: 'media-review', icon: 'photos', title: 'Examiner un dossier média',
  summary: 'Contrôler les dépôts et leur état.',
  steps: ['Ouvrez Galerie et filtrez les dossiers soumis ou en analyse.', 'Consultez la fiche et ses fichiers, vérifiez la conformité des contenus.', 'Enregistrez uniquement les décisions autorisées pour votre rôle. La publication est distincte de l’analyse.'],
  module: 'mediaPublications', href: appRoutes.mediaPublications, action: 'Ouvrir la galerie',
};
const mediaPublish: HelpTopic = {
  id: 'media-publish', icon: 'photos', title: 'Valider et publier un album',
  summary: 'Contrôler les contenus avant toute diffusion publique.',
  steps: ['Dans Galerie, ouvrez le dossier média et vérifiez les fichiers et leur autorisation de diffusion.', 'Appliquez uniquement les actions proposées par le circuit de validation.', 'Une fois le dossier validé, publiez-le si la diffusion est autorisée. Vérifiez le statut Publié.'],
  module: 'mediaPublications', href: appRoutes.mediaPublications, action: 'Ouvrir les publications',
};
const publicVisibility: HelpTopic = {
  id: 'public-visibility', icon: 'decisions', title: 'Gérer la visibilité d’une activité',
  summary: 'Distinguer validation et diffusion publique.',
  steps: ['Ouvrez la fiche de sortie.', 'Vérifiez le bloc Diffusion publique et les critères d’éligibilité.', 'Autorisez ou retirez la diffusion seulement si votre rôle le permet. Cette action est distincte de la validation administrative.'],
  module: 'activities', href: appRoutes.activities, action: 'Ouvrir les activités',
};
const statistics: HelpTopic = {
  id: 'statistics', icon: 'charts', title: 'Consulter les indicateurs et rapports',
  summary: 'Suivre le territoire et l’activité des établissements.',
  steps: ['Ouvrez Statistiques.', 'Consultez les indicateurs disponibles et les filtres du périmètre.', 'Interprétez les chiffres selon les données et périodes réellement renseignées.'],
  module: 'statistics', href: appRoutes.statistics, action: 'Ouvrir les statistiques',
};
const accounts: HelpTopic = {
  id: 'accounts', icon: 'accounts', title: 'Traiter une inscription d’établissement',
  summary: 'Vérifier la demande et son état avant activation.',
  steps: ['Ouvrez Administration et la gestion des comptes.', 'Vérifiez les informations de l’établissement et du responsable. La confirmation de l’adresse e-mail ne remplace pas la vérification administrative.', 'Appliquez la décision autorisée. Une demande expirée ne doit pas être approuvée sans suivre la procédure prévue.'],
  module: 'administration', href: appRoutes.adminAccounts, action: 'Ouvrir les comptes',
};
const requests: HelpTopic = {
  id: 'requests', icon: 'decisions', title: 'Consulter les dossiers historiques',
  summary: 'Retrouver les demandes d’autorisation du circuit historique.',
  steps: ['Ouvrez Demandes / Circuits si votre profil y a accès.', 'Recherchez le dossier et consultez sa situation et son historique.', 'Utilisez uniquement les décisions autorisées et les justificatifs disponibles.'],
  module: 'requests', href: appRoutes.requests, action: 'Ouvrir les circuits',
};
const notifications: HelpTopic = {
  id: 'notifications', icon: 'bell', title: 'Gérer les notifications',
  summary: 'Retrouver les alertes de votre espace et activer les notifications.',
  steps: ['Ouvrez la cloche Notifications.', 'Consultez les alertes et marquez-les comme lues.', 'Si le contrôle de notifications est proposé, activez-le puis acceptez la permission du navigateur. Sur iPhone, l’installation de la PWA peut être nécessaire.'],
  href: appRoutes.notifications, action: 'Ouvrir les notifications',
};
const account: HelpTopic = {
  id: 'profile', icon: 'shield', title: 'Mon compte et ma sécurité',
  summary: 'Vérifier votre profil et résoudre un problème d’accès.',
  steps: ['Ouvrez Mon profil pour consulter vos informations et votre rôle.', 'Si un module manque, demandez à votre responsable de vérifier votre périmètre. Ne partagez jamais votre mot de passe ni un code de vérification.', 'Si votre session a expiré, reconnectez-vous depuis l’écran prévu.'],
  module: 'profile', href: appRoutes.profile, action: 'Ouvrir mon profil',
};

export function getHelpGuide(roleCodes: string[]): { label: string; topics: HelpTopic[] } {
  const primary = getPrimaryRoleCode(roleCodes);
  const allowed = new Set(getAccessibleModules(roleCodes).map(module => module.id));
  let label = 'Espace agents';
  let contextual: HelpTopic[] = [];
  if (primary === 'school_head_primary' || primary === 'school_head_secondary') {
    label = 'Chef d’établissement';
    contextual = [activityCreation, activitySubmit, mediaDeposit, schoolDirectory];
  } else if (primary === 'education_officer') {
    label = 'Responsable éducatif';
    contextual = [activityCreation, activityConsult, mediaDeposit, schoolDirectory];
  } else if (primary === 'drena_manager') {
    label = 'Responsable DREN';
    contextual = [schoolDirectory, activityConsult, mediaReview];
  } else if (primary === 'dvs_director' || primary === 'dvs_staff') {
    label = primary === 'dvs_director' ? 'Direction de la Vie Scolaire' : 'Staff DVS';
    contextual = [accounts, activityConsult, publicVisibility, mediaPublish, requests, statistics, schoolDirectory];
  } else if (primary === 'external_partner') {
    label = 'Partenaire autorisé';
  }
  return { label, topics: [...contextual, notifications, account].filter(topic => !topic.module || allowed.has(topic.module)) };
}

export function matchesHelpTopic(topic: HelpTopic, search: string): boolean {
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const haystack = normalize([topic.title, topic.summary, ...topic.steps].join(' '));
  return normalize(search).trim().split(/\s+/).every(word => haystack.includes(word));
}
