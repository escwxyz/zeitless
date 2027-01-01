import type { BasePayload } from "payload";

import { deviceName } from "./device-name";
import { isRecentSignIn } from "./recent-sign-in";

export interface SignedInDevice {
  id: string;
  name: string;
  /** The one asking. */
  current: boolean;
  signedInAt: string;
}

export interface AccountSecurity {
  /** Better Auth's ID for the Google sign-in, or `null` when there is none. */
  googleId: string | null;
  devices: SignedInDevice[];
  /** Whether they signed in recently enough to change any of this. */
  signedInRecently: boolean;
}

/** How an Account can be signed in to, and where it is. The caller has checked who is asking. */
export async function accountSecurity(
  payload: BasePayload,
  { accountId, sessionId }: { accountId: string; sessionId: string },
  now = new Date()
): Promise<AccountSecurity> {
  const [google, sessions] = await Promise.all([
    payload.find({
      collection: "accounts",
      where: {
        and: [
          { user: { equals: accountId } },
          { providerId: { equals: "google" } },
        ],
      },
      select: { providerId: true },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    }),
    payload.find({
      collection: "sessions",
      where: {
        and: [
          { user: { equals: accountId } },
          { expiresAt: { greater_than: now.toISOString() } },
        ],
      },
      select: { userAgent: true, createdAt: true },
      depth: 0,
      sort: "-createdAt",
      pagination: false,
      overrideAccess: true,
    }),
  ]);

  const current = sessions.docs.find(({ id }) => id === sessionId);

  return {
    signedInRecently:
      current !== undefined && isRecentSignIn(current.createdAt, now),
    googleId: google.docs[0]?.id ?? null,
    devices: sessions.docs
      .map(({ id, createdAt, userAgent }) => ({
        id,
        name: deviceName(userAgent),
        current: id === sessionId,
        signedInAt: createdAt,
      }))
      .toSorted((a, b) => Number(b.current) - Number(a.current)),
  };
}

/** The token that ends one of an Account's sessions. It must never reach a browser. */
export async function sessionToken(
  payload: BasePayload,
  accountId: string,
  sessionId: string
): Promise<string | null> {
  const { docs } = await payload.find({
    collection: "sessions",
    where: {
      and: [{ id: { equals: sessionId } }, { user: { equals: accountId } }],
    },
    select: { token: true },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  });

  return docs[0]?.token ?? null;
}
