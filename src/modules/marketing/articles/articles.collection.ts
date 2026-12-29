import {
  BlockquoteFeature,
  BlocksFeature,
  BoldFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  ItalicFeature,
  lexicalEditor,
  LinkFeature,
  OrderedListFeature,
  ParagraphFeature,
  UnorderedListFeature,
} from "@payloadcms/richtext-lexical";
import type { CollectionConfig } from "payload";
import { z } from "zod";

import { isStaff } from "@/modules/system/auth/auth.access";

import { readArticles } from "./articles.access";
import {
  CalloutBlock,
  PhotoBlock,
  PieceMentionBlock,
  PiecesBlock,
} from "./articles.block";
import { datePublished } from "./articles.hook";

const savedSlug = z.string().min(1);

// Something Staff write for the Journal, to present Pieces or to teach Customers about them.
export const Articles: CollectionConfig = {
  slug: "articles",
  admin: {
    group: "Marketing",
    useAsTitle: "title",
    defaultColumns: ["title", "category", "_status", "publishedAt"],
    // In full, because the admin panel's button copies it (or opens it with ⌘ or Ctrl). An Article
    // that was never saved has no slug yet.
    preview: (doc, { req }) => {
      const { data: slug } = savedSlug.safeParse(doc.slug);

      return slug === undefined
        ? null
        : `${req.origin ?? ""}/journal/${encodeURIComponent(slug)}?preview=true`;
    },
  },
  access: {
    read: readArticles,
    readVersions: isStaff,
    create: isStaff,
    update: isStaff,
    delete: isStaff,
  },
  hooks: {
    beforeChange: [datePublished],
  },
  // The one collection with versions: Staff prepare changes to a published Article as a draft
  versions: { drafts: true, maxPerDoc: 20 },
  fields: [
    {
      type: "tabs",
      // The SEO plugin adds its tab after this one. Payload only shows fields in the sidebar from
      // outside the tabs.
      tabs: [
        {
          label: "Article",
          fields: [
            { name: "title", type: "text", required: true },
            {
              name: "excerpt",
              type: "textarea",
              required: true,
              maxLength: 200,
              admin: {
                description:
                  "One or two sentences for the Journal, search engines and shared links.",
              },
            },
            {
              name: "cover",
              type: "upload",
              relationTo: "images",
              required: true,
            },
            {
              name: "content",
              type: "richText",
              required: true,
              editor: lexicalEditor({
                features: [
                  FixedToolbarFeature(),
                  InlineToolbarFeature(),
                  ParagraphFeature(),
                  // The title is the page's only h1
                  HeadingFeature({ enabledHeadingSizes: ["h2", "h3"] }),
                  BoldFeature(),
                  ItalicFeature(),
                  UnorderedListFeature(),
                  OrderedListFeature(),
                  BlockquoteFeature(),
                  HorizontalRuleFeature(),
                  LinkFeature({
                    enabledCollections: ["articles", "drops", "pieces"],
                  }),
                  BlocksFeature({
                    blocks: [PiecesBlock, PhotoBlock, CalloutBlock],
                    inlineBlocks: [PieceMentionBlock],
                  }),
                ],
              }),
            },
          ],
        },
      ],
    },
    {
      name: "slug",
      type: "slug",
      useAsSlug: "title",
      admin: { position: "sidebar" },
    },
    {
      name: "category",
      type: "relationship",
      relationTo: "article-categories",
      index: true,
      admin: { position: "sidebar" },
    },
    {
      name: "publishedAt",
      type: "date",
      index: true,
      admin: {
        position: "sidebar",
        date: { pickerAppearance: "dayAndTime" },
        description:
          "Set when published. A published Article with a later date stays hidden until then.",
      },
    },
  ],
};
