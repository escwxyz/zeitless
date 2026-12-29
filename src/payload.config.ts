import path from "node:path";

import { sqliteD1Adapter } from "@payloadcms/db-d1-sqlite";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { r2Storage } from "@payloadcms/storage-r2";
import { env } from "cloudflare:workers";
import { buildConfig } from "payload";

import { Brands } from "@/modules/ecommerce/catalogue/brands.collection";
import { Categories } from "@/modules/ecommerce/catalogue/categories.collection";
import { Pieces } from "@/modules/ecommerce/catalogue/pieces.collection";
import { Styles } from "@/modules/ecommerce/catalogue/styles.collection";
import { Checkouts } from "@/modules/ecommerce/checkout/checkouts.collection";
import { Drops } from "@/modules/ecommerce/drops/drops.collection";
import { Orders } from "@/modules/ecommerce/orders/orders.collection";
import { Shipments } from "@/modules/ecommerce/orders/shipments.collection";
import { Withdrawals } from "@/modules/ecommerce/orders/withdrawals.collection";
import { PaymentEvents } from "@/modules/ecommerce/payments/payment-events.collection";
import { ExchangeRates } from "@/modules/ecommerce/pricing/exchange-rates.collection";
import { ShippingZones } from "@/modules/ecommerce/shipping/shipping-zones.collection";
import { ArticleCategories } from "@/modules/marketing/articles/article-categories.collection";
import { Articles } from "@/modules/marketing/articles/articles.collection";
import { DropAnnouncements } from "@/modules/marketing/drop-announcements/drop-announcements.collection";
import { DropReminders } from "@/modules/marketing/drop-reminders/drop-reminders.collection";
import { Subscribers } from "@/modules/marketing/subscribers/subscribers.collection";
import { Accounts } from "@/modules/system/auth/accounts.collection";
import { Customers } from "@/modules/system/auth/customers.collection";
import { Sessions } from "@/modules/system/auth/sessions.collection";
import { Users } from "@/modules/system/auth/users.collection";
import { Verifications } from "@/modules/system/auth/verifications.collection";
import { explainErrorToStaff } from "@/modules/system/errors/errors.hook";
import { imageFileUrl } from "@/modules/system/media/image-file-url";
import { Images } from "@/modules/system/media/images.collection";
import { Videos } from "@/modules/system/media/videos.collection";
import { LegalPages } from "@/modules/system/site/legal-pages.global";
import { SiteSettings } from "@/modules/system/site/site-settings.global";
import { plugins } from "@/plugins";
import { configEmailAdapter } from "@/plugins/email";

const { dirname } = import.meta;

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: dirname,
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
    Shipments,
    Checkouts,
    Withdrawals,
    PaymentEvents,
    // Settings
    ExchangeRates,
    ShippingZones,
    // Marketing
    Articles,
    ArticleCategories,
    DropAnnouncements,
    DropReminders,
    Subscribers,
    // Staff
    Users,
    // Customers and their sign-in
    Customers,
    Sessions,
    Accounts,
    Verifications,
  ],
  globals: [SiteSettings, ...LegalPages],
  // Deployed Workers refuse more PBKDF2 iterations than this. The local runtime doesn't, so
  // Payload's default of 600,000 only fails in production.
  auth: { passwordHashIterations: 100_000 },
  editor: lexicalEditor(),
  hooks: { afterError: [explainErrorToStaff] },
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
      collections: {
        // The public domain only serves the deployed bucket. In development, files are in the local
        // one, which Payload serves from `/api/images/file`.
        images:
          process.env.NODE_ENV === "production"
            ? { generateFileURL: imageFileUrl }
            : true,
      },
    }),
  ],
  email: configEmailAdapter(env.RESEND_API_KEY),
  plugins,
});
