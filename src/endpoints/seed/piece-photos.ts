import type { Garment, MockPiece } from "./fixtures";

type PhotoSet = readonly [string, string, string, string];

const ALT_SUFFIXES = [
  "front editorial view",
  "fabric and construction detail",
  "silhouette and fit view",
  "archive styling detail",
] as const;

/** Verified Unsplash photography sets (4 plates per mock Piece for expanded gallery view). */
const PIECE_PHOTOS = {
  // Jackets — Shells, Parkas & Anoraks
  "northwall-3l-mountain-shell": [
    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea",
    "https://images.unsplash.com/photo-1544022613-e87ca75a784a",
    "https://images.unsplash.com/photo-1551028719-00167b16eac5",
    "https://images.unsplash.com/photo-1543076447-215ad9ba6923",
  ],
  "vantage-expedition-down-parka": [
    "https://images.unsplash.com/photo-1548126032-079a0fb0099d",
    "https://images.unsplash.com/photo-1539533018447-63fcce2678e3",
    "https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3",
    "https://images.unsplash.com/photo-1578932750294-f5075e85f44a",
  ],
  "field-office-sendai-packable-anorak": [
    "https://images.unsplash.com/photo-1551028719-00167b16eac5",
    "https://images.unsplash.com/photo-1543076447-215ad9ba6923",
    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea",
    "https://images.unsplash.com/photo-1490481651871-ab68de25d43d",
  ],
  "amw-alpine-guide-shell": [
    "https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3",
    "https://images.unsplash.com/photo-1578932750294-f5075e85f44a",
    "https://images.unsplash.com/photo-1544022613-e87ca75a784a",
    "https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5",
  ],
  "northwall-belay-down-jacket": [
    "https://images.unsplash.com/photo-1539533018447-63fcce2678e3",
    "https://images.unsplash.com/photo-1548126032-079a0fb0099d",
    "https://images.unsplash.com/photo-1539109136881-3be0616acf4b",
    "https://images.unsplash.com/photo-1441986300917-64674bd600d8",
  ],
  "kessel-smock-anorak": [
    "https://images.unsplash.com/photo-1543076447-215ad9ba6923",
    "https://images.unsplash.com/photo-1490481651871-ab68de25d43d",
    "https://images.unsplash.com/photo-1551028719-00167b16eac5",
    "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f",
  ],
  "amw-summit-down-top": [
    "https://images.unsplash.com/photo-1544022613-e87ca75a784a",
    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea",
    "https://images.unsplash.com/photo-1548126032-079a0fb0099d",
    "https://images.unsplash.com/photo-1539533018447-63fcce2678e3",
  ],
  "sendai-hardshell-gen2": [
    "https://images.unsplash.com/photo-1539109136881-3be0616acf4b",
    "https://images.unsplash.com/photo-1551028719-00167b16eac5",
    "https://images.unsplash.com/photo-1578932750294-f5075e85f44a",
    "https://images.unsplash.com/photo-1543076447-215ad9ba6923",
  ],
  "otto-werk-cream-anorak": [
    "https://images.unsplash.com/photo-1490481651871-ab68de25d43d",
    "https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5",
    "https://images.unsplash.com/photo-1434389677669-e08b4cac3105",
    "https://images.unsplash.com/photo-1441986300917-64674bd600d8",
  ],
  "vantage-rust-shell": [
    "https://images.unsplash.com/photo-1578932750294-f5075e85f44a",
    "https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3",
    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea",
    "https://images.unsplash.com/photo-1544022613-e87ca75a784a",
  ],

  // Trousers — Cargo & Climbing Pants
  "kessel-double-knee-cargo": [
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1",
    "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80",
    "https://images.unsplash.com/photo-1542272604-787c3835535d",
    "https://images.unsplash.com/photo-1473966968600-fa801b869a1a",
  ],
  "sendai-articulated-cargo": [
    "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80",
    "https://images.unsplash.com/photo-1542272604-787c3835535d",
    "https://images.unsplash.com/photo-1541099649105-f69ad21f3246",
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1",
  ],
  "northwall-climbing-pant": [
    "https://images.unsplash.com/photo-1542272604-787c3835535d",
    "https://images.unsplash.com/photo-1541099649105-f69ad21f3246",
    "https://images.unsplash.com/photo-1473966968600-fa801b869a1a",
    "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80",
  ],
  "field-office-stone-cargo": [
    "https://images.unsplash.com/photo-1473966968600-fa801b869a1a",
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1",
    "https://images.unsplash.com/photo-1542272604-787c3835535d",
    "https://images.unsplash.com/photo-1541099649105-f69ad21f3246",
  ],

  // Fleece & Knitwear
  "amw-grid-fleece-half-zip": [
    "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633",
    "https://images.unsplash.com/photo-1556821840-3a63f95609a7",
    "https://images.unsplash.com/photo-1564858775545-e2d21c3ceee0",
    "https://images.unsplash.com/photo-1576566588028-4147f3842f27",
  ],
  "vantage-polar-fleece-pullover": [
    "https://images.unsplash.com/photo-1556821840-3a63f95609a7",
    "https://images.unsplash.com/photo-1564858775545-e2d21c3ceee0",
    "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633",
    "https://images.unsplash.com/photo-1434389677669-e08b4cac3105",
  ],
  "northwall-black-fleece": [
    "https://images.unsplash.com/photo-1564858775545-e2d21c3ceee0",
    "https://images.unsplash.com/photo-1576566588028-4147f3842f27",
    "https://images.unsplash.com/photo-1556821840-3a63f95609a7",
    "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633",
  ],

  // Vests
  "sendai-modular-utility-vest": [
    "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f",
    "https://images.unsplash.com/photo-1434389677669-e08b4cac3105",
    "https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5",
    "https://images.unsplash.com/photo-1441986300917-64674bd600d8",
  ],
  "otto-werk-canvas-chore-vest": [
    "https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5",
    "https://images.unsplash.com/photo-1441986300917-64674bd600d8",
    "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f",
    "https://images.unsplash.com/photo-1490481651871-ab68de25d43d",
  ],
  "kessel-field-vest": [
    "https://images.unsplash.com/photo-1434389677669-e08b4cac3105",
    "https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5",
    "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f",
    "https://images.unsplash.com/photo-1441986300917-64674bd600d8",
  ],

  // Shirts & Overshirts
  "otto-werk-moleskin-overshirt": [
    "https://images.unsplash.com/photo-1596755094514-f87e34085b2c",
    "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf",
    "https://images.unsplash.com/photo-1598033129183-c4f50c736f10",
    "https://images.unsplash.com/photo-1589310243389-96a5483213a8",
  ],
  "field-office-ripstop-field-shirt": [
    "https://images.unsplash.com/photo-1598033129183-c4f50c736f10",
    "https://images.unsplash.com/photo-1589310243389-96a5483213a8",
    "https://images.unsplash.com/photo-1596755094514-f87e34085b2c",
    "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf",
  ],

  // Tees
  "northwall-summit-graphic-tee": [
    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab",
    "https://images.unsplash.com/photo-1521572267360-ee0c2909d518",
    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a",
    "https://images.unsplash.com/photo-1499971442178-8c10fdf5f6ac",
  ],
  "tern-ridge-line-tee": [
    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a",
    "https://images.unsplash.com/photo-1499971442178-8c10fdf5f6ac",
    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab",
    "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c",
  ],
  "amw-teal-tee": [
    "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c",
    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab",
    "https://images.unsplash.com/photo-1499971442178-8c10fdf5f6ac",
    "https://images.unsplash.com/photo-1521572267360-ee0c2909d518",
  ],

  // Footwear
  "hollow-lane-trail-runner-gtx": [
    "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb",
    "https://images.unsplash.com/photo-1551107696-a4b0c5a0d9a2",
    "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77",
    "https://images.unsplash.com/photo-1460353581641-37baddab0fa2",
  ],
  "hollow-lane-approach-shoe": [
    "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77",
    "https://images.unsplash.com/photo-1460353581641-37baddab0fa2",
    "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb",
    "https://images.unsplash.com/photo-1584735175315-9d5df23860e6",
  ],
  "hollow-lane-black-runner": [
    "https://images.unsplash.com/photo-1584735175315-9d5df23860e6",
    "https://images.unsplash.com/photo-1542291026-7eec264c27ff",
    "https://images.unsplash.com/photo-1551107696-a4b0c5a0d9a2",
    "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb",
  ],

  // Headwear
  "tern-merino-watch-cap": [
    "https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9",
    "https://images.unsplash.com/photo-1510598969022-c4c6c5d05769",
    "https://images.unsplash.com/photo-1588850561407-ed78c282e89b",
    "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f",
  ],
  "vantage-expedition-beanie": [
    "https://images.unsplash.com/photo-1510598969022-c4c6c5d05769",
    "https://images.unsplash.com/photo-1588850561407-ed78c282e89b",
    "https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9",
    "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f",
  ],

  // Bags
  "kessel-rolltop-sling": [
    "https://images.unsplash.com/photo-1553062407-98eeb64c6a62",
    "https://images.unsplash.com/photo-1536584754829-12214d404f32",
    "https://images.unsplash.com/photo-1544816155-12df9643f363",
    "https://images.unsplash.com/photo-1590874103328-eac38a683ce7",
  ],
  "tern-olive-sling": [
    "https://images.unsplash.com/photo-1544816155-12df9643f363",
    "https://images.unsplash.com/photo-1590874103328-eac38a683ce7",
    "https://images.unsplash.com/photo-1553062407-98eeb64c6a62",
    "https://images.unsplash.com/photo-1536584754829-12214d404f32",
  ],
} satisfies Record<string, PhotoSet>;

const PIECE_PHOTO_MAP = new Map<string, PhotoSet>(Object.entries(PIECE_PHOTOS));

const FALLBACK_BY_GARMENT: Record<Garment, PhotoSet> = {
  shell: PIECE_PHOTOS["northwall-3l-mountain-shell"],
  puffer: PIECE_PHOTOS["vantage-expedition-down-parka"],
  anorak: PIECE_PHOTOS["field-office-sendai-packable-anorak"],
  fleece: PIECE_PHOTOS["amw-grid-fleece-half-zip"],
  cargo: PIECE_PHOTOS["kessel-double-knee-cargo"],
  vest: PIECE_PHOTOS["sendai-modular-utility-vest"],
  overshirt: PIECE_PHOTOS["otto-werk-moleskin-overshirt"],
  tee: PIECE_PHOTOS["northwall-summit-graphic-tee"],
  sneaker: PIECE_PHOTOS["hollow-lane-trail-runner-gtx"],
  beanie: PIECE_PHOTOS["tern-merino-watch-cap"],
  sling: PIECE_PHOTOS["kessel-rolltop-sling"],
};

export function mockPiecePhotos(piece: MockPiece) {
  const urls =
    PIECE_PHOTO_MAP.get(piece.slug) ?? FALLBACK_BY_GARMENT[piece.garment];

  return urls.map((url, index) => ({
    url,
    alt: `${piece.title}, ${ALT_SUFFIXES[index] ?? "editorial view"}`,
  }));
}
