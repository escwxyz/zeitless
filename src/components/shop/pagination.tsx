import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

interface PaginationProps {
  page: number;
  totalPages: number;
  totalPieces: number;
}

const pad = (value: number) => String(value).padStart(2, "0");

function PageLink({
  page,
  label,
  children,
}: {
  page: number;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      activeOptions={{ exact: true }}
      aria-label={label}
      className="btn-secondary btn-sm"
      search={(previous) => ({
        ...previous,
        page: page === 1 ? undefined : page,
      })}
      to="."
    >
      {children}
    </Link>
  );
}

export function Pagination({ page, totalPages, totalPieces }: PaginationProps) {
  if (page > 1 && page > totalPages) {
    return (
      <p className="text-ink-secondary text-sm">
        This page is no longer available.{" "}
        <Link
          className="link-editorial text-ink font-medium"
          search={(previous) => ({ ...previous, page: undefined })}
          to="."
        >
          Back to page one
        </Link>
      </p>
    );
  }

  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label="Catalogue pages"
      className="border-hairline grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t pt-8 sm:gap-4"
    >
      <div className="justify-self-start">
        {page > 1 ? (
          <PageLink label="Previous page" page={page - 1}>
            <ArrowLeftIcon aria-hidden="true" className="size-3.5" /> Prev
          </PageLink>
        ) : null}
      </div>
      <div aria-live="polite" className="text-center">
        <p className="meta-mono text-ink">
          <span>{pad(page)}</span>
          <span className="text-ink-muted"> / {pad(totalPages)}</span>
        </p>
        <p className="meta-mono text-ink-muted mt-0.5 text-xs">
          {totalPieces} {totalPieces === 1 ? "Piece" : "Pieces"}
        </p>
      </div>
      <div className="justify-self-end">
        {page < totalPages ? (
          <PageLink label="Next page" page={page + 1}>
            Next <ArrowRightIcon aria-hidden="true" className="size-3.5" />
          </PageLink>
        ) : null}
      </div>
    </nav>
  );
}
