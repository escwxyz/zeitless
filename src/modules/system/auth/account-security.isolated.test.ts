import { env } from "cloudflare:workers";
import { getPayload } from "payload";
import type { BasePayload } from "payload";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { z } from "zod";

import config from "@/payload.config";
import { openShop, paidOrder, seedPiece, seedSettings } from "@/test/shop";

import { accountSecurity, sessionToken } from "./account-security.server";
import { getAuth } from "./auth.server";
import { RECENT_SIGN_IN_SECONDS } from "./recent-sign-in";

// Better Auth's cookie plugin hands cookies to TanStack Start, whose server entry only builds
// inside the app's Vite config
vi.mock(import("@tanstack/react-start/server"), () => ({
  setCookie: vi.fn<() => void>(),
}));

const BASE = env.BETTER_AUTH_URL;

let payload: BasePayload;

const emailMessage = z.object({
  kind: z.string(),
  to: z.string(),
  code: z.string().optional(),
  email: z.string().optional(),
});

const sent: z.infer<typeof emailMessage>[] = [];

/** The code in the latest email to this address. */
const codeFor = (email: string) =>
  sent.findLast(({ code, to }) => to === email && code !== undefined)?.code ??
  "";

/** Calls Better Auth as a browser holding this cookie would. */
async function post(path: string, body: Record<string, string>, cookie = "") {
  const response = await getAuth().handler(
    new Request(`${BASE}/api/auth${path}`, {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", cookie, origin: BASE },
      method: "POST",
    })
  );

  const text = await response.text();

  return {
    code: /"code":"(?<code>\w+)"/u.exec(text)?.groups?.code,
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
    status: response.status,
  };
}

const findCustomer = async (email: string) => {
  const { docs } = await payload.find({
    collection: "customers",
    where: { email: { equals: email } },
    overrideAccess: true,
  });

  return docs[0];
};

/** Signs in with an emailed code, resolving to the browser's cookie and its Account. */
async function signIn(email = `${crypto.randomUUID()}@example.com`) {
  await post("/email-otp/send-verification-otp", { email, type: "sign-in" });

  const { cookie } = await post("/sign-in/email-otp", {
    email,
    otp: codeFor(email),
  });

  const session = await getAuth().api.getSession({
    headers: new Headers({ cookie }),
  });

  return {
    cookie,
    email,
    id: session?.user.id ?? "",
    sessionId: session?.session.id ?? "",
  };
}

/** As if they had signed in long ago. */
async function age(sessionId: string) {
  const signedInAt = new Date(Date.now() - RECENT_SIGN_IN_SECONDS * 1000);

  await env.DATABASE.prepare("update sessions set created_at = ? where id = ?")
    .bind(signedInAt.toISOString(), sessionId)
    .run();
}

async function addGoogle(accountId: string) {
  const id = crypto.randomUUID();

  await env.DATABASE.prepare(
    "insert into accounts (id, user_id, account_id, provider_id) values (?, ?, ?, 'google')"
  )
    .bind(id, accountId, id)
    .run();

  return id;
}

describe("Account security", () => {
  beforeAll(async () => {
    payload = await getPayload({ config });
  });

  beforeEach(() => {
    vi.spyOn(env.EMAILS, "send").mockImplementation(async (message) => {
      sent.push(emailMessage.parse(message));

      return await Promise.resolve({
        metadata: { metrics: { backlogBytes: 0, backlogCount: 0 } },
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    sent.length = 0;
  });

  it("changes the email address with a code sent to the new one", async () => {
    const { cookie, email, id } = await signIn();
    const newEmail = `new-${email}`;

    await post("/email-otp/request-email-change", { newEmail }, cookie);
    await post(
      "/email-otp/change-email",
      { newEmail, otp: codeFor(newEmail) },
      cookie
    );

    await expect(findCustomer(newEmail)).resolves.toMatchObject({ id });
    await expect(findCustomer(email)).resolves.toBeUndefined();
    // So whoever it was taken from finds out
    expect(sent).toContainEqual({
      kind: "email-changed",
      to: email,
      email: newEmail,
    });
  });

  it("doesn't change it with a wrong code", async () => {
    const { cookie, email } = await signIn();
    const newEmail = `new-${email}`;

    await post("/email-otp/request-email-change", { newEmail }, cookie);
    const otp = codeFor(newEmail) === "000000" ? "111111" : "000000";

    await expect(
      post("/email-otp/change-email", { newEmail, otp }, cookie)
    ).resolves.toMatchObject({ code: "INVALID_OTP" });
    await expect(findCustomer(email)).resolves.toBeDefined();
  });

  it("sends nothing to an address another Account has, and doesn't say so", async () => {
    const other = await signIn();
    const { cookie } = await signIn();
    sent.length = 0;

    await expect(
      post("/email-otp/request-email-change", { newEmail: other.email }, cookie)
    ).resolves.toMatchObject({ status: 200 });
    expect(sent).toStrictEqual([]);
  });

  it("takes a recent sign-in to change how they sign in or delete the Account", async () => {
    const { cookie, email, id, sessionId } = await signIn();
    const googleId = await addGoogle(id);
    await age(sessionId);

    await expect(
      post(
        "/email-otp/request-email-change",
        { newEmail: `new-${email}` },
        cookie
      )
    ).resolves.toMatchObject({ code: "SESSION_NOT_FRESH" });
    await expect(
      post("/unlink-account", { accountId: googleId }, cookie)
    ).resolves.toMatchObject({ code: "SESSION_NOT_FRESH" });
    await expect(post("/delete-user", {}, cookie)).resolves.toMatchObject({
      code: "SESSION_EXPIRED",
    });
    await expect(
      accountSecurity(payload, { accountId: id, sessionId })
    ).resolves.toMatchObject({ googleId, signedInRecently: false });
  });

  it("disconnects Google, as a code still signs them in", async () => {
    const { cookie, id, sessionId } = await signIn();
    const googleId = await addGoogle(id);

    await post("/unlink-account", { accountId: googleId }, cookie);

    await expect(
      accountSecurity(payload, { accountId: id, sessionId })
    ).resolves.toMatchObject({ googleId: null, signedInRecently: true });
  });

  it("lists only their own devices, without what would sign someone in", async () => {
    const first = await signIn();
    const second = await signIn(first.email);
    const stranger = await signIn();

    const { devices } = await accountSecurity(payload, {
      accountId: first.id,
      sessionId: second.sessionId,
    });

    expect(devices.map(({ id, current }) => ({ id, current }))).toStrictEqual([
      { id: second.sessionId, current: true },
      { id: first.sessionId, current: false },
    ]);

    const token = await sessionToken(payload, first.id, first.sessionId);

    expect(token).not.toBeNull();
    expect(JSON.stringify(devices)).not.toContain(token);
    await expect(
      sessionToken(payload, first.id, stranger.sessionId)
    ).resolves.toBeNull();
  });

  it("deletes the Account but not its Orders", async () => {
    const shop = await openShop();
    await seedSettings(shop.payload);
    const { cookie, email, id } = await signIn();
    const piece = await seedPiece(shop.payload);

    const { id: orderId } = await paidOrder(shop, { email, accountId: id }, [
      piece.id,
    ]);

    await expect(post("/delete-user", {}, cookie)).resolves.toMatchObject({
      status: 200,
    });

    await expect(findCustomer(email)).resolves.toBeUndefined();
    await expect(
      getAuth().api.getSession({ headers: new Headers({ cookie }) })
    ).resolves.toBeNull();

    const order = await payload.findByID({
      collection: "orders",
      id: orderId,
      depth: 0,
      overrideAccess: true,
    });

    expect(order).toMatchObject({ email, lines: [{ piece: piece.id }] });
    expect(order.account ?? null).toBeNull();
  });
});
