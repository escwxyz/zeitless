import { describe, expect, it } from "vite-plus/test";

import { listingPath, metaDescription, pageSeo } from "./seo";

const matches = [
  {
    routeId: "/_frontend",
    loaderData: {
      site: {
        name: "Shop",
        tagline: "Archive",
        description: "About the shop",
        url: "https://shop.example",
      },
    },
  },
];

describe("A page's tags", () => {
  it("describe the shop when the page says nothing of its own", () => {
    const { links, meta } = pageSeo(matches, { path: "/" });

    expect(links).toStrictEqual([
      { rel: "canonical", href: "https://shop.example/" },
    ]);
    expect(meta).toContainEqual({ title: "Shop · Archive" });
    expect(meta).toContainEqual({
      name: "description",
      content: "About the shop",
    });
  });

  it("give addresses in full, and leave ones elsewhere alone", () => {
    const { meta } = pageSeo(matches, {
      title: "Coat",
      path: "/pieces/coat",
      image: { url: "https://assets.example/coat.jpg", alt: "A coat" },
    });

    expect(meta).toContainEqual({ title: "Coat · Shop" });
    expect(meta).toContainEqual({
      property: "og:url",
      content: "https://shop.example/pieces/coat",
    });
    expect(meta).toContainEqual({
      property: "og:image",
      content: "https://assets.example/coat.jpg",
    });
  });

  it("share the shop's own image when the page has none", () => {
    const { meta } = pageSeo(matches, { title: "Drop", path: "/drops/one" });

    expect(meta).toContainEqual({
      property: "og:image",
      content: "https://shop.example/og.png",
    });
  });

  it("prefer what Staff wrote, with their title as it is", () => {
    const { meta } = pageSeo(matches, {
      meta: {
        title: "A coat like no other",
        description: "Written by Staff",
        image: { url: "/staff.jpg", alt: "Chosen by Staff" },
      },
      title: "Coat",
      description: "A coat",
      image: { url: "/coat.jpg", alt: "A coat" },
    });

    expect(meta).toContainEqual({ title: "A coat like no other" });
    expect(meta).toContainEqual({
      property: "og:title",
      content: "A coat like no other",
    });
    expect(meta).toContainEqual({
      name: "description",
      content: "Written by Staff",
    });
    expect(meta).toContainEqual({
      property: "og:image",
      content: "https://shop.example/staff.jpg",
    });
    expect(JSON.stringify(meta)).not.toContain("coat.jpg");
  });

  it("keep a private page's address out", () => {
    const seo = pageSeo(matches, {
      title: "Order",
      path: "/orders/secret",
      noIndex: true,
    });

    expect(seo.meta).toContainEqual({ name: "robots", content: "noindex" });
    expect(JSON.stringify(seo)).not.toContain("secret");
  });

  it("claim no address when the layout failed to load", () => {
    expect(pageSeo([], { path: "/archive" }).links).toStrictEqual([]);
  });
});

describe("The address of a page of results", () => {
  it("keeps the page number, but no filters", () => {
    expect(listingPath("/archive", {})).toBe("/archive");
    expect(listingPath("/archive", { page: 1 })).toBe("/archive");
    expect(listingPath("/archive", { page: 2, brand: undefined })).toBe(
      "/archive?page=2"
    );
    expect(listingPath("/archive", { page: 2, brand: "acne" })).toBe(
      "/archive"
    );
  });
});

describe("A description", () => {
  it("is one line, cut between words", () => {
    expect(metaDescription(" One\n\n two ")).toBe("One two");

    const cut = metaDescription("word ".repeat(100));

    expect(cut).toMatch(/word…$/u);
    expect(cut.length).toBeLessThanOrEqual(160);
  });

  it("reads a list as a sentence, without its bullets", () => {
    const list = "two-way zippers, goat leather, slim fit";

    expect(
      metaDescription("- two-way zippers\n- goat leather\n\n- slim fit")
    ).toBe(list);
    expect(metaDescription("- two-way zippers - goat leather - slim fit")).toBe(
      list
    );
    expect(metaDescription("Details:\n• wool\n• lined")).toBe(
      "Details: wool, lined"
    );
  });

  it("keeps dashes that aren't bullets", () => {
    expect(metaDescription("A two-way zip - barely worn")).toBe(
      "A two-way zip - barely worn"
    );
    expect(metaDescription("-10°C rated jacket")).toBe("-10°C rated jacket");
    expect(metaDescription("- 10 pockets\n-lined\n•100% wool")).toBe(
      "10 pockets, lined, 100% wool"
    );
  });
});
