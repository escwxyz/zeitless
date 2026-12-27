import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { isHuman, siteHostname, verifyToken } from "./human-check.server";

const good = { success: true, action: "news-sign-up" };

interface Answer {
  success?: boolean;
  action?: string;
  hostname?: string;
}

function turnstileAnswers(body: Answer, status = 200) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json(body, { status }));
}

const verify = async (token = "token") =>
  await verifyToken(token, "news-sign-up", {
    secret: "secret",
    remoteIp: "203.0.113.7",
  });

describe(verifyToken, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("accepts a token for this action from this site", async () => {
    const fetched = turnstileAnswers({ ...good, hostname: siteHostname() });

    await expect(verify()).resolves.toBeTruthy();

    const request = new Request(...fetched.mock.calls[0]);

    expect(request.url).toBe(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify"
    );
    expect(
      Object.fromEntries(new URLSearchParams(await request.text()))
    ).toStrictEqual({
      secret: "secret",
      response: "token",
      remoteip: "203.0.113.7",
    });
  });

  it.each([
    ["a refused token", { ...good, success: false }],
    ["another form's token", { ...good, action: "sign-in-code" }],
    ["another site's token", { ...good, hostname: "evil.example" }],
    ["a token without a hostname", { ...good, hostname: undefined }],
  ])("refuses %s", async (_, answer) => {
    turnstileAnswers({ hostname: siteHostname(), ...answer });

    await expect(verify()).resolves.toBeFalsy();
  });

  it("refuses when Turnstile can't answer", async () => {
    vi.spyOn(console, "error").mockReturnValue();
    turnstileAnswers({}, 500);

    await expect(verify()).resolves.toBeFalsy();
  });

  it("doesn't ask about a token that can't be one", async () => {
    const fetched = turnstileAnswers({ ...good, hostname: siteHostname() });

    await expect(verify("")).resolves.toBeFalsy();
    await expect(verify("x".repeat(2049))).resolves.toBeFalsy();
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe(isHuman, () => {
  it("lets everyone through where Turnstile isn't set up", async () => {
    expect(env.TURNSTILE_SECRET).toBe("");
    await expect(isHuman("", "drop-reminder")).resolves.toBeTruthy();
  });
});
