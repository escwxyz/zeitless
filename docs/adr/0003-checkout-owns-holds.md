# Checkout owns Holds and serializes replacement per Customer

A Piece is unique. Serializing access to each Piece cannot prevent two concurrent Checkouts for the same Customer with different Carts. The Customer Durable Object therefore serializes the whole start, including ending the previous Checkout before checking the new Cart's availability. An unavailable replacement does not restore the old Checkout.

Checkout owns Hold placement and release behind the existing commerce interface. Payments verifies Stripe status. Orders records successful purchases. Keep the 30-minute Hold from ADR 0001 and actively close payment at its deadline. If Stripe's requested expiry needs extra time for session creation, keep Pieces Held until payment is ruled out. Retry uncertain expiration automatically. A payment that won the race takes precedence over abandonment or expiry, even when its webhook arrives later.

This trades temporary availability during Stripe failures for protection against resale. A replacement must wait or fail while the previous payment is unresolved.
