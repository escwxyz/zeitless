// `@tanstack/ai-cloudflare` takes the `Ai` binding as this package declares it, while `env.AI` has
// the type Wrangler generates for our runtime. They are the same binding but don't match as
// types. tsconfig.json points the package here, so that both mean Wrangler's.
export type * from "../node_modules/@cloudflare/workers-types/index.d.ts";

type GeneratedAi = Ai;

export type { GeneratedAi as Ai };
