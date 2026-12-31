import { describe, expect, it } from "vite-plus/test";

import { pieceSeoTitle, pieceStructuredData } from "./piece-structured-data";
import type { PieceView } from "./piece-view";

const site = {
  name: "Shop",
  description: "About the shop",
  absoluteUrl: (path: string) => new URL(path, "https://shop.example").href,
};

const piece: PieceView = {
  id: "1",
  slug: "coat",
  title: "Coat",
  state: "available",
  stateLabel: "Available",
  photos: [{ url: "/coat.jpg", alt: "A coat" }],
  brands: ["Acne Studios"],
  category: "Outerwear",
  styles: [],
  season: null,
  era: null,
  sizeLabel: "M",
  condition: "Good",
  conditionNote: null,
  fit: null,
  measurements: [],
  description: null,
  price: { amount: 12_950, currency: "EUR" },
  previousPrice: null,
  reserved: false,
  buyable: true,
  drop: null,
};

describe("A Piece's title for search engines", () => {
  it("starts with its Brands, unless it already names them", () => {
    expect(pieceSeoTitle("Goat Jacket", ["MOKOO"])).toBe("MOKOO Goat Jacket");
    expect(pieceSeoTitle("Coat", ["Nike", "Sacai"])).toBe("Nike × Sacai Coat");
    expect(pieceSeoTitle("Mokoo Goat Jacket", ["MOKOO"])).toBe(
      "Mokoo Goat Jacket"
    );
  });

  it("only counts a Brand as named by its whole name", () => {
    expect(pieceSeoTitle("Viscose Shirt", ["COS"])).toBe("COS Viscose Shirt");
    expect(pieceSeoTitle("A.P.C. Jeans", ["A.P.C."])).toBe("A.P.C. Jeans");
  });
});

describe("A Piece's structured data", () => {
  it("offers an Available Piece at its Price in major units", () => {
    const [product, breadcrumbs] = pieceStructuredData(
      piece,
      "outerwear",
      site
    );

    expect(product).toMatchObject({
      image: ["https://shop.example/coat.jpg"],
      offers: {
        price: 129.5,
        priceCurrency: "EUR",
        availability: "https://schema.org/InStock",
      },
    });
    expect(breadcrumbs).toMatchObject({
      itemListElement: [
        { position: 1, item: "https://shop.example/" },
        { position: 2, item: "https://shop.example/shop?category=outerwear" },
        { position: 3, item: "https://shop.example/pieces/coat" },
      ],
    });
  });

  it("doesn't call a Piece that can't be bought in stock", () => {
    const [product] = pieceStructuredData(
      { ...piece, state: "held", reserved: true, buyable: false },
      undefined,
      site
    );

    expect(product).toMatchObject({
      offers: { availability: "https://schema.org/OutOfStock" },
    });
  });

  it("makes no offer for a Sold Piece", () => {
    const [product] = pieceStructuredData(
      { ...piece, state: "sold", buyable: false, price: null },
      undefined,
      site
    );

    expect(JSON.stringify(product)).not.toContain("offers");
  });
});
