import { useState } from 'react';

import { DEFAULT_ESTABLISHMENT_AVATAR_SRC } from '@/config/establishment-default-icon';
import {
  resolveEstablishmentAvatarSrc,
  type EstablishmentAvatarSource,
} from '@/lib/establishment-avatar';

type EstablishmentAvatarProps = EstablishmentAvatarSource & {
  className?: string;
  variant?: 'rounded' | 'square';
};

export function EstablishmentAvatar({
  photoUrl,
  logoUrl,
  className,
  variant = 'rounded',
}: EstablishmentAvatarProps) {
  const resolved = resolveEstablishmentAvatarSrc({ photoUrl, logoUrl });
  const [useFallback, setUseFallback] = useState(false);
  const src =
    useFallback && resolved !== DEFAULT_ESTABLISHMENT_AVATAR_SRC
      ? DEFAULT_ESTABLISHMENT_AVATAR_SRC
      : resolved;

  const classes = [
    'est-establishment-avatar',
    variant === 'rounded' ? 'est-establishment-avatar--rounded' : 'est-establishment-avatar--square',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <img
      className={classes}
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => {
        if (src !== DEFAULT_ESTABLISHMENT_AVATAR_SRC) setUseFallback(true);
      }}
    />
  );
}
