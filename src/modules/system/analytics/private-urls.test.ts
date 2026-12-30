import { describe, expect, it } from "vite-plus/test";

import { withoutPrivateLinks } from "./private-urls";

describe("Links in analytics events", () => {
  it.each([
    ["https://shop.test/orders/s3cret", "https://shop.test/orders/private"],
    ["https://shop.test/chat/s3cret", "https://shop.test/chat/private"],
    [
      "/sign-in?redirect=%2Fchat%2Fs3cret&a=1",
      "/sign-in?redirect=%2Fchat%2Fprivate&a=1",
    ],
    ["/news/confirm/s3cret?utm=a", "/news/confirm/private?utm=a"],
    [
      "/checkout/cancelled?checkout=12&token=s3cret#main",
      "/checkout/cancelled?checkout=private&token=private#main",
    ],
    [
      "/checkout/complete?session_id=cs_live_1",
      "/checkout/complete?session_id=private",
    ],
  ])("hides the private part of %s", (url, hidden) => {
    expect(withoutPrivateLinks({ $current_url: url })).toStrictEqual({
      $current_url: hidden,
    });
  });

  it("looks in nested values and property names", () => {
    expect(
      withoutPrivateLinks({
        $heatmap_data: { "https://shop.test/orders/s3cret": [{ x: 1 }] },
        $elements: [{ attr__href: "/orders/s3cret" }],
      })
    ).toStrictEqual({
      $heatmap_data: { "https://shop.test/orders/private": [{ x: 1 }] },
      $elements: [{ attr__href: "/orders/private" }],
    });
  });

  it("leaves everything else alone", () => {
    const event = {
      $current_url: "https://shop.test/shop?category=jackets",
      $session_id: "0199",
      title: 'A "quoted" title',
    };

    expect(withoutPrivateLinks(event)).toStrictEqual(event);
  });
});
