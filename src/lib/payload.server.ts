import { getPayload } from "payload";
import type { BasePayload } from "payload";

import config from "@/payload.config";

/** Payload for the storefront's server functions. Read as a visitor with `asVisitor`. */
export async function shopPayload(): Promise<BasePayload> {
  return await getPayload({ config });
}
