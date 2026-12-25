type ImageWithCaptionProps = {
  src: string;
  alt: string;
  caption: string;
  credit?: string;
  width?: number;
  height?: number;
  loading?: 'eager' | 'lazy';
};

export function ImageWithCaption({
  src,
  alt,
  caption,
  credit,
  width,
  height,
  loading = 'lazy',
}: ImageWithCaptionProps) {
  return (
    <figure className="ps-figure">
      <img src={src} alt={alt} width={width} height={height} loading={loading} decoding="async" />
      <figcaption>
        <p>{caption}</p>
        {credit ? <p className="ps-credit">Crédit : {credit}</p> : null}
      </figcaption>
    </figure>
  );
}
