import { useSearch, useLocation } from 'wouter';
import { FormEvent, useMemo, useState, type MouseEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  ChevronRight,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  School,
  Shield,
  UserPlus,
  UserRound,
  Users,
  KeyRound,
  History,
  ShieldCheck,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import {
  RosterBoard,
  RosterCounters,
  RosterFilterButton,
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
import { PasswordInput } from '@/components/auth/PasswordInput';
import { userInitials } from '@/components/app/admin/admin-utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ACCOUNT_CREATION_RULE, canOpenSchoolHeadAccount } from '@/config/admin-rules';
import { fetchAdminDirectory, type AdminDirectory } from '@/lib/admin-directory';
import { invalidateAdminUsers } from '@/lib/query-sync';
import {
  ApiError,
  useAuthMe,
  useCreateAdminUser,
  useListAdminUsers,
  useListAppEstablishments,
  useListSchoolRegistrations,
  useSetStaffRegistrationReview,
  useUpdateAdminUser,
} from '@workspace/api-client-react';

const PROFILES = [
  {
    id: 'school_head_primary' as const,
    title: 'Primaire',
    hint: 'Directeur ou fondateur — cycle 1',
  },
  {
    id: 'school_head_secondary' as const,
    title: 'Collège',
    hint: 'Directeur ou fondateur — cycle 2',
  },
  {
    id: 'drena_manager' as const,
    title: 'Responsable DREN',
    hint: 'Une direction régionale',
  },
  {id:'dvs_staff' as const,title:'Collaborateur DVS',hint:'Staff national · accès attribués'},
];

type StaffAuditEvent={id:string;action:string;at:string;actor:string;target:string;authorized?:boolean};
const STAFF_AUDIT_LABELS:Record<string,string>={"account.staff.create":"Création","account.staff.activate":"Activation","account.staff.suspend":"Suspension","account.staff.registration_review":"Droit de validation"};
async function fetchStaffAudit():Promise<{events:StaffAuditEvent[];limit:number}>{
  const response=await fetch('/api/app/admin/staff/audit',{credentials:'include',cache:'no-store'});
  if(!response.ok)throw new Error('Journal staff indisponible.');
  const data=await response.json();
  if(!Array.isArray(data.events))throw new Error('Journal staff indisponible.');
  return data;
}
type CreatableRole = (typeof PROFILES)[number]['id'];
type AccountFilter = 'all' | CreatableRole | 'pending';
type AccountListRow={id:string;email:string;fullName:string;status:string;roleCode:string;roleLabel:string;establishmentId?:string|null;establishmentName?:string|null;drenaId?:string|null;drenaName?:string|null};

const REGISTRATION_ROLES = new Set(['dvs_director', 'dvs_staff', 'drena_manager']);

function accountStatusLabel(status: string) {
  if (status === 'active') return 'Actif';
  if (status === 'pending_verification') return 'En attente';
  return 'Inactif';
}

function accountStatusTone(status: string): 'on' | 'wait' | 'off' {
  if (status === 'active') return 'on';
  if (status === 'pending_verification') return 'wait';
  return 'off';
}

function profileTone(roleCode: string) {
  if (roleCode === 'school_head_primary') return 'primary';
  if (roleCode === 'school_head_secondary') return 'college';
  if (roleCode === 'drena_manager' || roleCode === 'dvs_staff') return 'dren';
  return 'neutral';
}

function matchesAccount(user: { roleCode: string; status: string }, filter: AccountFilter) {
  if (filter === 'all') return true;
  if (filter === 'pending') return user.status === 'pending_verification';
  return user.roleCode === filter;
}

function registrationTone(item: { userStatus: string; status: string }): 'on' | 'wait' | 'off' {
  if (item.status === 'expired' || item.status === 'email_unverified') return 'off';
  if (item.status === 'pending') return 'wait';
  return accountStatusTone(item.userStatus);
}

function formatRegistrationDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    date,
  );
}

function canToggleAccount(user: {
  status: string;
  roleCode: string;
  establishmentId?: string | null;
}) {
  return !(
    user.status !== 'active' &&
    (user.roleCode === 'school_head_primary' || user.roleCode === 'school_head_secondary') &&
    !user.establishmentId
  );
}

const EMPTY_FORM = {
  email: '',
  fullName: '',
  password: '',
  roleCode: 'school_head_primary' as CreatableRole,
  establishmentId: '',
  drenaId: '',
};

function accountScopeLabel(user: {
  roleCode: string;
  establishmentName?: string | null;
  drenaName?: string | null;
}) {
  if (user.roleCode === 'dvs_staff') return 'National · DVS';
  if (user.roleCode === 'drena_manager') return user.drenaName ?? '—';
  return user.establishmentName ?? '—';
}

function apiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && error.data && typeof error.data === 'object' && 'error' in error.data) {
    const message = (error.data as { error?: { message?: unknown } }).error?.message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

function registrationIsPending(item: { userStatus: string; status: string;expiresAt?:string|null;emailVerifiedAt?:string|null }) {
  return item.status==='pending'&&item.userStatus==='pending_verification'&&Boolean(item.emailVerifiedAt)&&Boolean(item.expiresAt&&Date.parse(item.expiresAt)>Date.now());
}

function canManageAccount(user: { status: string; roleCode: string }, allowed: boolean, director: boolean, review: boolean) {
  if (!allowed) return false;
  if(user.roleCode==='dvs_staff')return director;
  if(user.roleCode==='school_head_primary'||user.roleCode==='school_head_secondary')return director||review;
  if (user.status === 'pending_verification' && !review) return false;
  return true;
}

export function AdminAccountsManager() {
  const queryClient = useQueryClient();
  const [,navigate]=useLocation();
  const selectedRegistration=new URLSearchParams(useSearch()).get('inscription')??'';
  const registrationId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(selectedRegistration)?selectedRegistration:undefined;
  const { data: auth } = useAuthMe();
  const roleCodes = auth?.user.roles.map((role) => role.code) ?? [];
  const canOpen = canOpenSchoolHeadAccount(roleCodes);
  const canSeeRegistrations = roleCodes.some((code) => REGISTRATION_ROLES.has(code));
  const isDirector = roleCodes.includes('dvs_director');

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');
  const staffAudit=useQuery({queryKey:['/api/app/admin/staff/audit'],queryFn:fetchStaffAudit,enabled:isDirector&&accountFilter==='dvs_staff',retry:false});
  const [regFilter, setRegFilter] = useState<'pending' | 'all'>('pending');
  const [staffPermissionsOpen, setStaffPermissionsOpen] = useState(false);
  const { menu, toggle, close } = useRosterMenu();
  const [composeOpen, setComposeOpen] = useState(false);
  const [email, setEmail] = useState(EMPTY_FORM.email);
  const [fullName, setFullName] = useState(EMPTY_FORM.fullName);
  const [password, setPassword] = useState(EMPTY_FORM.password);
  const [roleCode, setRoleCode] = useState<CreatableRole>(EMPTY_FORM.roleCode);
  const [establishmentId, setEstablishmentId] = useState(EMPTY_FORM.establishmentId);
  const [drenaId, setDrenaId] = useState(EMPTY_FORM.drenaId);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successNotice,setSuccessNotice]=useState<string|null>(null);
  const [staffStatusTarget,setStaffStatusTarget]=useState<{id:string;name:string;status:string}|null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [grantingId, setGrantingId] = useState<string | null>(null);
  const isDrenaManager = roleCode === 'drena_manager';
  const isStaff=roleCode==='dvs_staff';

  const { data: usersData, isLoading: usersLoading } = useListAdminUsers({
    page: 1,
    pageSize: 50,
    search: search.trim() || undefined,
  });
  const { data: establishmentsData } = useListAppEstablishments({
    page: 1,
    pageSize: 100,
    status: 'active',
  });
  const { data: directory, isLoading: directoryLoading, isError: directoryError } = useQuery<AdminDirectory>({
    queryKey: ['/api/app/admin/directory'],
    queryFn: fetchAdminDirectory,
    enabled: canOpen && (composeOpen || isDirector),
  });
  const { data: registrationsData, isLoading: registrationsLoading, isError: registrationsError } =
    useListSchoolRegistrations({ page: 1, pageSize: 50, registrationId }, { query: { enabled: canSeeRegistrations,refetchInterval:20_000 } });

  const createUser = useCreateAdminUser({
    mutation: {
      onSuccess: async (created) => {
        await invalidateAdminUsers(queryClient);
        setSuccessNotice(created.roleCode==='dvs_staff'?'Collaborateur créé inactif. Activez-le après remise sécurisée de ses identifiants.':'Compte créé.');
        if(created.roleCode==='dvs_staff'){setAccountFilter('dvs_staff');setSearch('');setPage(1);}
        resetForm();
        setComposeOpen(false);
      },
      onError: (error) => setFormError(apiErrorMessage(error, 'Impossible de créer le compte. Vérifiez les champs.')),
    },
  });

  const updateUser = useUpdateAdminUser({
    mutation: {
      onSuccess: async () => {
        await invalidateAdminUsers(queryClient);
      },
    },
  });

  const grantReview = useSetStaffRegistrationReview({
    mutation: {
      onSuccess: async () => {
        await Promise.all([queryClient.invalidateQueries({ queryKey: ['/api/app/admin/directory'] }),queryClient.invalidateQueries({queryKey:['/api/app/admin/staff/audit']})]);
      },
      onError: (error) =>
        setActionError(apiErrorMessage(error, 'Impossible de modifier cette autorisation.')),
      onSettled: () => setGrantingId(null),
    },
  });

  const establishments = establishmentsData?.data ?? [];
  const reviewStaff = useMemo(() => {
    const seen = new Set<string>();
    return (directory?.members ?? []).filter((member) => {
      if (member.roleCode !== 'dvs_staff' || seen.has(member.id)) return false;
      seen.add(member.id);
      return true;
    });
  }, [directory?.members]);

  const users = useMemo<AccountListRow[]>(() => {
    // Staff comes from the complete national directory, not the first page of school accounts.
    if(accountFilter==='dvs_staff'&&isDirector){
      const normalize=(value:string)=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
      const term=normalize(search.trim());
      return reviewStaff.filter(member=>!term||normalize(member.fullName+' '+member.email+' '+member.roleLabel).includes(term)).map(member=>({...member,establishmentId:null,establishmentName:null}));
    }
    const rows = [...(usersData?.data ?? [])];
    rows.sort((left, right) => {
      const leftRank = left.status === 'pending_verification' ? 0 : 1;
      const rightRank = right.status === 'pending_verification' ? 0 : 1;
      return leftRank - rightRank;
    });
    return rows.filter((user) => matchesAccount(user, accountFilter));
  }, [accountFilter, usersData?.data, isDirector, reviewStaff, search]);
  const accountKpis = useMemo(() => {
    const rows = usersData?.data ?? [];
    return {
      total: rows.length,
      primaire: rows.filter((user) => user.roleCode === 'school_head_primary').length,
      college: rows.filter((user) => user.roleCode === 'school_head_secondary').length,
      dren: rows.filter((user) => user.roleCode === 'drena_manager').length,
      staff: reviewStaff.length,
      pending: rows.filter((user) => user.status === 'pending_verification').length,
    };
  }, [usersData?.data, reviewStaff.length]);
  const registrations = registrationsData?.data ?? [];
  const canReview = registrationsData?.canReview === true;
  const availableProfiles=PROFILES.filter(profile=>profile.id==='dvs_staff'?isDirector:profile.id==='drena_manager'||isDirector||canReview);
  const pendingRegistrations = registrations.filter((item) => registrationIsPending(item));
  const visibleRegistrations =
    registrationId||regFilter === 'all' ? registrations : pendingRegistrations;
  const { pageCount: userPages, safePage, rows: pagedUsers } = sliceRoster(users, page);
  const establishmentOptions = useMemo(
    () => establishments.map((item) => ({ id: item.id, label: `${item.name} (${item.establishmentCode})` })),
    [establishments],
  );
  const selectedEstablishment = establishmentOptions.find((item) => item.id === establishmentId);
  const drenaOptions = directory?.drena ?? [];
  const selectedDrena = drenaOptions.find((item) => item.id === drenaId);

  function resetForm() {
    setEmail(EMPTY_FORM.email);
    setFullName(EMPTY_FORM.fullName);
    setPassword(EMPTY_FORM.password);
    setRoleCode(EMPTY_FORM.roleCode);
    setEstablishmentId(EMPTY_FORM.establishmentId);
    setDrenaId(EMPTY_FORM.drenaId);
    setFormError(null);
  }

  function handleComposeChange(open: boolean) {
    setComposeOpen(open);
    if (!open) resetForm();
    else {setRoleCode(availableProfiles[0]?.id??'drena_manager');setSuccessNotice(null);}
  }
  function generateStaffPassword() {
    try{
      const bytes=crypto.getRandomValues(new Uint8Array(20));
      setPassword('Aa9!'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join(''));
      setFormError(null);
    }catch{setFormError('Impossible de générer un secret sûr dans ce navigateur.');}
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canOpen || !availableProfiles.some(profile=>profile.id===roleCode)) return;
    setFormError(null);
    if(isStaff&&(password.length<16||new TextEncoder().encode(password).length>72||password.trim()!==password||!/[a-z]/.test(password)||!/[A-Z]/.test(password)||!/[0-9]/.test(password))){
      setFormError('Le mot de passe staff exige 16 caractères minimum, une majuscule, une minuscule et un chiffre (72 octets maximum).');return;
    }
    if (isDrenaManager && !drenaId) {
      setFormError('Sélectionnez la DREN de ce responsable.');
      return;
    }
    if (!isStaff && !isDrenaManager && !establishmentId) {
      setFormError("Sélectionnez l'établissement rattaché.");
      return;
    }
    createUser.mutate({
      data: {
        email: email.trim(),
        fullName: fullName.trim(),
        password,
        roleCode,
        ...(isStaff ? {} : isDrenaManager ? { drenaId } : { establishmentId }),
      },
    });
  }

  function toggleStatus(userId: string, currentStatus: string) {
    setActionError(null);
    setSuccessNotice(null);
    updateUser.mutate(
      {
        id: userId,
        data: { status: currentStatus === 'active' ? 'inactive' : 'active' },
      },
      {
        onSuccess:()=>setSuccessNotice(currentStatus==='active'?'Compte désactivé. Sessions révoquées.':'Compte activé.'),
        onError: (error) =>
          setActionError(apiErrorMessage(error, 'Impossible de modifier ce compte.')),
      },
    );
    close();
  }

  function acceptRegistration(userId: string) {
    setActionError(null);
    setAcceptingId(userId);
    updateUser.mutate(
      { id: userId, data: { status: 'active' } },
      {
        onSettled: () => setAcceptingId(null),
        onError: (error) =>
          setActionError(apiErrorMessage(error, 'Impossible d’accepter cette demande.')),
      },
    );
  }

  function toggleStaffReview(staffId: string, authorized: boolean) {
    setActionError(null);
    setGrantingId(staffId);
    grantReview.mutate({ id: staffId, data: { authorized } });
  }

  function openMenu(event: MouseEvent<HTMLButtonElement>, id: string, width: number, height: number) {
    toggle(id, event.currentTarget, width, height);
  }

  const menuUser = pagedUsers.find((user) => menu?.id === `user:${user.id}`);

  return (
    <>
      <RosterBoard>
        <RosterHead
          icon={Users}
          title="Comptes"
          subtitle="Gérez les comptes et les demandes d’inscription."
        />
        <RosterCounters
          label="Filtrer les comptes"
          active={accountFilter}
          onChange={(id) => {
            setAccountFilter(id as AccountFilter);
            setPage(1);
            close();
          }}
          items={[
            { id: 'all', label: 'Tous', count: accountKpis.total, icon: Users },
            { id: 'school_head_primary', label: 'Primaire', count: accountKpis.primaire, icon: School },
            { id: 'school_head_secondary', label: 'Collège', count: accountKpis.college, icon: GraduationCap },
            { id: 'drena_manager', label: 'DREN', count: accountKpis.dren, icon: Shield },
            ...(isDirector?[{id:'dvs_staff',label:'Staff DVS',count:accountKpis.staff,icon:ShieldCheck}]:[]),
            { id: 'pending', label: 'En attente', count: accountKpis.pending, icon: Mail },
          ]}
        />
        {canSeeRegistrations ? (
          <section className="adb-card adb-queue" data-pending={pendingRegistrations.length > 0} aria-labelledby="adb-registrations-title">
            <div className="adb-queue-head">
              <span className="adb-queue-mark" aria-hidden="true">
                <FileText size={18} />
              </span>
              <div className="adb-queue-copy">
                <h2 id="adb-registrations-title">Demandes d’inscription</h2>
                <p>
                  Le référentiel est mis à jour après validation administrative.
                </p>
              </div>
              <button
                type="button"
                className="adb-queue-pill"
                aria-pressed={regFilter === 'pending'}
                onClick={() => setRegFilter((current) => (current === 'pending' ? 'all' : 'pending'))}
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                {regFilter === 'pending'
                  ? `${pendingRegistrations.length.toLocaleString('fr-FR')} demande${pendingRegistrations.length > 1 ? 's' : ''} en attente`
                  : 'Toutes les demandes'}
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
            {isDirector ? (
              <div className={staffPermissionsOpen ? 'adb-queue-grants is-expanded' : 'adb-queue-grants'}>
                <button type="button" className="adb-mobile-grants-toggle" aria-expanded={staffPermissionsOpen} aria-controls="adb-staff-permissions" onClick={()=>setStaffPermissionsOpen(open=>!open)}>
                  <ShieldCheck size={18} aria-hidden="true"/> Autorisations du staff <ChevronRight size={16} aria-hidden="true"/>
                </button>
                <div className="adb-grants-content" id="adb-staff-permissions">
                <h3>Autorisation du staff</h3>
                <p>
                  Vous choisissez, compte par compte, quel collaborateur DVS peut accepter une demande
                  d’inscription.
                </p>
                {directoryLoading && !directory ? (
                  <p className="adb-note">Chargement…</p>
                ) : directoryError ? (
                  <p className="adb-note" role="alert">
                    Impossible de charger les collaborateurs DVS.
                  </p>
                ) : reviewStaff.length === 0 ? (
                  <p className="adb-note">Aucun collaborateur DVS.</p>
                ) : (
                  <ul>
                    {reviewStaff.map((member) => (
                      <li key={member.id}>
                        <span>
                          <strong>{member.fullName}</strong>
                          <em>{member.email} · {accountStatusLabel(member.status)}</em>
                        </span>
                        <button
                          type="button"
                          className={
                            member.canReviewSchoolRegistrations
                              ? 'adb-queue-action is-quiet'
                              : 'adb-queue-action'
                          }
                          disabled={(grantReview.isPending && grantingId === member.id)||(member.status!=='active'&&!member.canReviewSchoolRegistrations)}
                          onClick={() =>
                            toggleStaffReview(member.id, !member.canReviewSchoolRegistrations)
                          }
                        >
                          {member.canReviewSchoolRegistrations ? 'Retirer l’autorisation' : 'Autoriser'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                </div>
              </div>
            ) : null}
            {actionError ? (
              <p className="adb-note" role="alert">
                {actionError}
              </p>
            ) : null}
            {registrationId&&<button type="button" className="outline-btn" onClick={()=>navigate('/app/administration/comptes')}>Toutes les inscriptions</button>}
            {registrationsError ? (
              <p className="adb-note" role="alert">
                Impossible de charger les demandes d’inscription.
              </p>
            ) : registrationsLoading ? (
              <p className="adb-note">Chargement…</p>
            ) : visibleRegistrations.length === 0 ? (
              <p className="adb-note">Aucune demande d’inscription pour le moment.</p>
            ) : (
              <ul className="adb-queue-list">
                {visibleRegistrations.map((item) => (
                  <li key={item.id} className="adb-queue-row">
                    <span className="adb-queue-icon" aria-hidden="true">
                      <Building2 size={18} />
                    </span>
                    <div className="adb-queue-main">
                      <span className="adb-kicker">
                        {item.cycle === 'secondaire' ? 'Collège' : 'Primaire'} ·{' '}
                        {formatRegistrationDate(item.createdAt)}
                      </span>
                      <strong>{item.establishmentName}</strong>
                      <span>
                        <UserRound size={13} aria-hidden="true" />
                        {item.fullName} | {item.email}
                      </span>
                      <span>{item.drenaName}{item.emailVerifiedAt?' · E-mail vérifié':''}</span>
                      {item.status==='pending'&&item.expiresAt&&<span>Expire le {new Date(item.expiresAt).toLocaleString('fr-CI',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Abidjan'})}</span>}
                    </div>
                    <RosterStatus tone={registrationTone(item)}>
                      {item.status==='expired'||(item.expiresAt&&item.status==='pending'&&Date.parse(item.expiresAt)<=Date.now())?'Expirée':item.status==='email_unverified'?'E-mail non vérifié':registrationTone(item) === 'wait' ? 'En attente' : accountStatusLabel(item.userStatus)}
                    </RosterStatus>
                    {canReview && registrationIsPending(item) ? (
                      <button
                        type="button"
                        className="adb-queue-action"
                        disabled={updateUser.isPending && acceptingId === item.userId}
                        onClick={() => acceptRegistration(item.userId)}
                      >
                        {updateUser.isPending && acceptingId === item.userId ? 'Acceptation…' : 'Accepter'}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        <section className="adb-card adb-account-directory" aria-labelledby="adb-accounts-title">
          <h2 id="adb-accounts-title" className="sr-only">
            Liste des comptes
          </h2>
          <RosterToolbar
            query={search}
            placeholder="Nom du compte, e-mail ou profil…"
            onQuery={(value) => {
              setSearch(value);
              setPage(1);
            }}
          >
            {canSeeRegistrations ? (
              <RosterFilterButton
                expanded={menu?.id === 'registrations'}
                onClick={(event) => openMenu(event, 'registrations', 240, 108)}
              />
            ) : null}
            {canOpen ? <RosterPrimary onClick={() => handleComposeChange(true)}>Créer un profil</RosterPrimary> : null}
          </RosterToolbar>

          {successNotice&&<p className="adb-staff-notice" role="status"><CheckCircle2 size={17} aria-hidden="true"/>{successNotice}</p>}
          {actionError&&!canSeeRegistrations&&<p className="adb-note" role="alert">{actionError}</p>}
          {accountFilter==='dvs_staff'&&directoryError ? <p className="adb-note" role="alert">Annuaire du staff indisponible.</p> : (accountFilter==='dvs_staff'?directoryLoading:usersLoading) ? (
            <p className="adb-note">Chargement…</p>
          ) : users.length === 0 ? (
            <p className="adb-note">
              {canOpen
                ? 'Aucun compte dans cette liste.'
                : 'Aucun compte.'}
            </p>
          ) : (
            <div className="adb-table-wrap">
              <table className="adb-table">
                <caption className="sr-only">Comptes administrés par la DVS</caption>
                <thead>
                  <tr>
                    <th scope="col">Nom</th>
                    <th scope="col">E-mail</th>
                    <th scope="col">Profil</th>
                    <th scope="col">Périmètre</th>
                    <th scope="col">Statut</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedUsers.map((user) => {
                    const manageable = canManageAccount(user, canOpen, isDirector, canReview);
                    return (
                    <tr
                      key={user.id}
                      className={manageable ? 'adb-row is-action' : 'adb-row'}
                      tabIndex={manageable ? 0 : undefined}
                      onClick={
                        manageable
                          ? (event) => {
                              const button = event.currentTarget.querySelector('button.adb-more');
                              if (button instanceof HTMLButtonElement) {
                                toggle(`user:${user.id}`, button, 210, 64);
                              }
                            }
                          : undefined
                      }
                      onKeyDown={
                        manageable
                          ? (event) => {
                              if (event.target !== event.currentTarget) return;
                              if (event.key !== 'Enter' && event.key !== ' ') return;
                              event.preventDefault();
                              const button = event.currentTarget.querySelector('button.adb-more');
                              if (button instanceof HTMLButtonElement) {
                                toggle(`user:${user.id}`, button, 210, 64);
                              }
                            }
                          : undefined
                      }
                    >
                      <td data-label="Nom">
                        <span className="adb-who">
                          <span className="adb-avatar" aria-hidden="true">
                            {userInitials(user.fullName)}
                          </span>
                          <span>
                            <strong>{user.fullName}</strong>
                            <em>{user.roleLabel}</em>
                          </span>
                        </span>
                      </td>
                      <td data-label="E-mail">
                        <span className="adb-mail">
                          <Mail size={13} aria-hidden="true" />
                          {user.email}
                        </span>
                      </td>
                      <td data-label="Profil">
                        <span className={`adb-pill adb-pill--${profileTone(user.roleCode)}`}>{user.roleLabel}</span>
                      </td>
                      <td data-label="Périmètre">{accountScopeLabel(user)}{user.roleCode==="dvs_staff"&&isDirector&&<small className="adb-staff-right">{reviewStaff.find(member=>member.id===user.id)?.canReviewSchoolRegistrations?"Validation inscriptions autorisée":"Validation inscriptions non autorisée"}</small>}</td>
                      <td data-label="Statut">
                        <RosterStatus tone={accountStatusTone(user.status)}>
                          {accountStatusLabel(user.status)}
                        </RosterStatus>
                      </td>
                      <td data-label="Actions">
                        {manageable ? (
                          <RosterMore
                            label={`Actions pour ${user.fullName}`}
                            expanded={menu?.id === `user:${user.id}`}
                            onClick={(event) => openMenu(event, `user:${user.id}`, 210, 64)}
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
          )}
          <RosterFoot
            summary={rosterSummary(users.length, users.length > 1 ? 'comptes' : 'compte', safePage)}
            page={safePage}
            pageCount={userPages}
            onPage={setPage}
            label="Pagination des comptes"
          />
        </section>
        {isDirector&&accountFilter==='dvs_staff'&&<section className="adb-card adb-staff-audit" aria-labelledby="staff-audit-heading">
          <header><History size={19} aria-hidden="true"/><h2 id="staff-audit-heading">Journal du staff</h2><span>30 derniers événements</span></header>
          {staffAudit.isError?<p className="adb-note" role="alert">Journal indisponible.</p>:staffAudit.isLoading?<p className="adb-note">Chargement…</p>:staffAudit.data?.events.length?<ul>{staffAudit.data.events.map(event=><li key={event.id}><div><strong>{event.target}</strong><small>{event.actor}</small></div><span>{STAFF_AUDIT_LABELS[event.action]??'Action'}{event.action==='account.staff.registration_review'?(event.authorized?' accordé':' retiré'):''}</span><time dateTime={event.at}>{new Date(event.at).toLocaleString('fr-CI',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Abidjan'})}</time></li>)}</ul>:<p className="adb-note">Aucune action enregistrée.</p>}
        </section>}
      </RosterBoard>

      {menu?.id === 'registrations' ? (
        <RosterPop menu={menu} label="Filtrer les demandes">
          <button
            type="button"
            role="menuitemradio"
            aria-checked={regFilter === 'pending'}
            className={regFilter === 'pending' ? 'is-active' : undefined}
            onClick={() => {
              setRegFilter('pending');
              close();
            }}
          >
            En attente de validation
          </button>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={regFilter === 'all'}
            className={regFilter === 'all' ? 'is-active' : undefined}
            onClick={() => {
              setRegFilter('all');
              close();
            }}
          >
            Toutes les demandes
          </button>
        </RosterPop>
      ) : null}

      {menuUser && menu ? (
        <RosterPop menu={menu} label={`Actions pour ${menuUser.fullName}`}>
          {canToggleAccount(menuUser) ? (
            <button
              type="button"
              role="menuitem"
              disabled={updateUser.isPending}
              onClick={() => {if(menuUser.roleCode==='dvs_staff'){close();setStaffStatusTarget({id:menuUser.id,name:menuUser.fullName,status:menuUser.status});}else toggleStatus(menuUser.id,menuUser.status);}}
            >
              {menuUser.status === 'active' ? 'Désactiver' : 'Activer'}
            </button>
          ) : (
            <button type="button" role="menuitem" disabled>
              Rattachement requis
            </button>
          )}
        </RosterPop>
      ) : null}

      <Dialog open={Boolean(staffStatusTarget)} onOpenChange={open=>{if(!open)setStaffStatusTarget(null);}}>
        <DialogContent className="adx-compose-dialog adx-staff-confirm">
          <DialogHeader><DialogTitle>{staffStatusTarget?.status==='active'?'Suspendre le collaborateur':'Activer le collaborateur'}</DialogTitle><DialogDescription>{staffStatusTarget?.name} · Staff DVS</DialogDescription></DialogHeader>
          <p>{staffStatusTarget?.status==='active'?'Les accès et sessions sont révoqués, ainsi que le droit de valider les inscriptions.':'Confirmez que les identifiants ont été remis par un canal sécurisé. Le droit de valider les inscriptions reste indépendant.'}</p>
          <footer className="adx-create-foot"><button type="button" className="adx-ghost" onClick={()=>setStaffStatusTarget(null)}>Annuler</button><button type="button" className="adx-submit" disabled={updateUser.isPending} onClick={()=>{if(!staffStatusTarget)return;toggleStatus(staffStatusTarget.id,staffStatusTarget.status);setStaffStatusTarget(null);}}>{staffStatusTarget?.status==='active'?'Suspendre':'Activer'}</button></footer>
        </DialogContent>
      </Dialog>
      <Dialog open={composeOpen} onOpenChange={handleComposeChange}>
        <DialogContent className="adx-compose-dialog adx-account-compose" aria-describedby="adx-compose-desc">
          <DialogHeader className="adx-compose-head">
            <span className="adx-compose-icon" aria-hidden="true">
              <UserPlus size={20} />
            </span>
            <div>
              <DialogTitle>Créer un profil</DialogTitle>
              <DialogDescription id="adx-compose-desc">Sélectionnez le profil et renseignez son identité.</DialogDescription>
            </div>
          </DialogHeader>

          <form className="adx-create" onSubmit={handleCreate}>
            <fieldset className="adx-create-profiles">
              <legend>Profil du titulaire</legend>
              <div className="adx-profile-grid">
                {availableProfiles.map((profile) => (
                  <label
                    key={profile.id}
                    className={`adx-profile${roleCode === profile.id ? ' is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="admin-user-role"
                      value={profile.id}
                      checked={roleCode === profile.id}
                      onChange={() => {
                        setRoleCode(profile.id);
                        setPassword('');
                        setEstablishmentId('');
                        setDrenaId('');
                        setFormError(null);
                      }}
                    />
                    <strong>{profile.title}</strong>
                    <em>{profile.hint}</em>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="adx-create-grid">
              <div className="adx-field">
                <label htmlFor="admin-user-fullname">Nom du titulaire</label>
                <input
                  id="admin-user-fullname"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  autoComplete="name"
                  placeholder="Kouassi Yao"
                  required
                />
              </div>
              <div className="adx-field">
                <label htmlFor="admin-user-email">E-mail professionnel</label>
                <input
                  id="admin-user-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  placeholder={isStaff?"agent@organisation.ci":"directeur@ecole.ci"}
                  required
                />
              </div>
              <div className="adx-field">
                <label htmlFor="admin-user-password">Mot de passe initial</label>
                <PasswordInput
                  id="admin-user-password"
                  variant="form"
                  autoComplete="new-password"
                  minLength={isStaff?16:12}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Mot de passe initial"
                  required
                />
                {isStaff?<><button type="button" className="adx-staff-generate" onClick={generateStaffPassword}><KeyRound size={15} aria-hidden="true"/> Générer un mot de passe fort</button><span className="adx-field-hint">16 caractères minimum. Conservez-le dans un gestionnaire sécurisé avant de créer le compte.</span></>:<span className="adx-field-hint">12 caractères minimum — à remettre au titulaire.</span>}
              </div>
              {isStaff ? <div className="adx-staff-scope"><ShieldCheck size={20} aria-hidden="true"/><div><strong>Collaborateur DVS · National</strong><p>Compte créé inactif. L’administrateur décide de l’activer et d’autoriser la validation des inscriptions.</p></div></div> : isDrenaManager ? (
                <div className="adx-field">
                  <label htmlFor="admin-user-drena">DREN</label>
                  <select
                    id="admin-user-drena"
                    value={drenaId}
                    onChange={(event) => setDrenaId(event.target.value)}
                    required
                  >
                    <option value="">Sélectionner une DREN</option>
                    {drenaOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.regionName ? `${option.name} — ${option.regionName}` : option.name}
                      </option>
                    ))}
                  </select>
                  <span className="adx-field-hint">
                    {drenaOptions.length === 0
                      ? 'Aucune DREN dans le référentiel.'
                      : selectedDrena
                        ? 'Une seule DREN par compte.'
                        : 'Directions régionales déjà enregistrées.'}
                  </span>
                </div>
              ) : (
                <div className="adx-field">
                  <label htmlFor="admin-user-establishment">Établissement rattaché</label>
                  <select
                    id="admin-user-establishment"
                    value={establishmentId}
                    onChange={(event) => setEstablishmentId(event.target.value)}
                    required
                  >
                    <option value="">Sélectionner un établissement</option>
                    {establishmentOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <span className="adx-field-hint">
                    {selectedEstablishment
                      ? 'La DREN de cet établissement est celle du fichier DRENA.'
                      : ACCOUNT_CREATION_RULE.opener}
                  </span>
                </div>
              )}
            </div>

            {formError ? (
              <p className="adx-error" role="alert">
                {formError}
              </p>
            ) : null}

            <footer className="adx-create-foot">
              <button type="button" className="adx-ghost" onClick={() => handleComposeChange(false)}>
                Annuler
              </button>
              <button type="submit" className="adx-submit" disabled={createUser.isPending}>
                {createUser.isPending ? (
                  <>
                    <Loader2 className="animate-spin" size={16} aria-hidden="true" /> Création…
                  </>
                ) : (
                  'Créer le compte'
                )}
              </button>
            </footer>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
