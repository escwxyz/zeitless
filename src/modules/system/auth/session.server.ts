import { getRequestHeaders } from "@tanstack/react-start/server";

import { getAuth } from "./auth.server";

/** The session of the Customer calling the current server function, or `null`. */
export const currentSession = async () =>
  await getAuth().api.getSession({ headers: getRequestHeaders() });
