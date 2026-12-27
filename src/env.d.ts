// Secrets set with `wrangler secret put` (or `.dev.vars` locally), which `wrangler types` can't
// see unless they are in `.dev.vars`.
declare namespace Cloudflare {
  interface Env {
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    RESEND_API_KEY?: string;
    RESEND_SEGMENT_ID?: string;
    STRIPE_SECRET_KEY?: string;
    STRIPE_WEBHOOK_SECRET?: string;
    TURNSTILE_SECRET?: string;
  }
}
