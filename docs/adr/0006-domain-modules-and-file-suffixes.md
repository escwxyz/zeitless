# Domain modules and file-type suffixes

Code is organised by domain, not by technical layer. Everything one part of the domain needs (its Payload collections and hooks, its server logic, Durable Objects, server functions, zod schemas, admin and storefront components) lives in one module folder. Each file names what it is with a suffix: `<name>.<type>.ts`.

## Layout

```text
src/
├── app/          TanStack file routes only (they must live here)
├── modules/
│   ├── ecommerce/   catalogue, drops, pricing, shipping, checkout, payments, orders, commerce
│   ├── marketing/   articles, drop-announcements, drop-reminders, subscribers
│   ├── support/     conversations, inbox, assistant, knowledge, faqs, settings
│   └── system/      auth, media, notifications, site
├── components/   shared UI: the storefront shell (shop/), built on `@ui-sdk/react`
├── hooks/        React hooks used by frontend components (use-*.ts)
├── atoms/        jotai atoms
├── emails/       React Email templates (the `email:dev` preview reads this folder)
├── lib/          domain-free utilities
├── server.ts     the Worker entry: TanStack Start's custom server entry plus the Workers services
├── worker/       those services: dos/ (Durable Object exports), queues/, scheduled.ts
└── test/         shared test harness
```

`ecommerce/commerce` is the single way into buying. It composes the other ecommerce modules and holds their shared kernel: the commerce access options, `CommerceError`, the money fields and compare-and-set state moves. Other modules don't import each other's internals for things the kernel provides.

The groups follow the sections of `CONTEXT.md` and the shop's admin groups: what is bought and how (ecommerce), Articles and opt-ins to be told about Drops (marketing), Conversations and what the Assistant knows (support), and the platform beneath (system).

## Suffixes

| Suffix | Contains |
| --- | --- |
| `.collection.ts` | A Payload `CollectionConfig` |
| `.global.ts` | Payload `GlobalConfig`s |
| `.hook.ts` | Payload collection hooks (not React hooks, which are `hooks/use-*.ts`) |
| `.field.ts` | Reusable Payload fields |
| `.block.ts` | Payload blocks, such as those in an Article's rich text |
| `.access.ts` | Payload access functions, or Local API access options |
| `.endpoint.ts` | Payload REST endpoints |
| `.validation.ts` | Payload field and document validation |
| `.schema.ts` | zod schemas and form parsers |
| `.function.ts` | TanStack `createServerFn` server functions |
| `.server.ts` | Server-only logic. TanStack's import protection keeps it out of the client bundle |
| `.do.ts` | Durable Object classes |
| `.queue.ts` | Queue producers and consumers |
| `.port.ts` | An interface the module depends on, implemented by an adapter |
| `.d1.ts`, `.stripe.ts`, `.resend.ts`, `.vectorize.ts`, `.workers-ai.ts` | Adapters named for the technology behind them |
| `.type.ts` | Types only |
| `.admin.tsx` | Payload admin components, referenced by path from collections and `payload.config.ts` |
| `.component.tsx` | Storefront components that belong to one module |
| `.test.ts` | Tests. The files share a Worker, and storage is emptied between them |
| `.isolated.test.ts` | Tests that need a Worker of their own, as they mock a module or change what one reads from `env` when it loads. Slower to start |

A file without a suffix is pure, environment-free domain code (`prices.ts`, `currencies.ts`, `piece-state.ts`) that both client and server may import.

## Consequences

- No file uses `.client.*`: TanStack's import protection would keep it out of the server, and routes render on the server.
- Moving an admin component means changing its path string and regenerating `src/app/_payload/importMap.js`.
- Durable Object class names are unchanged. `wrangler.jsonc` binds them by class name. `worker/dos` re-exports them from their modules, and `src/server.ts` (Wrangler's `main` and TanStack Start's server entry) exports them from the Worker.
- Payload's CLI and its dev schema sync load the config through Wrangler's `getPlatformProxy()`, which never runs `main`. They warn that no Durable Object class is exported. That warning is expected and says nothing about the deployed Worker.
