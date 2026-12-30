import { XIcon } from "@phosphor-icons/react";
import { Button } from "@ui-sdk/react/button";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { useAtom } from "jotai";
import { useState } from "react";

import { cookieSettingsOpenAtom } from "@/atoms/ui";

import { ACCEPT_ALL, CONSENT_CATEGORIES, REFUSE_ALL } from "./consent";
import type { Consent, ConsentCategory } from "./consent";
import { useConsent, useSaveConsent } from "./use-consent";

const CATEGORY_TEXT: Record<
  ConsentCategory,
  { label: string; description: string }
> = {
  functional: {
    label: "Functional",
    description:
      "Remember your preferences, such as your currency, between visits. Without them, a preference lasts until you close your browser.",
  },
  analytics: {
    label: "Analytics",
    description:
      "Help us understand how visitors use the shop, so we can improve it.",
  },
  marketing: {
    label: "Marketing",
    description:
      "Measure our advertising and show you Pieces that may interest you on other sites.",
  },
};

function SettingsForm({
  onSaved,
}: {
  onSaved: (isFirstChoice: boolean) => void;
}) {
  const { asked, functional, analytics, marketing } = useConsent();

  const [choice, setChoice] = useState<Consent>({
    functional,
    analytics,
    marketing,
  });

  const { failed, pending, save } = useSaveConsent();

  async function choose(consent: Consent) {
    setChoice(consent);

    if (await save(consent)) {
      onSaved(!asked);
    }
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 sm:px-6">
        <section className="border-hairline flex flex-col gap-1 border-b py-5">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-sm font-medium">Necessary</h3>
            <span className="eyebrow text-ink-muted">Always on</span>
          </div>
          <p className="text-ink-secondary text-sm text-pretty">
            Keep you signed in, hold your Cart, protect our forms and remember
            this choice. The shop can&apos;t work without them.
          </p>
        </section>
        {CONSENT_CATEGORIES.map((category) => (
          <Field
            className="border-hairline grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 border-b py-5"
            key={category}
          >
            <FieldLabel className="text-sm font-medium">
              {CATEGORY_TEXT[category].label}
            </FieldLabel>
            <Switch
              checked={choice[category]}
              className="consent-switch"
              disabled={pending}
              onCheckedChange={(checked) => {
                setChoice((previous) => ({ ...previous, [category]: checked }));
              }}
            >
              <SwitchThumb className="consent-switch-thumb" />
            </Switch>
            <FieldDescription className="text-ink-secondary col-span-2 text-sm text-pretty">
              {CATEGORY_TEXT[category].description}
            </FieldDescription>
          </Field>
        ))}
      </div>
      <div className="safe-pb-5 border-hairline grid grid-cols-2 gap-2 border-t px-5 pt-5 sm:px-6">
        {failed ? (
          <p className="text-accent col-span-2 text-sm" role="alert">
            We couldn&apos;t save your choice. Try again in a moment.
          </p>
        ) : null}
        <Button
          className="btn-secondary px-3"
          disabled={pending}
          onClick={() => {
            void choose(REFUSE_ALL);
          }}
        >
          Reject all
        </Button>
        <Button
          className="btn-secondary px-3"
          disabled={pending}
          onClick={() => {
            void choose(ACCEPT_ALL);
          }}
        >
          Accept all
        </Button>
        <Button
          className="btn-primary col-span-2"
          disabled={pending}
          onClick={() => {
            void choose(choice);
          }}
        >
          Save choice
        </Button>
      </div>
    </>
  );
}

/** Where a visitor chooses cookies by category, and later changes that choice. */
export function CookieSettings() {
  const [open, setOpen] = useAtom(cookieSettingsOpenAtom);
  const [bannerGone, setBannerGone] = useState(false);

  return (
    <Drawer onOpenChange={setOpen} open={open} side="right">
      <DrawerBackdrop />
      <DrawerContent
        className="flex h-dvh w-full max-w-[440px] flex-col border-l shadow-2xl"
        // A first choice removes the banner, and with it the button that opened this
        finalFocus={bannerGone ? "#storefront-top" : "trigger"}
      >
        <div className="border-hairline flex items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-0.5">
            <DrawerTitle className="eyebrow text-ink">
              Cookie settings
            </DrawerTitle>
            <DrawerDescription className="text-ink-muted text-xs">
              Choose which cookies we may use.
            </DrawerDescription>
          </div>
          <DrawerClose
            aria-label="Close cookie settings"
            className="text-ink-secondary hover:text-ink inline-flex size-11 items-center justify-center transition-colors"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </DrawerClose>
        </div>
        <SettingsForm
          onSaved={(isFirstChoice) => {
            setBannerGone(isFirstChoice);
            setOpen(false);
          }}
        />
      </DrawerContent>
    </Drawer>
  );
}
