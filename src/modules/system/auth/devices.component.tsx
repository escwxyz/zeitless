import { useState, useTransition } from "react";

import { LocalTime } from "@/components/shop/local-time";
import { useAccountChange } from "@/hooks/use-account-change";

import { signOutOtherDevices } from "./account-changes";
import { signOutDevice } from "./account-security.function";
import type { SignedInDevice } from "./account-security.server";
import { SettingsError, SettingsSection } from "./settings-section.component";

/** Where the Account is signed in, to sign out a lost or borrowed device. */
export function Devices({ devices }: { devices: readonly SignedInDevice[] }) {
  const showChange = useAccountChange();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<string | null>) {
    startTransition(async () => {
      let message: string | null;

      try {
        message = await action();
        await showChange();
      } catch {
        message = "We couldn't sign that device out. Try again in a moment.";
      }

      startTransition(() => {
        setError(message);
      });
    });
  }

  return (
    <SettingsSection
      description="Every browser signed in to your Account. Sign out any you don't recognize."
      title="Devices"
    >
      <ul className="border-hairline divide-hairline w-full divide-y border-y">
        {devices.map((device) => (
          <li
            className="flex min-h-16 items-center justify-between gap-4 py-3"
            key={device.id}
          >
            <span className="flex flex-col gap-1">
              <span className="text-ink text-sm">{device.name}</span>
              <span className="meta-mono text-ink-muted">
                Signed in <LocalTime iso={device.signedInAt} />
              </span>
            </span>
            {device.current ? (
              <span className="eyebrow text-status-ok shrink-0">
                This device
              </span>
            ) : (
              <button
                aria-label={`Sign out ${device.name}`}
                className="btn-secondary btn-sm shrink-0"
                disabled={pending}
                onClick={() => {
                  run(async () => {
                    await signOutDevice({ data: { id: device.id } });

                    return null;
                  });
                }}
                type="button"
              >
                Sign Out
              </button>
            )}
          </li>
        ))}
      </ul>
      <SettingsError>{error}</SettingsError>
      {devices.length > 2 ? (
        <button
          className="btn-secondary btn-sm"
          disabled={pending}
          onClick={() => {
            run(signOutOtherDevices);
          }}
          type="button"
        >
          Sign Out All Other Devices
        </button>
      ) : null}
    </SettingsSection>
  );
}
