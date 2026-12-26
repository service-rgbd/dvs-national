import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Loader2, Search, ShieldCheck } from 'lucide-react';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { agentsLoginUrl } from '@/config/agents-portal';
import { usePageSeo } from '@/hooks/use-page-seo';
import { ApiError, requestSchoolEmailCode, useListPublicDrena, useRegisterSchool } from '@workspace/api-client-react';
import { AuthPageShell } from './AuthPageShell';

const STEPS = ['Établissement', 'Responsable', 'Confirmation'] as const;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function RegisterPage() {
  const [step, setStep] = useState(0);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [establishmentName, setEstablishmentName] = useState('');
  const [drenaId, setDrenaId] = useState('');
  const [drenaSearch, setDrenaSearch] = useState('');
  const [cycle, setCycle] = useState<'primaire' | 'secondaire'>('primaire');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ message: string; drenaName: string } | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [codeEmail, setCodeEmail] = useState('');
  const [resendUntil, setResendUntil] = useState(0);
  const [codeExpires, setCodeExpires] = useState(0);
  const [clock, setClock] = useState(Date.now());
  const [sendingCode, setSendingCode] = useState(false);
  const [codeInfo, setCodeInfo] = useState('');
  const titleRef = useRef<HTMLHeadingElement>(null);
  const wasMounted = useRef(false);

  usePageSeo({ title: 'Inscription établissement — PNIGVS', description: 'Confirmez votre e-mail. La DVS valide ensuite la demande.' });
  useEffect(() => {
    if (!wasMounted.current) { wasMounted.current = true; return; }
    titleRef.current?.focus({ preventScroll: true });
  }, [step, success]);
  useEffect(() => {
    if (!resendUntil && !codeExpires) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [resendUntil, codeExpires]);

  const cooldown = Math.max(0, Math.ceil((resendUntil - clock) / 1000));
  const codeRemaining = Math.max(0, Math.ceil((codeExpires - clock) / 1000));
  const codeForEmail = Boolean(codeEmail && codeEmail === email.trim().toLowerCase());
  const drenaQuery = useListPublicDrena();
  const drenaList = drenaQuery.data?.data ?? [];
  const selectedDrena = drenaList.find(item => item.id === drenaId);
  const filteredDrena = useMemo(() => {
    const search = normalize(drenaSearch.trim());
    return drenaList.filter(item => item.id === drenaId || !search || normalize(item.name + ' ' + item.regionName + ' ' + item.code).includes(search));
  }, [drenaList, drenaId, drenaSearch]);
  const loginHref = agentsLoginUrl();
  const register = useRegisterSchool({
    mutation: {
      onSuccess: payload => {
        setSuccess({ message: payload.message, drenaName: payload.drenaName });
        setErrorMessage(null); setPassword(''); setVerificationCode(''); setCodeEmail(''); setResendUntil(0); setCodeExpires(0);
      },
      onError: error => {
        if (error instanceof ApiError) {
          const data = error.data as { error?: { code?: string; message?: string } } | null;
          if (data?.error?.code === 'EMAIL_CODE_INVALID') {
            setStep(1); setVerificationCode('');
          }
          setErrorMessage(error.status === 429 ? 'Trop de tentatives. Réessayez dans quelques minutes.' : data?.error?.message ?? 'Inscription impossible. Vérifiez les champs.');
          return;
        }
        setErrorMessage('Inscription impossible. Vérifiez votre connexion réseau.');
      },
    },
  });
  const busy = register.isPending || sendingCode;

  function updateEmail(value: string) {
    setEmail(value); setCodeEmail(''); setVerificationCode(''); setCodeInfo(''); setResendUntil(0); setCodeExpires(0);
  }
  async function sendCode() {
    const target = email.trim().toLowerCase();
    if (!emailPattern.test(target) || target.length > 255) { setErrorMessage('Renseignez une adresse e-mail valide.'); return; }
    if (busy || cooldown > 0) return;
    setSendingCode(true); setCodeInfo(''); setErrorMessage(null); setVerificationCode('');
    try {
      const response = await requestSchoolEmailCode(target);
      const now = Date.now();
      setCodeEmail(target); setClock(now); setResendUntil(now + response.resendAfterSeconds * 1000);
      setCodeExpires(now + response.expiresInSeconds * 1000);
      setCodeInfo('Code envoyé. Vérifiez aussi vos courriers indésirables.');
    } catch (error) {
      const data = error instanceof ApiError ? error.data as { error?: { message?: string } } | null : null;
      setErrorMessage(data?.error?.message ?? 'Envoi du code impossible.');
    } finally { setSendingCode(false); }
  }

  function schoolError() {
    if (establishmentName.trim().length < 3 || establishmentName.trim().length > 500) return 'Renseignez le nom de votre établissement.';
    if (!selectedDrena) return 'Sélectionnez la DREN de rattachement.';
    return null;
  }
  function identityError() {
    if (fullName.trim().length < 2 || fullName.trim().length > 255) return 'Renseignez le nom et les prénoms du responsable.';
    if (!emailPattern.test(email.trim()) || email.trim().length > 255) return 'Renseignez une adresse e-mail valide.';
    if (password.length < 12 || password.length > 128) return 'Le mot de passe doit contenir entre 12 et 128 caractères.';
    if (!codeForEmail || !/^\d{6}$/.test(verificationCode)) return 'Saisissez le code reçu par e-mail.';
    if (codeExpires <= Date.now()) return 'Le code a expiré. Demandez un nouveau code.';
    return null;
  }
  function goTo(next: number) { if (!busy) { setErrorMessage(null); setStep(next); } }
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setErrorMessage(null);
    const school = schoolError();
    if (school) { setStep(0); setErrorMessage(school); return; }
    if (step === 0) { setStep(1); return; }
    const identity = identityError();
    if (identity) { setStep(1); setErrorMessage(identity); return; }
    if (step === 1) { setStep(2); return; }
    // Le serveur valide et consomme l'OTP avec la demande, pas lors du simple passage d'étape.
    register.mutate({ data: { fullName: fullName.trim(), email: email.trim(), password, establishmentName: establishmentName.trim(), drenaId, cycle, verificationCode } });
  }

  return (
    <AuthPageShell kind="register">
      <div className="login-screen-intro">
        <p className="login-screen-eyebrow">Inscription établissement</p>
        <h1 ref={titleRef} tabIndex={-1}>{success ? 'Demande transmise' : ['Votre établissement', 'Vos coordonnées', 'Vérifier votre demande'][step]}</h1>
        <p>{success ? 'La DVS examinera votre demande.' : ['Indiquez votre école et sa DREN.', 'Identifiez le responsable et saisissez le code reçu.', 'Vérifiez les informations avant de transmettre.'][step]}</p>
      </div>
      {success ? (
        <div className="login-screen-success" role="status">
          <CheckCircle2 size={30} aria-hidden="true" />
          <p>{success.message}</p><p>DREN : <strong>{success.drenaName}</strong>.</p>
          <a className="login-screen-submit" href={loginHref}>Aller à la connexion <ArrowRight size={18} aria-hidden="true" /></a>
        </div>
      ) : (
        <>
          <ol className="auth-steps" aria-label="Progression de l’inscription">{STEPS.map((label, index) => <li key={label} aria-current={index===step?'step':undefined} className={index===step?'is-current':index<step?'is-done':''}><span>{index<step?<Check size={13} aria-hidden="true" />:index+1}</span><b>{label}</b></li>)}</ol>
          <form className="login-screen-form" onSubmit={handleSubmit} noValidate aria-busy={busy}>
            {step === 0 && <>
              <div className="login-screen-field">
                <label htmlFor="register-school-name">Nom de l’établissement</label>
                <input id="register-school-name" name="establishmentName" required minLength={3} maxLength={500} value={establishmentName} onChange={e=>setEstablishmentName(e.target.value)} placeholder="Nom officiel de l’école" />
              </div>
              <div className="login-screen-field">
                <label htmlFor="register-drena-search">Rechercher une DREN</label>
                <div className="auth-search"><Search size={18} aria-hidden="true" /><input id="register-drena-search" type="search" value={drenaSearch} onChange={e=>setDrenaSearch(e.target.value)} placeholder="Nom ou territoire" disabled={drenaQuery.isLoading} /></div>
                <div className="login-screen-label-row"><label htmlFor="register-drena">DREN de rattachement</label><button type="button" className="auth-text-button" disabled={drenaQuery.isFetching} onClick={()=>void drenaQuery.refetch()}>{drenaQuery.isFetching?"Actualisation…":"Actualiser"}</button></div>
                <select id="register-drena" name="drenaId" required value={drenaId} onChange={e=>setDrenaId(e.target.value)} disabled={drenaQuery.isLoading||drenaQuery.isError}>
                  <option value="">{drenaQuery.isLoading?'Chargement…':filteredDrena.length?'Sélectionner la DREN':'Aucun résultat'}</option>
                  {filteredDrena.map(item=><option key={item.id} value={item.id}>{item.name} · {item.regionName}</option>)}
                </select>
                {drenaQuery.isError&&<p className="login-screen-error" role="alert">Liste indisponible. <button type="button" className="auth-text-button" onClick={()=>void drenaQuery.refetch()}>Réessayer</button></p>}
              </div>
              <fieldset className="auth-cycle"><legend>Cycle</legend>
                <label><input type="radio" name="cycle" value="primaire" checked={cycle==='primaire'} onChange={()=>setCycle('primaire')} /> Primaire</label>
                <label><input type="radio" name="cycle" value="secondaire" checked={cycle==='secondaire'} onChange={()=>setCycle('secondaire')} /> Secondaire</label>
              </fieldset>
            </>}
            {step === 1 && <>
              <div className="login-screen-field"><label htmlFor="register-fullname">Nom et prénoms du responsable</label><input id="register-fullname" name="fullName" autoComplete="name" required maxLength={255} value={fullName} onChange={e=>setFullName(e.target.value)} disabled={busy} placeholder="Nom et prénoms" /></div>
              <div className="login-screen-field"><label htmlFor="register-email">E-mail professionnel</label><input id="register-email" name="email" type="email" autoComplete="email" required maxLength={255} value={email} onChange={e=>updateEmail(e.target.value)} disabled={busy} placeholder="directeur@ecole.ci" /></div>
              <div className="login-screen-field"><label htmlFor="register-password">Mot de passe</label><PasswordInput id="register-password" name="password" variant="login" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy} placeholder="12 caractères minimum" /></div>
              <div className="auth-email-check">
                <div className="auth-email-top"><span><ShieldCheck size={18} aria-hidden="true" /> Vérification de l’e-mail</span><button type="button" className="auth-secondary" onClick={()=>void sendCode()} disabled={busy||cooldown>0}>{sendingCode?'Envoi…':cooldown>0?`Renvoyer dans ${cooldown} s`:codeForEmail?'Renvoyer':'Envoyer le code'}</button></div>
                {codeInfo&&<p className="login-screen-hint" role="status">{codeInfo}</p>}
                {codeForEmail&&<div className="login-screen-field"><label htmlFor="register-email-code">Code à 6 chiffres</label><input id="register-email-code" className="auth-code-input" name="verificationCode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={verificationCode} onChange={e=>setVerificationCode(e.target.value.replace(/\D/g,'').slice(0,6))} disabled={busy} placeholder="000000" required /><p className="login-screen-hint">{codeRemaining>0?'Code valable 10 minutes après l’envoi.':'Code expiré. Demandez un nouveau code.'}</p></div>}
              </div>
            </>}
            {step === 2 && <>
              <dl className="auth-summary"><div><dt>Établissement</dt><dd>{establishmentName.trim()}</dd></div><div><dt>DREN</dt><dd>{selectedDrena?.name} · {selectedDrena?.regionName}</dd></div><div><dt>Cycle</dt><dd>{cycle==='primaire'?'Primaire':'Secondaire'}</dd></div><div><dt>Responsable</dt><dd>{fullName.trim()}</dd></div><div><dt>E-mail</dt><dd>{email.trim()}</dd></div></dl>
              <p className="login-screen-trust"><ShieldCheck size={18} aria-hidden="true" /> Le code sera contrôlé à la transmission. La DVS dispose ensuite de 48 h pour examiner la demande.</p>
            </>}
            {errorMessage && <p className="login-screen-error" role="alert">{errorMessage}</p>}
            <div className="auth-actions">
              {step>0&&<button type="button" className="auth-back" onClick={()=>goTo(step-1)} disabled={busy}><ArrowLeft size={17} aria-hidden="true" /> Retour</button>}
              <button type="submit" className="login-screen-submit" disabled={busy}>{register.isPending?<><Loader2 size={18} className="animate-spin" aria-hidden="true" />Transmission…</>:<>{step===2?'Confirmer et transmettre':'Continuer'} <ArrowRight size={18} aria-hidden="true" /></>}</button>
            </div>
          </form>
        </>
      )}
      <p className="login-screen-note"><span>Déjà un compte ?</span><a href={loginHref}>Se connecter</a></p>
    </AuthPageShell>
  );
}
