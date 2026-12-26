import type { CollectionBeforeChangeHook } from "payload";

import type { Article } from "@/payload-types";

/** An Article published without a date is dated now. Without one, Customers would never see it. */
export const datePublished: CollectionBeforeChangeHook<Article> = ({
  data,
  originalDoc,
}) => {
  const publishedAt =
    data.publishedAt === undefined
      ? originalDoc?.publishedAt
      : data.publishedAt;

  if (
    data._status === "published" &&
    (publishedAt === null || publishedAt === undefined)
  ) {
    data.publishedAt = new Date().toISOString();
  }

  return data;
};
