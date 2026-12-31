import { env } from "cloudflare:workers";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { z } from "zod";

import { getAuth } from "./auth.server";

// Better Auth's cookie plugin hands cookies to TanStack Start, whose server entry only builds
// inside the app's Vite config
vi.mock(import("@tanstack/react-start/server"), () => ({
  setCookie: vi.fn<() => void>(),
}));

const BASE = env.BETTER_AUTH_URL;

const codeEmail = z.object({
  kind: z.literal("sign-in-code"),
  to: z.string(),
  code: z.string(),
});

const sent: z.infer<typeof codeEmail>[] = [];

/** The code in the latest email to this address. */
const codeFor = (email: string) =>
  sent.findLast(({ to }) => to === email)?.code ?? "";

/** Calls Better Auth as a browser would, and resolves to the status, error code and cookies. */
async function post(path: string, body: Record<string, string>) {
  const response = await getAuth().handler(
    new Request(`${BASE}/api/auth${path}`, {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", origin: BASE },
      method: "POST",
    })
  );

  const text = await response.text();

  return {
    code: /"code":"(?<code>\w+)"/u.exec(text)?.groups?.code,
    signedIn: response.headers
      .getSetCookie()
      .some((cookie) => cookie.includes("session_token=")),
    status: response.status,
  };
}

const sendCode = async (email: string, type = "sign-in") =>
  await post("/email-otp/send-verification-otp", { email, type });

const signIn = async (email: string, otp: string) =>
  await post("/sign-in/email-otp", { email, otp });

const customersWith = async (email: string) => {
  const { results } = await env.DATABASE.prepare(
    "select email_verified from customers where email = ?"
  )
    .bind(email)
    .all();

  return results;
};

const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

describe("email sign-in", () => {
  beforeEach(() => {
    sent.length = 0;
    vi.spyOn(env.EMAILS, "send").mockImplementation(async (message) => {
      sent.push(codeEmail.parse(message));

      return await Promise.resolve({
        metadata: { metrics: { backlogBytes: 0, backlogCount: 0 } },
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens an Account on first use and signs in to it after that", async () => {
    const email = "new@example.com";

    await sendCode(email);

    expect(codeFor(email)).toMatch(/^\d{6}$/u);
    await expect(customersWith(email)).resolves.toHaveLength(0);

    await expect(signIn(email, codeFor(email))).resolves.toMatchObject({
      signedIn: true,
    });

    await sendCode(email);
    await signIn(email, codeFor(email));

    await expect(customersWith(email)).resolves.toStrictEqual([
      { email_verified: 1 },
    ]);
  });

  it("never makes anyone Staff", async () => {
    await sendCode("first@example.com");
    await signIn("first@example.com", codeFor("first@example.com"));

    const staff = await env.DATABASE.prepare(
      "select count(*) as total from users"
    ).first("total");

    expect(staff).toBe(0);
  });

  it("signs in to an Account whose address was never confirmed", async () => {
    const email = "unconfirmed@example.com";

    await env.DATABASE.prepare(
      "insert into customers (id, name, email, email_verified) values (?, '', ?, 0)"
    )
      .bind(crypto.randomUUID(), email)
      .run();

    await sendCode(email);

    await expect(signIn(email, codeFor(email))).resolves.toMatchObject({
      signedIn: true,
    });
    await expect(customersWith(email)).resolves.toStrictEqual([
      { email_verified: 1 },
    ]);
  });

  it("stops accepting a code after three wrong guesses", async () => {
    const email = "guesses@example.com";

    await sendCode(email);
    const code = codeFor(email);

    await signIn(email, wrong(code));
    await signIn(email, wrong(code));
    await signIn(email, wrong(code));

    await expect(signIn(email, code)).resolves.toMatchObject({
      signedIn: false,
    });
  });

  it("has no passwords", async () => {
    const email = "password@example.com";

    await expect(
      post("/sign-up/email", { email, name: "Jo", password: "a-long-password" })
    ).resolves.toMatchObject({ signedIn: false, status: 400 });
    await expect(customersWith(email)).resolves.toHaveLength(0);
  });
});
