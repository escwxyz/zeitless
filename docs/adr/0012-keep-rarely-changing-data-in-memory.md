# Keep rarely changing data in the Worker's memory, checked by one row

Every page needs the Brands, Categories, Styles, Measurement Names, Exchange Rates, Shipping Zones, settings, Legal Pages and often Articles, which Staff change a few times a month. Each Worker now keeps them in memory. One row in `data_versions` holds a number per kind of data, and Payload hooks raise it with every change. Each request reads that row once, and reads a kind again when its number differs. So Staff see their changes on the next page load, which a plain time limit can't offer.

Kinds are also read again after an hour, or after five minutes for Articles, because those appear at a set time without anyone saving. Totals of lists are kept for five minutes without a check: counting reads every match, and the number is only shown.

Pieces, prices, Drops, Carts, Holds and Checkout are never kept.

We considered:

- **Cloudflare KV.** A change can take a minute or more to reach every location. That is the delay we wanted to avoid.
- **Redis, also through `payload-kv`.** Another vendor and a network trip, to hold a small amount of text. `payload-kv` is for counters, feeds and expiring fields, and doesn't keep the results of ordinary reads.
- **Cloudflare's Workers Cache.** It stores whole responses, and ours contain the visitor's currency, destination, cookie choice and sign-in. Worth another look if traffic grows.
- **TanStack Query.** It works in the browser, so it saves nothing on a first page load, and TanStack Router already keeps page data there.
- **Comparing the count and latest change of each table** instead of a version. It reads every row of those tables on each request, and misses a change that is saved out of order.
- **Database triggers** to raise the versions. Payload's SQLite migrations rebuild tables, which drops their triggers without a word.

## Consequences

- Whoever changes one of these tables with SQL must raise its version too. Otherwise the change shows after up to an hour.
- A kept value is shared by every visitor, so it can't depend on who asks: currency and destination are applied afterwards.
- Nothing may wait for another request's database call, which Workers forbid. Only finished values are shared between requests.
- If D1 read replicas are ever turned on, the version and the data must be read in one session. Otherwise a replica's older data could be kept under a newer version.
- Lists of Pieces are found with our own SQL (`piece-lists.d1.ts`) and then read through Payload, whose access rules still decide what a visitor sees. Payload's own query for a Brand went through every listed Piece. `rows-read.test.ts` fails when a page reads too much again.
