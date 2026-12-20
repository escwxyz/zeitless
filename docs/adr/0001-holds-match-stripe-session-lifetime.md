# Holds last as long as Stripe's Checkout Session, enforced by a Durable Object

A Hold on a Checkout's Pieces lasts 30 minutes, because a Stripe Checkout Session cannot expire sooner than 30 minutes after it is created; a shorter Hold would let a Customer pay on Stripe's page after their Pieces had been released and held by someone else, so one Piece could be sold twice. To keep Holds from blocking other Customers for that long, the shop expires the Stripe session itself as soon as the Customer abandons the Checkout or starts another one. Each Hold is placed, timed and released by a Durable Object, so concurrent Checkouts for the same Piece are serialised and an expired Hold is released even if no request arrives.

## Consequences

- Do not shorten the Hold below the Stripe session's lifetime without also expiring the session at the same moment.
- A Customer has at most one active Checkout; starting another abandons the first and releases its Hold.
