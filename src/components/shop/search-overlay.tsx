import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { getRouteApi, Link } from "@tanstack/react-router";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { useAtom } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";

import { searchOpenAtom } from "@/atoms/ui";
import { ProtectedImage } from "@/components/shop/protected-image";
import { imageSrcSet, imageUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import { flattenCategories } from "@/modules/ecommerce/catalogue/category-tree";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { capture } from "@/modules/system/analytics/analytics";
import type { AnalyticsEvents } from "@/modules/system/analytics/analytics-events";
import { searchText, searchWords } from "@/modules/system/search/search-text";
import { searchSite } from "@/modules/system/search/search.function";
import type { SearchResults } from "@/modules/system/search/search.function";

const layout = getRouteApi("/_frontend");

const TYPING_PAUSE_MS = 250;

// How long results stay before the query counts as finished, rather than half typed
const SETTLED_MS = 1500;

const chipClass =
  "border-hairline text-ink hover:border-ink inline-flex min-h-11 items-center border px-4 text-sm transition-colors sm:min-h-10";

/** The results for the latest query. Older ones stay until newer ones arrive. */
function useResults(query: string) {
  const [results, setResults] = useState<
    (SearchResults & { query: string }) | null
  >(null);

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;

    const load = async () => {
      try {
        const found = await searchSite({ data: { query } });

        if (current) {
          setResults({ ...found, query });
          setFailed(false);
        }
      } catch {
        if (current) {
          setFailed(true);
        }
      }
    };

    const timer = setTimeout(
      () => {
        void load();
      },
      query === "" ? 0 : TYPING_PAUSE_MS
    );

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  return { results, failed };
}

/**
 * Tells analytics what was searched for, once per finished query. Following a result finishes one
 * too. Returns what to call then.
 */
function useSearchEvents(
  results: (SearchResults & { query: string }) | null,
  query: string
) {
  const capturedRef = useRef("");
  // Results of an earlier query stay while the next one loads
  const isCurrent = results?.query === query;

  const captureQuery = useCallback(() => {
    if (results === null || capturedRef.current === results.query) {
      return;
    }

    const { articles, brands, pieces, query: searched } = results;
    capturedRef.current = searched;

    if (searched === "") {
      return;
    }

    capture("search:query_submit", {
      search_query: searched,
      piece_count: pieces.length,
      brand_count: brands.length,
      article_count: articles.length,
      has_results: pieces.length + brands.length + articles.length > 0,
    });
  }, [results]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (isCurrent) {
      timer = setTimeout(captureQuery, SETTLED_MS);
    }

    return () => {
      clearTimeout(timer);
    };
  }, [captureQuery, isCurrent]);

  return (
    type: AnalyticsEvents["search:result_click"]["result_type"],
    slug: string
  ) => {
    // Categories are filtered in the browser, so unlike the rest they never lag behind the query
    const isFromResults = type !== "category";

    if (isFromResults || isCurrent) {
      captureQuery();
    }

    capture("search:result_click", {
      search_query: isFromResults ? (results?.query ?? query) : query,
      result_type: type,
      result_slug: slug,
    });
  };
}

function ChipSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode[];
}) {
  if (children.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="eyebrow text-ink">{title}</h2>
      <ul className="flex flex-wrap gap-2">{children}</ul>
    </section>
  );
}

function PieceResult({
  piece,
  onFollow,
}: {
  piece: PieceView;
  onFollow: () => void;
}) {
  const [photo] = piece.photos;

  return (
    <Link
      className="group flex flex-col gap-3"
      onClick={onFollow}
      params={{ slug: piece.slug }}
      to="/pieces/$slug"
    >
      <span className="aspect-piece bg-surface-subtle block overflow-hidden">
        {photo === undefined ? null : (
          <ProtectedImage
            alt={photo.alt}
            className="fine:group-hover:scale-102 size-full object-cover transition-transform duration-300 ease-out"
            loading="lazy"
            sizes="(max-width: 767px) 50vw, (max-width: 1279px) 25vw, 20vw"
            src={imageUrl(photo.url, 640)}
            srcSet={imageSrcSet(photo.url)}
          />
        )}
      </span>
      <span className="flex flex-col gap-1">
        <span className="eyebrow text-ink-muted truncate">
          {piece.brands.join(" × ")}
        </span>
        <span className="text-ink line-clamp-2 text-sm leading-snug font-medium">
          {piece.title}
        </span>
        <span className="meta-mono text-ink-muted">{piece.sizeLabel}</span>
        <span className="flex flex-wrap items-baseline gap-x-2">
          <PiecePrice className="text-sm" piece={piece} />
          {piece.reserved ? (
            <span className="eyebrow text-accent">Held</span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}

function Results({ query, onClose }: { query: string; onClose: () => void }) {
  const { facets } = layout.useLoaderData();
  const { results, failed } = useResults(query);
  const captureClick = useSearchEvents(results, query);
  const words = searchWords(query);

  const follow = (...result: Parameters<typeof captureClick>) => {
    captureClick(...result);
    onClose();
  };

  const categories =
    words.length === 0
      ? facets.categories
      : flattenCategories(facets.categories).filter(({ label }) =>
          words.every((word) => searchText(label).includes(word))
        );

  const pieces = results?.pieces ?? [];

  const status = () => {
    if (failed) {
      return "Search isn’t available right now. Please try again.";
    }

    if (results === null) {
      return "Searching…";
    }

    if (pieces.length === 0) {
      return words.length === 0
        ? "No Pieces are available right now."
        : `No available Pieces match “${query}”.`;
    }

    return null;
  };

  const message = status();

  return (
    <div className="grid gap-10 px-4 py-8 sm:px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-12 md:px-10 md:py-12">
      <div className="flex flex-col gap-8 max-md:empty:hidden md:gap-12">
        <ChipSection title="Brands">
          {(results?.brands ?? []).map(({ slug, name }) => (
            <li key={slug}>
              <Link
                className={chipClass}
                onClick={() => {
                  follow("brand", slug);
                }}
                params={{ slug }}
                to="/brands/$slug"
              >
                {name}
              </Link>
            </li>
          ))}
        </ChipSection>
        <ChipSection title="Categories">
          {categories.map(({ value, label }) => (
            <li key={value}>
              <Link
                className={chipClass}
                onClick={() => {
                  follow("category", value);
                }}
                search={{ category: value }}
                to="/shop"
              >
                {label}
              </Link>
            </li>
          ))}
        </ChipSection>
        <ChipSection title="Journal">
          {(results?.articles ?? []).map(({ slug, title }) => (
            <li key={slug}>
              <Link
                className={cn(chipClass, "py-2")}
                onClick={() => {
                  follow("article", slug);
                }}
                params={{ slug }}
                to="/journal/$slug"
              >
                {title}
              </Link>
            </li>
          ))}
        </ChipSection>
      </div>

      <section
        aria-labelledby="search-pieces"
        className="flex min-w-0 flex-col gap-4"
      >
        <h2 className="eyebrow text-ink" id="search-pieces">
          Pieces
        </h2>
        <p
          aria-live="polite"
          className={
            message === null ? "sr-only" : "text-ink-secondary text-sm"
          }
        >
          {message ??
            `${pieces.length} ${pieces.length === 1 ? "Piece" : "Pieces"}`}
        </p>
        <ul className="grid grid-cols-2 gap-x-3.5 gap-y-8 sm:gap-x-4 lg:grid-cols-4">
          {pieces.map((piece) => (
            <li key={piece.id}>
              <PieceResult
                onFollow={() => {
                  follow("piece", piece.slug);
                }}
                piece={piece}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <div className="border-hairline flex shrink-0 items-center gap-2 border-b px-4 py-4 sm:gap-4 sm:px-5 md:px-10">
        <search className="min-w-0 flex-1">
          <form
            className="bg-surface-subtle flex items-center gap-3 px-4"
            onSubmit={(event) => {
              // Results follow the typing. This only puts a phone's keyboard away.
              event.preventDefault();
              input.current?.blur();
            }}
          >
            <MagnifyingGlassIcon
              aria-hidden="true"
              className="text-ink size-5 shrink-0"
            />
            <input
              ref={input}
              aria-label="Search Pieces, Brands and Articles"
              autoComplete="off"
              className="text-ink placeholder:text-ink-muted h-12 min-w-0 flex-1 bg-transparent text-base outline-none [&::-webkit-search-cancel-button]:hidden"
              enterKeyHint="search"
              id="site-search"
              maxLength={200}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              placeholder="Search Pieces, Brands, Journal…"
              type="search"
              value={query}
            />
            {query.length > 0 ? (
              <button
                className="text-ink-secondary hover:text-ink min-h-11 shrink-0 text-sm underline underline-offset-4"
                onClick={() => {
                  setQuery("");
                  input.current?.focus();
                }}
                type="button"
              >
                Clear
              </button>
            ) : null}
          </form>
        </search>
        <DialogClose
          aria-label="Close search"
          className="text-ink hover:text-ink-secondary -mr-2.5 inline-flex size-11 shrink-0 items-center justify-center transition-colors"
        >
          <XIcon aria-hidden="true" className="size-6" weight="light" />
        </DialogClose>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <Results onClose={onClose} query={query.trim()} />
      </div>
    </>
  );
}

/** The shop's search, over the whole page. Opens from the header, or by the shortcuts in `DeferredPanels`. */
export function SearchOverlay() {
  const [open, setOpen] = useAtom(searchOpenAtom);

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogBackdrop />
      <DialogContent
        className="bg-surface-elevated fixed inset-0 z-50 flex flex-col border-0"
        initialFocus="#site-search"
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <SearchPanel
          onClose={() => {
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
