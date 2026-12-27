import { getPayload } from "payload";
import type { BasePayload } from "payload";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import type { Imprint } from "@/payload-types";
import config from "@/payload.config";

import { DEFAULT_SITE } from "./site-defaults";
import { readLegalPage, readSite, siteName } from "./site.server";

const asStaff = { overrideAccess: true } as const;

let payload: BasePayload;

// Payload ignores a node's version, but its types still ask for one
const node = { version: 1 } as const;

const element = {
  ...node,
  direction: "ltr",
  format: "",
  indent: 0,
} as const;

const content: Imprint["content"] = {
  root: {
    ...element,
    type: "root",
    children: [
      {
        ...element,
        type: "paragraph",
        textFormat: 0,
        textStyle: "",
        children: [
          {
            ...node,
            type: "text",
            detail: 0,
            format: 0,
            mode: "normal",
            style: "",
            text: "Example Street 1, Berlin",
          },
        ],
      },
    ],
  },
};

/** Renames the shop as a Staff member with this role. */
const change = async (role: "admin" | "editor") => {
  const user = await payload.create({
    collection: "users",
    data: {
      name: role,
      role,
      email: `${role}@example.com`,
      password: "correct horse battery",
    },
    ...asStaff,
  });

  return await payload.updateGlobal({
    slug: "site-settings",
    data: { name: `By ${role}` },
    overrideAccess: false,
    user,
  });
};

describe("The site", () => {
  beforeAll(async () => {
    payload = await getPayload({ config });
  });

  it("has its defaults and no Legal Pages before anything is saved", async () => {
    await expect(readSite(payload)).resolves.toStrictEqual({
      ...DEFAULT_SITE,
      contactEmail: null,
      legalPages: [],
    });
    await expect(siteName(payload)).resolves.toBe(DEFAULT_SITE.name);
    await expect(readLegalPage(payload, "terms")).rejects.toMatchObject({
      isNotFound: true,
    });
  });

  it("shows what was saved", async () => {
    await payload.updateGlobal({
      slug: "site-settings",
      data: { name: "Renamed", contactEmail: "hello@example.com" },
      ...asStaff,
    });
    await payload.updateGlobal({
      slug: "imprint",
      data: { title: "Impressum", content },
      ...asStaff,
    });

    await expect(siteName(payload)).resolves.toBe("Renamed");
    await expect(readSite(payload)).resolves.toMatchObject({
      name: "Renamed",
      tagline: DEFAULT_SITE.tagline,
      contactEmail: "hello@example.com",
      legalPages: [{ slug: "imprint", title: "Impressum" }],
    });
    await expect(readLegalPage(payload, "imprint")).resolves.toMatchObject({
      title: "Impressum",
      content,
    });
  });

  it("refuses a Legal Page without content", async () => {
    await expect(
      payload.updateGlobal({
        slug: "terms",
        data: { title: "Terms" },
        ...asStaff,
      })
    ).rejects.toThrow(/content/iu);
  });

  it("can only be changed by an Admin", async () => {
    await expect(change("admin")).resolves.toMatchObject({ name: "By admin" });
    await expect(change("editor")).rejects.toMatchObject({ status: 403 });
  });
});
