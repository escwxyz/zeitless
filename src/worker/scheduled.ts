import { getCommerce } from "@/modules/ecommerce/commerce/runtime.server";

/** Every minute: the commerce module's time-based moves, which read "now" from its clock. */
export const scheduled: ExportedHandlerScheduledHandler<Env> = async () => {
  const commerce = await getCommerce();
  await commerce.runScheduledWork();
};
