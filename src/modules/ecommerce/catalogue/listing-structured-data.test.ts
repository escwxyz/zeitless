import { describe, expect, it } from "vite-plus/test";

import {
  brandStructuredData,
  pieceListingStructuredData,
} from "./listing-structured-data";

const site = {
  name: "Shop",
  description: "About the shop",
  absoluteUrl: (path: string) => new URL(path, "https://shop.example").href,
};

const pieces = [
  { slug: "coat", title: "Coat" },
  { slug: "tee", title: "Tee" },
];

describe("A listing's structured data", () => {
  it("lists its Pieces in order, and the way to it", () => {
    const [page, trail] = pieceListingStructuredData(
      { name: "Catalogue", path: "/shop?page=2", pieces },
      site
    );

    expect(page).toMatchObject({
      url: "https://shop.example/shop?page=2",
      mainEntity: {
        itemListElement: [
          { position: 1, url: "https://shop.example/pieces/coat" },
          { position: 2, url: "https://shop.example/pieces/tee" },
        ],
      },
    });
    expect(trail).toMatchObject({
      itemListElement: [{ name: "Shop" }, { name: "Catalogue" }],
    });
  });

  it("says who a Brand is, without an image or website it doesn't have", () => {
    const [page] = brandStructuredData(
      {
        name: "Acne Studios",
        description: "From Stockholm",
        path: "/brands/acne-studios",
        image: null,
        website: null,
        pieces: [],
      },
      site
    );

    expect(page).toMatchObject({
      about: { "@type": "Brand", name: "Acne Studios" },
    });
    expect(JSON.stringify(page)).not.toMatch(/image|sameAs/u);
  });
});
