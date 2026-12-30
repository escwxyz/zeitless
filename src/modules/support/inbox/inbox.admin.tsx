import { Gutter } from "@payloadcms/ui";
import { DefaultTemplate } from "@payloadcms/ui/rsc";
import type { AdminViewServerProps } from "payload";
import { formatAdminURL } from "payload/shared";
import { z } from "zod";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

import { InboxView } from "./inbox-view.admin";

/**
 * Where Staff answer Conversations. Payload shows custom pages to anyone, signed in or not, so this
 * one has to send everybody else to the login itself.
 */
export function Inbox({
  initPageResult: { locale, permissions, req, visibleEntities },
  params,
  searchParams,
}: AdminViewServerProps) {
  const { payload, user } = req;
  const adminRoute = payload.config.routes.admin;
  // From the link in an email
  const asked = z.uuid().safeParse(searchParams?.conversation);

  if (!user || !hasRole(user, ...STAFF_ROLES)) {
    const login = formatAdminURL({ adminRoute, path: "/login" });
    const inbox = formatAdminURL({ adminRoute, path: "/inbox" });

    const target = asked.success
      ? `${inbox}?conversation=${asked.data}`
      : inbox;

    req.server?.redirect(`${login}?redirect=${encodeURIComponent(target)}`);

    return null;
  }

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <InboxView
          adminRoute={adminRoute}
          initialId={asked.data ?? null}
          staff={{ id: user.id, name: user.name }}
        />
      </Gutter>
    </DefaultTemplate>
  );
}
