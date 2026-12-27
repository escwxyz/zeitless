import type { Endpoint, PayloadRequest } from "payload";
import { z } from "zod";

import { staffAction } from "@/modules/ecommerce/orders/orders.endpoint";
import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

const load = async () => {
  const { getDropAnnouncements } = await import("./drop-announcements.server");

  return await getDropAnnouncements();
};

type Announcements = Awaited<ReturnType<typeof load>>;

const scheduleBody = z.object({ sendAt: z.iso.datetime() });

/** Answers Staff with something about the Drop in the route. */
async function staffRead(
  req: PayloadRequest,
  read: (announcements: Announcements, dropId: string) => Promise<Response>
): Promise<Response> {
  let response = Response.json({ message: "Nothing to show." });

  const failure = await staffAction(
    req,
    async (dropId) => {
      response = await read(await load(), dropId);
    },
    "Drop"
  );

  return failure.ok ? response : failure;
}

const action = (
  path: string,
  run: (
    announcements: Announcements,
    dropId: string,
    req: PayloadRequest
  ) => Promise<void>
): Endpoint => ({
  path: `/:id/announcement/${path}`,
  method: "post",
  handler: async (req) =>
    await staffAction(
      req,
      async (dropId) => {
        await run(await load(), dropId, req);
      },
      "Drop"
    ),
});

/** Staff's actions on a Drop's announcement, all on the Drops collection. */
export const dropAnnouncementEndpoints: Endpoint[] = [
  {
    path: "/:id/announcement",
    method: "get",
    handler: async (req) =>
      await staffRead(req, async (announcements, dropId) =>
        Response.json(await announcements.readAnnouncement(dropId))
      ),
  },
  {
    path: "/:id/announcement/preview",
    method: "get",
    handler: async (req) =>
      await staffRead(req, async (announcements, dropId) => {
        const { html } = await announcements.previewAnnouncement(dropId);

        return new Response(html, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }),
  },
  {
    path: "/:id/announcement/schedule",
    method: "post",
    handler: async (req) => {
      const body = scheduleBody.safeParse(await req.json?.());

      if (!body.success) {
        return Response.json({ message: "Pick a time." }, { status: 400 });
      }

      return await staffAction(
        req,
        async (dropId) => {
          const announcements = await load();

          await announcements.scheduleAnnouncement(
            dropId,
            new Date(body.data.sendAt)
          );
        },
        "Drop"
      );
    },
  },
  action("test", async (announcements, dropId, { user }) => {
    // `staffAction` only gets here for Staff
    if (hasRole(user, ...STAFF_ROLES) && user?.email !== undefined) {
      await announcements.sendTest(dropId, user.email);
    }
  }),
  action("send", async (announcements, dropId) => {
    await announcements.sendAnnouncement(dropId);
  }),
  action("cancel", async (announcements, dropId) => {
    await announcements.cancelAnnouncement(dropId);
  }),
];
