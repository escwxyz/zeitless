import { env } from "cloudflare:workers";
import { getPayload } from "payload";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import config from "@/payload.config";

import { configEmailAdapter } from "./email";

const email = {
  to: "customer@example.com",
  subject: "Hello",
  html: "<p>Hello</p>",
  text: "Hello",
};

describe(configEmailAdapter, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends through Resend, from the shop's address", async () => {
    const fetched = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({ id: "test" }));

    const payload = await getPayload({ config });

    await configEmailAdapter("re_test")({ payload }).sendEmail(email);

    expect(fetched).toHaveBeenCalledOnce();

    const request = new Request(...fetched.mock.calls[0]);

    expect(request.url).toBe("https://api.resend.com/emails");
    expect(request.headers.get("Authorization")).toBe("Bearer re_test");
    // Resend requires one, which only our patch of the adapter sets (`patches/`)
    expect(request.headers.get("User-Agent")).toBeTruthy();
    await expect(request.json()).resolves.toMatchObject({
      ...email,
      from: `Zeitless <${env.EMAIL_FROM}>`,
    });
  });

  it("fails when Resend refuses the email, so the Queue retries it", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json(
        { statusCode: 429, name: "rate_limit_exceeded", message: "Slow down" },
        { status: 429 }
      )
    );

    const payload = await getPayload({ config });

    await expect(
      configEmailAdapter("re_test")({ payload }).sendEmail(email)
    ).rejects.toThrow("rate_limit_exceeded");
  });

  it("logs the email instead of sending it without a key", async () => {
    const fetched = vi.spyOn(globalThis, "fetch");
    const payload = await getPayload({ config });
    const info = vi.spyOn(payload.logger, "info").mockReturnValue();

    await payload.sendEmail(email);

    expect(fetched).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(
      expect.objectContaining({ to: email.to, text: email.text })
    );
  });
});
