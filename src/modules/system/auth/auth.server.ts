import { betterAuth } from "better-auth";
import { createAuthMiddleware, freshSessionMiddleware } from "better-auth/api";
import { captcha, emailOTP } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { env } from "cloudflare:workers";

import type { HumanCheckAction } from "@/modules/system/human-check/human-check";
import {
  isHumanCheckOn,
  siteHostname,
} from "@/modules/system/human-check/human-check.server";

import { EMAIL_CODE_LENGTH, EMAIL_CODE_MINUTES } from "./email-code";
import { RECENT_SIGN_IN_SECONDS } from "./recent-sign-in";

// Signs Customers in. Staff have Payload's own login (`users.collection.ts`).
//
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
    telemetry: { enabled: false },
    socialProviders:
      clientId !== "" && clientSecret !== ""
        ? {
            google: {
              clientId,
              clientSecret,
              prompt: "select_account",
            },
          }
        : {},
    user: {
      modelName: "customers",
      fields: {
        emailVerified: "email_verified",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
      deleteUser: {
        enabled: true,
        beforeDelete: async ({ id }) => {
          const [{ eraseConversations }, { shopPayload }] = await Promise.all([
            import("@/modules/support/conversations/conversation-access.server"),
            import("@/lib/payload.server"),
          ]);

          // Without their Account, whoever holds the token could open them
          await eraseConversations(await shopPayload(), id);
        },
      },
    },
    session: {
      modelName: "sessions",
      freshAge: RECENT_SIGN_IN_SECONDS,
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
      // Google is always the only one, and an emailed code still signs them in without it
      accountLinking: { allowUnlinkingAll: true },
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
    hooks: {
      // The email address is what signs a Customer in, so a browser left signed in must not be
      // enough to hand the Account to another one
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/email-otp/request-email-change") {
          await freshSessionMiddleware(ctx);
        }
      }),
    },
    databaseHooks: {
      user: {
        update: {
          after: async (user, ctx) => {
            const before = ctx?.context.session?.user.email;

            if (before === undefined || before === user.email) {
              return;
            }

            const [{ updateAccountHolder }, { shopPayload }] =
              await Promise.all([
                import("@/modules/support/conversations/conversation-access.server"),
                import("@/lib/payload.server"),
              ]);

            const tellConversations = async () => {
              await updateAccountHolder(await shopPayload(), user);
            };

            const told = await Promise.allSettled([
              env.EMAILS.send({
                kind: "email-changed",
                to: before,
                email: user.email,
              }),
              tellConversations(),
            ]);

            // The address has changed either way
            for (const result of told) {
              if (result.status === "rejected") {
                console.error("Could not pass on a new email", result.reason);
              }
            }
          },
        },
      },
      session: {
        delete: {
          after: async ({ id, userId }) => {
            const [{ endChatSession }, { shopPayload }] = await Promise.all([
              import("@/modules/support/conversations/conversation-access.server"),
              import("@/lib/payload.server"),
            ]);

            try {
              await endChatSession(await shopPayload(), userId, id);
            } catch (error) {
              // They are signed out either way, and an open chat checks again within minutes
              console.error("Could not close the chat of a session", error);
            }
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
    plugins: [
      // The endpoints that email any address they are given
      ...(isHumanCheckOn()
        ? [
            captcha({
              provider: "cloudflare-turnstile",
              secretKey: env.TURNSTILE_SECRET ?? "",
              endpoints: [
                "/email-otp/send-verification-otp",
                "/email-otp/request-email-change",
              ],
              expectedAction: "sign-in-code" satisfies HumanCheckAction,
              allowedHostnames: [siteHostname()],
            }),
          ]
        : []),
      emailOTP({
        otpLength: EMAIL_CODE_LENGTH,
        expiresIn: EMAIL_CODE_MINUTES * 60,
        storeOTP: "hashed",
        changeEmail: { enabled: true },
        sendVerificationOTP: async ({ email, otp, type }) => {
          // The plugin's endpoints also issue codes for passwords, which Customers don't have
          if (type === "change-email") {
            await env.EMAILS.send({
              kind: "email-change-code",
              to: email,
              code: otp,
            });
          } else if (type === "sign-in") {
            await env.EMAILS.send({
              kind: "sign-in-code",
              to: email,
              code: otp,
            });
          }
        },
      }),
      // Must stay last
      tanstackStartCookies(),
    ],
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
