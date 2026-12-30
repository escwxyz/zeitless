# The Assistant runs within the included Cloudflare allowance

The Assistant must not cost anything beyond the Workers Paid plan. The plan includes 10,000 Workers AI Neurons a day and bills whatever goes over, and we found no Cloudflare setting that stops Workers AI at that point. So the shop stops itself: one Durable Object counts Neurons for the whole shop, sets aside the most an answer could cost before it starts, and corrects that to the real usage afterwards. At 8,000 Neurons the Assistant is unavailable until 00:00 UTC. The rest is left for embeddings, local testing and other projects on the same account, which this counter can't see. A daily budget in AI Gateway backs it up, but isn't exact: its cost is an estimate, and it allows requests when it can't read the spend.

This decides two more things:

- **Only models hosted on Workers AI.** Claude and GPT through AI Gateway are billed separately.
- **Vectorize directly, not AI Search.** AI Search would chunk, embed and re-rank for us, but includes 1,000 semantic searches a month and bills the rest. At about 120 answers a day, that lasts about eight days. Vectorize includes roughly 48,000 at 1,024 dimensions. In exchange, we split and embed texts ourselves in a Queue consumer, and use the shop's `search` collection for exact names.

## Consequences

- On a busy day the Assistant stops. Visitors can still ask for Staff.
- The counter needs each model's Neuron prices. Changing the model means updating them.
- Quotas and prices are those documented in December 2026.
