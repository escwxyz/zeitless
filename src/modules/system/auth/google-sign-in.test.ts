import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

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
async function signInWithGoogle() {
  const start = await getAuth().handler(
    new Request(`${BASE}/api/auth/sign-in/social`, {
      body: JSON.stringify({
        provider: "google",
        callbackURL: "/account",
        errorCallbackURL: "/sign-in?redirect=%2Faccount",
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
    "select id, email_verified from customers where email = ?"
  )
    .bind(email)
    .first<{ id: string; email_verified: number }>();

const providersOf = async (userId: string) => {
  const { results } = await env.DATABASE.prepare(
    "select provider_id from accounts where user_id = ? order by provider_id"
  )
    .bind(userId)
    .all<{ provider_id: string }>();

  return results.map((row) => row.provider_id);
};

/** An Account opened with an emailed code, or one whose address was never confirmed. */
async function openAccount(email: string, verified: boolean) {
  await env.DATABASE.prepare(
    "insert into customers (id, name, email, email_verified) values (?, '', ?, ?)"
  )
    .bind(crypto.randomUUID(), email, verified ? 1 : 0)
    .run();
}

describe("Google sign-in", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens a verified Account on first use", async () => {
    answerAsGoogle("new@example.com");

    const { callback, google, location } = await signInWithGoogle();

    expect(google.origin).toBe("https://accounts.google.com");
    expect(callback.origin + callback.pathname).toBe(
      `${BASE}/api/auth/callback/google`
    );
    expect(location).toBe("/account");
    await expect(findUser("new@example.com")).resolves.toMatchObject({
      email_verified: 1,
    });
  });

  it("links Google to an account whose email is verified", async () => {
    await openAccount("verified@example.com", true);
    answerAsGoogle("verified@example.com");

    const { location } = await signInWithGoogle();

    const user = await findUser("verified@example.com");

    expect(location).toBe("/account");
    await expect(providersOf(user?.id ?? "")).resolves.toStrictEqual([
      "google",
    ]);
  });

  it("refuses to link an account whose email is not verified", async () => {
    await openAccount("unverified@example.com", false);
    answerAsGoogle("unverified@example.com");

    const { location } = await signInWithGoogle();

    const user = await findUser("unverified@example.com");

    expect(location).toContain("error=account_not_linked");
    await expect(providersOf(user?.id ?? "")).resolves.toStrictEqual([]);
  });
});
