import { betterAuth } from "better-auth";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { env } from "cloudflare:workers";

import { ROLES } from "./roles";

// Better Auth reads and writes the tables Payload's collections create, so Payload's
// migrations are the only schema source. Model and column names below follow the Payload
// collection slugs and its snake_case column naming.
function createAuth() {
  const {
    GOOGLE_CLIENT_ID: clientId = "",
    GOOGLE_CLIENT_SECRET: clientSecret = "",
  } = env;

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: env.DATABASE,
    emailAndPassword: {
      enabled: true,
    },
    socialProviders:
      clientId !== "" && clientSecret !== ""
        ? {
            google: {
              clientId,
              clientSecret,
              // The storefront asks for sign-up explicitly. The admin panel doesn't, so a
              // mistyped Google account there never leaves a customer account behind.
              disableImplicitSignUp: true,
              prompt: "select_account",
            },
          }
        : {},
    // Guest Orders attach to an Account by email, so the Account must prove it owns that email
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await env.EMAILS.send({ kind: "verify-email", to: user.email, url });
      },
      afterEmailVerification: async (user) => {
        const { getCommerce } =
          await import("@/modules/ecommerce/commerce/runtime.server");

        const commerce = await getCommerce();

        await commerce.attachGuestOrders(user.email, user.id);
      },
    },
    user: {
      modelName: "users",
      fields: {
        emailVerified: "email_verified",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
      additionalFields: {
        role: {
          type: [...ROLES],
          defaultValue: "customer",
          // Never settable from sign-up or update-user requests
          input: false,
          required: true,
        },
      },
    },
    session: {
      modelName: "sessions",
      fields: {
        userId: "user_id",
        expiresAt: "expires_at",
        ipAddress: "ip_address",
        userAgent: "user_agent",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
    },
    account: {
      modelName: "accounts",
      fields: {
        accountId: "account_id",
        providerId: "provider_id",
        userId: "user_id",
        accessToken: "access_token",
        refreshToken: "refresh_token",
        idToken: "id_token",
        accessTokenExpiresAt: "access_token_expires_at",
        refreshTokenExpiresAt: "refresh_token_expires_at",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
    },
    verification: {
      modelName: "verifications",
      fields: {
        expiresAt: "expires_at",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
    },
    databaseHooks: {
      user: {
        create: {
          // The first account becomes the admin, like Payload's own create-first-user screen.
          // Everyone after that signs up as a customer, and an admin promotes staff in Payload.
          before: async (user, ctx) => {
            const existing = await ctx?.context.adapter.count({
              model: "user",
            });

            return {
              data: { ...user, role: existing === 0 ? "admin" : "customer" },
            };
          },
        },
      },
    },
    advanced: {
      database: {
        // Payload's `idType: "uuid"`
        generateId: "uuid",
      },
    },
    // Must stay last
    plugins: [tanstackStartCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let auth: Auth | undefined;

/**
 * Better Auth starts initializing when it is created, so it is built on first use. That keeps
 * the Payload CLI, which imports the collections, from touching it.
 */
export function getAuth(): Auth {
  auth ??= createAuth();

  return auth;
}
