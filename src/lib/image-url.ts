/**
 * Every width a photo is served in. Cloudflare bills each width of each photo once a month, so
 * small thumbnails share the narrowest one.
 */
const WIDTHS = [320, 640, 960, 1440] as const;

type ImageWidth = (typeof WIDTHS)[number];

const UNSPLASH_HOST = "https://images.unsplash.com/";

const isUnsplash = (src: string) => src.startsWith(UNSPLASH_HOST);

/** Whether an image is served as it is: in development (for local assets), and for vector or inline images. */
const passThrough = (src: string) =>
  !isUnsplash(src) &&
  (import.meta.env.DEV || src.endsWith(".svg") || src.startsWith("data:"));

function unsplashUrl(src: string, width: number): string {
  const base = src.split("?")[0] ?? src;

  return `${base}?auto=format&fit=crop&w=${width}&q=80`;
}

/**
 * An image resized by Unsplash's CDN or Cloudflare Image Transformations.
 * Cloudflare needs Transformations turned on for the zone. It accepts originals from the zone's own
 * hosts, like the bucket's domain. Any other origin has to be allowed in the zone's settings.
 */
export function imageUrl(src: string, width: ImageWidth): string {
  if (isUnsplash(src)) {
    return unsplashUrl(src, width);
  }

  if (passThrough(src)) {
    return src;
  }

  const path = src.startsWith("/") ? src.slice(1) : src;

  return `/cdn-cgi/image/width=${width},format=auto,quality=80/${path}`;
}

/**
 * A photo for an email, cropped to a Piece's 4:5 frame: absolute, and a JPEG, because some email
 * clients show neither WebP nor AVIF.
 */
export function emailImageUrl(src: string, siteUrl: string): string {
  if (isUnsplash(src)) {
    return `${src.split("?")[0] ?? src}?fm=jpg&fit=crop&w=476&h=595&q=80`;
  }

  const absolute = new URL(src, siteUrl).href;

  return passThrough(src)
    ? absolute
    : new URL(
        `/cdn-cgi/image/width=476,height=595,fit=cover,format=jpeg,quality=80/${absolute}`,
        siteUrl
      ).href;
}

/** A `srcset` for `imageUrl`, or `undefined` when the original is served as it is. */
export function imageSrcSet(src: string): string | undefined {
  return passThrough(src)
    ? undefined
    : WIDTHS.map((width) => `${imageUrl(src, width)} ${width}w`).join(", ");
}
