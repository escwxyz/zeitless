import { env } from "cloudflare:workers";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { getAuth } from "./auth.server";

// Better Auth's cookie plugin hands cookies to TanStack Start, whose server entry only builds
// inside the app's Vite config
vi.mock(import("@tanstack/react-start/server"), () => ({
  setCookie: vi.fn<() => void>(),
}));

const BASE = env.BETTER_AUTH_URL;

const base64url = (value: Record<string, boolean | string>) =>
  btoa(JSON.stringify(value))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** Google's token endpoint, answering with an ID token for this person. */
function answerAsGoogle(email: string, sub = email) {
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const { url } = new Request(input);

    if (url !== "https://oauth2.googleapis.com/token") {
      throw new Error(`Unexpected request to ${url}`);
    }

    const claims = { sub, email, email_verified: true, name: "Test Person" };

    return await Promise.resolve(
      Response.json({
        access_token: "access",
        expires_in: 3600,
        id_token: `${base64url({ alg: "RS256" })}.${base64url(claims)}.signature`,
        scope: "openid email profile",
        token_type: "Bearer",
      })
    );
  });
}

/** Goes to Google and back, and resolves to where the browser ends up. */
async function signInWithGoogle(requestSignUp: boolean) {
  const start = await getAuth().handler(
    new Request(`${BASE}/api/auth/sign-in/social`, {
      body: JSON.stringify({
        provider: "google",
        callbackURL: "/account",
        errorCallbackURL: "/sign-in?redirect=%2Faccount",
        requestSignUp,
      }),
      headers: { "content-type": "application/json", origin: BASE },
      method: "POST",
    })
  );

  const { url } = await start.json<{ url: string }>();
  const google = new URL(url);

  const callback = new URL(google.searchParams.get("redirect_uri") ?? "");
  callback.searchParams.set("code", "code");
  callback.searchParams.set("state", google.searchParams.get("state") ?? "");

  const cookie = start.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");

  const end = await getAuth().handler(
    new Request(callback, { headers: { cookie } })
  );

  return { callback, google, location: end.headers.get("location") };
}

const findUser = async (email: string) =>
  await env.DATABASE.prepare(
    "select id, role, email_verified from users where email = ?"
  )
    .bind(email)
    .first<{ id: string; role: string; email_verified: number }>();

const providersOf = async (userId: string) => {
  const { results } = await env.DATABASE.prepare(
    "select provider_id from accounts where user_id = ? order by provider_id"
  )
    .bind(userId)
    .all<{ provider_id: string }>();

  return results.map((row) => row.provider_id);
};

async function signUpWithPassword(email: string) {
  await getAuth().api.signUpEmail({
    body: { email, name: "Test Person", password: "a-long-password" },
  });
}

describe("Google sign-in", () => {
  beforeEach(async () => {
    vi.spyOn(env.EMAILS, "send").mockResolvedValue({
      metadata: { metrics: { backlogBytes: 0, backlogCount: 0 } },
    });

    // Every test starts with an admin, so later accounts are customers
    if ((await findUser("admin@example.com")) === null) {
      await signUpWithPassword("admin@example.com");
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("creates a verified customer from the storefront", async () => {
    answerAsGoogle("new@example.com");

    const { callback, google, location } = await signInWithGoogle(true);

    expect(google.origin).toBe("https://accounts.google.com");
    expect(callback.origin + callback.pathname).toBe(
      `${BASE}/api/auth/callback/google`
    );
    expect(location).toBe("/account");
    await expect(findUser("new@example.com")).resolves.toMatchObject({
      role: "customer",
      email_verified: 1,
    });
  });

  it("creates no account from the admin panel", async () => {
    answerAsGoogle("stranger@example.com");

    const { location } = await signInWithGoogle(false);

    expect(location).toBe("/sign-in?redirect=%2Faccount&error=signup_disabled");
    await expect(findUser("stranger@example.com")).resolves.toBeNull();
  });

  it("links Google to an account whose email is verified", async () => {
    await signUpWithPassword("verified@example.com");
    await env.DATABASE.prepare(
      "update users set email_verified = 1 where email = ?"
    )
      .bind("verified@example.com")
      .run();
    answerAsGoogle("verified@example.com");

    const { location } = await signInWithGoogle(false);

    const user = await findUser("verified@example.com");

    expect(location).toBe("/account");
    await expect(providersOf(user?.id ?? "")).resolves.toStrictEqual([
      "credential",
      "google",
    ]);
  });

  it("refuses to link an account whose email is not verified", async () => {
    await signUpWithPassword("unverified@example.com");
    answerAsGoogle("unverified@example.com");

    const { location } = await signInWithGoogle(true);

    const user = await findUser("unverified@example.com");

    expect(location).toContain("error=account_not_linked");
    await expect(providersOf(user?.id ?? "")).resolves.toStrictEqual([
      "credential",
    ]);
  });
});
