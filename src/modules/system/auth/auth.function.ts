import { createServerFn } from "@tanstack/react-start";

export const getSession = createServerFn({ method: "GET" }).handler(
  async () => {
    const [{ getRequestHeaders }, { getAuth }] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("./auth.server"),
    ]);

    return await getAuth().api.getSession({ headers: getRequestHeaders() });
  }
);
