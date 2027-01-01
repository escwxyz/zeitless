import { Link } from "@tanstack/react-router";
import { useTransition } from "react";

import { useSessionChange } from "@/hooks/use-session-change";
import { authClient } from "@/modules/system/auth/auth-client";
import type { CurrentUser } from "@/modules/system/auth/auth.function";

const PAGES = [
  { label: "Orders", to: "/account/orders" },
  { label: "Addresses", to: "/account/addresses" },
  { label: "Sign-in & Security", to: "/account/security" },
] as const;

/** Who is signed in and the pages of their Account: a column, or tabs above the page on phones. */
export function AccountSidebar({ user }: { user: CurrentUser }) {
  const changeSession = useSessionChange();
  const [pending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      await authClient.signOut();
      await changeSession("/");
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-24 lg:gap-8 lg:self-start">
      <div className="flex min-w-0 flex-col gap-2">
        <p className="eyebrow text-ink-muted">Customer Account</p>
        <p className="font-editorial text-title text-ink break-words">
          {user.name === "" ? "Your Account" : user.name}
        </p>
        <p className="meta-mono text-ink-secondary break-all">{user.email}</p>
      </div>

      <nav
        aria-label="Account"
        className="border-hairline no-scrollbar -mx-5 flex gap-6 overflow-x-auto border-b px-5 md:-mx-10 md:px-10 lg:mx-0 lg:flex-col lg:gap-0 lg:border-t lg:border-b-0 lg:px-0"
      >
        {PAGES.map(({ label, to }) => (
          <Link
            className="eyebrow text-ink-secondary hover:text-ink aria-[current=page]:text-ink aria-[current=page]:border-ink lg:border-hairline lg:aria-[current=page]:border-hairline lg:aria-[current=page]:before:bg-accent relative flex min-h-12 shrink-0 items-center border-b-2 border-transparent transition-colors lg:border-b lg:aria-[current=page]:pl-4 lg:aria-[current=page]:before:absolute lg:aria-[current=page]:before:left-0 lg:aria-[current=page]:before:h-4 lg:aria-[current=page]:before:w-0.5"
            key={to}
            to={to}
          >
            {label}
          </Link>
        ))}
        <button
          className="eyebrow text-ink-muted hover:text-ink flex min-h-12 shrink-0 items-center transition-colors disabled:opacity-50"
          disabled={pending}
          onClick={handleSignOut}
          type="button"
        >
          {pending ? "Signing out…" : "Sign Out"}
        </button>
      </nav>
    </div>
  );
}
