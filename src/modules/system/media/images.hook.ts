import { env } from "cloudflare:workers";
import { APIError } from "payload";
import type { CollectionBeforeOperationHook } from "payload";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

import { IMAGE_MIME_TYPES } from "./image-types";

/** The longest side a photo is stored with. The storefront's widest image is 1440px. */
const MAX_SIDE = 2560;

/** High, because Cloudflare compresses the photo again for every size it serves. */
const QUALITY = 90;

/** Plenty for a photo that was optimized first. The Images binding itself stops at 20 MB. */
const MAX_BYTES = 5_000_000;

/** Operations nested in an upload share its request, so its file can come through here again. */
const optimized = new WeakSet<Buffer>();

async function optimize(data: Uint8Array): Promise<Buffer> {
  const result = await env.IMAGES.input(
    new Blob([new Uint8Array(data)]).stream()
  )
    .transform({ width: MAX_SIDE, height: MAX_SIDE, fit: "scale-down" })
    .output({ format: "image/webp", quality: QUALITY });

  return Buffer.from(await result.response().arrayBuffer());
}

/**
 * Replaces an uploaded photo with a smaller WebP before Payload stores it, so the original, with
 * its camera metadata, never reaches the public bucket. Payload only checks access after this
 * hook, so anyone who isn't Staff is left for it to refuse, before a paid transformation.
 */
export const optimizeUpload: CollectionBeforeOperationHook = async ({
  args,
  overrideAccess,
  req,
}) => {
  const { file } = req;

  if (
    file === undefined ||
    // Only creates and updates carry data. A read can share its request with another upload.
    !("data" in args) ||
    optimized.has(file.data)
  ) {
    return;
  }

  if (overrideAccess !== true && !hasRole(req.user, ...STAFF_ROLES)) {
    return;
  }

  // Payload checks the type it detects, not the declared one, so it would store a mislabelled photo
  // as it is.
  if (!IMAGE_MIME_TYPES.includes(file.mimetype)) {
    throw new APIError("Photos must be JPEG or WebP files.", 415);
  }

  if (file.data.byteLength > MAX_BYTES) {
    throw new APIError("Photos can be at most 5 MB.", 413);
  }

  let data: Buffer;

  try {
    data = await optimize(file.data);
  } catch (error) {
    req.payload.logger.error({ err: error }, "Could not optimize a photo");
    throw new APIError(
      "This photo could not be processed. Check that the file opens, then try again.",
      422
    );
  }

  optimized.add(data);

  req.file = {
    ...file,
    data,
    mimetype: "image/webp",
    name: `${file.name.replace(/\.[^.]+$/u, "")}.webp`,
    size: data.byteLength,
  };
};
