import { memo, type ReactNode } from 'react';

import { ImageWithCaption } from './ImageWithCaption';

type PageHeroImage = {
  src: string;
  alt: string;
  caption: string;
  credit?: string;
  width?: number;
  height?: number;
};

type PageHeroFigureImage = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  testId?: string;
};

type PageHeroProps = {
  eyebrow?: string;
  title: string;
  titleId: string;
  titleTestId?: string;
  titleIcon?: ReactNode;
  description?: string;
  actions?: ReactNode;
  image?: PageHeroImage;
  media?: ReactNode;
  figureImage?: PageHeroFigureImage;
  layout?: 'banner' | 'editorial';
  backdrop?: {
    src: string;
    width?: number;
    height?: number;
    testId?: string;
  };
};

export function PageHero({
  eyebrow,
  title,
  titleId,
  titleTestId,
  titleIcon,
  description,
  actions,
  image,
  media,
  figureImage,
  layout = 'editorial',
  backdrop,
}: PageHeroProps) {
  if (layout === 'banner') {
    const figureOverlay = figureImage && media;
    const figureBackdrop = backdrop;
    const useFigureWrap = Boolean(figureBackdrop || figureOverlay);
    const heroClassName =
      figureImage && !figureOverlay ? 'container hero hero--with-figure' : 'container hero';

    return (
      <section
        className={useFigureWrap ? 'hero-wrap hero-wrap--figure' : 'hero-wrap'}
        aria-labelledby={titleId}
      >
        {figureBackdrop ? (
          <div className="hero-figure-backdrop" aria-hidden="true">
            <img
              src={figureBackdrop.src}
              alt=""
              width={figureBackdrop.width ?? 554}
              height={figureBackdrop.height ?? 554}
              decoding="async"
              fetchPriority="high"
              data-testid={figureBackdrop.testId}
            />
          </div>
        ) : null}
        <div className={heroClassName}>
          <div className="hero-copy">
            {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
            <h1 id={titleId} data-testid={titleTestId}>
              {title}
            </h1>
            {description ? <p>{description}</p> : null}
            {actions ? <div className="hero-actions">{actions}</div> : null}
          </div>
          {figureOverlay ? (
            <div className="hero-media-stack">
              {media}
              <figure className="hero-figure hero-figure--overlay">
                <img
                  src={figureImage.src}
                  alt={figureImage.alt}
                  width={figureImage.width}
                  height={figureImage.height}
                  decoding="async"
                  fetchPriority="high"
                  data-testid={figureImage.testId}
                />
              </figure>
            </div>
          ) : figureImage ? (
            <figure className="hero-figure">
              <img
                src={figureImage.src}
                alt={figureImage.alt}
                width={figureImage.width}
                height={figureImage.height}
                decoding="async"
                fetchPriority="high"
                data-testid={figureImage.testId}
              />
            </figure>
          ) : (
            media
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="ps-hero" aria-labelledby={titleId}>
      <div className={image || media ? 'ps-hero-grid' : undefined}>
        <div>
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1 id={titleId} data-testid={titleTestId} className={titleIcon ? 'public-title-with-icon' : undefined}>
            {titleIcon}{titleIcon ? <span>{title}</span> : title}
          </h1>
          {description ? <p className="ps-lead">{description}</p> : null}
          {actions ? <div className="ps-actions">{actions}</div> : null}
        </div>
        {image ? (
          <ImageWithCaption
            src={image.src}
            alt={image.alt}
            caption={image.caption}
            credit={image.credit}
            width={image.width}
            height={image.height}
            loading="eager"
          />
        ) : (
          media
        )}
      </div>
    </section>
  );
}
