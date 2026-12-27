interface ResendRequest {
  body?: object;
  /** Failures the caller handles itself. */
  accept?: number[];
}

/** Calls Resend's REST API, for what Payload's email adapter doesn't cover. */
export function resendApi(apiKey: string) {
  return async (
    method: string,
    path: string,
    { body, accept = [] }: ResendRequest = {}
  ): Promise<{ status: number; data: unknown }> => {
    const response = await fetch(`https://api.resend.com${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        // Resend requires one, and workerd's fetch doesn't add it
        "User-Agent": "zeitless",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const { status } = response;

    if (!response.ok) {
      await response.body?.cancel();

      if (!accept.includes(status)) {
        // Resend's message can repeat an address, which doesn't belong in the logs
        throw new Error(`Resend answered ${method} with ${status}`);
      }

      return { status, data: null };
    }

    return { status, data: await response.json() };
  };
}
