import type { Commerce } from "./commerce.server";

/**
 * The commerce module, loaded on first use. Collections, their hooks and endpoints reach it
 * this way because it imports the Payload config, which imports them.
 */
export async function loadCommerce(): Promise<Commerce> {
  const { getCommerce } = await import("./runtime.server");

  return await getCommerce();
}
