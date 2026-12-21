import { createFileRoute } from "@tanstack/react-router";

// Stripe's webhook. More specific than Payload's `/api/$`, so the router sends it here. The
// commerce module records each event by its ID, so Stripe retrying one changes nothing.
async function handleStripeEvent({ request }: { request: Request }) {
  const { getCommerce } =
    await import("@/modules/ecommerce/commerce/runtime.server");

  const commerce = await getCommerce();

  let event;

  try {
    event = await commerce.parsePaymentWebhook(
      await request.text(),
      request.headers.get("stripe-signature")
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const outcome = await commerce.recordPayment(event);

  return Response.json({ received: true, outcome });
}

export const Route = createFileRoute("/api/stripe/webhook")({
  server: {
    handlers: {
      POST: handleStripeEvent,
    },
  },
});
