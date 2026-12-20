import path from "node:path";

import { sqliteD1Adapter } from "@payloadcms/db-d1-sqlite";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { r2Storage } from "@payloadcms/storage-r2";
import { env } from "cloudflare:workers";
import { buildConfig } from "payload";

import { Accounts } from "@/collections/accounts";
import { Brands } from "@/collections/brands";
import { Categories } from "@/collections/categories";
import { Checkouts } from "@/collections/checkouts";
import { DropReminders } from "@/collections/drop-reminders";
import { Drops } from "@/collections/drops";
import { ExchangeRates } from "@/collections/exchange-rates";
import { Images } from "@/collections/images";
import { Orders } from "@/collections/orders";
import { Pieces } from "@/collections/pieces";
import { Sessions } from "@/collections/sessions";
import { ShippingZones } from "@/collections/shipping-zones";
import { Styles } from "@/collections/styles";
import { Users } from "@/collections/users";
import { Verifications } from "@/collections/verifications";
import { Videos } from "@/collections/videos";
import { Withdrawals } from "@/collections/withdrawals";

const { dirname } = import.meta;

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: dirname,
    },
    components: {
      // Payload hides its own login form when the local strategy is disabled
      afterLogin: ["/components/admin/auth#AdminAuth"],
    },
  },
  collections: [
    // Catalogue
    Pieces,
    Drops,
    Brands,
    Categories,
    Styles,
    Images,
    Videos,
    // Sales
    Orders,
    Checkouts,
    Withdrawals,
    // Settings
    ExchangeRates,
    ShippingZones,
    // Marketing
    DropReminders,
    // People and auth
    Users,
    Sessions,
    Accounts,
    Verifications,
  ],
  editor: lexicalEditor(),
  // In the CLI, `env` comes from `.dev.vars`. A `PAYLOAD_SECRET` set in the shell wins, so
  // `bun run deploy:database` can run with the deployed Worker's secret.
  secret: process.env.PAYLOAD_SECRET || env.PAYLOAD_SECRET || "",
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
  db: sqliteD1Adapter({
    binding: env.DATABASE,
    idType: "uuid",
    blocksAsJSON: true,
    migrationDir: path.resolve(dirname, "migrations"),
  }),
  storage: [
    r2Storage({
      bucket: env.R2,
      collections: { images: true },
    }),
  ],
});
