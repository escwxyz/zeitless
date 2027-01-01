import { env } from "cloudflare:workers";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { overrideSupportDeps } from "@/modules/support/runtime.server";
import { supportSocket } from "@/modules/support/support-sockets.server";
import { asSupport } from "@/modules/support/support.access";
import { begin, openAccount, openSupport, visit } from "@/test/support";
import type { Support } from "@/test/support";

import {
  CHAT_COOKIE,
  endChatSession,
  openLink,
  updateAccountHolder,
  visitorConversation,
} from "./conversation-access.server";

// Better Auth's cookie plugin hands cookies to TanStack Start, whose server entry only builds
// inside the app's Vite config
vi.mock(import("@tanstack/react-start/server"), () => ({
  setCookie: vi.fn<() => void>(),
}));

const { origin } = new URL(env.BETTER_AUTH_URL);

/** Opens one of the chat's WebSockets, resolving to why it was closed or that it wasn't. */
async function dial(path: string, headers: Record<string, string> = {}) {
  const response = await supportSocket(
    new Request(new URL(path, origin), {
      headers: { Upgrade: "websocket", Origin: origin, ...headers },
    })
  );

  const { webSocket } = response ?? {};

  if (!webSocket) {
    return response?.status;
  }

  const outcome = vi.fn<(outcome: number | "open") => void>();
  webSocket.addEventListener("close", ({ code }) => {
    outcome(code);
  });
  webSocket.addEventListener("message", () => {
    outcome("open");
  });
  webSocket.accept();
  await vi.waitFor(() => {
    expect(outcome).not.toHaveBeenCalledTimes(0);
  });
  webSocket.close();

  return outcome.mock.calls[0]?.[0];
}

describe("Who may open a Conversation", () => {
  let support: Support;

  beforeEach(async () => {
    support = await openSupport();
  });

  afterEach(() => {
    overrideSupportDeps({});
  });

  it("is whoever started it, by the token in their browser", async () => {
    const { payload } = support;
    const { id, token } = await begin("Hello");

    await expect(
      visitorConversation(payload, { token, account: null })
    ).resolves.toBe(id);
    await expect(
      visitorConversation(payload, { token: "made-up", account: null })
    ).resolves.toBeNull();
    await expect(
      visitorConversation(payload, { token: null, account: null })
    ).resolves.toBeNull();
  });

  it("becomes the Account they sign in to, and no longer the token alone", async () => {
    const { payload } = support;

    const [account, other] = await Promise.all([
      openAccount(support),
      openAccount(support),
    ]);

    const { id, token } = await begin("Hello");

    await expect(
      visitorConversation(payload, { token, account })
    ).resolves.toBe(id);

    // Signed out, then signed in to another Account in the same browser
    await expect(
      visitorConversation(payload, { token, account: null })
    ).resolves.toBeNull();
    await expect(
      visitorConversation(payload, { token, account: other })
    ).resolves.toBeNull();

    // The Customer finds it on another device
    await expect(
      visitorConversation(payload, { token: null, account })
    ).resolves.toBe(id);
  });

  it("is still only that Account while D1 doesn't know about it", async () => {
    const { payload } = support;

    const [account, other] = await Promise.all([
      openAccount(support),
      openAccount(support),
    ]);

    const { id, token } = await begin("Hello");
    await visitorConversation(payload, { token, account });
    // As if saving the summary had failed
    await payload.update({
      collection: "conversations",
      id,
      data: { account: null },
      ...asSupport,
    });

    await expect(
      visitorConversation(payload, { token, account: null })
    ).resolves.toBeNull();
    await expect(
      visitorConversation(payload, { token, account: other })
    ).resolves.toBeNull();
    await expect(
      visitorConversation(payload, { token, account })
    ).resolves.toBe(id);
    await expect(
      dial("/api/support/chat", { cookie: `${CHAT_COOKIE}=${token}` })
    ).resolves.toBe(4404);
  });

  it("is one Account when two sign in at once", async () => {
    const { payload } = support;

    const accounts = await Promise.all([
      openAccount(support),
      openAccount(support),
    ]);

    const { id, token } = await begin("Hello");

    const opened = await Promise.all(
      accounts.map(
        async (account) =>
          await visitorConversation(payload, { token, account })
      )
    );

    expect(opened.filter((found) => found === id)).toHaveLength(1);
  });

  it("is checked again when the connection opens", async () => {
    const [account, other] = await Promise.all([
      openAccount(support),
      openAccount(support),
    ]);

    const { conversation, id } = await begin("Hello");

    // Admitted before the visitor signed in, but connecting after
    await conversation.admit(account);

    await expect(visit(id)).rejects.toThrow("403");
    await expect(visit(id, { account: other.id })).rejects.toThrow("403");
    await expect(visit(id, { account: account.id })).resolves.toBeDefined();
  });

  it("loses it in every tab when they sign out", async () => {
    const account = await openAccount(support);
    const { id } = await begin("Hello", account);

    const here = await visit(id, {
      account: account.id,
      session: "this-browser",
    });

    const elsewhere = await visit(id, {
      account: account.id,
      session: "another-browser",
    });

    await vi.waitFor(() => {
      expect(here.view()).toBeDefined();
      expect(elsewhere.view()).toBeDefined();
    });

    await endChatSession(support.payload, account.id, "this-browser");

    await vi.waitFor(() => {
      expect(here.isConnected()).toBeFalsy();
    });

    expect(elsewhere.isConnected()).toBeTruthy();
  });

  it("can follow the link from an email, signed in if it has an Account", async () => {
    const { payload } = support;

    const [account, other] = await Promise.all([
      openAccount(support),
      openAccount(support),
    ]);

    const [guest, customer] = await Promise.all([
      begin("Hello"),
      begin("Hello", account),
    ]);

    await expect(openLink(payload, guest.token, null)).resolves.toBe("open");
    await expect(openLink(payload, "made-up", null)).resolves.toBe("gone");
    await expect(openLink(payload, customer.token, null)).resolves.toBe(
      "sign-in"
    );
    await expect(openLink(payload, customer.token, account)).resolves.toBe(
      "open"
    );
    await expect(openLink(payload, customer.token, other)).resolves.toBe(
      "gone"
    );
  });

  it("reaches it over a WebSocket with their cookie, from this site only", async () => {
    const { token } = await begin("Hello");
    const cookie = `${CHAT_COOKIE}=${token}`;

    await expect(dial("/api/support/chat", { cookie })).resolves.toBe("open");
    await expect(dial("/api/support/chat")).resolves.toBe(4404);
    await expect(
      dial("/api/support/chat", { cookie, Origin: "https://elsewhere.test" })
    ).resolves.toBe(403);
  });

  it("is Staff, but only signed in to the admin", async () => {
    const { payload } = support;
    const { id, token } = await begin("Hello");
    const email = `${crypto.randomUUID()}@shop.test`;
    const password = "correct horse battery staple";
    await payload.create({
      collection: "users",
      data: { name: "Jie", email, password, role: "editor" },
      ...asSupport,
    });

    const login = await payload.login({
      collection: "users",
      data: { email, password },
    });

    const cookie = `payload-token=${login.token}`;
    const path = `/api/support/conversations/${id}`;

    await expect(dial(path, { cookie })).resolves.toBe("open");
    await expect(dial("/api/support/inbox", { cookie })).resolves.toBe("open");
    await expect(
      dial(`/api/support/conversations/${crypto.randomUUID()}`, { cookie })
    ).resolves.toBe(4404);

    // A visitor's own token opens neither
    const visitor = { cookie: `${CHAT_COOKIE}=${token}` };

    await expect(dial(path, visitor)).resolves.toBe(4404);
    await expect(dial("/api/support/inbox", visitor)).resolves.toBe(4404);
  });

  it("sends later answers to the Account's new email address", async () => {
    const { payload } = support;
    const account = await openAccount(support);
    const { id } = await begin("Hello", account);

    await updateAccountHolder(payload, {
      ...account,
      email: "new@example.com",
    });

    await expect(
      payload.findByID({ collection: "conversations", id, ...asSupport })
    ).resolves.toMatchObject({ email: "new@example.com" });
  });

  it("is nobody once the Account is deleted", async () => {
    const { payload } = support;
    const account = await openAccount(support);
    const { id, token } = await begin("Hello", account);

    await payload.delete({
      collection: "customers",
      id: account.id,
      ...asSupport,
    });

    await expect(
      visitorConversation(payload, { token, account: null })
    ).resolves.toBeNull();
    await expect(visit(id)).rejects.toThrow("404");
  });
});
