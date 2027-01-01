import { asVisitor } from "@/lib/visitor.access";
import { AN_HOUR, keep } from "@/modules/system/kept-data/kept-data.server";

const EVERY_ONE_BY_NAME = {
  depth: 0,
  pagination: false,
  sort: "name",
  ...asVisitor,
} as const;

/** Every Brand, by name. */
export const keptBrands = keep(
  { of: ["brands"], atMost: AN_HOUR },
  async (payload) => {
    const { docs } = await payload.find({
      collection: "brands",
      select: { name: true, slug: true },
      ...EVERY_ONE_BY_NAME,
    });

    return docs;
  }
);

/** Every Category with the one above it, by name. */
export const keptCategories = keep(
  { of: ["categories"], atMost: AN_HOUR },
  async (payload) => {
    const { docs } = await payload.find({
      collection: "categories",
      select: { name: true, slug: true, parent: true },
      ...EVERY_ONE_BY_NAME,
    });

    return docs;
  }
);

/** Every Style, by name. */
export const keptStyles = keep(
  { of: ["styles"], atMost: AN_HOUR },
  async (payload) => {
    const { docs } = await payload.find({
      collection: "styles",
      select: { name: true, slug: true },
      ...EVERY_ONE_BY_NAME,
    });

    return docs;
  }
);

/** Every Measurement Name. */
export const keptMeasurementNames = keep(
  { of: ["measurement-names"], atMost: AN_HOUR },
  async (payload) => {
    const { docs } = await payload.find({
      collection: "measurement-names",
      select: { name: true },
      ...EVERY_ONE_BY_NAME,
    });

    return docs;
  }
);

/** What to call each of them, by ID. */
export const namesOf = (
  docs: readonly { id: string; name: string }[]
): ReadonlyMap<string, string> =>
  new Map(docs.map(({ id, name }) => [id, name]));
