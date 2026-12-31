# The Assistant runs within the included Cloudflare allowance

The Assistant must not cost anything beyond the Workers Paid plan. The plan includes 10,000 Workers AI Neurons a day and bills whatever goes over, and we found no Cloudflare setting that stops Workers AI at that point. So the shop stops itself: one Durable Object counts Neurons for the whole shop, sets aside the most an answer could cost before it starts, and corrects that to the real usage afterwards. At 8,000 Neurons the Assistant is unavailable until 00:00 UTC. The rest is left for embeddings, local testing and other projects on the same account, which this counter can't see. A daily budget in AI Gateway, a policy of $0.11 that also starts again at 00:00 UTC, backs it up. It isn't exact: its cost is an estimate, spend is counted after a request, and Cloudflare doesn't say whether requests to Workers AI that aren't logged count.

This decides two more things:

- **Only models hosted on Workers AI.** Claude and GPT through AI Gateway are billed separately.
- **Vectorize directly, not AI Search.** AI Search would chunk, embed and re-rank for us, but includes 1,000 semantic searches a month and bills the rest. At about 120 answers a day, that lasts about eight days. Vectorize includes roughly 48,000 at 1,024 dimensions. In exchange, we split and embed texts ourselves in a Queue consumer, and use the shop's `search` collection for exact names.

## Consequences

- On a busy day the Assistant stops. Visitors can still ask for Staff.
- The counter needs each model's Neuron prices. Changing the model means updating them.
- Requests to the model go through our own counting `fetch`, because TanStack AI repeats a failed one by itself. Each request is measured with all that is sent, including the tools. One with an unknown outcome counts as the most it could have cost, and one that is larger than what is left of the amount set aside isn't sent.
- An answer is at most three model calls of 6,000 tokens in and 400 out. Tokens are estimated from the length of the text, on the high side. In December 2026 `gemma-4-26b-a4b-it` used 19 Neurons an answer on average, so 8,000 are enough for about 400 answers a day.
- Vectorize searches are counted in the same place, up to 1,500 a day.
- Quotas and prices are those documented in December 2026.
