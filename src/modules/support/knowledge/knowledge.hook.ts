import { waitUntil } from "cloudflare:workers";
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
} from "payload";
import { z } from "zod";

import { reportServerError } from "@/modules/system/errors/report-error.server";

import type {
  KnowledgeCollection,
  KnowledgeMessage,
  NamingCollection,
} from "./knowledge.schema";
import { knowledgeQueue } from "./runtime.server";

const saved = z.object({ id: z.string() });
const named = saved.extend({ name: z.string() });

async function send(message: KnowledgeMessage) {
  try {
    await knowledgeQueue().send(message);
  } catch (error) {
    // The nightly check finds what got lost here
    if (error instanceof Error) {
      reportServerError(error, "queueing a document for the index");
    }
  }
}

/** Saving never waits for the index, and never fails because of it. */
const tell = (message: KnowledgeMessage) => {
  waitUntil(send(message));
};

export const documentSaved =
  (collection: KnowledgeCollection): CollectionAfterChangeHook =>
  ({ doc }) => {
    tell({ kind: "document", collection, id: saved.parse(doc).id });
  };

export const documentDeleted =
  (collection: KnowledgeCollection): CollectionAfterDeleteHook =>
  ({ doc }) => {
    tell({ kind: "document", collection, id: saved.parse(doc).id });
  };

export const legalPageSaved: GlobalAfterChangeHook = ({ global }) => {
  tell({ kind: "document", collection: "legal-pages", id: global.slug });
};

/** A Piece's text names its Brands, Category and Styles, so it changes with them. */
export const nameChanged =
  (collection: NamingCollection): CollectionAfterChangeHook =>
  ({ doc, operation, previousDoc }) => {
    if (operation !== "update") {
      return;
    }

    const { id, name } = named.parse(doc);

    if (name !== named.parse(previousDoc).name) {
      tell({ kind: "renamed", collection, id });
    }
  };
