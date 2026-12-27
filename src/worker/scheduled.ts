import { getCommerce } from "@/modules/ecommerce/commerce/runtime.server";
import { getSubscribers } from "@/modules/marketing/subscribers/subscribers.server";

/** The commerce module's time-based moves, which read "now" from its clock. */
async function moveCommerce(): Promise<void> {
  const commerce = await getCommerce();
  await commerce.runScheduledWork();
}

/** Every minute. One kind of work failing doesn't keep the others from finishing. */
export const scheduled: ExportedHandlerScheduledHandler<Env> = async () => {
  const work = [
    moveCommerce(),
    // Tells Resend about the Subscribers it doesn't know of yet
    getSubscribers().runScheduledWork(),
  ];

  await Promise.allSettled(work);
  // Fails the run with the first error, now that everything has finished
  await Promise.all(work);
};
