import { Gutter } from "@payloadcms/ui";
import { DefaultTemplate } from "@payloadcms/ui/rsc";
import type { AdminViewServerProps } from "payload";
import { formatAdminURL } from "payload/shared";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

/**
 * Where Staff will answer Conversations. Payload shows custom pages to anyone, signed in or not,
 * so this one has to send everybody else to the login itself.
 */
export function Inbox({
  initPageResult: { locale, permissions, req, visibleEntities },
  params,
  searchParams,
}: AdminViewServerProps) {
  const { payload, user } = req;

  if (!hasRole(user, ...STAFF_ROLES)) {
    const adminRoute = payload.config.routes.admin;
    const login = formatAdminURL({ adminRoute, path: "/login" });
    const inbox = formatAdminURL({ adminRoute, path: "/inbox" });

    req.server?.redirect(`${login}?redirect=${encodeURIComponent(inbox)}`);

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
      user={user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <h1>Inbox</h1>
        <p>No Conversations yet.</p>
      </Gutter>
    </DefaultTemplate>
  );
}
