// `vp dev`, `vp preview` and tests run on a workerd that knows no jurisdictions
const NO_JURISDICTIONS = "not implemented in workerd";

/**
 * Durable Objects that stay in the EU, like the rest of the shop's data. Any other error is thrown,
 * so a Conversation never silently ends up elsewhere.
 */
export function inTheEu<T extends Rpc.DurableObjectBranded>(
  namespace: DurableObjectNamespace<T>
): DurableObjectNamespace<T> {
  try {
    return namespace.jurisdiction("eu");
  } catch (error) {
    if (error instanceof Error && error.message.includes(NO_JURISDICTIONS)) {
      return namespace;
    }

    throw error;
  }
}
