const DEFAULT_PUBLIC_API = 'https://api-dvs.voyagesdecouvertes-menaet.ci';

/** URLs médias publiques : charge directement l’API (le proxy Pages `/api` échoue parfois sur les binaires). */
export function publicApiMediaUrl(pathOrUrl: string | null | undefined): string {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;

  const configured = import.meta.env.VITE_API_ORIGIN?.trim().replace(/\/$/, '');
  const base = configured || DEFAULT_PUBLIC_API;
  return pathOrUrl.startsWith('/') ? `${base}${pathOrUrl}` : `${base}/${pathOrUrl}`;
}
