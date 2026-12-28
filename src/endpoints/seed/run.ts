import { getPayload } from "payload";

import config from "@/payload.config";

import { seed } from "./index";
import { seedLegalPages } from "./legal-pages";

if (process.env.PAYLOAD_CLOUDFLARE_REMOTE === "true") {
  throw new Error(
    "Refusing to seed when PAYLOAD_CLOUDFLARE_REMOTE=true. Run seed only against the local database."
  );
}

const payload = await getPayload({ config });

await seed({ payload });

await seedLegalPages(payload);
