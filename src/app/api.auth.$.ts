import { createFileRoute } from "@tanstack/react-router";

// More specific than Payload's `/api/$`, so the router sends `/api/auth/*` here
async function handleAuth({ request }: { request: Request }) {
  const { getAuth } = await import("@/modules/system/auth/auth.server");

  return await getAuth().handler(request);
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: handleAuth,
      POST: handleAuth,
    },
  },
});
