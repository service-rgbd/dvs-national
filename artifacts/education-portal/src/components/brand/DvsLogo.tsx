export const DVS_LOGO_SRC = '/brand/logo-dvs.png';

type DvsLogoProps = {
  className?: string;
  alt?: string;
};

/** Logo officiel DVS. `alt` vide quand le texte voisin nomme déjà l’institution. */
export function DvsLogo({ className, alt = '' }: DvsLogoProps) {
  return (
    <img
      className={className}
      src={DVS_LOGO_SRC}
      alt={alt}
      width={1016}
      height={1024}
      decoding="async"
    />
  );
}
