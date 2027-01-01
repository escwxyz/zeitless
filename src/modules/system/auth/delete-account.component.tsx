import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";

import { useFormSubmit } from "@/hooks/use-form-submit";
import { useSessionChange } from "@/hooks/use-session-change";

import { deleteAccount } from "./account-changes";
import { SettingsError, SettingsSection } from "./settings-section.component";

export function DeleteAccount({
  locked,
}: {
  /** The last sign-in is too old for this. */
  locked: boolean;
}) {
  const changeSession = useSessionChange();

  const { error, onSubmit, pending } = useFormSubmit(async () => {
    const message = await deleteAccount();

    if (message === null) {
      await changeSession("/");
    }

    return message;
  });

  return (
    <SettingsSection
      description="Deletes your name, addresses, chats and sign-in. Orders stay on record with the shop, and the private link in each confirmation email still opens them."
      title="Delete Account"
    >
      <AlertDialog>
        <AlertDialogTrigger className="btn-secondary btn-sm" disabled={locked}>
          Delete Account
        </AlertDialogTrigger>
        <AlertDialogBackdrop />
        <AlertDialogContent className="fixed inset-0 z-50 m-auto h-fit max-h-dvh w-[calc(100%-2.5rem)] max-w-md overflow-y-auto p-6 sm:p-8">
          <form className="flex flex-col gap-6" onSubmit={onSubmit}>
            <div className="flex flex-col gap-3">
              <AlertDialogTitle className="font-editorial text-title">
                Delete your Account?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-ink-secondary text-sm text-pretty">
                Your name, addresses, chats and sign-in are deleted for good.
                Keep your confirmation emails: their private links are how you
                track an Order or withdraw from it afterwards.
              </AlertDialogDescription>
            </div>
            <SettingsError>{error}</SettingsError>
            <div className="flex flex-wrap justify-end gap-3">
              <AlertDialogClose className="btn-secondary btn-sm" type="button">
                Keep Account
              </AlertDialogClose>
              <button
                className="btn-primary btn-sm"
                disabled={pending}
                type="submit"
              >
                {pending ? "Deleting…" : "Delete Account"}
              </button>
            </div>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsSection>
  );
}
