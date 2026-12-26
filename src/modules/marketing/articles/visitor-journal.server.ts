import { getRequestHeaders } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";

import { shopPayload } from "@/lib/payload.server";
import { visitorCurrency } from "@/modules/ecommerce/pricing/visitor-currency.server";
import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

import { createJournal } from "./articles.server";

/** The Journal as a visitor may read it, with Pieces priced in their currency. */
export async function visitorJournal() {
  const payload = await shopPayload();

  return createJournal(payload, await visitorCurrency(payload));
}

/** Whether Staff sent this request, so it may preview drafts. */
export async function isStaffRequest(): Promise<boolean> {
  const payload = await shopPayload();
  const { user } = await payload.auth({ headers: getRequestHeaders() });

  return hasRole(user, ...STAFF_ROLES);
}

/** An address on the shop's own domain in full, as shared links need it. */
export const absoluteUrl = (path: string) =>
  new URL(path, env.SHOP_URL).toString();
