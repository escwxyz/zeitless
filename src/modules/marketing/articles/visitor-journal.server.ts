import { getRequestHeaders } from "@tanstack/react-start/server";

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
