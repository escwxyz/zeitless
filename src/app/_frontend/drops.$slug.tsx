import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { Pagination } from "@/components/shop/pagination";
import { useFormSubmit } from "@/hooks/use-form-submit";
import {
  dropSearch,
  getDrop,
} from "@/modules/ecommerce/catalogue/catalogue.function";
import { PieceCard } from "@/modules/ecommerce/catalogue/piece-card.component";
import { parseReminderForm } from "@/modules/marketing/drop-reminders/drop-reminder.schema";
import { remindMeOfDrop } from "@/modules/marketing/drop-reminders/drop-reminders.function";

const route = getRouteApi("/_frontend/drops/$slug");

function DropReminderForm({ dropId }: { dropId: string }) {
  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const form = parseReminderForm(formData);

    if (!form.success) {
      return form.error.issues[0]?.message ?? "Check the form.";
    }

    const failure = await remindMeOfDrop({
      data: { email: form.data.email, drop: dropId, consent: true },
    });

    return failure ?? "Done: we'll email you when it's released.";
  });

  return (
    <form className="flex flex-col gap-2" onSubmit={onSubmit}>
      <label className="flex flex-col gap-1">
        Email
        <input
          autoComplete="email"
          className="rounded border px-3 py-2"
          name="email"
          required
          type="email"
        />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input name="consent" required type="checkbox" />
        Email me once when this Drop is released. Nothing else.
      </label>
      <button
        className="bg-primary text-primary-foreground self-start rounded px-3 py-2 disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        Remind me
      </button>
      <output>{error}</output>
    </form>
  );
}

function DropPage() {
  const { drop, pieces, pagination } = route.useLoaderData();
  const releaseAt = new Date(drop.releaseAt);

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">{drop.name}</h1>
        <p>
          {drop.released ? "Released" : "Releases"}{" "}
          <time dateTime={drop.releaseAt}>
            {releaseAt.toLocaleString("en", {
              dateStyle: "full",
              timeStyle: "short",
            })}
          </time>
        </p>
        {drop.dropLimit === null ? null : (
          <p className="text-sm">
            At most {drop.dropLimit} Pieces per Customer.
          </p>
        )}
        {drop.description === null ? null : <p>{drop.description}</p>}
      </header>
      {drop.released ? null : <DropReminderForm dropId={drop.id} />}
      {pieces.length === 0 && pagination.page === 1 ? (
        <p>No Pieces in this Drop yet.</p>
      ) : null}
      {pieces.length > 0 ? (
        <ul className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {pieces.map((piece) => (
            <li key={piece.id}>
              <PieceCard piece={piece} />
            </li>
          ))}
        </ul>
      ) : null}
      <Pagination {...pagination} />
    </main>
  );
}

export const Route = createFileRoute("/_frontend/drops/$slug")({
  validateSearch: dropSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) =>
    await getDrop({ data: { slug: params.slug, page: deps.page } }),
  component: DropPage,
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData?.drop.name ?? "Drop" }],
  }),
});
