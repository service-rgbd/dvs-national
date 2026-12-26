import { useState } from 'react';

import { DEFAULT_ESTABLISHMENT_AVATAR_SRC } from '@/config/establishment-default-icon';
import {
  resolveEstablishmentAvatarSrc,
  type EstablishmentAvatarSource,
} from '@/lib/establishment-avatar';

type EstablishmentAvatarProps = EstablishmentAvatarSource & {
  className?: string;
  variant?: 'rounded' | 'square';
  fallbackSrc?: string;
};

export function EstablishmentAvatar({
  photoUrl,
  logoUrl,
  className,
  variant = 'rounded',
  fallbackSrc = DEFAULT_ESTABLISHMENT_AVATAR_SRC,
}: EstablishmentAvatarProps) {
  const source = resolveEstablishmentAvatarSrc({ photoUrl, logoUrl });
  const resolved = source === DEFAULT_ESTABLISHMENT_AVATAR_SRC ? fallbackSrc : source;
  const [useFallback, setUseFallback] = useState(false);
  const src =
    useFallback && resolved !== fallbackSrc
      ? fallbackSrc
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
        if (src !== fallbackSrc) setUseFallback(true);
      }}
    />
  );
}
