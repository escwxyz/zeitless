import { env } from "cloudflare:workers";
import { getPayload } from "payload";
import type { Payload } from "payload";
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

import type { User } from "@/payload-types";
import config from "@/payload.config";

import type { Role } from "./roles";

const PASSWORD = "a-long-password";

const inviteSchema = z.object({
  kind: z.literal("staff-password"),
  to: z.string(),
  url: z.url(),
  invited: z.boolean(),
});

const sent: z.infer<typeof inviteSchema>[] = [];

let payload: Payload;
let admin: User;

/** Creates a user from the admin panel, signed in as `creator`. */
const createAs = async (creator: User, email: string, role: Role = "editor") =>
  await payload.create({
    collection: "users",
    data: { name: "New", email, role, password: PASSWORD },
    overrideAccess: false,
    user: { ...creator, collection: "users" },
  });

const login = async (email: string, password: string) =>
  await payload.login({ collection: "users", data: { email, password } });

describe("Staff accounts", () => {
  beforeAll(async () => {
    payload = await getPayload({ config });

    // As the first-user form does, asking for the lesser role
    admin = await payload.create({
      collection: "users",
      data: {
        name: "Ada",
        email: "ada@example.com",
        role: "editor",
        password: PASSWORD,
      },
      overrideAccess: true,
    });
  });

  beforeEach(() => {
    sent.length = 0;
    vi.spyOn(env.EMAILS, "send").mockImplementation(async (message) => {
      sent.push(inviteSchema.parse(message));

      return await Promise.resolve({
        metadata: { metrics: { backlogBytes: 0, backlogCount: 0 } },
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("makes the first user an admin", () => {
    expect(admin.role).toBe("admin");
  });

  it("hashes passwords with as many iterations as deployed Workers allow", async () => {
    const row = await env.DATABASE.prepare(
      "select hash from users where id = ?"
    )
      .bind(admin.id)
      .first<{ hash: string }>();

    expect(row?.hash).toMatch(/^pbkdf2-sha256-100k-v1:/u);
  });

  it("invites who an admin creates to choose their own password", async () => {
    const user = await createAs(admin, "Eddie@example.com");

    expect(user.role).toBe("editor");
    expect(sent).toStrictEqual([
      {
        kind: "staff-password",
        to: "eddie@example.com",
        url: expect.stringContaining(`${env.BETTER_AUTH_URL}/admin/reset/`),
        invited: true,
      },
    ]);

    await payload.resetPassword({
      collection: "users",
      data: {
        password: "their-own-password",
        token: sent[0]?.url.split("/").at(-1) ?? "",
      },
      overrideAccess: true,
    });

    await expect(
      login("eddie@example.com", "their-own-password")
    ).resolves.toMatchObject({ user: { role: "editor" } });
    await expect(login("eddie@example.com", PASSWORD)).rejects.toThrow(
      /incorrect/u
    );
  });

  it("refuses to let an editor create users or promote themselves", async () => {
    const editor = await createAs(admin, "editor@example.com");

    await expect(createAs(editor, "other@example.com")).rejects.toThrow(
      /not allowed/u
    );

    const updated = await payload.update({
      collection: "users",
      id: editor.id,
      data: { role: "admin" },
      overrideAccess: false,
      user: { ...editor, collection: "users" },
    });

    expect(updated.role).toBe("editor");
  });

  it("refuses to create users for someone not signed in", async () => {
    await expect(
      payload.create({
        collection: "users",
        data: { name: "X", email: "x@example.com", role: "admin" },
        overrideAccess: false,
      })
    ).rejects.toThrow(/not allowed/u);
  });
});
