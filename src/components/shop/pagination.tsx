import { Link } from "@tanstack/react-router";

interface PaginationProps {
  page: number;
  totalPages: number;
  totalPieces: number;
}

function PageLink({ page, label }: { page: number; label: string }) {
  return (
    <Link
      activeOptions={{ exact: true }}
      className="inline-flex min-h-11 items-center underline underline-offset-4"
      search={(previous) => ({
        ...previous,
        page: page === 1 ? undefined : page,
      })}
      to="."
    >
      {label}
    </Link>
  );
}

export function Pagination({ page, totalPages, totalPieces }: PaginationProps) {
  if (page > 1 && page > totalPages) {
    return (
      <p className="text-sm">
        This page is no longer available.{" "}
        <PageLink label="Return to the first page" page={1} />
      </p>
    );
  }

  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label="Piece pages"
      className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t pt-3 text-sm"
    >
      <div>
        {page > 1 ? <PageLink label="Previous" page={page - 1} /> : null}
      </div>
      <span aria-live="polite" className="text-center">
        Page {page} of {totalPages}
        <span className="text-muted-foreground block text-xs">
          {totalPieces} Pieces
        </span>
      </span>
      <div className="text-right">
        {page < totalPages ? <PageLink label="Next" page={page + 1} /> : null}
      </div>
    </nav>
  );
}
