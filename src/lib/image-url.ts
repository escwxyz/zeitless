const WIDTHS = [320, 640, 960, 1440];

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
export function imageUrl(src: string, width: number): string {
  if (isUnsplash(src)) {
    return unsplashUrl(src, width);
  }

  if (passThrough(src)) {
    return src;
  }

  const path = src.startsWith("/") ? src.slice(1) : src;

  return `/cdn-cgi/image/width=${width},format=auto,quality=80/${path}`;
}

/** A `srcset` for `imageUrl`, or `undefined` when the original is served as it is. */
export function imageSrcSet(src: string): string | undefined {
  return passThrough(src)
    ? undefined
    : WIDTHS.map((width) => `${imageUrl(src, width)} ${width}w`).join(", ");
}
