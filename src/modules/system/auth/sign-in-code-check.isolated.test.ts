import { env } from "cloudflare:workers";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { siteHostname } from "@/modules/system/human-check/human-check.server";

import { getAuth } from "./auth.server";

vi.mock(import("@tanstack/react-start/server"), () => ({
  setCookie: vi.fn<() => void>(),
}));

const BASE = env.BETTER_AUTH_URL;

async function requestCode(token?: string) {
  const headers = new Headers({
    "content-type": "application/json",
    origin: BASE,
  });

  if (token !== undefined) {
    headers.set("x-captcha-response", token);
  }

  const response = await getAuth().handler(
    new Request(`${BASE}/api/auth/email-otp/send-verification-otp`, {
      body: JSON.stringify({ email: "jo@example.com", type: "sign-in" }),
      headers,
      method: "POST",
    })
  );

  return response.status;
}

const turnstileAnswers = (action: string) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(
      Response.json({ success: true, action, hostname: siteHostname() })
    );

describe("sign-in codes with Turnstile set up", () => {
  beforeEach(() => {
    env.TURNSTILE_SECRET = "secret";
    vi.spyOn(env.EMAILS, "send").mockResolvedValue({
      metadata: { metrics: { backlogBytes: 0, backlogCount: 0 } },
    });
  });

  afterEach(() => {
    env.TURNSTILE_SECRET = "";
    vi.restoreAllMocks();
  });

  it("sends a code to a human", async () => {
    turnstileAnswers("sign-in-code");

    await expect(requestCode("token")).resolves.toBe(200);
    expect(env.EMAILS.send).toHaveBeenCalledOnce();
  });

  it("sends nothing without a token", async () => {
    await expect(requestCode()).resolves.toBe(400);
    expect(env.EMAILS.send).not.toHaveBeenCalled();
  });

  it("sends nothing for another form's token", async () => {
    turnstileAnswers("news-sign-up");

    await expect(requestCode("token")).resolves.toBe(403);
    expect(env.EMAILS.send).not.toHaveBeenCalled();
  });
});
