import { env } from "cloudflare:workers";
import { getPayload } from "payload";
import type { BasePayload } from "payload";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import config from "@/payload.config";

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="WIDTH" height="HEIGHT"><rect width="100%" height="100%" fill="teal"/></svg>';

/** Marks where a camera would write its details, such as where the photo was taken. */
const CAMERA_DETAILS = "GPS 52.5200 N 13.4050 E";

/** A JPEG with a comment segment holding `CAMERA_DETAILS`. */
async function jpeg(width: number, height: number): Promise<Buffer> {
  const svg = SVG.replace("WIDTH", `${width}`).replace("HEIGHT", `${height}`);

  const result = await env.IMAGES.input(new Blob([svg]).stream()).output({
    format: "image/jpeg",
  });

  const plain = Buffer.from(await result.response().arrayBuffer());
  const details = Buffer.from(CAMERA_DETAILS);
  const comment = Buffer.from([0xff, 0xfe, 0, details.byteLength + 2]);

  return Buffer.concat([
    plain.subarray(0, 2),
    comment,
    details,
    plain.subarray(2),
  ]);
}

function photo(data: Buffer, name = "jacket.front.jpeg") {
  return { data, mimetype: "image/jpeg", name, size: data.byteLength };
}

async function storedFile(prefix: string): Promise<Buffer> {
  const { objects } = await env.R2.list({ prefix });
  const [only] = objects;

  expect(objects).toHaveLength(1);

  const object = await env.R2.get(only.key);

  return Buffer.from(await object!.arrayBuffer());
}

describe("Uploading a photo", () => {
  let payload: BasePayload;

  beforeAll(async () => {
    payload = await getPayload({ config });
  });

  it("stores one smaller WebP without the camera's details", async () => {
    const original = await jpeg(4000, 3000);

    expect(original.includes(CAMERA_DETAILS)).toBeTruthy();

    const before = await env.R2.list();

    const image = await payload.create({
      collection: "images",
      data: { alt: "A jacket" },
      file: photo(original),
      overrideAccess: true,
    });

    expect(image).toMatchObject({
      filename: "jacket.front.webp",
      mimeType: "image/webp",
      width: 2560,
      height: 1920,
    });

    const after = await env.R2.list();
    const known = new Set(before.objects.map(({ key }) => key));
    const added = after.objects.filter(({ key }) => !known.has(key));

    expect(added).toHaveLength(1);

    const stored = await storedFile(added[0].key);

    expect(stored.byteLength).toBe(image.filesize);
    expect(stored.includes(CAMERA_DETAILS)).toBeFalsy();
  });

  it("limits the height of an upright photo", async () => {
    const image = await payload.create({
      collection: "images",
      data: { alt: "A coat" },
      file: photo(await jpeg(3000, 4000)),
      overrideAccess: true,
    });

    expect(image).toMatchObject({ width: 1920, height: 2560 });
  });

  it("doesn't enlarge a small photo", async () => {
    const image = await payload.create({
      collection: "images",
      data: { alt: "A tag" },
      file: photo(await jpeg(600, 400)),
      overrideAccess: true,
    });

    expect(image).toMatchObject({ width: 600, height: 400 });
  });

  it("optimizes a replacement, and keeps the photo when only its text changes", async () => {
    const image = await payload.create({
      collection: "images",
      data: { alt: "A shoe" },
      file: photo(await jpeg(600, 400)),
      overrideAccess: true,
    });

    const renamed = await payload.update({
      collection: "images",
      id: image.id,
      data: { alt: "A left shoe" },
      overrideAccess: true,
    });

    expect(renamed.filename).toBe(image.filename);

    const replaced = await payload.update({
      collection: "images",
      id: image.id,
      data: {},
      file: photo(await jpeg(4000, 3000), "sole.jpg"),
      overrideAccess: true,
    });

    expect(replaced).toMatchObject({
      filename: "sole.webp",
      mimeType: "image/webp",
      width: 2560,
    });
  });

  it("refuses a file over 5 MB", async () => {
    await expect(
      payload.create({
        collection: "images",
        data: { alt: "A huge photo" },
        file: photo(Buffer.alloc(5_000_001)),
        overrideAccess: true,
      })
    ).rejects.toThrow("Photos can be at most 5 MB.");
  });

  it("refuses a file that isn't a photo", async () => {
    await expect(
      payload.create({
        collection: "images",
        data: { alt: "Not a photo" },
        file: photo(Buffer.from("not a photo")),
        overrideAccess: true,
      })
    ).rejects.toThrow("could not be processed");
  });

  it("refuses a photo declared as another type", async () => {
    const before = await env.R2.list();

    await expect(
      payload.create({
        collection: "images",
        data: { alt: "A mislabelled photo" },
        file: {
          ...photo(await jpeg(600, 400)),
          mimetype: "application/octet-stream",
        },
        overrideAccess: true,
      })
    ).rejects.toThrow("Photos must be JPEG or WebP files.");

    const after = await env.R2.list();

    expect(after.objects).toHaveLength(before.objects.length);
  });

  it("leaves another collection's file alone when a request also reads photos", async () => {
    const file = {
      data: Buffer.from("a video"),
      mimetype: "video/mp4",
      name: "runway.mp4",
      size: 7,
    };

    await expect(
      payload.find({
        collection: "images",
        limit: 1,
        overrideAccess: true,
        req: { file },
      })
    ).resolves.toHaveProperty("docs");
  });

  it("refuses a visitor before processing their file", async () => {
    // Processing this would fail with its own error, so a refusal shows it was never tried
    await expect(
      payload.create({
        collection: "images",
        data: { alt: "Not Staff" },
        file: photo(Buffer.from("not a photo")),
        overrideAccess: false,
      })
    ).rejects.toThrow("not allowed");
  });
});
