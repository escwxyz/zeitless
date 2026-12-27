import { Link } from "@tanstack/react-router";

export function OffTheLine() {
  return (
    <main
      className="mx-auto flex min-h-[70dvh] max-w-3xl flex-col items-start justify-center gap-6 px-5 py-20 md:px-10"
      id="main"
    >
      <p className="eyebrow text-accent">404 · Not Found</p>
      <h1 className="font-editorial text-display text-ink">
        Out of the archive.
      </h1>
      <p className="text-ink-secondary max-w-md text-base text-pretty">
        Nothing lives at this address. If you were looking for a specific Piece,
        it may have moved to the Archive after selling.
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Link className="btn-primary" to="/shop">
          Browse Catalogue
        </Link>
        <Link className="btn-secondary" to="/archive">
          Open Archive
        </Link>
      </div>
    </main>
  );
}
