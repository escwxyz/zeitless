import { getPayload, handleEndpoints } from "payload";
import type { Payload } from "payload";
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { z } from "zod";

import config from "@/payload.config";

import { explainErrorToStaff } from "./errors.hook";

const PASSWORD = "a-long-password";
const GENERIC = { errors: [{ message: "Something went wrong." }] };

let payload: Payload;
let token: string;

/** Creates a Category over REST, as the admin panel does. */
async function createCategory(data: { name?: string }) {
  const response = await handleEndpoints({
    config,
    request: new Request("http://localhost:3000/api/categories?depth=0", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `JWT ${token}`,
      },
      body: JSON.stringify(data),
    }),
  });

  return { status: response.status, body: await response.json() };
}

/** Makes the database fail the next Category saved. */
const failWith = (error: Error) =>
  vi.spyOn(payload.db, "create").mockRejectedValueOnce(error);

describe(explainErrorToStaff, () => {
  beforeAll(async () => {
    payload = await getPayload({ config });

    const credentials = { email: "ada@example.com", password: PASSWORD };

    await payload.create({
      collection: "users",
      data: { name: "Ada", role: "admin", ...credentials },
      overrideAccess: true,
    });

    const login = await payload.login({
      collection: "users",
      data: credentials,
    });

    token = login.token!;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows Staff the message of an unexpected error", async () => {
    failWith(new Error("The disk is full"));

    await expect(createCategory({ name: "Boots" })).resolves.toStrictEqual({
      status: 500,
      body: { errors: [{ message: "The disk is full" }] },
    });
  });

  it("shows why a query failed, not the values in it", async () => {
    failWith(
      new Error("Failed query: insert … params: secret", {
        cause: new Error("D1_ERROR: no such table"),
      })
    );

    await expect(createCategory({ name: "Boots" })).resolves.toMatchObject({
      body: { errors: [{ message: "D1_ERROR: no such table" }] },
    });
  });

  it("words a failed parse for reading", async () => {
    failWith(z.object({ slug: z.string() }).safeParse({}).error!);

    const { body } = await createCategory({ name: "Boots" });

    expect(body).toStrictEqual({
      errors: [
        {
          message:
            "✖ Invalid input: expected string, received undefined\n  → at slug",
        },
      ],
    });
  });

  it("leaves the fields of a validation error to Payload", async () => {
    await expect(createCategory({})).resolves.toMatchObject({
      status: 400,
      body: {
        errors: [
          { name: "ValidationError", data: { errors: [{ path: "name" }] } },
        ],
      },
    });
  });

  it("tells visitors nothing about an unexpected error", async () => {
    vi.spyOn(payload.db, "find").mockRejectedValue(new Error("Secret detail"));

    const response = await handleEndpoints({
      config,
      request: new Request("http://localhost:3000/api/categories"),
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toStrictEqual(GENERIC);
  });
});
