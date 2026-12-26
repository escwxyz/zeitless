# Serialize payment settlement per Checkout and resume interrupted work

Stripe can deliver several events for a single payment. An event ID alone cannot distinguish an interrupted Checkout from one whose Order and confirmation are complete. D1 can also retain an Order when writing its lines fails.

The PaymentSettlement Durable Object serializes deliveries for one Checkout. It keeps the verified event, first receipt time and confirmation progress while work is pending. An alarm retries after one minute with exponential backoff capped at an hour. Once D1 records the outcome, the object discards the pending event, including its shipping address.

Checkout completes the sale. Order intake reuses an existing Order for the same payment intent, repairs missing lines from the Checkout and prepares the private link. Settlement links the Order and queues confirmation. Guest links for new Orders are reproducible using the Payload secret, so retries can reuse the link while D1 stores only a hash.

Queue acceptance and recording that acceptance are separate writes. An interruption between them can produce a second confirmation with the same link. A recorded acceptance prevents resending when only the final event receipt needs retrying. Email delivery after acceptance remains the Queue consumer's responsibility.

A webhook can also be late or never arrive, for example when its endpoint is misconfigured. The shop then asks Stripe for the session itself and settles the payment through the same object: when the Customer returns from Stripe's page, and when a Hold's deadline finds the session already paid. These use one fixed event ID per session, so a webhook that arrives later finds the Order recorded.
