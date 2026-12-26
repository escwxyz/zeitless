import { env } from "cloudflare:workers";

/**
 * Where a stored image is served from: the bucket's public domain. `prefix` is the folder the
 * storage plugin keeps the file in, which is unique per upload.
 */
export function imageFileUrl({
  filename,
  prefix = "",
}: {
  filename: string;
  prefix?: string;
}): string {
  const path = prefix === "" ? filename : `${prefix}/${filename}`;
  const key = path.split("/").map(encodeURIComponent).join("/");

  return new URL(key, env.ASSETS_URL).toString();
}
