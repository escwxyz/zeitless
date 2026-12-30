/**
 * Belongs to every call of `env.AI.run`. The binding only remembers the options of its latest call
 * and applies them to all that are still running, so one that asked for something else would break
 * the others.
 */
export const RAW_RESPONSE = { returnRawResponse: true } as const;
