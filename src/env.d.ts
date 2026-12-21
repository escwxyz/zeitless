// Secrets set with `wrangler secret put` (or `.dev.vars` locally), which `wrangler types` can't
// see unless they are in `.dev.vars`.
declare namespace Cloudflare {
  interface Env {
    STRIPE_SECRET_KEY?: string;
    STRIPE_WEBHOOK_SECRET?: string;
  }
}
