import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import { asVisitor } from "@/lib/visitor.access";
import type { SeoMeta } from "@/payload-types";

import type { PageMeta } from "./seo";

/** Staff can clear a field, which leaves an empty text behind. */
const written = (text: string | null | undefined): string | undefined => {
  const trimmed = text?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** What Staff wrote in a document's SEO tab. */
export async function readPageMeta(
  payload: BasePayload,
  meta: SeoMeta | null | undefined
): Promise<PageMeta> {
  const imageId = relationId(meta?.image);

  const image =
    imageId === undefined
      ? null
      : await payload.findByID({
          collection: "images",
          id: imageId,
          depth: 0,
          disableErrors: true,
          ...asVisitor,
        });

  return {
    title: written(meta?.title),
    description: written(meta?.description),
    image:
      image?.url === null || image?.url === undefined
        ? undefined
        : { url: image.url, alt: image.alt },
  };
}
