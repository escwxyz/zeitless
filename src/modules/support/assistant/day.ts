/** The day an answer counts towards. Cloudflare's days start at 00:00 UTC. */
export const dayOf = (now: Date) => now.toISOString().slice(0, 10);
