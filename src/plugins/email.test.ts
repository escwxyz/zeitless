import { env } from "cloudflare:workers";
import { getPayload } from "payload";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import config from "@/payload.config";

describe("Payload's email adapter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends through the EMAIL binding, from the shop's address", async () => {
    const send = vi.spyOn(env.EMAIL, "send");
    const payload = await getPayload({ config });

    await payload.sendEmail({
      to: "customer@example.com",
      subject: "Hello",
      html: "<p>Hello</p>",
    });

    expect(send).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        from: { name: "Zeitless", email: env.EMAIL_FROM },
        to: ["customer@example.com"],
        subject: "Hello",
        html: "<p>Hello</p>",
        text: "Hello",
      })
    );
  });

  it("only sends an attachment inline when it has a content id", async () => {
    const send = vi
      .spyOn(env.EMAIL, "send")
      .mockResolvedValue({ messageId: "test" });

    const payload = await getPayload({ config });
    const image = { content: "x", contentType: "image/png" };

    await payload.sendEmail({
      to: { name: "", address: "customer@example.com" },
      subject: "Hello",
      text: "Hello",
      attachments: [
        { ...image, filename: "logo.png", cid: "logo" },
        { ...image, filename: "loose.png", contentDisposition: "inline" },
      ],
    });

    expect(send).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        to: ["customer@example.com"],
        attachments: [
          expect.objectContaining({ disposition: "inline", contentId: "logo" }),
          expect.objectContaining({ disposition: "attachment" }),
        ],
      })
    );
  });
});
