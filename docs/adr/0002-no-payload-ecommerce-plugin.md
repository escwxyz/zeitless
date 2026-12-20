# Commerce is built in-house rather than on Payload's ecommerce plugin

The shop does not use `@payloadcms/plugin-ecommerce`. The plugin is built for general stock-and-variant retail, while this shop sells one-of-a-kind Pieces with Holds, Drops, Converted Prices fixed at Checkout, the Margin Scheme and a Cancellation Window, so most of the plugin would be overridden or worked around. Building the commerce collections ourselves also lets Checkout, Holds and notifications run on Cloudflare's own primitives (Durable Objects, Queues, D1) rather than on the plugin's assumptions.
