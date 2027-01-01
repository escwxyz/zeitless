import { useRouter } from "@tanstack/react-router";
import { useState, useTransition } from "react";

import { AddressFields } from "@/components/shop/address/address-fields";
import { useAddressForm } from "@/components/shop/address/address-form";
import { AddressLines } from "@/components/shop/address/address-lines";
import { saveAddress } from "@/modules/ecommerce/shipping/account-addresses.function";
import {
  addressInput,
  addressSchema,
  blankAddress,
} from "@/modules/ecommerce/shipping/address.schema";
import type {
  Address,
  AddressInput,
  AddressKind,
} from "@/modules/ecommerce/shipping/address.schema";

const FAILED = "We couldn't save that. Try again in a moment.";

type Countries = readonly { value: string; label: string }[];

/** The saved address to edit, without a country that can no longer be chosen. */
function startingPoint(
  address: Address | null,
  countries: Countries
): AddressInput {
  if (address === null) {
    return blankAddress();
  }

  const offered = countries.some(({ value }) => value === address.country);

  return { ...addressInput(address), country: offered ? address.country : "" };
}

function EditAddress({
  address,
  countries,
  kind,
  onClose,
}: {
  address: Address | null;
  countries: Countries;
  kind: AddressKind;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const form = useAddressForm({
    defaultValues: { address: startingPoint(address, countries) },
    validators: {
      onSubmit: ({ value }) => {
        const issues = addressSchema.safeParse(value.address).error?.issues;

        return issues === undefined
          ? undefined
          : {
              fields: Object.fromEntries(
                issues.map(({ message, path }) => [
                  `address.${path.join(".")}`,
                  { message },
                ])
              ),
            };
      },
    },
    async onSubmit({ value }) {
      setError(null);

      try {
        const message = await saveAddress({
          data: { address: value.address, kind },
        });

        if (message === null) {
          await router.invalidate();
          onClose();
        } else {
          setError(message);
        }
      } catch {
        setError(FAILED);
      }
    },
  });

  return (
    <form
      className="flex max-w-xl flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <AddressFields
        countries={countries}
        fields="address"
        form={form}
        purpose={kind === "shippingAddress" ? "shipping" : "billing"}
      />
      {error === null ? null : (
        <p className="text-accent text-sm font-medium" role="alert">
          {error}
        </p>
      )}
      <form.Subscribe selector={({ isSubmitting }) => isSubmitting}>
        {(pending) => (
          <div className="flex flex-wrap gap-3">
            <button
              className="btn-primary btn-sm"
              disabled={pending}
              type="submit"
            >
              {pending ? "Saving…" : "Save Address"}
            </button>
            <button
              className="btn-secondary btn-sm"
              disabled={pending}
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
          </div>
        )}
      </form.Subscribe>
    </form>
  );
}

/** One of the Account's addresses, which can be edited in place. */
export function AddressCard({
  address,
  countries,
  description,
  empty,
  kind,
  title,
}: {
  address: Address | null;
  /** The ones to choose from. */
  countries: Countries;
  description: string;
  /** What having none means. */
  empty: string;
  kind: AddressKind;
  title: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, startRemoving] = useTransition();

  function handleRemove() {
    startRemoving(async () => {
      let message: string | null;

      try {
        message = await saveAddress({ data: { address: null, kind } });
        await router.invalidate();
      } catch {
        message = FAILED;
      }

      startRemoving(() => {
        setError(message);
      });
    });
  }

  return (
    <section
      aria-labelledby={`${kind}-heading`}
      className="border-hairline bg-surface-elevated flex flex-col gap-5 border p-6 sm:p-8"
    >
      <div className="flex flex-col gap-2">
        <h2 className="eyebrow text-ink" id={`${kind}-heading`}>
          {title}
        </h2>
        <p className="text-ink-secondary text-sm text-pretty">{description}</p>
      </div>

      {editing ? (
        <EditAddress
          address={address}
          countries={countries}
          kind={kind}
          onClose={() => {
            setEditing(false);
          }}
        />
      ) : (
        <>
          {address === null ? (
            <p className="text-ink-muted text-sm">{empty}</p>
          ) : (
            <AddressLines address={address} />
          )}
          {error === null ? null : (
            <p className="text-accent text-sm font-medium" role="alert">
              {error}
            </p>
          )}
          <div className="mt-auto flex flex-wrap gap-3">
            <button
              aria-label={`${address === null ? "Add" : "Edit"} ${title.toLowerCase()}`}
              className="btn-secondary btn-sm"
              disabled={removing}
              onClick={() => {
                setError(null);
                setEditing(true);
              }}
              type="button"
            >
              {address === null ? "Add" : "Edit"}
            </button>
            {address === null ? null : (
              <button
                aria-label={`Remove ${title.toLowerCase()}`}
                className="eyebrow text-ink-secondary hover:text-ink px-2 disabled:opacity-50"
                disabled={removing}
                onClick={handleRemove}
                type="button"
              >
                {removing ? "Removing…" : "Remove"}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
