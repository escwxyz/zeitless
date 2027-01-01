import type { File, Payload, PayloadRequest } from "payload";

import {
  COMMERCE_CONTEXT,
  PRICE_CHANGED_AT_CONTEXT,
} from "@/modules/ecommerce/commerce/commerce.access";
import { EU_COUNTRIES } from "@/modules/ecommerce/shipping/countries";
import type { CountryCode } from "@/modules/ecommerce/shipping/countries";
import type { Piece } from "@/payload-types";

import { seedArticles } from "./articles";
import {
  MOCK_BRANDS,
  MOCK_CATEGORIES,
  MOCK_DROPS,
  MOCK_MEASUREMENT_NAMES,
  MOCK_PIECES,
  MOCK_STYLES,
} from "./fixtures";
import type { MockPiece } from "./fixtures";
import { mockPiecePhotos } from "./piece-photos";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("&", "and")
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replaceAll(/^-|-$/gu, "");

const BRAND_DESCRIPTIONS = {
  "Arcadia Mountain Works": {
    description:
      "Alpine technical shells and grid fleeces engineered in the Pacific Northwest during the late 1990s and 2000s.",
  },
  "Field Office": {
    description:
      "Utilitarian ripstop shirting, packable anoraks, and studio workwear drawn from archival military field manuals.",
  },
  "Hollow Lane": {
    description:
      "Weatherproof trail runners and low-profile approach footwear built with Vibram outsoles and membrane uppers.",
  },
  "Kessel Supply": {
    description:
      "Heavyweight double-knee canvas trousers, smock anoraks, and rolltop carry goods sourced from European surplus.",
  },
  Northwall: {
    description:
      "Expedition-grade 3-layer hardshells, belay parkas, and alpine climbing trousers from late-90s to 2010s runs.",
  },
  "Otto Werk": {
    description:
      "German workshop moleskin overshirts, duck canvas chore vests, and unlined utility outerwear.",
  },
  "Sendai Utility": {
    description:
      "Japanese modular technical outerwear, articulated cargo silhouettes, and multi-pocket field vests.",
  },
  "Tern & Co": {
    description:
      "Merino watch caps, heavyweight graphic tees, and compact daily nylon slings.",
  },
  "Vantage Alpine": {
    description:
      "High-altitude down parkas, deep-pile polar fleeces, and storm shells designed for sub-zero conditions.",
  },
} satisfies Record<string, { description: string; website?: string }>;

const BRAND_DESCRIPTION_MAP = new Map<
  string,
  { description: string; website?: string }
>(Object.entries(BRAND_DESCRIPTIONS));

const SEED_EXCHANGE_RATES = [
  { currency: "USD" as const, rate: 1.08 },
  { currency: "GBP" as const, rate: 0.86 },
  { currency: "CHF" as const, rate: 0.95 },
  { currency: "SEK" as const, rate: 11.4 },
];

const EU_WITHOUT_DE = [...EU_COUNTRIES].filter(
  (code): code is CountryCode => code !== "DE"
);

const SEED_SHIPPING_ZONES: {
  name: string;
  restOfWorld: boolean;
  countries?: CountryCode[];
  shippingRate: number;
  carrier: string;
}[] = [
  {
    name: "Germany",
    restOfWorld: false,
    countries: ["DE"],
    shippingRate: 690,
    carrier: "DHL",
  },
  {
    name: "European Union",
    restOfWorld: false,
    countries: EU_WITHOUT_DE,
    shippingRate: 1490,
    carrier: "DHL",
  },
  {
    name: "United Kingdom",
    restOfWorld: false,
    countries: ["GB"],
    shippingRate: 1990,
    carrier: "DHL Express",
  },
  {
    name: "Rest of World",
    restOfWorld: true,
    shippingRate: 2990,
    carrier: "DHL Express",
  },
];

const COLLECTIONS_TO_CLEAR = [
  "search",
  "articles",
  "article-categories",
  "drop-reminders",
  "pieces",
  "drops",
  "brands",
  "categories",
  "styles",
  "measurement-names",
  "images",
  "exchange-rates",
  "shipping-zones",
] as const;

const VALID_ERAS: readonly NonNullable<Piece["era"]>[] = [
  "Pre-1970s",
  "1970s",
  "1980s",
  "1990s",
  "Y2K",
  "2010s",
  "2020s",
];

function parseSeason(
  season: string | null
): { year?: number; half?: "ss" | "aw" } | undefined {
  if (season === null) {
    return undefined;
  }

  const match = /^(?<year>\d{4})(?<half>SS|AW)$/iu.exec(season.trim());

  if (match?.groups === undefined) {
    return undefined;
  }

  const year = Number(match.groups.year);
  const half = match.groups.half?.toLowerCase();

  if (half !== "ss" && half !== "aw") {
    return undefined;
  }

  return { year, half };
}

const parseEra = (era: string | null): Piece["era"] =>
  VALID_ERAS.find((option) => option === era);

async function fetchImageFile(url: string, name: string): Promise<File> {
  const fetchUrl = `${url}?auto=format&fit=crop&w=1200&q=80&fm=jpg`;
  const response = await fetch(fetchUrl);

  if (!response.ok) {
    throw new Error(
      `Failed to fetch seed image ${fetchUrl}: HTTP ${response.status}`
    );
  }

  const bytes = await response.arrayBuffer();

  return {
    name: `${name}.jpg`,
    data: Buffer.from(bytes),
    mimetype: "image/jpeg",
    size: bytes.byteLength,
  };
}

async function runSequential<T>(
  items: readonly T[],
  fn: (item: T) => Promise<void>,
  index = 0
): Promise<void> {
  const item = items[index];

  if (item === undefined) {
    return;
  }

  await fn(item);
  await runSequential(items, fn, index + 1);
}

async function clearCollections(payload: Payload, req?: PayloadRequest) {
  await runSequential(COLLECTIONS_TO_CLEAR, async (collection) => {
    const result = await payload.delete({
      collection,
      overrideAccess: true,
      req,
      where: { id: { exists: true } },
    });

    if (result.errors.length > 0) {
      throw new Error(
        `Failed to clear collection "${collection}": ${result.errors.map((err) => err.message).join("; ")}`
      );
    }
  });
}

async function seedSettings(payload: Payload, req?: PayloadRequest) {
  await Promise.all(
    SEED_EXCHANGE_RATES.map(async (rate) => {
      await payload.create({
        collection: "exchange-rates",
        data: rate,
        overrideAccess: true,
        req,
      });
    })
  );

  // Sequential so Shipping Zone coverage validation sees each previous zone cleanly
  await runSequential(SEED_SHIPPING_ZONES, async (zone) => {
    await payload.create({
      collection: "shipping-zones",
      data: zone,
      overrideAccess: true,
      req,
    });
  });
}

async function seedCategories(payload: Payload, req?: PayloadRequest) {
  const ids = new Map<string, string>();

  const create = async (name: string, parent?: string) => {
    const { id } = await payload.create({
      collection: "categories",
      data: { name, slug: slugify(name), parent },
      overrideAccess: true,
      req,
    });

    ids.set(name, id);

    return id;
  };

  await Promise.all(
    MOCK_CATEGORIES.map(async ({ name, children }) => {
      const parent = await create(name);

      await Promise.all(
        children.map(async (child) => await create(child, parent))
      );
    })
  );

  return ids;
}

async function seedTaxonomies(payload: Payload, req?: PayloadRequest) {
  const [brands, categoryIds, styles, measurementNames] = await Promise.all([
    Promise.all(
      MOCK_BRANDS.map(async (name) => {
        const meta = BRAND_DESCRIPTION_MAP.get(name) ?? {
          description: `Curated archive pieces by ${name}.`,
        };

        const doc = await payload.create({
          collection: "brands",
          data: {
            name,
            slug: slugify(name),
            description: meta.description,
            website: meta.website,
          },
          overrideAccess: true,
          req,
        });

        return [name, doc.id] as const;
      })
    ),
    seedCategories(payload, req),
    Promise.all(
      MOCK_STYLES.map(async (name) => {
        const doc = await payload.create({
          collection: "styles",
          data: { name, slug: slugify(name) },
          overrideAccess: true,
          req,
        });

        return [name, doc.id] as const;
      })
    ),
    Promise.all(
      MOCK_MEASUREMENT_NAMES.map(async (name) => {
        const doc = await payload.create({
          collection: "measurement-names",
          data: { name },
          overrideAccess: true,
          req,
        });

        return [name, doc.id] as const;
      })
    ),
  ]);

  return {
    brandIds: new Map(brands),
    categoryIds,
    styleIds: new Map(styles),
    measurementNameIds: new Map(measurementNames),
  };
}

async function seedImages(payload: Payload, req?: PayloadRequest) {
  const uniqueImageUrls = new Map<string, { alt: string; slug: string }>();

  for (const piece of MOCK_PIECES) {
    for (const [index, photo] of mockPiecePhotos(piece).entries()) {
      if (!uniqueImageUrls.has(photo.url)) {
        uniqueImageUrls.set(photo.url, {
          alt: photo.alt,
          slug: `${piece.slug}-${index + 1}`,
        });
      }
    }
  }

  const downloaded = await Promise.all(
    [...uniqueImageUrls.entries()].map(async ([url, { alt, slug }]) => ({
      url,
      alt,
      file: await fetchImageFile(url, slug),
    }))
  );

  const imageIds = new Map<string, string>();

  await runSequential(downloaded, async ({ url, alt, file }) => {
    const doc = await payload.create({
      collection: "images",
      data: { alt },
      file,
      overrideAccess: true,
      req,
    });

    imageIds.set(url, doc.id);
  });

  return imageIds;
}

async function seedDrops(payload: Payload, now: number, req?: PayloadRequest) {
  const released: { id: string; releaseAt: string }[] = [];

  const entries = await Promise.all(
    MOCK_DROPS.map(async (drop) => {
      const releaseAt = new Date(
        now + drop.releaseInHours * HOUR_MS
      ).toISOString();

      // Create unreleased first so Pieces pass `filterOptions: { releasedAt: { exists: false } }`
      const doc = await payload.create({
        collection: "drops",
        data: {
          name: drop.name,
          slug: drop.slug,
          description: drop.description,
          dropLimit: drop.dropLimit ?? undefined,
          releaseAt,
        },
        overrideAccess: true,
        req,
      });

      if (drop.releaseInHours <= 0) {
        released.push({ id: doc.id, releaseAt });
      }

      return [drop.slug, doc.id] as const;
    })
  );

  return { dropIds: new Map(entries), releasedDrops: released };
}

interface SeedLookups {
  brandIds: Map<string, string>;
  categoryIds: Map<string, string>;
  styleIds: Map<string, string>;
  measurementNameIds: Map<string, string>;
  imageIds: Map<string, string>;
  dropIds: Map<string, string>;
}

async function createSeedPiece(
  payload: Payload,
  piece: MockPiece,
  lookups: SeedLookups,
  tenDaysAgo: string,
  req?: PayloadRequest
) {
  const photos = mockPiecePhotos(piece).flatMap(({ url }) => {
    const id = lookups.imageIds.get(url);

    return id === undefined ? [] : [id];
  });

  const brands = piece.brands.flatMap((name) => {
    const id = lookups.brandIds.get(name);

    return id === undefined ? [] : [id];
  });

  const category = lookups.categoryIds.get(piece.category);

  if (category === undefined) {
    throw new Error(`Missing seeded category for ${piece.category}`);
  }

  const styles = piece.styles.flatMap((name) => {
    const id = lookups.styleIds.get(name);

    return id === undefined ? [] : [id];
  });

  const measurements = piece.measurements.map(({ name, cm }) => {
    const id = lookups.measurementNameIds.get(name);

    if (id === undefined) {
      throw new Error(`Missing seeded Measurement Name for ${name}`);
    }

    return { name: id, cm };
  });

  const drop =
    piece.drop === undefined ? undefined : lookups.dropIds.get(piece.drop);

  const cost = Math.round((piece.price * 0.45) / 100) * 100;
  const hasReduction = piece.previousPrice !== undefined;

  const context = hasReduction
    ? { [COMMERCE_CONTEXT]: true, [PRICE_CHANGED_AT_CONTEXT]: tenDaysAgo }
    : { [COMMERCE_CONTEXT]: true };

  const created = await payload.create({
    collection: "pieces",
    context,
    data: {
      title: piece.title,
      slug: piece.slug,
      state: piece.state,
      photos,
      description: piece.description,
      brands,
      category,
      drop,
      styles,
      season: parseSeason(piece.season),
      era: parseEra(piece.era),
      sizeLabel: piece.sizeLabel,
      condition: piece.condition,
      conditionNote: piece.conditionNote ?? undefined,
      fit: piece.fit,
      measurements,
      price: hasReduction ? piece.previousPrice : piece.price,
      cost,
    },
    overrideAccess: true,
    req,
  });

  if (hasReduction) {
    await payload.update({
      collection: "pieces",
      id: created.id,
      context: { [COMMERCE_CONTEXT]: true },
      data: { price: piece.price },
      overrideAccess: true,
      req,
    });
  }
}

/**
 * Seeds the local Payload database with the Zeitless mock catalogue, Drops,
 * Exchange Rates, Shipping Zones, Journal Articles, and uploaded Unsplash imagery.
 *
 * Follows the Payload website template seed structure; preserves `users` and auth tables.
 */
export async function seed({
  payload,
  req,
}: {
  payload: Payload;
  req?: PayloadRequest;
}): Promise<void> {
  payload.logger.info("Seeding local Zeitless storefront data...");

  payload.logger.info(
    "— Clearing existing catalogue & settings collections..."
  );
  await clearCollections(payload, req);

  payload.logger.info("— Seeding exchange rates & shipping zones...");
  await seedSettings(payload, req);

  payload.logger.info("— Seeding brands, categories & styles...");

  const { brandIds, categoryIds, styleIds, measurementNameIds } =
    await seedTaxonomies(payload, req);

  payload.logger.info("— Uploading unique Unsplash imagery...");
  const imageIds = await seedImages(payload, req);
  payload.logger.info(`— Uploaded ${imageIds.size} images.`);

  payload.logger.info("— Seeding drops...");
  const now = Date.now();
  const { dropIds, releasedDrops } = await seedDrops(payload, now, req);

  payload.logger.info(`— Seeding ${MOCK_PIECES.length} archive pieces...`);
  const tenDaysAgo = new Date(now - 10 * DAY_MS).toISOString();

  const lookups: SeedLookups = {
    brandIds,
    categoryIds,
    styleIds,
    measurementNameIds,
    imageIds,
    dropIds,
  };

  await runSequential(MOCK_PIECES, async (piece) => {
    await createSeedPiece(payload, piece, lookups, tenDaysAgo, req);
  });

  if (releasedDrops.length > 0) {
    payload.logger.info("— Marking past drops as released...");
    await Promise.all(
      releasedDrops.map(async ({ id, releaseAt }) => {
        await payload.update({
          collection: "drops",
          id,
          data: { releasedAt: releaseAt },
          overrideAccess: true,
          req,
        });
      })
    );
  }

  payload.logger.info("— Seeding Journal articles...");
  await seedArticles(payload, dropIds, now, req);

  payload.logger.info("Seeded local Zeitless storefront successfully.");
}
