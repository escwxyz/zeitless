Welcome to your new TanStack Start app!

# Getting Started

To run this application:

```bash
bun install
bun --bun run dev
```

# Building For Production

To build this application for production:

```bash
bun --bun run build
```

## Styling

This project uses [Tailwind CSS](https://tailwindcss.com/) for styling.

### Removing Tailwind CSS

If you prefer not to use Tailwind CSS:

1. Remove the demo pages in `src/routes/demo/`
2. Replace the Tailwind import in `src/styles.css` with your own styles
3. Remove `tailwindcss()` from the plugins array in `vite.config.ts`
4. Remove `@tailwindcss/vite` and `tailwindcss` from `package.json`

## Deployment

Merging into `main` runs `.github/workflows/deploy.yml`. It runs the tests, builds, migrates the remote D1 database, then deploys the Worker with its secrets. To redeploy without a merge, for example after changing a secret, run `gh workflow run deploy.yml`.

### Where each value lives

| Value | Where | Needed for |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Actions secret | Deploying (required) |
| `CLOUDFLARE_ACCOUNT_ID` | Actions variable | Deploying (required) |
| `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET` | Actions secret | The Worker (required) |
| `RESEND_API_KEY` | Actions secret | Sending email and the news list (required) |
| `RESEND_SEGMENT_ID` | Actions variable | Adding Subscribers to Resend, and sending to them |
| `TURNSTILE_SECRET` | Actions secret | The bot check on sign-in, news and Drop Reminder forms (required) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Actions secret | Google sign-in |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Actions secret | Payments |
| `HOG_PERSONAL_API_KEY` | Actions secret | Sending source maps to PostHog. A service account's key with only the `error_tracking:write` scope |
| `HOG_PROJECT_ID` | Actions variable | Sending source maps to PostHog. The number in the project's URL |
| `MAINTENANCE_MODE`, `BETTER_AUTH_URL`, `SHOP_URL`, `ASSETS_URL`, `EMAIL_FROM`, `TURNSTILE_SITE_KEY`, `POSTHOG_PROJECT_TOKEN`, `POSTHOG_HOST`, `RESEND_NEWSLETTER_TOPIC_ID`, `RESEND_DROP_TOPIC_ID` | `vars` in `wrangler.jsonc` | Public settings |

Set them with `gh secret set <NAME>` and `gh variable set <NAME>`. GitHub is the source of truth: each deploy overwrites the Worker's secrets with the ones set there. Deleting a secret from GitHub doesn't remove it from the Worker, so also run `bunx wrangler secret delete <NAME>`.

To add a secret, add it to `deploy.yml`, `.dev.vars.example` and `src/env.d.ts`. For local development, copy `.dev.vars.example` to `.dev.vars`.

### Maintenance mode

While `MAINTENANCE_MODE` in `wrangler.jsonc` is `"true"`, the deployed shop redirects every storefront page to `/maintenance`. `/admin`, `/api` and `/robots.txt` stay open, so Staff can keep preparing the shop. To open it, set the value to `"false"` and merge into `main`. `vp dev` ignores the setting: open `/maintenance` there to see the page.

### Chat

Visitors can chat with Staff once **Settings > Chat** in the admin panel has "Let visitors start a chat" on, which it isn't at first. Turning it off again only stops new Conversations. Staff answer in the chat at the bottom right of every admin page, and count as there while they have any of those pages open. Set an address under Settings > Chat to get an email when a visitor asks for someone and nobody is there, or nobody took over within 5 minutes. **Support > Conversations** lists every chat of the last 90 days.

`vp dev` has everything the chat with Staff needs. Emails appear in its console, including the link back to a Conversation.

### The Assistant

An AI answers visitors before Staff do, once "Let the Assistant answer" is on under Settings > Chat, which it isn't at first. It is silent from the moment a visitor asks for a person or someone takes over, until Staff hand back or close the Conversation. The same page has its greeting and guidance on what matters at the moment. How it behaves is in `src/modules/support/assistant/instructions.ts`.

It has to stay within what the Workers Paid plan includes ([ADR 0010](docs/adr/0010-assistant-runs-within-included-allowance.md)). The limits are in `assistant-limits.ts` next to it: 8,000 Neurons a day for the whole shop, 15 answers a day per Account or browser, and 30 per IP address. They start again at 00:00 UTC.

It only runs in the deployed Worker, as Workers AI has no local version, and the tests use a scripted model. After changing the model or the instructions, ask it the questions in [#43](https://github.com/escwxyz/z/issues/43) again.

### What the Assistant knows

It searches Pieces for sale, Articles, Brands, Legal Pages and the **FAQs** Staff write in the admin panel, or start from a reply in the chat with "Save as FAQ". Each save puts the document's ID on a Queue, whose consumer updates the Vectorize index. Every night the Worker compares the index with everything the shop publishes, which also catches Pieces that were sold or came back. To do that right away, run `bun run index:knowledge`.

`vp dev` and the tests have no Vectorize, so there the search goes by names only.

### Analytics and errors

PostHog covers analytics, heatmaps and error tracking. `POSTHOG_PROJECT_TOKEN` in `wrangler.jsonc` turns it on, and an empty one turns it off.

In the browser, PostHog only loads once a visitor allows analytics cookies, and it stops and deletes its cookies when they change their mind. The shop's own events, such as adding to the Cart or starting a chat, are listed with their properties in `src/modules/system/analytics/analytics-events.ts`. Send one with `capture`, which does nothing without consent. They never hold an email address, a name or what someone wrote in the chat, but they do hold what was searched for.

The secrets in Order, sign-up and Checkout links are removed from every event, so add new kinds of private links to `src/modules/system/analytics/private-urls.ts`. The Worker reports its own errors without anything about the visitor, so those need no consent.

Each deploy sends its source maps to PostHog, so errors there show the original code. `public/.assetsignore` keeps the browser's maps off the shop. A failed upload doesn't stop the deploy.

### Migrations

`payload migrate:create` writes `import { MigrateUpArgs, MigrateDownArgs, sql }`, which Node can't load because the first two are types. Move them to their own `import type` line, like the existing migrations. The Test workflow fails if you forget.

### First-time setup

1. Create the bucket, the queues and the Assistant's index:

   ```bash
   bunx wrangler r2 bucket create zeitless-r2 --jurisdiction eu
   bunx wrangler queues create zeitless-emails
   bunx wrangler queues create zeitless-indexing
   bunx wrangler vectorize create zeitless-knowledge --dimensions=1024 --metric=cosine
   ```

2. Create a Cloudflare API token from the **Edit Cloudflare Workers** template, and add the account permissions **D1: Edit** and **Queues: Edit**. Limit it to this account and the `zeitless.com` zone, then run `gh secret set CLOUDFLARE_API_TOKEN`. Cloudflare doesn't document whether a Worker that uses Workers AI and Vectorize needs more. If a deploy fails with an authentication error, add **Workers AI: Read** and **Vectorize: Edit**.
3. In Google's OAuth client, allow `https://zeitless.com/api/auth/callback/google`.
4. In Stripe, add a webhook endpoint for `https://zeitless.com/api/stripe/webhook` with the events `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded` and `checkout.session.async_payment_failed`, then run `gh secret set STRIPE_WEBHOOK_SECRET` with that endpoint's signing secret and redeploy. Sandboxes and live mode each need their own endpoint, matching the mode of `STRIPE_SECRET_KEY`.
5. Connect `assets.zeitless.com` to the `zeitless-r2` bucket, under the bucket's **Settings** > **Custom Domains**.
6. Turn on **Transformations** for the `zeitless.com` zone, under **Images** > **Transformations**. Until then, every `/cdn-cgi/image/` URL returns a 404 and product photos don't load. The free plan makes 5,000 sizes a month (each width of each photo counts once, and so does each upload), after which new ones fail. Turn on the paid plan before the shop gets there.
7. In Resend, verify the domain of `EMAIL_FROM`, create an API key with **full access** (a sending-only key can't manage contacts), then run `gh secret set RESEND_API_KEY`. For the news, create a segment and run `gh variable set RESEND_SEGMENT_ID`, then create two **public** topics, Newsletter and Drop Announcements, that contacts are opted in to by default. That default can't be changed later.
8. In Turnstile, create a widget for `zeitless.com`. Put its site key in `wrangler.jsonc` and run `gh secret set TURNSTILE_SECRET` with its secret.
9. Right after the first deploy, open `https://zeitless.com/admin` and create the first admin. Until someone does, anyone can.
10. Create the Assistant's gateway, `zeitless`, with Cloudflare's CLI (`bun add --global cf`, then `cf auth login`). It is separate from the account's other gateways, so nothing else uses up its requests per minute. Set `CLOUDFLARE_ACCOUNT_ID` first.

    ```sh
    cf ai-gateway gateways create --body '{"id":"zeitless","authentication":true,"collect_logs":false,"cache_ttl":0,"cache_invalidate_on_update":false,"rate_limiting_interval":60,"rate_limiting_limit":300,"rate_limiting_technique":"fixed","multiprovider_enabled":false}'
    ```

    It keeps no logs and caches nothing, as Conversations are private. With `multiprovider_enabled` off, the model only runs at Cloudflare. It needs no spending limit: the shop counts Neurons itself (ADR 0010).

11. Run `bun run index:knowledge` to fill the Assistant's index with what is already in the database.
12. Before turning the chat on under **Settings** > **Chat**, make sure the Privacy Policy covers it, and write FAQs for what the legal pages leave open, such as delivery times.

## Routing

This project uses [TanStack Router](https://tanstack.com/router) with file-based routing. Routes are managed as files in `src/routes`.

### Adding A Route

To add a new route to your application just add a new file in the `./src/routes` directory.

TanStack will automatically generate the content of the route file for you.

Now that you have two routes you can use a `Link` component to navigate between them.

### Adding Links

To use SPA (Single Page Application) navigation you will need to import the `Link` component from `@tanstack/react-router`.

```tsx
import { Link } from "@tanstack/react-router";
```

Then anywhere in your JSX you can use it like so:

```tsx
<Link to="/about">About</Link>
```

This will create a link that will navigate to the `/about` route.

More information on the `Link` component can be found in the [Link documentation](https://tanstack.com/router/v1/docs/framework/react/api/router/linkComponent).

### Using A Layout

In the File Based Routing setup the layout is located in `src/routes/__root.tsx`. Anything you add to the root route will appear in all the routes. The route content will appear in the JSX where you render `{children}` in the `shellComponent`.

Here is an example layout that includes a header:

```tsx
import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "My App" },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <header>
          <nav>
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
          </nav>
        </header>
        {children}
        <Scripts />
      </body>
    </html>
  ),
});
```

More information on layouts can be found in the [Layouts documentation](https://tanstack.com/router/latest/docs/framework/react/guide/routing-concepts#layouts).

## Server Functions

TanStack Start provides server functions that allow you to write server-side code that seamlessly integrates with your client components.

```tsx
import { createServerFn } from "@tanstack/react-start";

const getServerTime = createServerFn({
  method: "GET",
}).handler(async () => {
  return new Date().toISOString();
});

// Use in a component
function MyComponent() {
  const [time, setTime] = useState("");

  useEffect(() => {
    getServerTime().then(setTime);
  }, []);

  return <div>Server time: {time}</div>;
}
```

## API Routes

You can create API routes by using the `server` property in your route definitions:

```tsx
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/hello")({
  server: {
    handlers: {
      GET: () => json({ message: "Hello, World!" }),
    },
  },
});
```

## Data Fetching

There are multiple ways to fetch data in your application. You can use TanStack Query to fetch data from a server. But you can also use the `loader` functionality built into TanStack Router to load the data for a route before it's rendered.

For example:

```tsx
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/people")({
  loader: async () => {
    const response = await fetch("https://swapi.dev/api/people");
    return response.json();
  },
  component: PeopleComponent,
});

function PeopleComponent() {
  const data = Route.useLoaderData();
  return (
    <ul>
      {data.results.map((person) => (
        <li key={person.name}>{person.name}</li>
      ))}
    </ul>
  );
}
```

Loaders simplify your data fetching logic dramatically. Check out more information in the [Loader documentation](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading#loader-parameters).

# Learn More

You can learn more about all of the offerings from TanStack in the [TanStack documentation](https://tanstack.com).

For TanStack Start specific documentation, visit [TanStack Start](https://tanstack.com/start).
