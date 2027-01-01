import type { GlobalConfig } from "payload";

import { nobody } from "@/modules/system/auth/auth.access";

import { KEPT_KINDS, versionColumn } from "./kept-kinds";

/**
 * One row with a number per kind of kept data, raised by every change to it (ADR 0012). It is a
 * global only so that Payload's migrations know the table: the shop reads and writes it directly.
 */
export const DataVersions: GlobalConfig = {
  slug: "data-versions",
  admin: { hidden: true },
  access: { read: nobody, update: nobody },
  versions: false,
  fields: KEPT_KINDS.map((kind) => ({
    name: versionColumn(kind),
    type: "number",
    required: true,
    defaultValue: 0,
  })),
};
