import type { Endpoint, PayloadRequest } from "payload";
import { z } from "zod";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

import { MAX_REPLY_LENGTH } from "./conversation.schema";
import type { StaffMember } from "./conversation.schema";

const failed = (message: string, status: number) =>
  Response.json({ message }, { status });

const takeOver = z.object({
  /** Who the caller saw answering. */
  from: z.string().nullable(),
});

const reply = z.object({
  id: z.string().min(1).max(100),
  text: z.string().trim().min(1).max(MAX_REPLY_LENGTH),
});

const nothing = z.object({});

/** Has Staff do something in the Conversation in the route, which resolves to an error or `null`. */
function staffEndpoint<Body>(
  action: string,
  schema: z.ZodType<Body>,
  run: (
    conversation: DurableObjectStub<import("./conversation.do").Conversation>,
    staff: StaffMember,
    body: Body
  ) => Promise<string | null>
): Endpoint {
  return {
    path: `/:id/${action}`,
    method: "post",
    handler: async (req: PayloadRequest) => {
      const { user } = req;

      if (!user || !hasRole(user, ...STAFF_ROLES)) {
        return failed("Staff only.", 403);
      }

      const id = z.uuid().safeParse(req.routeParams?.id);
      const body = schema.safeParse(await req.json?.());

      if (!id.success || !body.success) {
        return failed("Invalid request.", 400);
      }

      const { conversationOf } = await import("./conversation.server");

      const error = await run(
        conversationOf(id.data),
        { id: user.id, name: user.name },
        body.data
      );

      return error === null ? Response.json({ ok: true }) : failed(error, 409);
    },
  };
}

/** What Staff do in a Conversation. Reading goes over a WebSocket (`support-sockets.server.ts`). */
export const conversationEndpoints: Endpoint[] = [
  staffEndpoint(
    "take-over",
    takeOver,
    async (conversation, staff, { from }) =>
      await conversation.takeOver(staff, from)
  ),
  staffEndpoint(
    "reply",
    reply,
    async (conversation, staff, message) =>
      await conversation.say(staff.id, message)
  ),
  staffEndpoint(
    "hand-back",
    nothing,
    async (conversation, staff) => await conversation.handBack(staff.id)
  ),
  staffEndpoint(
    "close",
    nothing,
    async (conversation, staff) => await conversation.close(staff.id)
  ),
  staffEndpoint("erase", nothing, async (conversation) => {
    await conversation.erase();

    return null;
  }),
];
