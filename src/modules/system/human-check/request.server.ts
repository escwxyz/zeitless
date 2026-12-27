import { getRequestHeader } from "@tanstack/react-start/server";

import type { HumanCheckAction } from "./human-check";
import { isHuman } from "./human-check.server";

/** Whether the current server function was called by a human, going by the token it came with. */
export const isHumanRequest = async (token: string, action: HumanCheckAction) =>
  await isHuman(token, action, getRequestHeader("cf-connecting-ip"));
