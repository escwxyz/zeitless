import type { BasePayload } from "payload";
import { z } from "zod";

import { pageNotFound } from "@/lib/not-found";
import { asVisitor } from "@/lib/visitor.access";
import { readPageMeta } from "@/modules/system/site/page-meta.server";

const brandImage = z.object({
  url: z.string().min(1),
  alt: z.string().catch(""),
});

export async function readBrand(payload: BasePayload, slug: string) {
  const {
    docs: [brand],
  } = await payload.find({
    collection: "brands",
    where: { slug: { equals: slug } },
    select: {
      name: true,
      description: true,
      slug: true,
      image: true,
      website: true,
      meta: true,
    },
    depth: 1,
    limit: 1,
    pagination: false,
    ...asVisitor,
  });

  if (brand === undefined) {
    pageNotFound();
  }

  const { name, description, image, website } = brand;

  return {
    name,
    description,
    slug: brand.slug,
    image: brandImage.safeParse(image).data ?? null,
    website: z.url().safeParse(website).data ?? null,
    meta: await readPageMeta(payload, brand.meta),
  };
}
